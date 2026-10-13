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
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { EMPTY, merge } from 'rxjs';
import { finalize, switchMap, tap } from 'rxjs/operators';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SmarTrackProcessRequest } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { LookupKey, RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  coerceProcessState,
  DEFAULT_RUN_MODES,
  DictRef,
  emptyProcessState,
  groupOfOption,
  PROCESS_OPTIONS,
  ProcessOption,
  ProcessState,
  RipGroup,
  RunMode,
  WORKLIST_OPTIONS,
  WorklistOption,
} from '../../models/rule-indicator-processing-tab';
import {
  buildRailGroups,
  confirmActionTitle,
  confirmProcessMessage,
  PROCESS_GRIDS,
  PROCESS_OPTION_LABELS,
  RIP_INDICATOR_BASED_TOOLTIP,
  RIP_NOTE_FOCUS_PAIRING,
  RIP_NOTE_FOCUS_STUDY_RULES,
  SECTION_SWITCH_TITLE,
  sectionSwitchMessage,
  TermGridSpec,
  TOAST_PROCESS_SUBMITTED_HEADER,
  TOAST_PROCESS_SUBMITTED_MESSAGE,
  TOAST_UNABLE_TO_PROCESS,
} from '../../models/rule-indicator-processing.constants';
import {
  isSelectionFailure,
  SelectionFailure,
  SelectionValidationResult,
  validateSelection,
} from '../../models/rule-indicator-processing.validation';
import { RipNoteComponent } from '../../shared/note/note.component';
import { RipOptionRailComponent } from '../../shared/option-rail/option-rail.component';
import { openIndicatorDetails, openRipDialog, openRuleDetails, showRipMessage } from '../../shared/rip-dialogs';
import { RipTermGridComponent } from '../../shared/term-grid/term-grid.component';
import { buildTermArray, rowsFromArray, TermRowArray } from '../../shared/term-grid/term-row-form';
import { processingErrorText } from '../../shared/term-lookup';
import { addLookedUpTerms, surfaceSelectionFailure, touchAllRows } from '../tab-actions';

/**
 * Tab 1 — **Process** (legacy `tpProcess`, `IndicatorProc.vb:241-242`; handler `btnProcess_Click` L4887-4995).
 *
 * Tab ↔ shell contract (D-60, the PDM contract modernised): `restoredState` is applied **once** in
 * `ngOnInit` and followed by exactly one `stateChange`; every later edit emits `stateChange`; `ngOnDestroy`
 * emits nothing. The tab restores from its state alone, so it is correct whether `sympl-tabs` keeps it
 * mounted or not.
 *
 * Drafts are retained per option (T0.12); a same-section rail switch still carries them across silently.
 * Read-only is per group (T0.14): an option whose group is view-only shows its grids disabled with no
 * Add / Remove / Process.
 *
 * Process submits every option of the active section at once (user feedback — D-15's original single-
 * option scope silently dropped rows added to a sibling option, e.g. Worklists *and* Focus Entries both
 * filled in, then Process clicked while on Worklists left Focus unsent), the same `toSectionProcessPayload`
 * machinery D-63's cross-section Process already used — see `onProcess()`.
 *
 * Crossing from WORKLIST RULES to INDICATORS (or back) is different (D-63, user feedback): if the section
 * being left holds any draft rows anywhere in it, `selectOption()` asks Cancel / Discard changes / Process
 * instead of carrying them across. That same gate — `confirmLeaveSection()`, public — is also what the
 * shell calls for the page's footer Cancel and for switching to a different top-level tab while this one
 * holds drafts (user feedback: those two paths used to carry drafts across, or close/switch silently,
 * instead of asking).
 */
@Component({
  selector: 'cm-rip-process-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule, TooltipModule, RipOptionRailComponent, RipTermGridComponent, RipNoteComponent, PopoverModule],
  templateUrl: './process-tab.component.html',
  styleUrls: ['../rip-tab.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ProcessTabComponent implements OnInit {
  readonly restoredState = input<ProcessState | null>(null);
  /** The option the launch code opens on (D-26). */
  readonly launchOption = input<ProcessOption>('Worklists');
  readonly visibleGroups = input<RipGroup[]>([]);
  readonly readOnlyGroups = input<RipGroup[]>([]);

  readonly stateChange = output<ProcessState>();
  readonly processSucceeded = output<void>();
  readonly cancelled = output<void>();

  private readonly cv = inject(CMValidators);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly optionLabels = PROCESS_OPTION_LABELS;
  readonly focusStudyNote = RIP_NOTE_FOCUS_STUDY_RULES;
  readonly focusPairingNote = RIP_NOTE_FOCUS_PAIRING;
  readonly indicatorBasedTooltip = RIP_INDICATOR_BASED_TOOLTIP;
  readonly footerLabels = { cancel: 'Cancel', save: 'Save', saveClose: 'Process', close: 'Close' };

  readonly selectedOption = signal<ProcessOption>('Worklists');
  readonly runModes = signal<Record<ProcessOption, RunMode>>({ ...DEFAULT_RUN_MODES });
  readonly busy = signal(false);
  /** Bumped whenever a grid array changes, so row-count computeds re-evaluate under OnPush. */
  private readonly revision = signal(0);

  /** One `FormArray` per option × grid, created once with the restored rows (CF-016). */
  private readonly arrays = new Map<string, TermRowArray>();

  readonly railGroups = computed(() =>
    buildRailGroups<ProcessOption>(PROCESS_OPTIONS, PROCESS_OPTION_LABELS, (o) => groupOfOption(o), this.visibleGroups())
  );
  readonly grids = computed<TermGridSpec[]>(() => PROCESS_GRIDS[this.selectedOption()]);
  readonly isReadOnly = computed(() => this.readOnlyGroups().includes(groupOfOption(this.selectedOption())));
  readonly isIndicatorBased = computed(() => this.selectedOption() === 'IndicatorBased');
  readonly runMode = computed<RunMode>(() => (this.isIndicatorBased() ? 'NOW' : this.runModes()[this.selectedOption()]));
  readonly hasRows = computed(() => {
    this.revision();
    return this.grids().some((_, index) => (this.gridArray(this.selectedOption(), index)?.length ?? 0) > 0);
  });

  ngOnInit(): void {
    const restored = this.restoredState();
    const state = restored ? coerceProcessState(restored, this.launchOption()) : emptyProcessState(this.launchOption());
    // A restored or launch option the user cannot see falls back to the first visible one.
    const visibleOptions = this.railGroups().flatMap((g) => g.options.map((o) => o.id));
    if (visibleOptions.length && !visibleOptions.includes(state.selectedOption)) {
      state.selectedOption = visibleOptions[0];
    }
    this.selectedOption.set(state.selectedOption);
    this.runModes.set({ ...state.runModeByOption });

    for (const option of PROCESS_OPTIONS) {
      const readOnly = this.readOnlyGroups().includes(groupOfOption(option));
      PROCESS_GRIDS[option].forEach((spec, index) => {
        const rows =
          option === 'IndicatorSummaries'
            ? index === 0
              ? state.indicatorRows
              : state.profileRows
            : state.rowsByOption[option as WorklistOption];
        this.arrays.set(this.key(option, index), buildTermArray(this.cv, spec.kind, rows, readOnly));
      });
    }

    merge(...[...this.arrays.values()].map((array) => array.valueChanges))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.revision.update((n) => n + 1);
        this.emitState();
      });

    this.emitState();
  }

  /** The array behind one grid of one option. */
  gridArray(option: ProcessOption, index: number): TermRowArray {
    return this.arrays.get(this.key(option, index));
  }

  /**
   * Rail selection. The legacy `BeforeSelectionChanged` gate (L5006-5059, T12) runs first: an incomplete
   * row on the option being left blocks the switch. Drafts are kept either way within one section
   * (T0.12, no discard prompt) — crossing a section boundary (WORKLIST RULES ↔ INDICATORS) is gated
   * separately by `confirmLeaveSection()` (D-63), which this defers to instead when the groups differ.
   */
  selectOption(option: ProcessOption, skipGate = false): boolean {
    if (option === this.selectedOption()) {
      return true;
    }
    if (!skipGate && !this.isReadOnly()) {
      const currentGroup = groupOfOption(this.selectedOption());
      if (currentGroup !== groupOfOption(option)) {
        return this.confirmLeaveSection(() => {
          this.selectedOption.set(option);
          this.emitState();
        });
      }
      const result = this.validateOption(this.selectedOption());
      if (!result.ok) {
        this.surfaceFailure(this.selectedOption(), result);
        return false;
      }
    }
    this.selectedOption.set(option);
    this.emitState();
    return true;
  }

  /** Sibling-code switch from the shell (STP ↔ STPW): lands on the code's option without the gate. */
  focusOption(option: ProcessOption): void {
    this.selectOption(option, true);
  }

  /**
   * D-63, generalized (user feedback): every path that leaves the active section with draft rows still in
   * it — the cross-section rail click, the page footer's Cancel, and switching to a different top-level
   * tab — shows the identical Cancel / Discard Changes / Process dialog naming the options that hold rows,
   * instead of each path inventing (or skipping) its own prompt. Synchronous and silent when the section
   * is clean (`onLeave` runs immediately, `true` returned); otherwise every option of the section is
   * validated first (not just the one on screen, since Process would need to send all of them) — a
   * failure jumps to and surfaces the first bad option, and `onLeave` never runs. Only once every option
   * is clean does the dialog appear: Cancel leaves everything untouched; Discard Changes clears the whole
   * section then runs `onLeave`; Process sends every non-empty option in one call and runs `onLeave` only
   * on success. `false` is returned whenever the gate didn't let the caller's action through synchronously
   * (blocked by an invalid row, or still waiting on the dialog) — the caller must not also proceed itself.
   */
  confirmLeaveSection(onLeave: () => void): boolean {
    const group = groupOfOption(this.selectedOption());
    if (!this.sectionHasDrafts(group)) {
      onLeave();
      return true;
    }
    const failure = this.validateSection(group);
    if (failure) {
      this.touchSection(group);
      if (failure.option !== this.selectedOption()) {
        this.selectedOption.set(failure.option);
        this.emitState();
      }
      this.surfaceFailure(failure.option, failure.result);
      return false;
    }
    const draftOptionLabels = this.sectionOptionsWithDrafts(group).map((option) => PROCESS_OPTION_LABELS[option]);
    openRipDialog(this.modalService, SECTION_SWITCH_TITLE, sectionSwitchMessage(draftOptionLabels, 'Process'), MessageIcon.warning, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Discard Changes', value: 'discard', role: 'confirm', type: MessageButtonType.secondary },
      { text: 'Process', value: 'process', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((choice) => {
        if (choice === 'discard') {
          this.discardSection(group);
          onLeave();
          this.emitState();
        } else if (choice === 'process') {
          const payload = this.service.toSectionProcessPayload(this.buildState(), group);
          this.busy.set(true);
          this.submitSection$(group, payload, onLeave)
            .pipe(finalize(() => this.busy.set(false)), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              error: (err: unknown) =>
                this.toastService.genericToast(
                  TOAST_UNABLE_TO_PROCESS,
                  processingErrorText(err, 'The process request could not be submitted.'),
                  'error'
                ),
            });
        }
      });
    return false;
  }

  /** Whether any option holds draft rows (the shell's dirty union reads the emitted state instead). */
  hasDrafts(): boolean {
    return [...this.arrays.values()].some((array) => array.length > 0);
  }

  /**
   * The Unsaved-Changes modal's *Save Changes*: submit the draft the page is dirty for. When the selected
   * option is empty, the first option with drafts is selected first; the usual gate + confirm then run.
   */
  submitPending(): void {
    if (!this.hasRows()) {
      const withRows = PROCESS_OPTIONS.find((option) =>
        PROCESS_GRIDS[option].some((_, index) => (this.gridArray(option, index)?.length ?? 0) > 0)
      );
      if (!withRows || !this.selectOption(withRows, true)) {
        return;
      }
    }
    this.onProcess();
  }

  onRunModeChange(mode: RunMode): void {
    if (this.isReadOnly() || this.isIndicatorBased()) {
      return;
    }
    this.runModes.update((modes) => ({ ...modes, [this.selectedOption()]: mode }));
    this.emitState();
  }

  onAdd(gridIndex: number): void {
    const option = this.selectedOption();
    if (this.isReadOnly()) {
      return;
    }
    const spec = this.grids()[gridIndex];
    addLookedUpTerms({
      modalService: this.modalService,
      service: this.service,
      cv: this.cv,
      array: this.gridArray(option, gridIndex),
      spec,
      lookupKey: `process.${option}.${gridIndex}` as LookupKey,
      checks: {
        // Legacy ReferenceDatePresent (L4450-4474) on the worklist / focus / patient-tracking grids. Not on
        // Indicator-based rules: their range selects indicator data, not a reference date (BR-1).
        referenceDate: option === 'Worklists' || option === 'Focus' || option === 'PatientTracking',
        systemIndicator: option === 'IndicatorSummaries' && gridIndex === 1,
        runTonightCaveat: option === 'IndicatorSummaries' ? { profile: gridIndex === 1 } : null,
      },
      destroyRef: this.destroyRef,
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
   * Footer `Process`: legacy all-rows gate (T0.10), extended to every option of the active section (not
   * just the on-screen one, user feedback) → Confirm Process, naming every option that holds rows → `POST
   * process` with the whole section's lists (`toSectionProcessPayload`, the same builder D-63's
   * cross-section Process already uses). A cancelled confirm returns `EMPTY` (CF-008). Nothing is sent
   * while any row in the section fails — the first bad option is surfaced, same as the cross-section gate.
   */
  onProcess(): void {
    if (this.isReadOnly() || this.busy()) {
      return;
    }
    const group = groupOfOption(this.selectedOption());
    const sectionOptions = this.sectionOptionsWithDrafts(group);
    if (!sectionOptions.length) {
      return;
    }
    const failure = this.validateSection(group);
    if (failure) {
      this.touchSection(group);
      if (failure.option !== this.selectedOption()) {
        this.selectedOption.set(failure.option);
        this.emitState();
      }
      this.surfaceFailure(failure.option, failure.result);
      return;
    }
    const payload = this.service.toSectionProcessPayload(this.buildState(), group);
    const optionLabels = sectionOptions.map((option) => PROCESS_OPTION_LABELS[option]);
    this.busy.set(true);
    openRipDialog(this.modalService, confirmActionTitle(group, 'Process'), confirmProcessMessage(optionLabels), MessageIcon.info, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Process', value: 'process', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(
        switchMap((choice) => (choice !== 'process' ? EMPTY : this.submitSection$(group, payload))),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) =>
          this.toastService.genericToast(TOAST_UNABLE_TO_PROCESS, processingErrorText(err, 'The process request could not be submitted.'), 'error'),
      });
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  private validateOption(option: ProcessOption): SelectionValidationResult {
    return validateSelection(
      PROCESS_GRIDS[option].map((spec, index) => ({ spec, rows: rowsFromArray(this.gridArray(option, index)) }))
    );
  }

  private surfaceFailure(option: ProcessOption, result: SelectionValidationResult): void {
    if (!isSelectionFailure(result)) {
      return;
    }
    touchAllRows(PROCESS_GRIDS[option].map((_, index) => this.gridArray(option, index)));
    surfaceSelectionFailure({
      modalService: this.modalService,
      host: this.host.nativeElement,
      array: this.gridArray(option, result.gridIndex),
      result,
      gridTestId: `rip-process-grid-${result.gridIndex}`,
    });
  }

  /** D-63 helpers: every option of a WORKLIST RULES / INDICATORS section, below. */
  private sectionOptions(group: RipGroup): ProcessOption[] {
    return PROCESS_OPTIONS.filter((option) => groupOfOption(option) === group);
  }

  private sectionHasDrafts(group: RipGroup): boolean {
    return this.sectionOptionsWithDrafts(group).length > 0;
  }

  /** The section's options that actually hold draft rows (user feedback — the Unsaved Changes dialog names
   * these, not the group as a whole). */
  private sectionOptionsWithDrafts(group: RipGroup): ProcessOption[] {
    return this.sectionOptions(group).filter((option) =>
      PROCESS_GRIDS[option].some((_, index) => (this.gridArray(option, index)?.length ?? 0) > 0)
    );
  }

  /** The first invalid option of the section, in rail order — or `null` when every option is clean. */
  private validateSection(group: RipGroup): { option: ProcessOption; result: SelectionFailure } | null {
    for (const option of this.sectionOptions(group)) {
      const result = this.validateOption(option);
      if (isSelectionFailure(result)) {
        return { option, result };
      }
    }
    return null;
  }

  private touchSection(group: RipGroup): void {
    for (const option of this.sectionOptions(group)) {
      touchAllRows(PROCESS_GRIDS[option].map((_, index) => this.gridArray(option, index)));
    }
  }

  private discardSection(group: RipGroup): void {
    for (const option of this.sectionOptions(group)) {
      PROCESS_GRIDS[option].forEach((_, index) => this.gridArray(option, index)?.clear());
    }
  }

  /**
   * The shared `POST process` tail for a whole section (`onProcess()` and `confirmLeaveSection()`'s own
   * Process branch above): send, toast, clear every option of `group`, run `afterDiscard` (default:
   * nothing further), then emit state and the success output. Ordering matters — `afterDiscard` must run
   * before `emitState()` so a landing-option change (D-63's Process) is reflected in the state that goes
   * out.
   */
  private submitSection$(group: RipGroup, payload: SmarTrackProcessRequest, afterDiscard: () => void = () => {}) {
    return this.service.process(payload).pipe(
      tap((message) => {
        this.toastService.genericToast(TOAST_PROCESS_SUBMITTED_HEADER, TOAST_PROCESS_SUBMITTED_MESSAGE, 'success');
        this.discardSection(group);
        afterDiscard();
        this.emitState();
        this.processSucceeded.emit();
        if (message?.trim()) {
          showRipMessage(this.modalService, confirmActionTitle(group, 'Process'), message, MessageIcon.info).subscribe();
        }
      })
    );
  }

  private buildState(): ProcessState {
    const state = emptyProcessState(this.selectedOption());
    state.runModeByOption = { ...this.runModes(), IndicatorBased: 'NOW' };
    for (const option of WORKLIST_OPTIONS) {
      state.rowsByOption[option] = rowsFromArray(this.gridArray(option, 0));
    }
    state.indicatorRows = rowsFromArray(this.gridArray('IndicatorSummaries', 0));
    state.profileRows = rowsFromArray(this.gridArray('IndicatorSummaries', 1));
    return state;
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }

  private key(option: ProcessOption, index: number): string {
    return `${option}.${index}`;
  }
}
