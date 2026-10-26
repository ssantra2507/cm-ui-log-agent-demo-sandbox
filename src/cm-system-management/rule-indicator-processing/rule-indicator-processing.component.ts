import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { AccessLog, AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DEFAULT_FORM_FOOTER_LABELS, FormFooterComponent, FormFooterLabels, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import {
  coerceDeleteState,
  coerceJobQueueState,
  coerceProcessState,
  coerceStartState,
  DeleteState,
  groupOfOption,
  JobQueueState,
  ProcessOption,
  ProcessState,
  QueueOption,
  RipGroup,
  RULE_INDICATOR_PROCESSING_TABS,
  RuleIndicatorProcessingEntity,
  RuleIndicatorProcessingStorageEntity,
  RuleIndicatorProcessingTabDescriptor,
  RuleIndicatorProcessingTabId,
  StartState,
} from './models/rule-indicator-processing-tab';
import {
  launchProcessOption,
  launchQueueOption,
  RIP_HELP_KEYS,
  RIP_PAGE_TITLE,
  unsavedChangesMessage,
} from './models/rule-indicator-processing.constants';
import { openRipDialog } from './shared/rip-dialogs';
import { RipNoteComponent } from './shared/note/note.component';
import { DeleteEntriesTabComponent } from './tabs/delete-entries/delete-entries-tab.component';
import { JobQueueTabComponent } from './tabs/job-queue/job-queue-tab.component';
import { ProcessTabComponent } from './tabs/process/process-tab.component';
import { StartDailyWeeklyTabComponent } from './tabs/start-daily-weekly/start-daily-weekly-tab.component';

/** Launch code → the code it stands for in the sibling switch (`listenForSiblingTabSwitch`). */
type LaunchCode = 'STP' | 'STPW';

/**
 * System Management -> **Rule & Indicator Processing** (14.5) — legacy `SmarTrackWorklists/IndicatorProc.vb`,
 * opened as `STP` (Indicator Processing) or `STPW` (Worklist/Rule Processing), merged into one page and one
 * pill (D-1).
 *
 * Modelled on the Patient Data Management shell (user-named reference): a patient-less `ModuleComponent`
 * that does its own pill init instead of `beforeOnInit()`, mirrors each tab's state through `stateChange`,
 * hands it back once as `restoredState`, keeps the page's dirty flag as the union of the tabs, and gates
 * every close (footer Cancel, pill X) through one `closeShell`. Modernised per D-60: signals, `inject()` for
 * everything outside the base constructor, `takeUntilDestroyed()` instead of `subSink`, signal inputs and
 * outputs on the tabs, default view encapsulation.
 *
 * Decisions applied here: no page lock (T0.13 — `cleanupPage` releases nothing but caches); read-only from
 * sub-level security per code with actions hidden (T0.14); one entry Access log on a fresh open, same as
 * legacy (`CreateAccessLog(True, False)`, L3607) — but the exit side is **not** legacy's one generic,
 * single-shot `CreateAccessLog(False, True)` (L4754-4756 / L4822-4824 / L4966-4968): user feedback asked
 * for a distinct audit row **every** time, typed by what actually happened and which section it touched —
 * see the Audit (T13) section below (`logAction()`/`functionCodeOf()`), which has no legacy basis and
 * instead follows the Create/Modify/Access convention `target-repo-standards.md §3` documents for already-
 * migrated forms.
 */

/** The silent, no-dialog counterpart every dirty-able tab exposes — see `revealErrorsFor()`. */
interface ErrorRevealer {
  revealErrors(): void;
}

/** Each dirty-able tab's own validate → submit entry point with **no** confirm dialog
 * (`submitDirect()`), the per-tab step of `submitAllTabsDirect()`'s sequential save — the shell's own
 * Unsaved-Changes modal already asked once, so a second per-tab "Confirm Process?"-style dialog would be
 * redundant (user feedback). Each implementor emits `settled` on every exit, submitted or not, so the
 * sequencer can never stall — see each tab's own `settled` output. */
interface SequentialSaver {
  submitDirect(): void;
}

/** Each dirty-able tab's own synchronous, no-API clear (`discardDrafts()`) — the shell's Unsaved-Changes
 * modal's **Discard Changes**. Unlike `SequentialSaver`, nothing here waits on a network call or emits
 * `settled`: `discardAllTabsDirect()` runs every tab's discard in one pass and closes immediately. */
interface Discarder {
  discardDrafts(): void;
}

@Component({
  selector: 'cm-rule-indicator-processing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rule-indicator-processing.component.html',
  styleUrls: ['./rule-indicator-processing.component.scss'],
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    RipNoteComponent,
    ProcessTabComponent,
    JobQueueTabComponent,
    DeleteEntriesTabComponent,
    StartDailyWeeklyTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RuleIndicatorProcessingComponent
  extends ModuleComponent<RuleIndicatorProcessingEntity, RuleIndicatorProcessingStorageEntity>
  implements OnInit, AfterViewInit
{
  readonly title = RIP_PAGE_TITLE;
  readonly TabId = RuleIndicatorProcessingTabId;
  readonly allTabs = RULE_INDICATOR_PROCESSING_TABS;
  readonly noAccessMessage = 'You do not have access to Rule & Indicator Processing.';

  private readonly destroyRef = inject(DestroyRef);
  private readonly ripService = inject(RuleIndicatorProcessingService);
  private readonly location = inject(Location);

  private readonly processTab = viewChild(ProcessTabComponent);
  private readonly jobQueueTab = viewChild(JobQueueTabComponent);
  private readonly deleteTab = viewChild(DeleteEntriesTabComponent);
  private readonly startTab = viewChild(StartDailyWeeklyTabComponent);

  /** Groups the user may see (STPW → WORKLIST RULES, STP → INDICATORS) and those they may only view. */
  readonly visibleGroups = signal<RipGroup[]>([]);
  readonly readOnlyGroups = signal<RipGroup[]>([]);
  readonly accessibleTabs = signal<readonly RuleIndicatorProcessingTabDescriptor[]>([]);
  readonly activeTabId = signal<RuleIndicatorProcessingTabId | null>(null);
  /** Set after a successful Process; Modify Job Queue re-reads the queue on its next activation (BR-11). */
  readonly queueStale = signal(false);

  readonly hasNoAccessibleTab = computed(() => this.accessibleTabs().length === 0);
  readonly deleteReadOnly = computed(() => this.readOnlyGroups().includes('WorklistRules'));
  /** Start/Stop act on the one shared job, so they stay available while any held code has full access. */
  readonly startReadOnly = computed(
    () => this.visibleGroups().length > 0 && this.visibleGroups().every((g) => this.readOnlyGroups().includes(g))
  );

  /** One-shot hand-downs (PDM): read by each tab's `ngOnInit`, never re-bound to the live mirror. */
  restoredProcessState: ProcessState | null = null;
  restoredJobQueueState: JobQueueState | null = null;
  restoredDeleteState: DeleteState | null = null;
  restoredStartState: StartState | null = null;
  launchProcess: ProcessOption = 'Worklists';
  launchQueue: QueueOption = 'Worklists';

  /** The latest state of each tab — what the pill persists and the dirty union reads. */
  private processState: ProcessState | null = null;
  private jobQueueState: JobQueueState | null = null;
  private deleteState: DeleteState | null = null;
  private startState: StartState | null = null;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    toastService: ToastNotificationService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.RuleIndicatorProcessing,
      helpService,
      toastService
    );
    this.formName = this.title;
  }

  // ---------------------------------------------------------------------------
  // ModuleComponent contract
  // ---------------------------------------------------------------------------

  /** No page-level controls: every action is a tab's own (T12 scopes). The base still needs a group. */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({});
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  protected cleanUpForm(): void {
    // Nothing to normalise: each tab builds its own payload.
  }

  /**
   * Abstract contract (`ModuleComponent.saveForm`). `closeShell()`'s own Unsaved-Changes modal now drives
   * both Save Changes and Discard Changes itself via `submitAllTabsDirect()` — the base `cancelForm()`
   * couldn't be reused for this (its Discard branch is hard-coded to close with no API call, but this
   * form's Discard Changes must also submit — user feedback) — so nothing calls this directly today.
   * Kept as a reasonable equivalent (submit every dirty tab, then close) to satisfy the abstract contract.
   */
  public saveForm(): void {
    this.submitAllTabsDirect(this.dirtyTabIds());
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    // A Favorite / mega-menu re-launch with the other code must re-run init (PDM / System Security).
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STP;

    // CF-030: a system screen with no patient header drops whatever patient the previous pill left.
    this.patientService.clearPatient();

    this.theData = this.theData ?? { OID: 0 };
    this.setAccess();
    this.theForm = this.getReactiveForm();

    this.initializePageTracking();

    // Session ^TPO prep for the four rule dictionaries (legacy L3562), and the weekly months site parameter.
    this.ripService.lookupSet().subscribe();
    this.ripService.loadMonthsToRefreshWeekly().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0);
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTabLabel(),
      Route: this.router.url.split('?')[0].split('#')[0],
      componentKey,
    });

    // Re-assert this pill's selection if a late continuation of another page deselects it (PDM AB#1762452).
    this.openItemsService.notifyPillEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const myPill = this.openItemsService.getItem(this.footerItemIndex);
      if (myPill && !myPill.isHidden && !myPill.selected) {
        this.openItemsService.selectItem(this.footerItemIndex);
      }
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.assignDataFromStorage(stored);
        this.isDirty = this.computeIsDirty();
        this.setFormStatus();
        // The base `ngDoCheck` only ever latches the pill dirty; only this call can clear it.
        this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
      }
    }

    this.updateMyFooter({ componentKey, description: this.activeTabLabel() });

    // CF-035: both sibling-switch delivery paths (live pillTabSwitch, replayed nav-state code), early —
    // before the access log reads the launch code.
    this.listenForSiblingTabSwitch<LaunchCode>(
      { STP: MidasFunctions.STP, STPW: MidasFunctions.STPW },
      (code) => this.focusSiblingCode(code),
      this.destroyRef
    );

    if (!fromStorage) {
      this.logEntryAccess();
    }

    // CF-005: the pill X runs the same gate as the footer Cancel.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeShell(!!event.closeDirtyForm);
      }
    });
  }

  /** Restores the tab the user left, after the base's own `selectTab(0)` (CF-031 after-shape). */
  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    if (this.selectedTab) {
      this.setActiveTab();
    }
  }

  /**
   * No page lock to release (T0.13). The caches go, then the base purges the pill and clears the patient —
   * `super.cleanupPage(0)` so the base's own `removeLock` is never called with an id this page never took.
   */
  override cleanupPage(): void {
    this.ripService.clearCaches();
    super.cleanupPage(0);
  }

  // ---------------------------------------------------------------------------
  // Permissions (T0.14)
  // ---------------------------------------------------------------------------

  /**
   * Per code: a defined sub-level (`>= 0`) grants the code's group; anything other than full access (`0`,
   * the `SubLevelSecurity.Full` numbering) makes that group view-only — actions hidden, Update Status kept.
   */
  private setAccess(): void {
    const level = (code: MidasFunctions): number | undefined => {
      const value = this.authenticationService.getSubLevelSecurityLevelForFunction(code);
      return typeof value === 'number' && value >= 0 ? value : undefined;
    };
    const stp = level(MidasFunctions.STP);
    const stpw = level(MidasFunctions.STPW);
    const visible: RipGroup[] = [];
    const readOnly: RipGroup[] = [];
    if (stpw !== undefined) {
      visible.push('WorklistRules');
      if (stpw > 0) {
        readOnly.push('WorklistRules');
      }
    }
    if (stp !== undefined) {
      visible.push('Indicators');
      if (stp > 0) {
        readOnly.push('Indicators');
      }
    }
    this.visibleGroups.set(visible);
    this.readOnlyGroups.set(readOnly);

    const holds = (code: MidasFunctions): boolean => (code === MidasFunctions.STP ? stp !== undefined : stpw !== undefined);
    this.accessibleTabs.set(this.allTabs.filter((tab) => tab.requiredFunctionCodes.some((code) => holds(code))));

    this.launchProcess = this.visibleProcessOption(launchProcessOption(this.functionCode));
    this.launchQueue = this.visibleQueueOption(launchQueueOption(this.functionCode));

    const first = this.accessibleTabs()[0];
    this.activeTabId.set(first?.id ?? null);
    this.selectedTab = first?.label ?? '';
  }

  private visibleProcessOption(option: ProcessOption): ProcessOption {
    if (this.visibleGroups().includes(groupOfOption(option))) {
      return option;
    }
    return this.visibleGroups().includes('WorklistRules') ? 'Worklists' : 'IndicatorSummaries';
  }

  private visibleQueueOption(option: QueueOption): QueueOption {
    if (this.visibleGroups().includes(groupOfOption(option))) {
      return option;
    }
    return this.visibleGroups().includes('WorklistRules') ? 'Worklists' : 'RunTonight';
  }

  // ---------------------------------------------------------------------------
  // Tabs
  // ---------------------------------------------------------------------------

  isTabRendered(tabId: RuleIndicatorProcessingTabId): boolean {
    return this.accessibleTabs().some((tab) => tab.id === tabId);
  }

  /** Drives each tab's `si-alert-triangle` icon (Member Relations' `isTabValid()` convention,
   * `member-relations.component.html:74`) — true exactly while that tab is currently showing an inline
   * validation error on screen (a required/invalid grid cell, or Start Daily/Weekly's `monthsBack`), not
   * merely because the tab holds unsaved rows. Each tab computes its own `hasValidationError()` off the
   * same touched/dirty gate its grid already renders the error on, so the icon never claims a problem
   * the tab isn't actually showing. */
  hasTabWarning(tabId: RuleIndicatorProcessingTabId): boolean {
    switch (tabId) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processTab()?.hasValidationError() ?? false;
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueTab()?.hasValidationError() ?? false;
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return this.deleteTab()?.hasValidationError() ?? false;
      case RuleIndicatorProcessingTabId.StartDailyWeekly:
        return this.startTab()?.hasValidationError() ?? false;
      default:
        return false;
    }
  }

  isTabActive(tabId: RuleIndicatorProcessingTabId): boolean {
    return this.activeTabId() === tabId;
  }

  tabLabel(tabId: RuleIndicatorProcessingTabId): string {
    return this.allTabs.find((tab) => tab.id === tabId)?.label ?? '';
  }

  private activeTabLabel(): string {
    const id = this.activeTabId();
    return id ? this.tabLabel(id) : '';
  }

  // ---------------------------------------------------------------------------
  // Page-level footer (PDM / System Security's pattern — one `cm-form-footer`, pinned below the page's
  // one scroll container, outside it, so it never scrolls out of view). Each tab still owns its own
  // save/cancel behaviour and read-only rules; this just reads the active one's existing public signals
  // to drive the single shared footer instead of every tab rendering its own, scrollable, copy.
  // ---------------------------------------------------------------------------

  private readonly defaultFooterLabels: FormFooterLabels = DEFAULT_FORM_FOOTER_LABELS;

  readonly footerLabels = computed<FormFooterLabels>(() => {
    switch (this.activeTabId()) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processTab()?.footerLabels ?? this.defaultFooterLabels;
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueTab()?.footerLabels ?? this.defaultFooterLabels;
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return this.deleteTab()?.footerLabels ?? this.defaultFooterLabels;
      case RuleIndicatorProcessingTabId.StartDailyWeekly:
        return this.startTab()?.footerLabels ?? this.defaultFooterLabels;
      default:
        return this.defaultFooterLabels;
    }
  });

  /** Only Start Daily/Weekly shows a plain Save ("Update Status") beside Save & close ("Start Job"). */
  readonly footerShowSave = computed(() => this.activeTabId() === RuleIndicatorProcessingTabId.StartDailyWeekly);

  readonly footerShowSaveClose = computed(() => {
    switch (this.activeTabId()) {
      case RuleIndicatorProcessingTabId.Process:
        return !(this.processTab()?.isReadOnly() ?? true);
      case RuleIndicatorProcessingTabId.JobQueue:
        return !(this.jobQueueTab()?.isReadOnly() ?? true);
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return !this.deleteReadOnly();
      case RuleIndicatorProcessingTabId.StartDailyWeekly:
        return !this.startReadOnly();
      default:
        return false;
    }
  });

  /** User feedback: Process / Modify / Delete / Start Job / Update Status stay clickable regardless of
   * row/edit state or an in-flight request — each tab's own `onProcess()`/`onModify()`/`onDelete()`/
   * `onStartJob()` already no-ops on an empty selection or while `busy()`, so this is UI-only. */
  readonly footerDisabled = computed(() => false);

  /** Delete Entries' Delete is the one destructive primary action on this page (PDM Record Delete). */
  readonly footerDestructive = computed(() => this.activeTabId() === RuleIndicatorProcessingTabId.DeleteEntries);

  /** The footer's one Save/Save & close output (`true` = saveClose, `false` = save), routed to whichever
   * tab is active — the same method each tab's own footer used to call directly. */
  onFooterSave(startClose: boolean | null): void {
    switch (this.activeTabId()) {
      case RuleIndicatorProcessingTabId.Process:
        this.processTab()?.onProcess();
        break;
      case RuleIndicatorProcessingTabId.JobQueue:
        this.jobQueueTab()?.onModify();
        break;
      case RuleIndicatorProcessingTabId.DeleteEntries:
        this.deleteTab()?.onDelete();
        break;
      case RuleIndicatorProcessingTabId.StartDailyWeekly:
        this.startTab()?.onFooterSave(startClose);
        break;
    }
  }

  /**
   * Tab switching never prompts and never gates (T0.12, user feedback reaffirmed — a prior change gated
   * leaving Process / Modify Job Queue here too, but the state should just carry across silently like
   * Delete Entries' always has, not interrupt the switch with the Unsaved Changes popup). The footer
   * Cancel / pill-X close gate (`closeShell()`) is unaffected — that still asks, since closing the page
   * is a different action than moving between its tabs.
   *
   * Every actual click still posts its own Access row (user feedback — distinct from the one Access entry
   * log `logEntryAccess()` posts on first open): `logAction()` runs after `commitTabSelect()` so
   * `activeHelpGroup()` reads the tab just switched *to*.
   */
  override onTabSelect(event): void {
    super.onTabSelect(event);
    const name: string = event?.detail?.name ?? '';
    const tab = this.accessibleTabs().find((candidate) => candidate.label === name);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }
    this.commitTabSelect(tab);
    this.logAction(AccessLogAction.Access, this.functionCodeOf(this.activeHelpGroup()));
  }

  private commitTabSelect(tab: RuleIndicatorProcessingTabDescriptor): void {
    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
  }

  /** Every dirty-able tab's `ErrorRevealer`, or `undefined` for Start Daily/Weekly (never a member of
   * `dirtyTabIds()`) or a not-yet-mounted tab. Used by `closeShell()` to surface real errors before the
   * Unsaved-Changes modal can open. */
  private errorRevealer(id: RuleIndicatorProcessingTabId): ErrorRevealer | undefined {
    switch (id) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processTab();
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueTab();
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return this.deleteTab();
      default:
        return undefined;
    }
  }

  /** Every dirty-able tab's `SequentialSaver` — `saveForm()`'s per-step driver. `undefined` for Start
   * Daily/Weekly (its own Save/Start Job is a separate action, not part of the dirty union) or a
   * not-yet-mounted tab. */
  private sequentialSaver(id: RuleIndicatorProcessingTabId): SequentialSaver | undefined {
    switch (id) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processTab();
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueTab();
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return this.deleteTab();
      default:
        return undefined;
    }
  }

  /** Every dirty-able tab's `Discarder` — `discardAllTabsDirect()`'s per-tab clear. Same availability as
   * `sequentialSaver()`. */
  private discarder(id: RuleIndicatorProcessingTabId): Discarder | undefined {
    switch (id) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processTab();
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueTab();
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return this.deleteTab();
      default:
        return undefined;
    }
  }

  /** Programmatic tab switch: the same path a click takes, via the `#cmAlloyTabs` strip. */
  private focusTab(tabId: RuleIndicatorProcessingTabId): void {
    const tab = this.accessibleTabs().find((candidate) => candidate.id === tabId);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }
    this.commitTabSelect(tab);
    this.setActiveTab();
  }

  /**
   * A launch with the sibling code while this pill is open (CF-035): Process on that code's option (STP →
   * Indicator Summaries, STPW → Worklists), and the pill re-keyed to the code so a later re-launch of the
   * other one is again a sibling switch rather than a second pill. Before the tab exists (the not-mounted
   * replay runs inside `ngOnInit`) the option goes into the one-shot hand-down instead.
   */
  private focusSiblingCode(code: LaunchCode): void {
    const fc = code === 'STP' ? MidasFunctions.STP : MidasFunctions.STPW;
    const option = this.visibleProcessOption(launchProcessOption(fc));
    const processTab = this.processTab();
    if (processTab) {
      processTab.focusOption(option);
    } else {
      this.launchProcess = option;
      if (this.restoredProcessState) {
        this.restoredProcessState = { ...this.restoredProcessState, selectedOption: option };
      }
    }
    this.syncPillToCode(fc);
    if (this.processTab()) {
      this.focusTab(RuleIndicatorProcessingTabId.Process);
    } else {
      this.activeTabId.set(RuleIndicatorProcessingTabId.Process);
      this.selectedTab = this.tabLabel(RuleIndicatorProcessingTabId.Process);
    }
  }

  /** Keeps the pill's key and route on the code last launched (PDM `syncPillToTab`). */
  private syncPillToCode(functionCode: MidasFunctions): void {
    if (!functionCode || functionCode === this.functionCode) {
      return;
    }
    this.functionCode = functionCode;
    this.updateMyFooter({ componentKey: functionCode });
    const tree = this.router?.parseUrl(this.router.url);
    const segments = tree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = functionCode;
    const url = this.router.serializeUrl(tree);
    this.updateMyFooter({ route: url });
    this.location.replaceState(url);
  }

  // ---------------------------------------------------------------------------
  // Tab state (persister-not-owner, PDM)
  // ---------------------------------------------------------------------------

  onProcessStateChange(state: ProcessState): void {
    this.processState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), process: state };
    this.refreshDirty();
  }

  onJobQueueStateChange(state: JobQueueState): void {
    this.jobQueueState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), jobQueue: state };
    this.refreshDirty();
  }

  onDeleteStateChange(state: DeleteState): void {
    this.deleteState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), deleteEntries: state };
    this.refreshDirty();
  }

  /** The Start tab never contributes to dirty — a job choice is not pending work. */
  onStartStateChange(state: StartState): void {
    this.startState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), start: state };
  }

  /** Rail click inside Process — user feedback: the Access audit row now follows the rail selection
   * itself (Worklist Rules vs Indicators), not just the Process/Modify Job Queue tab switch. */
  onProcessOptionSelected(group: RipGroup): void {
    this.logAction(AccessLogAction.Access, this.functionCodeOf(group));
  }

  /** Mirrors `onProcessOptionSelected` for Modify Job Queue's own rail. */
  onJobQueueOptionSelected(group: RipGroup): void {
    this.logAction(AccessLogAction.Access, this.functionCodeOf(group));
  }

  /** User feedback — Create, named by which section (Worklist Rules vs Indicators) was actually processed. */
  onProcessSucceeded(group: RipGroup): void {
    this.queueStale.set(true);
    this.logAction(AccessLogAction.Create, this.functionCodeOf(group));
    this.afterAction();
  }

  /** Mirrors `onProcessSucceeded` on a failed submit (user feedback: audit on API failure too). */
  onProcessFailed(group: RipGroup): void {
    this.logAction(AccessLogAction.Create, this.functionCodeOf(group));
  }

  /** User feedback — Modify, named by which section was actually modified. */
  onModifySucceeded(group: RipGroup): void {
    this.logAction(AccessLogAction.Modify, this.functionCodeOf(group));
    this.afterAction();
  }

  onModifyFailed(group: RipGroup): void {
    this.logAction(AccessLogAction.Modify, this.functionCodeOf(group));
  }

  /** User feedback — Delete Entries logs as Modify, not Delete (it never touches Indicators, hence the
   * fixed STPW). */
  onDeleteSucceeded(): void {
    this.logAction(AccessLogAction.Modify, MidasFunctions.STPW);
    this.afterAction();
  }

  onDeleteFailed(): void {
    this.logAction(AccessLogAction.Modify, MidasFunctions.STPW);
  }

  /** User feedback — Create; Start Job isn't scoped to one section (it runs the whole queue), so this
   * logs under the page's own launch function code rather than a derived one. */
  onJobStarted(): void {
    this.logAction(AccessLogAction.Create, this.functionCode);
    this.afterAction();
  }

  onJobStartFailed(): void {
    this.logAction(AccessLogAction.Create, this.functionCode);
  }

  /** User feedback — CURRENT JOBS row Stop, confirmed: Modify under the page's own launch function code
   * (Start/Stop acts on the whole shared job queue, not one section — same as Start Job). */
  onJobStopped(): void {
    this.logAction(AccessLogAction.Modify, this.functionCode);
    this.afterAction();
  }

  onJobStopFailed(): void {
    this.logAction(AccessLogAction.Modify, this.functionCode);
  }

  onQueueLoaded(): void {
    this.queueStale.set(false);
  }

  /** Each tab has already cleared its own drafts (and re-emitted); this persists the pill and dirty state. */
  private afterAction(): void {
    this.refreshDirty();
    this.saveDataToSessionStorage();
  }

  /**
   * `isDirty` is the union of the tabs' pending work: Process drafts on any option, Modify edits, Delete rows.
   * `setFormStatus()` keeps `theForm` in step for `cancelForm`, and the explicit `setItemIsDirty` is the only
   * way the pill's flag ever goes back to false (the base `ngDoCheck` latches it true).
   */
  private refreshDirty(): void {
    this.isDirty = this.computeIsDirty();
    this.setFormStatus();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  private computeIsDirty(): boolean {
    return this.dirtyTabIds().length > 0;
  }

  private dirtyTabIds(): RuleIndicatorProcessingTabId[] {
    const ids: RuleIndicatorProcessingTabId[] = [];
    const process = this.processState;
    if (
      process &&
      (Object.values(process.rowsByOption ?? {}).some((rows) => (rows?.length ?? 0) > 0) ||
        (process.indicatorRows?.length ?? 0) > 0 ||
        (process.profileRows?.length ?? 0) > 0)
    ) {
      ids.push(RuleIndicatorProcessingTabId.Process);
    }
    // `editedOptions` alone is sticky (JobQueueTabComponent.optionHasDrafts()'s own comment) — an option
    // emptied back to zero via onRemove() stays listed until Discard or a successful Modify. `draftsByOption`
    // is only ever populated for edited options (buildState()), but its row arrays always reflect the
    // option's *current* grid content, so checking those counts (not just the edited list's length) keeps
    // an emptied-out option from reading as dirty here.
    if (
      Object.values(this.jobQueueState?.draftsByOption ?? {}).some(
        (draft) => (draft?.primary?.length ?? 0) > 0 || (draft?.secondary?.length ?? 0) > 0
      )
    ) {
      ids.push(RuleIndicatorProcessingTabId.JobQueue);
    }
    if (this.deleteState && Object.values(this.deleteState.rowsByOption ?? {}).some((rows) => (rows?.length ?? 0) > 0)) {
      ids.push(RuleIndicatorProcessingTabId.DeleteEntries);
    }
    return ids.filter((id) => this.isTabRendered(id));
  }

  // ---------------------------------------------------------------------------
  // Close gate (T6)
  // ---------------------------------------------------------------------------

  onCancel(): void {
    this.closeShell(false);
  }

  /** `submitAllTabsDirect()`'s remaining tabs to submit, in fixed tab order — only ever non-empty
   * mid-sequence. A plain footer-button Save on one tab also fires that tab's `settled` output, but
   * finds this queue empty and is a no-op (see `onTabSettled()`). */
  private sequentialSaveQueue: RuleIndicatorProcessingTabId[] = [];
  /** True while the current sequence should close the pill once the queue drains — set only when
   * `submitAllTabsDirect()` actually had something to submit, so `onTabSettled()`'s own trailing call
   * (after the last tab's submit settles) knows to call `leavePage()` instead of silently stopping. */
  private closingAfterSequentialSave = false;

  /**
   * The one gate every close goes through (footer Cancel, pill X — CF-005 — both route here). Checks for
   * invalid dirty tabs but does NOT reveal inline errors (user feedback — showing errors when clicking
   * Cancel/Close was disruptive). If a dirty tab has validation errors, focus it so the existing visible
   * errors are on screen underneath the dialog about to open (same `hasTabWarning()`/`focusTab()`
   * convention used everywhere else on this page) — but this no longer blocks the dialog itself (user
   * feedback: `focusTab()` is a no-op when the invalid tab is already the active one, so Cancel appeared
   * to do nothing at all whenever that was the tab on screen). No tab dirty just closes immediately
   * (`leavePage` → `cleanupPage`, nothing to ask about). Otherwise this shell's own
   * Unsaved-Changes modal (`openRipDialog`, the same `MessageComponent`/button shape System Security's
   * reference and this page's own `sectionSwitchMessage` dialog both use) always shows, naming every
   * changed tab — invalid or not — with **Cancel / Discard Changes / Save Changes**: **Save Changes**
   * re-uses the same `invalid` check this gate already ran — a still-invalid tab submits nothing and
   * does not close the pill (user feedback: `submitAllTabsDirect()`'s per-tab `submitDirect()` already
   * skips its own POST on a validation failure, but the sequencer used to march on and close the pill
   * regardless once the queue drained — the error was revealed, then the whole page closed anyway); only
   * once every dirty tab is valid does it call `submitAllTabsDirect()` (submits every changed tab's API,
   * no per-tab confirm, then closes). **Discard Changes** calls `discardAllTabsDirect()` (clears every
   * changed tab's drafts, invalid ones included, with **no** API call at all, then closes — user
   * feedback explicitly reversed an earlier instruction that Discard should also submit). **Cancel** (or
   * a dismiss) just closes the dialog, nothing changes. This is why the base `ModuleComponent.cancelForm()`
   * modal isn't reused here even though its button shape matches — this page's own Save/Discard button
   * bodies both diverge from its hard-coded behaviour.
   */
  private closeShell(closeDirtyForm: boolean): void {
    if (closeDirtyForm) {
      this.cancelForm(this.theForm, this.theData, this.accessLog, true);
      return;
    }
    const dirty = this.dirtyTabIds();
    const invalid = dirty.find((id) => this.hasTabWarning(id));
    if (invalid) {
      this.focusTab(invalid);
    }
    if (!dirty.length) {
      this.leavePage(this.theData, this.accessLog);
      return;
    }
    // Same "don't stack a second dialog" guard the base `cancelForm()` applies before its own
    // Unsaved-Changes modal — without it, a second Cancel (footer or pill X) while the first dialog is
    // still open would pop a duplicate on top of it.
    if (this.modalService.getModalsCount() > 0) {
      return;
    }
    openRipDialog(
      this.modalService,
      'Unsaved Changes',
      unsavedChangesMessage(dirty.map((id) => this.tabLabel(id))),
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
        { text: 'Discard Changes', value: 'discard', role: 'confirm', type: MessageButtonType.secondary },
        { text: 'Save Changes', value: 'save', role: 'confirm', type: MessageButtonType.primary },
      ]
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((choice) => {
        if (choice === 'save') {
          // `invalid` was already found (and, if so, focused) above — re-used rather than re-checked, so
          // Save Changes agrees exactly with what was just revealed/focused. A still-invalid tab must not
          // submit anything and must not close the pill (user feedback: `submitAllTabsDirect()` used to
          // march through the whole queue and close unconditionally once it drained, even when an earlier
          // tab's `submitDirect()` had silently skipped its own POST on a validation failure) — the error
          // is already visible on screen; dismissing this dialog (which `openRipDialog` does on every
          // button, including this one) is the only effect.
          if (invalid) {
            return;
          }
          this.submitAllTabsDirect(dirty);
        } else if (choice === 'discard') {
          this.discardAllTabsDirect(dirty);
        }
      });
  }

  /**
   * Walks every tab in `dirty` one at a time — each one's own `submitDirect()` (validate + `POST`, no
   * confirm dialog, the shell's own Unsaved-Changes modal already asked once) — and closes the pill once
   * the whole queue has drained. Driven by both the Unsaved-Changes modal's **Save Changes**
   * (`closeShell()`) and the abstract `saveForm()` contract.
   */
  private submitAllTabsDirect(dirty: RuleIndicatorProcessingTabId[]): void {
    this.sequentialSaveQueue = [...dirty];
    this.closingAfterSequentialSave = this.sequentialSaveQueue.length > 0;
    this.advanceSequentialSave();
  }

  /**
   * The Unsaved-Changes modal's **Discard Changes** — clears every dirty tab's drafts with no API call
   * at all (user feedback: Discard must not call any API, discard everything, and close), then closes
   * the pill immediately. Unlike `submitAllTabsDirect()`, this has nothing to wait on — no network call,
   * no per-tab dialog — so every tab is discarded in one synchronous pass rather than queued.
   */
  private discardAllTabsDirect(dirty: RuleIndicatorProcessingTabId[]): void {
    dirty.forEach((id) => this.discarder(id)?.discardDrafts());
    this.leavePage(this.theData, this.accessLog);
  }

  private advanceSequentialSave(): void {
    const next = this.sequentialSaveQueue.shift();
    if (!next) {
      if (this.closingAfterSequentialSave) {
        this.closingAfterSequentialSave = false;
        this.leavePage(this.theData, this.accessLog);
      }
      return;
    }
    this.focusTab(next);
    this.sequentialSaver(next)?.submitDirect();
  }

  /** Every `SequentialSaver`'s `settled` output routes here (see each tab's template binding). Only
   * advances the queue mid-sequence (including the trailing call that closes the pill once the queue has
   * drained) — a standalone footer-button Save on one tab also fires this, but finds both the queue
   * empty and `closingAfterSequentialSave` false, so it's a no-op. */
  onTabSettled(): void {
    if (this.sequentialSaveQueue.length === 0 && !this.closingAfterSequentialSave) {
      return;
    }
    this.advanceSequentialSave();
  }

  // ---------------------------------------------------------------------------
  // Audit (T13)
  // ---------------------------------------------------------------------------

  /** Entry log once per fresh open (legacy `CreateAccessLog(True, False)`, L3607). */
  private logEntryAccess(): void {
    const log = this.buildAccessLog(AccessLogAction.Access, undefined, this.functionCode);
    log.EntryLog = true;
    log.OID = 0;
    this.postAccessLog(log, true);
  }

  /**
   * User feedback (no legacy basis — see `target-repo-standards.md §3`'s audit matrix for the convention
   * this follows instead; the exact mechanics mirror `IndicatorProfileDefinitionComponent.logDelete()`,
   * the reference implementation): every Process / Modify / Delete / Start Job — success **or** failure —
   * gets its own brand-new, self-contained entry+exit pair. The entry call (`Access`, `OID` 0) opens a
   * fresh row and returns *that pair's own* id; the exit call (`OID` = the id just returned) closes that
   * same row as the real action, with `DataSaved` following from it. Correlating to the page's own
   * `AccessLogID` (the one entry log `logEntryAccess()` posts on open) was the bug — every action ended up
   * updating *that* row instead of creating its own, so later actions overwrote earlier ones. A plain
   * `Access` (tab click) is the entry call alone — nothing to close. Each row still names which section
   * (Worklist Rules → STPW, Indicators → STP) the action actually touched.
   */
  private logAction(action: AccessLogAction, functionCode: MidasFunctions): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    this.accesslogService.addAuditLog(this.buildAccessLog(AccessLogAction.Access, 0, functionCode)).subscribe({
      next: (pairLogID: number) => {
        if (action === AccessLogAction.Access) {
          return;
        }
        this.accesslogService.addAuditLog(this.buildAccessLog(action, pairLogID, functionCode)).subscribe({
          error: (err) => console.error('Error adding audit log', err),
        });
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /** Worklist Rules → STPW, Indicators → STP — the mirror of `activeHelpGroup()`'s own reverse mapping. */
  private functionCodeOf(group: RipGroup): MidasFunctions {
    return group === 'Indicators' ? MidasFunctions.STP : MidasFunctions.STPW;
  }

  private buildAccessLog(action: AccessLogAction, oid: number | undefined, functionCode: MidasFunctions): AccessLog {
    const log = this.accesslogService.setAccessLogAction(action, oid, GetDefaultAccessLog());
    log.FunctionCode = functionCode;
    log.GenericID = functionCode;
    log.EncounterOID = 0;
    log.PatientOID = 0;
    log.EmployeeOID = 0;
    log.IncorrectPatientOID = 0;
    log.NonPatientName = null;
    return log;
  }

  private postAccessLog(log: AccessLog, isEntry: boolean): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn) || log.Action === null) {
      return;
    }
    this.accesslogService.addAuditLog(log).subscribe({
      next: (response) => {
        if (isEntry && !this.AccessLogID) {
          this.AccessLogID = response;
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected getDataToStore(): RuleIndicatorProcessingStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: {
        OID: 0,
        process: this.processState ?? this.restoredProcessState ?? undefined,
        jobQueue: this.jobQueueState ?? this.restoredJobQueueState ?? undefined,
        deleteEntries: this.deleteState ?? this.restoredDeleteState ?? undefined,
        start: this.startState ?? this.restoredStartState ?? undefined,
      },
      activeTabId: this.activeTabId() ?? RuleIndicatorProcessingTabId.Process,
      selectedTab: this.selectedTab,
      accessLogID: this.AccessLogID,
      isDirty: this.isDirty,
    };
  }

  /**
   * Session storage is client-writable: every tab state is coerced, and the active tab is accepted only when
   * this user can see it (an STP-only user restoring a stored Delete Entries lands on Process).
   */
  protected assignDataFromStorage(stored: RuleIndicatorProcessingStorageEntity): void {
    if (!stored) {
      return;
    }
    const data = stored.theData ?? { OID: 0 };
    this.restoredProcessState = data.process ? coerceProcessState(data.process, this.launchProcess) : null;
    this.restoredJobQueueState = data.jobQueue ? coerceJobQueueState(data.jobQueue, this.launchQueue) : null;
    this.restoredDeleteState = data.deleteEntries ? coerceDeleteState(data.deleteEntries) : null;
    this.restoredStartState = data.start ? coerceStartState(data.start) : null;
    this.processState = this.restoredProcessState;
    this.jobQueueState = this.restoredJobQueueState;
    this.deleteState = this.restoredDeleteState;
    this.startState = this.restoredStartState;
    this.theData = {
      OID: 0,
      process: this.processState ?? undefined,
      jobQueue: this.jobQueueState ?? undefined,
      deleteEntries: this.deleteState ?? undefined,
      start: this.startState ?? undefined,
    };

    if (stored.activeTabId && this.accessibleTabs().some((tab) => tab.id === stored.activeTabId)) {
      this.activeTabId.set(stored.activeTabId);
      this.selectedTab = this.tabLabel(stored.activeTabId);
    }
  }

  // ---------------------------------------------------------------------------
  // Help (T0.19)
  // ---------------------------------------------------------------------------

  /** One Help link; the topic follows the active option's group. */
  onHelpRequested(): void {
    this.helpService?.loadHelpDocument(RIP_HELP_KEYS[this.activeHelpGroup()]);
  }

  activeHelpGroup(): RipGroup {
    const fallback: RipGroup = this.functionCode === MidasFunctions.STP ? 'Indicators' : 'WorklistRules';
    switch (this.activeTabId()) {
      case RuleIndicatorProcessingTabId.Process:
        return this.processState ? groupOfOption(this.processState.selectedOption) : fallback;
      case RuleIndicatorProcessingTabId.JobQueue:
        return this.jobQueueState ? groupOfOption(this.jobQueueState.selectedOption) : fallback;
      case RuleIndicatorProcessingTabId.DeleteEntries:
        return 'WorklistRules';
      default:
        return this.visibleGroups().length === 1 ? this.visibleGroups()[0] : fallback;
    }
  }
}
