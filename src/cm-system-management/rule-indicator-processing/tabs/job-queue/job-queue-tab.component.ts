import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, Observable, of, Subject, Subscription } from 'rxjs';
import { catchError, finalize, switchMap, tap } from 'rxjs/operators';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SmarTrackProcessing } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import {
  LookupKey,
  RuleIndicatorProcessingService,
  TermDictionaryBinding,
  termDictionaryBindingFor,
} from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  coerceJobQueueState,
  DictRef,
  emptyJobQueueState,
  groupOfOption,
  INDICATOR_QUEUE_OPTIONS,
  JobQueueState,
  QUEUE_OPTIONS,
  QueueOption,
  RipGroup,
} from '../../models/rule-indicator-processing-tab';
import {
  buildRailGroups,
  confirmActionTitle,
  confirmModifyMessage,
  MODIFY_NOTHING_EDITED_MESSAGE,
  QUEUE_GRIDS,
  QUEUE_OPTION_LABELS,
  ripDefaultScheduleHint,
  SECTION_SWITCH_TITLE,
  sectionSwitchMessage,
  TermGridSpec,
  TOAST_QUEUE_MODIFIED_HEADER,
  TOAST_QUEUE_MODIFIED_MESSAGE,
  TOAST_UNABLE_TO_LOAD,
  TOAST_UNABLE_TO_MODIFY,
} from '../../models/rule-indicator-processing.constants';
import { isSelectionFailure, SelectionValidationResult, validateSelection } from '../../models/rule-indicator-processing.validation';
import { RipNoteComponent } from '../../shared/note/note.component';
import { RipOptionRailComponent } from '../../shared/option-rail/option-rail.component';
import { openIndicatorDetails, openRipDialog, openRuleDetails, showRipMessage } from '../../shared/rip-dialogs';
import { RipTermGridComponent } from '../../shared/term-grid/term-grid.component';
import { arrayHasVisibleError, buildTermArray, rowsFromArray, TermRowArray } from '../../shared/term-grid/term-row-form';
import { processingErrorText } from '../../shared/term-lookup';
import { addLookedUpTerms, RIP_CHECK_TITLE, surfaceSelectionFailure, touchAllRows } from '../tab-actions';

/**
 * Tab 2 — **Modify Job Queue** (legacy `tpModify`, `IndicatorProc.vb:1124-1125`).
 *
 * - **Lazy**: the `^MIDISTP` queue (`loadrules`) is read on the tab's first activation, not at page open
 *   (legacy `mbModLoaded`, L4350), and again when the shell marks it stale after a Process (BR-11) or right
 *   after a successful Modify. In-flight loads are cancelled by `switchMap`. The manual Refresh button
 *   (D-34, spec-added, not legacy) was removed per user feedback — these two internal triggers are the
 *   only re-reads left; there is no user-facing one.
 * - **Overlay**: what is shown is the fresh server queue, except for options the user edited — those keep
 *   their drafts across a re-fetch and a pill round-trip.
 * - **Server order**: every list renders in the order `loadrules` returns it, with no client sort (BR-2).
 * - **Modify** re-fetches the queue immediately before sending and merges only the edited options into it
 *   (no page lock, T0.13 — the fresh copy limits lost updates), with every run flag `LATER` (T0.4).
 *
 * Footer `Modify` asks Confirm Worklist Rules Modify / Confirm Indicator Modify first, naming every
 * edited option (user feedback — mirroring the Process tab's own Confirm dialog, which this tab used to
 * lack entirely).
 *
 * Crossing from WORKLIST RULES to INDICATORS (or back) is different (D-63, user feedback): if the section
 * being left has any edited option, `selectOption()` asks Cancel / Discard changes / Modify instead of
 * carrying the edits across. That same gate — `confirmLeaveSection()`, public — is also what the shell
 * calls for the page's footer Cancel and for switching to a different top-level tab while this one holds
 * edits (user feedback: those two paths used to carry edits across, or close/switch silently).
 */
@Component({
  selector: 'cm-rip-job-queue-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, RipOptionRailComponent, RipTermGridComponent, RipNoteComponent],
  templateUrl: './job-queue-tab.component.html',
  styleUrls: ['../rip-tab.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class JobQueueTabComponent implements OnInit {
  readonly restoredState = input<JobQueueState | null>(null);
  readonly launchOption = input<QueueOption>('Worklists');
  readonly visibleGroups = input<RipGroup[]>([]);
  readonly readOnlyGroups = input<RipGroup[]>([]);
  /** True while this tab is the selected one (lazy load). */
  readonly active = input<boolean>(false);
  /** Set by the shell after a successful Process: the next activation re-reads the queue (BR-11). */
  readonly queueStale = input<boolean>(false);

  readonly stateChange = output<JobQueueState>();
  /** Carries the section just submitted (user feedback — the shell's audit log must say Worklist Rules vs
   * Indicators, not just "Modify succeeded"). */
  readonly modifySucceeded = output<RipGroup>();
  /** Mirrors `modifySucceeded` on a failed submit (user feedback — the audit log must post on API failure
   * too, not just success). */
  readonly modifyFailed = output<RipGroup>();
  /** User feedback — the Access audit row now follows a rail click to a different option (Worklist
   * Rules vs Indicators), not just a Process/Modify Job Queue tab switch; see `selectOption()`. */
  readonly optionSelected = output<RipGroup>();
  /** A queue read landed — the shell clears its stale flag. */
  readonly queueLoaded = output<void>();
  readonly cancelled = output<void>();
  /** Fires once `onModify()`'s confirm dialog has resolved either way (submitted-and-settled, or the user
   * cancelled it) — never on an early validation bail (`surfaceFailure()` already handles that case by
   * itself). The shell's `saveForm()` sequential-save orchestrator awaits this per tab before moving to
   * the next one. */
  readonly settled = output<void>();

  private readonly cv = inject(CMValidators);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly optionLabels = QUEUE_OPTION_LABELS;
  readonly footerLabels = { cancel: 'Cancel', save: 'Save', saveClose: 'Modify', close: 'Close' };

  readonly selectedOption = signal<QueueOption>('Worklists');
  readonly editedOptions = signal<QueueOption[]>([]);
  readonly queue = signal<SmarTrackProcessing | null>(null);
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly busy = signal(false);
  private readonly initialized = signal(false);
  private readonly revision = signal(0);
  /** Set only by `onModify()`/`submitDirect()`'s own validation-failure branch, or the shell's
   * Cancel-driven `revealErrors()` — gates `hasValidationError()` so the tab's warning icon reflects only
   * an actual save attempt, never incidental form state (user feedback, two rounds): simply typing into a
   * grid cell must not raise it (entering a Start Date was enough before), and neither must switching rail
   * options — same group (Worklists ↔ Focus Entries, …) or across groups (`confirmLeaveSection()`,
   * WORKLIST RULES ↔ INDICATORS) — even though both already surface the same inline cell error via
   * `surfaceFailure()`/`touchOptions()`. Deliberately **not** set inside `surfaceFailure()` itself, since
   * that helper is shared by both the rail-switch gates (must stay silent) and the two save paths (must
   * flag it) — only the latter two set this first. */
  private readonly errorsRevealed = signal(false);

  private readonly arrays = new Map<string, TermRowArray>();
  private readonly arraySubscriptions = new Map<string, Subscription>();
  private readonly load$ = new Subject<void>();

  readonly railGroups = computed(() =>
    buildRailGroups<QueueOption>(QUEUE_OPTIONS, QUEUE_OPTION_LABELS, (o) => groupOfOption(o), this.visibleGroups())
  );
  readonly grids = computed<TermGridSpec[]>(() => QUEUE_GRIDS[this.selectedOption()]);
  readonly isReadOnly = computed(() => this.readOnlyGroups().includes(groupOfOption(this.selectedOption())));
  readonly isWorklistOption = computed(() => groupOfOption(this.selectedOption()) === 'WorklistRules');
  readonly isIndicatorOption = computed(() => INDICATOR_QUEUE_OPTIONS.includes(this.selectedOption()));
  readonly hasEdits = computed(() => this.editedOptions().length > 0);
  /** The selected option's arrays — re-read after a queue overlay replaces them (OnPush). */
  readonly currentArrays = computed<TermRowArray[]>(() => {
    this.revision();
    return this.grids().map((_, index) => this.gridArray(this.selectedOption(), index));
  });
  /** Drives the shell's tab warning icon (`hasTabWarning()`): true while any grid row of any option — not
   * just the one on screen — is currently showing its own inline error, and only once Modify has actually
   * been attempted (or the shell's Cancel) — see `errorsRevealed`. */
  readonly hasValidationError = computed(() => {
    this.revision();
    return this.errorsRevealed() && [...this.arrays.values()].some(arrayHasVisibleError);
  });
  /** BR-8/BR-9 hint — hidden while the site parameter is unread or unreadable (no guessed number). */
  readonly defaultScheduleHint = computed(() => {
    const months = this.service.monthsToRefreshWeekly();
    return months ? ripDefaultScheduleHint(months) : '';
  });

  constructor() {
    this.load$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.service.loadQueue().pipe(
            catchError((err: unknown) => {
              this.toastService.genericToast(TOAST_UNABLE_TO_LOAD, processingErrorText(err, 'The job queue could not be loaded.'), 'error');
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((queue) => {
        this.loading.set(false);
        if (!queue) {
          return;
        }
        this.queue.set(queue);
        this.overlayQueue(queue);
        this.loaded.set(true);
        this.queueLoaded.emit();
      });

    // First activation, and every activation after the shell marked the queue stale.
    effect(() => {
      const active = this.active();
      const stale = this.queueStale();
      if (!this.initialized()) {
        return;
      }
      untracked(() => {
        if (active && (!this.loaded() || stale)) {
          this.refresh();
        }
      });
    });

    this.destroyRef.onDestroy(() => this.arraySubscriptions.forEach((sub) => sub.unsubscribe()));
  }

  ngOnInit(): void {
    const restored = this.restoredState();
    const state = restored ? coerceJobQueueState(restored, this.launchOption()) : emptyJobQueueState(this.launchOption());
    const visibleOptions = this.railGroups().flatMap((g) => g.options.map((o) => o.id));
    if (visibleOptions.length && !visibleOptions.includes(state.selectedOption)) {
      state.selectedOption = visibleOptions[0];
    }
    // An edit on a group the user can only view cannot have been made here; drop it rather than send it.
    const editable = state.editedOptions.filter((o) => !this.readOnlyGroups().includes(groupOfOption(o)));
    this.selectedOption.set(state.selectedOption);
    this.editedOptions.set(editable);

    for (const option of QUEUE_OPTIONS) {
      const draft = editable.includes(option) ? state.draftsByOption[option] : undefined;
      this.setGrids(option, draft?.primary ?? [], draft?.secondary ?? []);
    }

    this.initialized.set(true);

    // A pill round-trip (Home and back) re-creates this component from scratch; restore inline errors
    // revealed by an earlier Modify attempt instead of letting them silently disappear.
    if (state.errorsRevealed) {
      this.revealErrors();
    }

    this.emitState();
  }

  gridArray(option: QueueOption, index: number): TermRowArray {
    return this.arrays.get(this.key(option, index));
  }

  /** Re-reads the queue; edited options keep their drafts (D-34). Internal only now — the manual Refresh
   * button that used to call this directly was removed per user feedback; the two triggers left are the
   * stale-after-Process effect below and the post-Modify re-read. */
  private refresh(): void {
    this.load$.next();
  }

  selectOption(option: QueueOption, skipGate = false, logAccess = true): boolean {
    if (option === this.selectedOption()) {
      return true;
    }
    const current = this.selectedOption();
    if (!skipGate) {
      const currentGroup = groupOfOption(current);
      if (currentGroup !== groupOfOption(option)) {
        return this.confirmLeaveSection(() => {
          this.selectedOption.set(option);
          this.emitState();
          if (logAccess) {
            this.optionSelected.emit(groupOfOption(option));
          }
        });
      }
      if (this.editedOptions().includes(current)) {
        const result = this.validateOption(current);
        if (!result.ok) {
          this.surfaceFailure(current, result);
          return false;
        }
      }
    }
    this.selectedOption.set(option);
    this.emitState();
    if (logAccess) {
      this.optionSelected.emit(groupOfOption(option));
    }
    return true;
  }

  /** Sibling/programmatic reposition: no Access row of its own (the shell's tab-select log already
   * covers a fresh landing). */
  focusOption(option: QueueOption): void {
    this.selectOption(option, true, false);
  }

  /**
   * D-63, generalized (user feedback): every path that leaves the active section with an edited option
   * still in it — the cross-section rail click, the page footer's Cancel, and switching to a different
   * top-level tab — shows the identical Cancel / Discard Changes / Modify dialog naming the edited
   * options, instead of each path inventing (or skipping) its own prompt. Synchronous and silent when the
   * section has no edited option (`onLeave` runs immediately, `true` returned); otherwise every edited
   * option of that section is validated first — a failure jumps to and surfaces the first bad one, and
   * `onLeave` never runs. Only once every edited option is clean does the dialog appear: Cancel leaves
   * everything untouched; Discard Changes reverts the section's edited options back to the last-fetched
   * queue (same as any option that was never edited, `overlayQueue()`'s own technique) then runs `onLeave`;
   * Modify sends every edited option of the section in one call (`toModifyPayload` already merges whatever
   * `editedOptions` holds — this just scopes that set to the section, leaving an edit in the other section,
   * if any, untouched) and runs `onLeave` only on success. `false` is returned whenever the gate didn't let
   * the caller's action through synchronously (blocked by an invalid row, or still waiting on the dialog).
   */
  confirmLeaveSection(onLeave: () => void): boolean {
    const group = groupOfOption(this.selectedOption());
    const edited = this.editedOptions().filter((option) => groupOfOption(option) === group && this.optionHasDrafts(option));
    if (!edited.length) {
      onLeave();
      return true;
    }
    for (const option of edited) {
      const result = this.validateOption(option);
      if (isSelectionFailure(result)) {
        this.touchOptions(edited);
        if (option !== this.selectedOption()) {
          this.selectedOption.set(option);
          this.emitState();
        }
        this.surfaceFailure(option, result);
        return false;
      }
    }
    const editedOptionLabels = edited.map((option) => QUEUE_OPTION_LABELS[option]);
    openRipDialog(this.modalService, SECTION_SWITCH_TITLE, sectionSwitchMessage(editedOptionLabels, 'Modify'), MessageIcon.warning, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Discard Changes', value: 'discard', role: 'confirm', type: MessageButtonType.secondary },
      { text: 'Modify', value: 'modify', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((choice) => {
        if (choice === 'discard') {
          this.discardOptions(edited);
          onLeave();
          this.emitState();
        } else if (choice === 'modify') {
          this.busy.set(true);
          this.submitEditedOptions$(group, edited, onLeave)
            .pipe(finalize(() => this.busy.set(false)), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => this.refresh(),
              error: (err: unknown) => {
                this.modifyFailed.emit(group);
                this.toastService.genericToast(TOAST_UNABLE_TO_MODIFY, processingErrorText(err, 'The job queue could not be modified.'), 'error');
              },
            });
        }
      });
    return false;
  }

  /** Unsaved-Changes *Save Changes*: Modify sends every edited option at once. */
  submitPending(): void {
    this.onModify();
  }

  onAdd(gridIndex: number): void {
    const option = this.selectedOption();
    if (this.isReadOnly() || !this.loaded()) {
      return;
    }
    addLookedUpTerms({
      modalService: this.modalService,
      service: this.service,
      cv: this.cv,
      array: this.gridArray(option, gridIndex),
      spec: this.grids()[gridIndex],
      lookupKey: `queue.${option}.${gridIndex}` as LookupKey,
      checks: {
        referenceDate: option === 'Worklists' || option === 'Focus' || option === 'PatientTracking',
        // Legacy CheckSystemIndicator handles grdModIndicatorProfilesToRerun only (L4476), not the schedule grids.
        systemIndicator: option === 'RunTonight' && gridIndex === 1,
        runTonightCaveat: option === 'RunTonight' ? { profile: gridIndex === 1 } : null,
      },
      destroyRef: this.destroyRef,
      queue: this.queue(),
      // User feedback: Indicator-based Rules always runs NOW, never queued — `queueToDraft()` already has
      // no slot for it, so the lookup here shouldn't offer rules to add either.
      emptyLookup: option === 'IndicatorBased',
    });
  }

  onRemove(gridIndex: number, rowIndex: number): void {
    if (this.isReadOnly()) {
      return;
    }
    this.gridArray(this.selectedOption(), gridIndex)?.removeAt(rowIndex);
  }

  /** Unused by the term cell since it moved to `cm-dictionary`'s live search (see `dictionaryFor()`
   * below) — kept, with Process/Delete Entries' own copies, as a pre-fetched-local-data fallback. */
  dictDataFor(gridIndex: number): Observable<DictLookupAndLookupResults> {
    const option = this.selectedOption();
    return this.service.loadTermDictData(`queue.${option}.${gridIndex}` as LookupKey, option === 'IndicatorBased');
  }

  /** What this grid's own `cm-dictionary` term cells search live — the same `LOOKUP_SPECS` entry `+ Add`
   * uses, resolved to the `DictionaryEnum` key `cm-dictionary`'s `[dictionary]` Input needs. */
  dictionaryFor(gridIndex: number): TermDictionaryBinding | null {
    return termDictionaryBindingFor(`queue.${this.selectedOption()}.${gridIndex}` as LookupKey);
  }

  onDetails(spec: TermGridSpec, term: DictRef): void {
    if (spec.details === 'rule') {
      openRuleDetails(this.modalService, term);
    } else if (spec.details === 'indicator') {
      openIndicatorDetails(this.modalService, term);
    }
  }

  /**
   * Footer `Modify`: gate every edited option → Confirm Worklist Rules Modify / Confirm Indicator Modify,
   * naming them (user feedback — mirroring the Process tab's own Confirm dialog) → re-fetch `loadrules` →
   * merge (`toModifyPayload`) → `POST process` (MODIFY). On success the drafts are cleared and the queue
   * is re-read, so the grids show the server's processing order (BR-2). A cancelled confirm sends nothing
   * (CF-008).
   *
   * User feedback: clicking Modify with nothing edited used to no-op silently — now shows an info popup
   * instead, mirroring the Process tab's own empty-grid message.
   */
  onModify(): void {
    if (this.isReadOnly() || this.busy()) {
      return;
    }
    if (!this.hasEdits()) {
      showRipMessage(this.modalService, RIP_CHECK_TITLE, MODIFY_NOTHING_EDITED_MESSAGE, MessageIcon.info).subscribe();
      return;
    }
    const ordered = [this.selectedOption(), ...this.editedOptions().filter((o) => o !== this.selectedOption())].filter((o) =>
      this.editedOptions().includes(o)
    );
    for (const option of ordered) {
      const result = this.validateOption(option);
      if (!result.ok) {
        this.errorsRevealed.set(true);
        if (option !== this.selectedOption()) {
          this.selectOption(option, true);
        }
        this.surfaceFailure(option, result);
        return;
      }
    }
    const group = groupOfOption(this.selectedOption());
    const optionLabels = ordered.map((option) => QUEUE_OPTION_LABELS[option]);
    this.busy.set(true);
    openRipDialog(this.modalService, confirmActionTitle(group, 'Modify'), confirmModifyMessage(optionLabels), MessageIcon.info, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Modify', value: 'modify', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(
        switchMap((choice) => (choice !== 'modify' ? EMPTY : this.submitEditedOptions$(group, ordered))),
        finalize(() => {
          this.busy.set(false);
          this.settled.emit();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => this.refresh(),
        error: (err: unknown) => {
          this.modifyFailed.emit(group);
          this.toastService.genericToast(TOAST_UNABLE_TO_MODIFY, processingErrorText(err, 'The job queue could not be modified.'), 'error');
        },
      });
  }

  /**
   * The shell's Unsaved-Changes modal **Save Changes** (`submitAllTabsDirect()`) — same validate →
   * `POST process` (MODIFY) as `onModify()`, but skips the "Confirm Modify?" dialog: the shell's own
   * modal already asked once (user feedback). `settled` fires on every exit, including the early-return
   * ones, so the shell's sequencer can never stall waiting on a tab with nothing to submit. Discard
   * Changes does **not** call this — see `discardDrafts()`.
   */
  submitDirect(): void {
    if (this.isReadOnly() || this.busy() || !this.hasEdits()) {
      this.settled.emit();
      return;
    }
    const ordered = [this.selectedOption(), ...this.editedOptions().filter((o) => o !== this.selectedOption())].filter((o) =>
      this.editedOptions().includes(o)
    );
    for (const option of ordered) {
      const result = this.validateOption(option);
      if (!result.ok) {
        this.errorsRevealed.set(true);
        if (option !== this.selectedOption()) {
          this.selectOption(option, true);
        }
        this.surfaceFailure(option, result);
        this.settled.emit();
        return;
      }
    }
    const group = groupOfOption(this.selectedOption());
    this.busy.set(true);
    this.submitEditedOptions$(group, ordered, () => {}, true)
      .pipe(
        finalize(() => {
          this.busy.set(false);
          this.settled.emit();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => this.refresh(),
        error: (err: unknown) => {
          this.modifyFailed.emit(group);
          this.toastService.genericToast(TOAST_UNABLE_TO_MODIFY, processingErrorText(err, 'The job queue could not be modified.'), 'error');
        },
      });
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  /** The silent counterpart to `confirmLeaveSection()`: touches every row of every *user-edited and still
   * non-empty* option (no dialog, no focus-stealing), so any real validation error becomes visible — and
   * `hasValidationError()` true — without assuming this is the only dirty tab the shell is dealing with.
   * Used when the shell's Cancel gate found more than one tab affected (`closeShell()`).
   *
   * Deliberately **not** every `QUEUE_OPTION` (unlike Process's analogous sweep, safe there because Process
   * never pre-populates an option the user hasn't touched): `overlayQueue()` fills every option's grids
   * from the live server queue, so an option the user never edited can already hold real, valid rows. A
   * row's `revalidateRow()`/`updateFormValidity()` call bubbles up and fires the option's own array
   * `valueChanges` subscription — `onUserEdit(option)` — so touching that option here would spuriously add
   * it to `editedOptions()` and make it read as dirty forever after, even though the user never changed it
   * (repro: Worklists edited and then fully cleared still read as dirty, because an earlier multi-tab
   * Cancel had already swept every option once). Scoping to `editedOptions().filter(optionHasDrafts)` is
   * exactly `confirmLeaveSection()`'s own gate — this never touches anything that gate wouldn't. */
  revealErrors(): void {
    this.errorsRevealed.set(true);
    for (const option of this.editedOptions().filter((candidate) => this.optionHasDrafts(candidate))) {
      touchAllRows(QUEUE_GRIDS[option].map((_, index) => this.gridArray(option, index)));
    }
  }

  /** Rebuilds every non-edited option from the queue, in server order; edited options keep their drafts. */
  private overlayQueue(queue: SmarTrackProcessing): void {
    for (const option of QUEUE_OPTIONS) {
      if (this.editedOptions().includes(option)) {
        continue;
      }
      const draft = this.service.queueToDraft(queue, option);
      this.setGrids(option, draft.primary, draft.secondary);
    }
    this.revision.update((n) => n + 1);
  }

  private setGrids(option: QueueOption, primary: ReturnType<typeof rowsFromArray>, secondary: ReturnType<typeof rowsFromArray>): void {
    const readOnly = this.readOnlyGroups().includes(groupOfOption(option));
    QUEUE_GRIDS[option].forEach((spec, index) => {
      const key = this.key(option, index);
      const array = buildTermArray(this.cv, spec.kind, index === 0 ? primary : secondary, readOnly);
      this.arraySubscriptions.get(key)?.unsubscribe();
      this.arrays.set(key, array);
      // Programmatic construction emits nothing, so only the user's edits / adds / removes land here.
      this.arraySubscriptions.set(key, array.valueChanges.subscribe(() => this.onUserEdit(option)));
    });
  }

  private onUserEdit(option: QueueOption): void {
    if (!this.editedOptions().includes(option)) {
      this.editedOptions.update((list) => [...list, option]);
    }
    this.revision.update((n) => n + 1);
    this.emitState();
  }

  private validateOption(option: QueueOption): SelectionValidationResult {
    return validateSelection(
      QUEUE_GRIDS[option].map((spec, index) => ({ spec, rows: rowsFromArray(this.gridArray(option, index)) }))
    );
  }

  private surfaceFailure(option: QueueOption, result: SelectionValidationResult): void {
    if (!isSelectionFailure(result)) {
      return;
    }
    touchAllRows(QUEUE_GRIDS[option].map((_, index) => this.gridArray(option, index)));
    surfaceSelectionFailure({
      toastService: this.toastService,
      host: this.host.nativeElement,
      array: this.gridArray(option, result.gridIndex),
      result,
      gridTestId: `rip-queue-grid-${result.gridIndex}`,
    });
  }

  /** `editedOptions()` is sticky — once a user edit lands on an option it stays listed until Discard or a
   * successful Modify, even after `onRemove()` has cleared every row back to zero (CF: screenshot repro —
   * "Worklists" with an empty grid still raised the "Unsaved Changes" dialog). This is the current-row-
   * count check that keeps `confirmLeaveSection()` (and the shell's `dirtyTabIds()`, which reads
   * `draftsByOption` built from this same source) from treating an emptied option as still holding
   * something to lose. */
  private optionHasDrafts(option: QueueOption): boolean {
    return QUEUE_GRIDS[option].some((_, index) => (this.gridArray(option, index)?.length ?? 0) > 0);
  }

  /** D-63 helper: touches every row of every given option's grids, so every blank mandatory (or
   * otherwise invalid) cell across the whole set shows its own inline error at once. */
  private touchOptions(options: QueueOption[]): void {
    for (const option of options) {
      touchAllRows(QUEUE_GRIDS[option].map((_, index) => this.gridArray(option, index)));
    }
  }

  /** D-63's Discard changes: reverts every given (edited) option back to the last-fetched queue — the
   * same `queueToDraft`/`setGrids` rebuild `overlayQueue()` already runs for every option that was never
   * edited — and drops them from `editedOptions`. */
  private discardOptions(options: QueueOption[]): void {
    const queue = this.queue();
    for (const option of options) {
      const draft = queue ? this.service.queueToDraft(queue, option) : { primary: [], secondary: [] };
      this.setGrids(option, draft.primary, draft.secondary);
    }
    this.editedOptions.update((list) => list.filter((option) => !options.includes(option)));
    this.revision.update((n) => n + 1);
    this.emitState();
  }

  /**
   * The shell's Unsaved-Changes modal **Discard Changes** (`discardAllTabsDirect()`) — reverts every
   * currently edited option back to the last-fetched queue, with **no** API call (user feedback: Discard
   * must not call any API, reversing an earlier instruction that it should). Snapshots `editedOptions()`
   * first since `discardOptions()` mutates that same list while iterating.
   */
  discardDrafts(): void {
    this.discardOptions([...this.editedOptions()]);
  }

  /**
   * The shared `POST process` (Modify) tail for `onModify()` and `confirmLeaveSection()`'s own Modify
   * branch above: re-fetch-and-merge (`toModifyPayload` — every option in `edited` is already validated
   * by the caller), toast, drop `edited` from `editedOptions`, run `afterDrop` (default: nothing further),
   * then emit state and the success output. Ordering matters — `afterDrop` must run before `emitState()`
   * so a landing-option change (D-63's Modify) is reflected in the state that goes out.
   * `suppressResultDialog` (default `false`) skips the server-message info popup — set by
   * `submitDirect()`, since the shell is about to close the pill right after (user feedback: a result
   * popup shouldn't block/survive a close already in progress); the success toast still shows.
   */
  private submitEditedOptions$(
    group: RipGroup,
    edited: QueueOption[],
    afterDrop: () => void = () => {},
    suppressResultDialog: boolean = false
  ) {
    const state = this.buildState();
    state.editedOptions = edited;
    return this.service.loadQueue().pipe(
      switchMap((fresh) => this.service.process(this.service.toModifyPayload(fresh, state))),
      tap((message) => {
        this.toastService.genericToast(TOAST_QUEUE_MODIFIED_HEADER, TOAST_QUEUE_MODIFIED_MESSAGE, 'success');
        this.editedOptions.update((list) => list.filter((option) => !edited.includes(option)));
        afterDrop();
        this.emitState();
        this.modifySucceeded.emit(group);
        if (!suppressResultDialog && message?.trim()) {
          showRipMessage(this.modalService, QUEUE_OPTION_LABELS[this.selectedOption()], message, MessageIcon.info).subscribe();
        }
      })
    );
  }

  private buildState(): JobQueueState {
    const state = emptyJobQueueState(this.selectedOption());
    state.editedOptions = [...this.editedOptions()];
    for (const option of state.editedOptions) {
      state.draftsByOption[option] = {
        primary: rowsFromArray(this.gridArray(option, 0)),
        secondary: rowsFromArray(this.gridArray(option, 1)),
      };
    }
    state.errorsRevealed = this.errorsRevealed();
    return state;
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }

  private key(option: QueueOption, index: number): string {
    return `${option}.${index}`;
  }
}
