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
import { EMPTY, of, Subject, Subscription } from 'rxjs';
import { catchError, finalize, switchMap, tap } from 'rxjs/operators';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SmarTrackProcessing } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { LookupKey, RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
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
import { buildTermArray, rowsFromArray, TermRowArray } from '../../shared/term-grid/term-row-form';
import { processingErrorText } from '../../shared/term-lookup';
import { addLookedUpTerms, surfaceSelectionFailure, touchAllRows } from '../tab-actions';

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
  readonly modifySucceeded = output<void>();
  /** A queue read landed — the shell clears its stale flag. */
  readonly queueLoaded = output<void>();
  readonly cancelled = output<void>();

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

  selectOption(option: QueueOption, skipGate = false): boolean {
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
    return true;
  }

  focusOption(option: QueueOption): void {
    this.selectOption(option, true);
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
    const edited = this.editedOptions().filter((option) => groupOfOption(option) === group);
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
          this.submitEditedOptions$(edited, onLeave)
            .pipe(finalize(() => this.busy.set(false)), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => this.refresh(),
              error: (err: unknown) =>
                this.toastService.genericToast(TOAST_UNABLE_TO_MODIFY, processingErrorText(err, 'The job queue could not be modified.'), 'error'),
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
    });
  }

  onRemove(gridIndex: number, rowIndex: number): void {
    if (this.isReadOnly()) {
      return;
    }
    this.gridArray(this.selectedOption(), gridIndex)?.removeAt(rowIndex);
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
   */
  onModify(): void {
    if (this.isReadOnly() || this.busy() || !this.hasEdits()) {
      return;
    }
    const ordered = [this.selectedOption(), ...this.editedOptions().filter((o) => o !== this.selectedOption())].filter((o) =>
      this.editedOptions().includes(o)
    );
    for (const option of ordered) {
      const result = this.validateOption(option);
      if (!result.ok) {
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
        switchMap((choice) => (choice !== 'modify' ? EMPTY : this.submitEditedOptions$(ordered))),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => this.refresh(),
        error: (err: unknown) =>
          this.toastService.genericToast(TOAST_UNABLE_TO_MODIFY, processingErrorText(err, 'The job queue could not be modified.'), 'error'),
      });
  }

  onCancel(): void {
    this.cancelled.emit();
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
      modalService: this.modalService,
      host: this.host.nativeElement,
      array: this.gridArray(option, result.gridIndex),
      result,
      gridTestId: `rip-queue-grid-${result.gridIndex}`,
    });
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
   * The shared `POST process` (Modify) tail for `onModify()` and `confirmLeaveSection()`'s own Modify
   * branch above: re-fetch-and-merge (`toModifyPayload` — every option in `edited` is already validated
   * by the caller), toast, drop `edited` from `editedOptions`, run `afterDrop` (default: nothing further),
   * then emit state and the success output. Ordering matters — `afterDrop` must run before `emitState()`
   * so a landing-option change (D-63's Modify) is reflected in the state that goes out.
   */
  private submitEditedOptions$(edited: QueueOption[], afterDrop: () => void = () => {}) {
    const state = this.buildState();
    state.editedOptions = edited;
    return this.service.loadQueue().pipe(
      switchMap((fresh) => this.service.process(this.service.toModifyPayload(fresh, state))),
      tap((message) => {
        this.toastService.genericToast(TOAST_QUEUE_MODIFIED_HEADER, TOAST_QUEUE_MODIFIED_MESSAGE, 'success');
        this.editedOptions.update((list) => list.filter((option) => !edited.includes(option)));
        afterDrop();
        this.emitState();
        this.modifySucceeded.emit();
        if (message?.trim()) {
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
    return state;
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }

  private key(option: QueueOption, index: number): string {
    return `${option}.${index}`;
  }
}
