import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, merge } from 'rxjs';
import { finalize, switchMap, tap } from 'rxjs/operators';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { LookupKey, RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  coerceDeleteState,
  DeleteState,
  emptyDeleteState,
  RailGroup,
  WORKLIST_OPTIONS,
  WorklistOption,
} from '../../models/rule-indicator-processing-tab';
import {
  CONFIRM_DELETE_MESSAGE,
  CONFIRM_DELETE_TITLE,
  DELETE_CALLOUTS,
  DELETE_FOCUS_NOTE,
  DELETE_GRIDS,
  DELETE_SUCCEEDED_HEADER,
  entriesClearedToast,
  TOAST_UNABLE_TO_DELETE,
  WORKLIST_OPTION_LABELS,
} from '../../models/rule-indicator-processing.constants';
import { RipNoteComponent } from '../../shared/note/note.component';
import { RipOptionRailComponent } from '../../shared/option-rail/option-rail.component';
import { openRipDialog, showRipMessage } from '../../shared/rip-dialogs';
import { RipTermGridComponent } from '../../shared/term-grid/term-grid.component';
import { buildTermArray, rowsFromArray, TermRowArray } from '../../shared/term-grid/term-row-form';
import { processingErrorText } from '../../shared/term-lookup';
import { addLookedUpTerms } from '../tab-actions';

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
  readonly cancelled = output<void>();

  private readonly cv = inject(CMValidators);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly destroyRef = inject(DestroyRef);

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

  readonly spec = computed(() => DELETE_GRIDS[this.selectedOption()]);
  readonly callout = computed(() => DELETE_CALLOUTS[this.selectedOption()]);
  readonly rowCount = computed(() => {
    this.revision();
    return this.arrays.get(this.selectedOption())?.length ?? 0;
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
    this.emitState();
  }

  gridArray(option: WorklistOption): TermRowArray {
    return this.arrays.get(option);
  }

  /** Nothing on this tab can be incomplete (a row is just a term), so the option switch has no gate. */
  selectOption(option: WorklistOption): void {
    if (option !== this.selectedOption()) {
      this.selectedOption.set(option);
      this.emitState();
    }
  }

  submitPending(): void {
    if (!this.rowCount()) {
      const withRows = WORKLIST_OPTIONS.find((option) => (this.arrays.get(option)?.length ?? 0) > 0);
      if (!withRows) {
        return;
      }
      this.selectOption(withRows);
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

  /**
   * Footer `Delete` (destructive): confirm → `POST delete` (`DeleteItems[]`, `DeleteOption`). A cancelled
   * confirm returns `EMPTY` (CF-008). The server's result message — how many entries were deleted (BR-14) —
   * is shown when it has one; otherwise the toast states how many rules were cleared (D-32).
   */
  onDelete(): void {
    const option = this.selectedOption();
    const rows = rowsFromArray(this.gridArray(option)).map((row) => row.term);
    if (this.readOnly() || this.busy() || !rows.length) {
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
                  if (message?.trim()) {
                    showRipMessage(this.modalService, CONFIRM_DELETE_TITLE, message, MessageIcon.info).subscribe();
                  } else {
                    this.toastService.genericToast(DELETE_SUCCEEDED_HEADER, entriesClearedToast(rows.length), 'success');
                  }
                })
              )
        ),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) =>
          this.toastService.genericToast(TOAST_UNABLE_TO_DELETE, processingErrorText(err, 'The entries could not be deleted.'), 'error'),
      });
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  private buildState(): DeleteState {
    const state = emptyDeleteState();
    state.selectedOption = this.selectedOption();
    for (const option of WORKLIST_OPTIONS) {
      state.rowsByOption[option] = rowsFromArray(this.gridArray(option)).map((row) => row.term);
    }
    return state;
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }
}
