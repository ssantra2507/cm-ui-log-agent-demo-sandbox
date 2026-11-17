import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, merge, Observable } from 'rxjs';
import { finalize, switchMap, tap } from 'rxjs/operators';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  LookupKey,
  RuleIndicatorProcessingService,
  TermDictionaryBinding,
  termDictionaryBindingFor,
} from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  coerceDeleteState,
  DeleteState,
  emptyDeleteState,
  RailGroup,
  WORKLIST_OPTIONS,
  WorklistOption,
} from '../../models/rule-indicator-processing-tab';
import {
  addToGridMessage,
  CONFIRM_DELETE_MESSAGE,
  CONFIRM_DELETE_TITLE,
  DELETE_CALLOUTS,
  DELETE_FOCUS_NOTE,
  DELETE_GRIDS,
  DELETE_RESULT_TITLE,
  DELETE_SUCCEEDED_HEADER,
  entriesClearedToast,
  TOAST_UNABLE_TO_DELETE,
  WORKLIST_OPTION_LABELS,
} from '../../models/rule-indicator-processing.constants';
import { isSelectionFailure, SelectionValidationResult, validateSelection } from '../../models/rule-indicator-processing.validation';
import { RipNoteComponent } from '../../shared/note/note.component';
import { RipOptionRailComponent } from '../../shared/option-rail/option-rail.component';
import { openRipDialog, showRipMessage } from '../../shared/rip-dialogs';
import { RipTermGridComponent } from '../../shared/term-grid/term-grid.component';
import { arrayHasVisibleError, buildTermArray, rowsFromArray, TermRowArray } from '../../shared/term-grid/term-row-form';
import { processingErrorText } from '../../shared/term-lookup';
import { addLookedUpTerms, RIP_CHECK_TITLE, surfaceSelectionFailure, touchAllRows } from '../tab-actions';

/**
 * Tab 3 — **Delete Entries** (legacy `tpDelete` "Delete", `IndicatorProc.vb:2431-2432`; handler
 * `btnDelete_Click` L4712-4761). STPW only — legacy removes the tab for STP (L3597-3598), and the shell does
 * not render it without STPW.
 *
 * Divergences, all agreed: a destructive confirm before the call (T0.9 / D-14 — legacy has none), the
 * BR-4 / BR-5 callout per option (D-29; never "cannot be undone"), the legacy Focus note kept (D-50), and
 * Indicator-based Rules looked up in `MonitorIndicatorRules` with `DeleteOption = DW` (T0.12b).
 */
@Component({
  selector: 'cm-rip-delete-entries-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, RipOptionRailComponent, RipTermGridComponent, RipNoteComponent],
  templateUrl: './delete-entries-tab.component.html',
  styleUrls: ['../rip-tab.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DeleteEntriesTabComponent implements OnInit {
  readonly restoredState = input<DeleteState | null>(null);
  /** STPW view-only (T0.14): no Add, no Remove, no Delete. */
  readonly readOnly = input<boolean>(false);

  readonly stateChange = output<DeleteState>();
  readonly deleteSucceeded = output<void>();
  /** Mirrors `deleteSucceeded` on a failed submit (user feedback — the audit log must post on API failure
   * too, not just success). */
  readonly deleteFailed = output<void>();
  readonly cancelled = output<void>();
  /** Fires once `onDelete()`'s confirm dialog has resolved either way (submitted-and-settled, or the user
   * cancelled it). The shell's `saveForm()` sequential-save orchestrator awaits this per tab before
   * moving to the next one. */
  readonly settled = output<void>();

  private readonly cv = inject(CMValidators);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly optionLabels = WORKLIST_OPTION_LABELS;
  readonly focusNote = DELETE_FOCUS_NOTE;
  readonly footerLabels = { cancel: 'Cancel', save: 'Save', saveClose: 'Delete', close: 'Close' };

  /** Design: one `DELETE OPTIONS` group. */
  readonly railGroups: RailGroup<string>[] = [
    {
      group: 'WorklistRules',
      caption: 'DELETE OPTIONS',
      options: WORKLIST_OPTIONS.map((id) => ({ id, label: WORKLIST_OPTION_LABELS[id], group: 'WorklistRules' as const })),
    },
  ];

  readonly selectedOption = signal<WorklistOption>('Worklists');
  readonly busy = signal(false);
  private readonly revision = signal(0);
  private readonly arrays = new Map<WorklistOption, TermRowArray>();
  /** Set only by `onDelete()`/`submitDirect()`'s own validation-failure branch — parity with
   * Process/Modify Job Queue's own `errorsRevealed`, so an inline error already showing before a pill
   * round-trip (Home and back) stays visible instead of resetting silently. */
  private readonly errorsRevealed = signal(false);

  readonly spec = computed(() => DELETE_GRIDS[this.selectedOption()]);
  readonly callout = computed(() => DELETE_CALLOUTS[this.selectedOption()]);
  readonly rowCount = computed(() => {
    this.revision();
    return this.arrays.get(this.selectedOption())?.length ?? 0;
  });
  /** Drives the shell's tab warning icon (`hasTabWarning()`): true while any grid row of any option — not
   * just the one on screen — is currently showing its own inline error, and only once Delete has actually
   * been attempted (or the shell's Cancel) — see `errorsRevealed`. Parity with Process/Modify Job Queue's
   * own `hasValidationError` gate (user feedback: merely blanking a term cell, or a restore that reveals
   * one on its own — `buildTermArray()`'s own "already blanked" sweep — must not raise the icon by
   * itself; only an actual Delete/Process/Modify attempt should). */
  readonly hasValidationError = computed(() => {
    this.revision();
    return this.errorsRevealed() && [...this.arrays.values()].some(arrayHasVisibleError);
  });

  ngOnInit(): void {
    const restored = this.restoredState();
    const state = restored ? coerceDeleteState(restored) : emptyDeleteState();
    this.selectedOption.set(state.selectedOption);
    for (const option of WORKLIST_OPTIONS) {
      const rows = state.rowsByOption[option].map((term) => ({ term, start: '', end: '', monthsBack: '' }));
      this.arrays.set(option, buildTermArray(this.cv, 'none', rows, this.readOnly()));
    }
    merge(...[...this.arrays.values()].map((array) => array.valueChanges))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.revision.update((n) => n + 1);
        this.emitState();
      });

    // A pill round-trip (Home and back) re-creates this component from scratch; restore inline errors
    // revealed by an earlier Delete attempt instead of letting them silently disappear.
    if (state.errorsRevealed) {
      this.revealErrors();
    }

    this.emitState();
  }

  gridArray(option: WorklistOption): TermRowArray {
    return this.arrays.get(option);
  }

  /**
   * Legacy `BeforeSelectionChanged` gate (T12), mirroring Process/Modify Job Queue's own `selectOption()`:
   * an incomplete row on the option being left — this tab's only mandatory column is the term, since a
   * Delete Entries row carries no date/Months Back cells — blocks the rail switch instead of silently
   * carrying it across. Deliberately does **not** set `errorsRevealed` itself (parity with Process/Modify
   * Job Queue — user feedback: a rail switch surfacing the same inline error must not raise the tab
   * warning icon; only an actual Delete/Save-Changes attempt should, see `hasValidationError`).
   */
  selectOption(option: WorklistOption, skipGate = false): boolean {
    if (option === this.selectedOption()) {
      return true;
    }
    if (!skipGate && !this.readOnly()) {
      const result = this.validateOption(this.selectedOption());
      if (isSelectionFailure(result)) {
        this.surfaceFailure(this.selectedOption(), result);
        return false;
      }
    }
    this.selectedOption.set(option);
    this.emitState();
    return true;
  }

  submitPending(): void {
    if (!this.rowCount()) {
      const withRows = WORKLIST_OPTIONS.find((option) => (this.arrays.get(option)?.length ?? 0) > 0);
      if (!withRows || !this.selectOption(withRows, true)) {
        return;
      }
    }
    this.onDelete();
  }

  onAdd(): void {
    const option = this.selectedOption();
    if (this.readOnly()) {
      return;
    }
    addLookedUpTerms({
      modalService: this.modalService,
      service: this.service,
      cv: this.cv,
      array: this.gridArray(option),
      spec: this.spec(),
      lookupKey: `delete.${option}.0` as LookupKey,
      checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: null },
      destroyRef: this.destroyRef,
    });
  }

  onRemove(rowIndex: number): void {
    if (!this.readOnly()) {
      this.gridArray(this.selectedOption())?.removeAt(rowIndex);
    }
  }

  /** Unused by the term cell since it moved to `cm-dictionary`'s live search (see `dictionaryFor()`
   * below) — kept, with Process/Modify Job Queue's own copies, as a pre-fetched-local-data fallback. */
  dictDataFor(): Observable<DictLookupAndLookupResults> {
    return this.service.loadTermDictData(`delete.${this.selectedOption()}.0` as LookupKey);
  }

  /** What this grid's own `cm-dictionary` term cells search live — the same `LOOKUP_SPECS` entry `+ Add`
   * uses, resolved to the `DictionaryEnum` key `cm-dictionary`'s `[dictionary]` Input needs. */
  dictionaryFor(): TermDictionaryBinding | null {
    return termDictionaryBindingFor(`delete.${this.selectedOption()}.0` as LookupKey);
  }

  /** The success toast after a delete: the server's own result message (BR-14) under `DELETE_RESULT_TITLE`
   * when it returns one, otherwise the generic cleared-count toast (D-32). User feedback (AB): shared by
   * `onDelete()` and `submitDirect()` so the tab's own Delete button and the shell's Save Changes path
   * (reached via footer Cancel/pill X → Unsaved Changes → Save Changes) show identical toast content
   * instead of two different ones. */
  private showDeleteResultToast(message: string | undefined, rowCount: number): void {
    if (message?.trim()) {
      this.toastService.genericToast(DELETE_RESULT_TITLE, message, 'success');
    } else {
      this.toastService.genericToast(DELETE_SUCCEEDED_HEADER, entriesClearedToast(rowCount), 'success');
    }
  }

  /**
   * Footer `Delete` (destructive): confirm → `POST delete` (`DeleteItems[]`, `DeleteOption`). A cancelled
   * confirm returns `EMPTY` (CF-008). The server's result message — how many entries were deleted (BR-14) —
   * is shown as a toast when it has one (user feedback — this used to block on its own "Delete Entries" /
   * "<n> worklist entries have been deleted" popup, the same complaint `submitDirect()` below already fixed
   * for the shell's Save-Changes path); otherwise the toast states how many rules were cleared (D-32). See
   * `showDeleteResultToast()`.
   *
   * User feedback: clicking Delete with no rows in the grid used to no-op silently — now names the
   * on-screen option in an info popup instead, mirroring the Process tab's own empty-grid message.
   *
   * The term cell is its own editable `cm-dictionary` (`term-grid.component.ts`), so a row added
   * with a term can be cleared back to empty afterward without leaving the grid — `validateOption()`
   * (the same `validateSelection` gate Process/Modify Job Queue already run) catches that before the
   * confirm dialog opens, mirroring their own `onProcess()`/`onModify()`.
   */
  onDelete(): void {
    const option = this.selectedOption();
    const rows = rowsFromArray(this.gridArray(option)).map((row) => row.term);
    if (this.readOnly() || this.busy()) {
      return;
    }
    if (!rows.length) {
      showRipMessage(this.modalService, RIP_CHECK_TITLE, addToGridMessage(WORKLIST_OPTION_LABELS[option]), MessageIcon.info).subscribe();
      return;
    }
    const failure = this.validateOption(option);
    if (isSelectionFailure(failure)) {
      this.errorsRevealed.set(true);
      this.surfaceFailure(option, failure);
      return;
    }
    const payload = this.service.toDeletePayload(option, rows);
    this.busy.set(true);
    openRipDialog(this.modalService, CONFIRM_DELETE_TITLE, CONFIRM_DELETE_MESSAGE, MessageIcon.warning, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Delete', value: 'delete', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(
        switchMap((choice) =>
          choice !== 'delete'
            ? EMPTY
            : this.service.deleteItems(payload).pipe(
                tap((message) => {
                  this.gridArray(option)?.clear();
                  this.emitState();
                  this.deleteSucceeded.emit();
                  this.showDeleteResultToast(message, rows.length);
                })
              )
        ),
        finalize(() => {
          this.busy.set(false);
          this.settled.emit();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) => {
          this.deleteFailed.emit();
          this.toastService.genericToast(TOAST_UNABLE_TO_DELETE, processingErrorText(err, 'The entries could not be deleted.'), 'error');
        },
      });
  }

  /**
   * The shell's Unsaved-Changes modal **Save Changes** (`submitAllTabsDirect()`) — same `POST delete` as
   * `onDelete()`, but skips the confirm dialog: the shell's own modal already asked once. User feedback
   * (AB): the success toast now matches `onDelete()`'s exactly (`showDeleteResultToast()`) — it used to
   * always show the generic cleared-count toast here regardless of whether the server returned a result
   * message, while `onDelete()` showed the server's own message when it had one, so the two paths
   * displayed two different toasts for the same delete. `settled` fires on every exit, including the
   * early-return one, so the shell's sequencer can never stall waiting on a tab with nothing to submit.
   * Discard Changes does **not** call this — see `discardDrafts()`.
   */
  submitDirect(): void {
    const option = this.selectedOption();
    const rows = rowsFromArray(this.gridArray(option)).map((row) => row.term);
    if (this.readOnly() || this.busy() || !rows.length) {
      this.settled.emit();
      return;
    }
    const failure = this.validateOption(option);
    if (isSelectionFailure(failure)) {
      this.errorsRevealed.set(true);
      this.surfaceFailure(option, failure);
      this.settled.emit();
      return;
    }
    const payload = this.service.toDeletePayload(option, rows);
    this.busy.set(true);
    this.service
      .deleteItems(payload)
      .pipe(
        tap((message) => {
          this.gridArray(option)?.clear();
          this.emitState();
          this.deleteSucceeded.emit();
          this.showDeleteResultToast(message, rows.length);
        }),
        finalize(() => {
          this.busy.set(false);
          this.settled.emit();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) => {
          this.deleteFailed.emit();
          this.toastService.genericToast(TOAST_UNABLE_TO_DELETE, processingErrorText(err, 'The entries could not be deleted.'), 'error');
        },
      });
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  /** Parity with Process/Modify Job Queue's `revealErrors()` — touches every row of every option so a
   * blank term (the row's only mandatory column — `validateOption()` below) shows its own inline error at
   * once, kept so the shell's multi-tab Cancel path (`closeShell()`) can call it on every dirty tab
   * uniformly without special-casing this one. */
  revealErrors(): void {
    this.errorsRevealed.set(true);
    for (const option of WORKLIST_OPTIONS) {
      touchAllRows([this.gridArray(option)]);
    }
  }

  /** The action gate (`onDelete()`/`submitDirect()`): the same `validateSelection` Process/Modify Job
   * Queue already run, scoped to this tab's one grid per option (`DELETE_GRIDS`, `kind: 'none'` — only
   * the term column is checked; there are no date/Months Back cells here). */
  private validateOption(option: WorklistOption): SelectionValidationResult {
    return validateSelection([{ spec: DELETE_GRIDS[option], rows: rowsFromArray(this.gridArray(option)) }]);
  }

  /** Surfaces a failed `validateOption()` the same way Process/Modify Job Queue's own `surfaceFailure()`
   * does: touch the option's row(s) so the inline error renders, then focus the failing cell. */
  private surfaceFailure(option: WorklistOption, result: SelectionValidationResult): void {
    if (!isSelectionFailure(result)) {
      return;
    }
    touchAllRows([this.gridArray(option)]);
    surfaceSelectionFailure({
      toastService: this.toastService,
      host: this.host.nativeElement,
      array: this.gridArray(option),
      result,
      gridTestId: 'rip-delete-grid-0',
    });
  }

  /**
   * The shell's Unsaved-Changes modal **Discard Changes** (`discardAllTabsDirect()`) — clears every
   * option's rows with **no** API call (user feedback: Discard must not call any API, reversing an
   * earlier instruction that it should).
   */
  discardDrafts(): void {
    for (const option of WORKLIST_OPTIONS) {
      this.gridArray(option)?.clear();
    }
    this.emitState();
  }

  private buildState(): DeleteState {
    const state = emptyDeleteState();
    state.selectedOption = this.selectedOption();
    for (const option of WORKLIST_OPTIONS) {
      state.rowsByOption[option] = rowsFromArray(this.gridArray(option)).map((row) => row.term);
    }
    state.errorsRevealed = this.errorsRevealed();
    return state;
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }
}
