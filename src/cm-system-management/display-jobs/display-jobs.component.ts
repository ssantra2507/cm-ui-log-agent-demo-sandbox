import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild, computed, effect, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { PillEntity } from 'src/cm-model/core';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import {
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES, formatMessage } from './display-jobs.model';
import { JobsTabComponent } from './jobs-tab/jobs-tab.component';
import { LicenseInfoModalComponent } from './license-info-modal/license-info-modal.component';
import { SessionPanelComponent } from './session-panel/session-panel.component';
import { UsersTabComponent } from './users-tab/users-tab.component';

/** Session-storage shape for the Display Jobs pill. */
export interface DisplayJobsStorageEntity extends PillEntity {
  Title: string;
  ActiveTab: string;
  /** CF-032's shape: the panel re-opens on this session only after the grid has re-fetched. */
  SelectedSessionId: number;
}

/**
 * Tab labels. Constants because three places have to agree on the exact string: the `sympl-tab`
 * `name`, the `[selected]` comparison, and the session-storage round trip.
 *
 * Tab 2's legacy label is `Jobs`; `Background jobs` is the target label (prototype).
 */
export const DISPLAY_JOBS_TABS = {
  users: 'Users',
  jobs: 'Background jobs',
} as const;

/**
 * TODO(help-key): the MIDAS help document key for this screen is not known. `onHelp` is wired and the
 * Help control is rendered, but no key is passed — `loadHelpDocument('')` opens the help root rather
 * than a fabricated topic name that would silently resolve to the wrong document. Same deliberate
 * placeholder as `files-and-interfaces.component.ts:60`.
 */
const HELP_DOCUMENT_KEY_TODO = '';

/**
 * TODO(user-definition-code): the session panel's `Open User Definition` link (D-6) has to be gated on
 * **the User Definition form's own** function code, not `DJB` (CF-026). That code is not identifiable
 * from this repo: the generated `MidasFunctions` union has no User Definition member (`USR` is a
 * *report* code — `StandardReporting/StdReports.vb:3137`), and `CMFunctionsTree` has no entry for the
 * form, so `Navigation.navigate()` has nothing to resolve a globref from.
 *
 * The link is therefore built and wired but renders only once this constant names a real code — a
 * guessed code would either gate on the wrong permission or silently route nowhere. Left as `null`
 * deliberately, same convention as {@link HELP_DOCUMENT_KEY_TODO}, and flagged as an open question.
 */
export const USER_DEFINITION_FUNCTION_CODE_TODO: MidasFunctions = null;

/**
 * System Management -> Display Jobs (legacy `SystemManager/JobStatus.vb`, function code `DJB`).
 *
 * Extends `OpenComponent`, not `ModuleComponent`: there is no patient, no record, no lock and no save.
 * `ModuleComponent.beforeOnInit` would call `getPatDemo` for OIDs that do not exist here. Same choice
 * as `files-and-interfaces`, `hcm-maintenance` and `dictionary-maintenance`.
 *
 * The shell owns the page chrome only — the title row's three links, the lock-out state (chip + toggle)
 * and Refresh. Each tab owns its own data, its own summary cards and its own grid; the Users tab also
 * owns the session panel and the per-session action modals, because selection lives there.
 */
@Component({
  selector: 'cm-display-jobs',
  templateUrl: './display-jobs.component.html',
  styleUrls: ['./display-jobs.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, TooltipModule, UsersTabComponent, JobsTabComponent, SessionPanelComponent],
})
export class DisplayJobsComponent extends OpenComponent<DisplayJobsStorageEntity> implements OnInit, AfterViewInit, OnDestroy {
  title = 'Display Jobs';

  functionCode: MidasFunctions;

  protected readonly tabs = DISPLAY_JOBS_TABS;

  protected readonly activeTab = signal<string>(DISPLAY_JOBS_TABS.users);

  /**
   * Whether the Background jobs tab has ever been selected. Gates the child's creation so its GET
   * fires on first visit only, matching legacy's `SelectedTabPageIndexChanged` lazy load.
   */
  protected jobsTabVisited = false;

  /** `true` once `DisplayJobsLockOutStatus` says this namespace appears in the locked-out list. */
  protected readonly isLockedOut = signal(false);

  /** The server's raw locked-areas list, surfaced verbatim in the chip tooltip (legacy announced it in a modal). */
  protected readonly lockedOutAreas = signal('');

  /**
   * The chip's tooltip. `computed()` and not a getter: a logic-carrying getter bound in a template
   * re-runs on every change-detection pass, which is the documented codebase divergence from the
   * Angular CLAUDE.md. `null` when nothing is locked, so ngx-bootstrap renders no tooltip at all.
   */
  protected readonly lockedAreasTooltip = computed(() =>
    this.lockedOutAreas() ? formatMessage(DISPLAY_JOBS_MESSAGES.lockedAreas, { areas: this.lockedOutAreas() }) : null
  );

  /** `"<Name> (<Code>)"` — legacy's `msNamespaceFull`, which its confirm text interpolates. */
  protected readonly namespaceDisplay = signal('');

  /** Blocks a second toggle while one is in flight; the recovery for a wrongly-locked namespace is expensive. */
  protected readonly isTogglingLockOut = signal(false);

  /** Message Queue is **hidden**, not disabled, without `ERR` — legacy gates the button the same way (`:612-616`). */
  protected canOpenMessageQueue = false;

  protected readonly messages = DISPLAY_JOBS_MESSAGES;

  @ViewChild(UsersTabComponent) protected usersTab: UsersTabComponent;

  @ViewChild(JobsTabComponent) private jobsTab: JobsTabComponent;

  /**
   * Controls the docked sidebar's visibility. True when the Users tab is active AND a session is
   * selected. Mirrors Move Encounter's `showMoveEncounterSidebar()` pattern — tracks the parent-owned
   * `selectedSessionId` signal, NOT the child's internal state, so the computed dependency is
   * established reliably before the ViewChild is populated.
   */
  protected readonly showSessionPanel = computed(
    () => this.activeTab() === DISPLAY_JOBS_TABS.users && this.selectedSessionId() !== 0
  );

  /**
   * True when the favorites panel (`.side-bar`) is open. Manually tracked via subscription to
   * `sideBarVisibilityChanged` EventEmitter. Initialized from the DOM (`sidebar-is-open` class on body)
   * rather than localStorage to avoid a race condition where localStorage holds stale state from a
   * previous session.
   */
  protected readonly isFavoritesPanelOpen = signal(document.body.classList.contains('sidebar-is-open'));

  /** Restored from session storage before the Users tab is created, so it can re-select after its fetch. */
  protected restoredSessionId = 0;

  /**
   * Mirrors the Users tab's selection so the sidebar visibility can be computed without reaching into
   * the child component's signal across a ViewChild boundary. Updated from `(selectedSessionChange)`.
   */
  private readonly selectedSessionId = signal(0);

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    private patientService: PatientService,
    private helpService: HelpService,
    private accessLogService: AccessLogService,
    private displayJobsService: DisplayJobsService,
    private toastService: ToastNotificationService,
    private toastr: ToastrService,
    private lockingService: LockingService,
    private encounterService: EncounterService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);

    // Favorites and the session panel are mutually exclusive on this screen — same one-side-panel-at-a-
    // time rule as Avoidable Denied Days, just enforced in both directions so the two never dock/overlay
    // at once (CF: the docked session panel used to go position:fixed to sit on top of an already-open
    // favorites panel, which also put it on top of the app header's mega-menu). Whichever one opens
    // SECOND closes the other; tracking both previous states means each rule only fires on its own open
    // transition, not on every re-selection while its counterpart is already open.
    //
    // `favoritesWasOpenBeforeSession` mirrors LayoutComponent's own `sidebarPrevEnabled` memory for
    // Move Encounter (`layout.component.ts:191-226`): closing Favorites to make room for this panel is
    // not the user closing Favorites, so Favorites must come back once the session panel closes ON ITS
    // OWN (the panel's own ✕, not the Favorites toggler). Without this, Favorites stays closed forever
    // after the very first session selection — which reads as "closing the session panel also closes
    // Favorites."
    let previousFavoritesPanelState = this.isFavoritesPanelOpen();
    let previousSelectedSessionId = this.selectedSessionId();
    let favoritesWasOpenBeforeSession = false;
    effect(() => {
      const currentFavoritesPanelState = this.isFavoritesPanelOpen();
      const currentSelectedSessionId = this.selectedSessionId();

      if (!previousFavoritesPanelState && currentFavoritesPanelState && currentSelectedSessionId !== 0) {
        // Favorites opened while the session panel was showing: close the session panel. This is a
        // fresh state, not the "reopen Favorites" case below, so drop any stale memory from an earlier
        // cycle.
        favoritesWasOpenBeforeSession = false;
        this.selectedSessionId.set(0);
        if (this.usersTab) {
          this.usersTab.selectSession(null);
        }
      } else if (previousSelectedSessionId === 0 && currentSelectedSessionId !== 0 && currentFavoritesPanelState) {
        // A session was selected while favorites was already open: close favorites instead, and
        // remember it was open so it can be restored once the session panel closes on its own.
        favoritesWasOpenBeforeSession = true;
        this.authenticationService.setSideBarState(false, false);
      } else if (
        previousSelectedSessionId !== 0 &&
        currentSelectedSessionId === 0 &&
        favoritesWasOpenBeforeSession &&
        !currentFavoritesPanelState
      ) {
        // The session panel just closed on its own (not because Favorites forced it closed above) and
        // Favorites was open before the session panel took over: reopen it.
        favoritesWasOpenBeforeSession = false;
        this.authenticationService.setSideBarState(true, false);
      }

      previousFavoritesPanelState = currentFavoritesPanelState;
      previousSelectedSessionId = currentSelectedSessionId;
    });
  }

  ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.DJB;

    // OpenComponent does not get ModuleComponent.beforeOnInit's routeReuseStrategy override for free.
    // Without it a re-navigation here (Favorite while the pill is already open) updates the URL but
    // never re-runs ngOnInit. Same line, same reason, as files-and-interfaces.component.ts:192.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    // CF-030: no <app-patheader> on this screen, so a patient the previous pill left in the service
    // would keep rendering a banner this form has no context for. First, before any load, so an early
    // return cannot skip it.
    this.patientService.clearPatient();

    // CF-026: gate the traverse on the TARGET's code, exactly as legacy does (`JobStatus.vb:612-616`).
    this.canOpenMessageQueue = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.ERR,
      true,
      false,
      false,
      false
    );

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: `/display-jobs/${this.functionCode}`,
      componentKey: this.functionCode,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title ?? this.title;
        this.activeTab.set(storedData.ActiveTab ?? DISPLAY_JOBS_TABS.users);
        this.jobsTabVisited = this.activeTab() === DISPLAY_JOBS_TABS.jobs;
        this.restoredSessionId = storedData.SelectedSessionId ?? 0;
        this.selectedSessionId.set(this.restoredSessionId);
      }
    }

    this.updateMyFooter({ description: this.activeTab() || this.title });

    // CF-005: the footer only *emits* pillCloseEvent — without this subscription the pill's ✕ does
    // nothing. Subscribed on both the found-pill and new-pill paths.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    // Track favorites panel state changes to enable reactive shrinking/overlay behavior
    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe((isOpen) => {
      console.log('[Display Jobs] Favorites panel state changed:', isOpen);
      this.isFavoritesPanelOpen.set(isOpen);
    });

    // CF-034, Access-on-load half: legacy posts an entry log on open (`FormDataLoad`) and an exit log
    // on close (`btnClose_Click`, `JobStatus.vb:667-693`). Unconditional on a fresh pill — no `OID !== 0` gate, which
    // is the shape ModuleComponent.onAssignedField() uses.
    if (!foundPill) {
      this.logEntry();
    }

    this.loadLockOutStatus(false);
  }

  ngAfterViewInit(): void {
    // TODO --> Check this after the edge case confirmation to keep or remove
    // Temporary fix for the fav panel edge case: Re-sync favorites panel state from the DOM after the
    // layout component has had time to initialize and apply the body classes. The layout's
    // `updateSideBarState()` runs in a `setTimeout(..., 10)`, so we delay slightly to ensure the DOM
    // classes have been applied before we read them.
    setTimeout(() => {
      const actualState = document.body.classList.contains('sidebar-is-open');
      if (this.isFavoritesPanelOpen() !== actualState) {
        this.isFavoritesPanelOpen.set(actualState);
      }
    }, 20);
  }

  /**
   * Reads the lock-out state and, when anything is locked, announces it.
   *
   * Legacy shows *"Users currently locked out of areas: …"* in a blocking `MessageBox` on **every**
   * Refresh (`DisplayLockoutAreas`, `:490-491`). A modal on every refresh of a monitoring screen is
   * noise, so it is downgraded to a warning toast (raised on Refresh only, not on first load) and the
   * same raw list is always available in the chip's tooltip — the information is never dropped, only
   * de-escalated. Resolves the task's open question 2.
   */
  private loadLockOutStatus(announceLockedAreas: boolean): void {
    this.subSink.sink = this.displayJobsService.getLockOutStatus().subscribe((status) => {
      this.isLockedOut.set(status.IsLockedOut);
      this.lockedOutAreas.set(status.LockedOutAreas);
      this.namespaceDisplay.set(status.NamespaceDisplay || status.NamespaceCode);

      if (announceLockedAreas && status.LockedOutAreas) {
        this.toastService.genericToast(
          formatMessage(DISPLAY_JOBS_MESSAGES.lockedAreas, { areas: status.LockedOutAreas }),
          '',
          'warning'
        );
      }
    });
  }

  protected onTabSelect(tab: string): void {
    if (!tab || this.activeTab() === tab) {
      return;
    }

    this.activeTab.set(tab);

    if (tab === DISPLAY_JOBS_TABS.jobs) {
      this.jobsTabVisited = true;
    }

    this.updateMyFooter({ description: this.activeTab() });
  }

  /**
   * Legacy's Refresh does **three** things (`DisplayLockoutAreas`, `:786-807`), not one: reload the
   * active tab, re-read the lock-out status (which is what relabels the toggle), and announce every
   * locked area. All three happen here — the active tab only, matching legacy's
   * `SelectedTabPageIndexChanged`.
   */
  protected onRefresh(): void {
    if (this.activeTab() === DISPLAY_JOBS_TABS.jobs) {
      this.jobsTab?.reload();
      this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.jobsRefreshedToast, '', 'success');
    } else {
      this.usersTab?.reload();
      this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.refreshedToast, '', 'success');
    }

    this.loadLockOutStatus(true);
  }

  /**
   * Confirms, then flips the namespace's login lock-out.
   *
   * CF-008: the success work runs only on the modal's own non-empty response value. `MessageComponent`
   * initialises `value` to `''` and leaves it there on a backdrop/ESC dismiss (`message.component.ts:60`),
   * so `''` can never be the sentinel that triggers a lock-out.
   *
   * The confirm button is `primary`, not a destructive red one: `MessageComponent.responseButtons` has
   * no destructive variant (`MessageButtonType` is primary/secondary/tertiary only), so the prototype's
   * red button is not reproducible without a change to the shared modal. Recorded rather than faked.
   */
  protected onToggleLockOut(): void {
    if (this.isTogglingLockOut()) {
      return;
    }

    const locking = !this.isLockedOut();
    const area = this.namespaceDisplay() || 'this area';
    const confirmValue = locking ? 'LockOut' : 'RemoveLock';

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: locking ? DISPLAY_JOBS_MESSAGES.lockOutTitle : DISPLAY_JOBS_MESSAGES.removeLockTitle,
        message: formatMessage(
          locking ? DISPLAY_JOBS_MESSAGES.lockOutConfirm : DISPLAY_JOBS_MESSAGES.removeLockConfirm,
          { area }
        ),
        // Same si-lock/si-unlock icons as the header's toggle button (D-13's status chip row) —
        // the confirm modal should read as "this is the lock action", not a generic warning.
        icon: locking ? MessageIcon.lock : MessageIcon.unlock,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: locking ? DISPLAY_JOBS_MESSAGES.lockOutTitle : DISPLAY_JOBS_MESSAGES.removeLockTitle,
            value: confirmValue,
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      if (modalRef.content?.value !== confirmValue) {
        return;
      }

      this.applyLockOutToggle();
    });
  }

  /**
   * The POST itself. No `catchError` in the service for this call on purpose — a swallowed failure
   * would relabel the chip to a state the server is not in, so the error arm here re-reads the real
   * state rather than assuming the flip happened.
   */
  private applyLockOutToggle(): void {
    this.isTogglingLockOut.set(true);

    this.subSink.sink = this.displayJobsService.toggleLockOut().subscribe({
      next: (nowLockedOut) => {
        this.isTogglingLockOut.set(false);
        this.isLockedOut.set(nowLockedOut);
        this.toastService.genericToast(
          nowLockedOut ? DISPLAY_JOBS_MESSAGES.lockedToast : DISPLAY_JOBS_MESSAGES.unlockedToast,
          '',
          'success'
        );

        // Re-read so the locked-areas list (other namespaces included) matches the server again.
        this.loadLockOutStatus(false);
      },
      error: () => {
        this.isTogglingLockOut.set(false);
        this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.lockToggleFailed, '', 'error');
        this.loadLockOutStatus(false);
      },
    });
  }

  /** License Info was legacy's third tab (`tpLicense`); the target opens it as a modal (D-1). */
  protected onLicenseInfo(): void {
    this.subSink.sink = this.displayJobsService.getLicense().subscribe({
      next: (blob) => {
        this.modalService.show(
          LicenseInfoModalComponent,
          Utilities.getModalOptions<LicenseInfoModalComponent>({ licenseBlob: blob }, 'license-info-modal')
        );
      },
      error: () => {
        this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.licenseReadFailed, '', 'error');
      },
    });
  }

  protected onHelp(): void {
    // See HELP_DOCUMENT_KEY_TODO — an empty key opens the help root; a guessed topic name would
    // silently open the wrong document.
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY_TODO);
  }

  /** CF-032's shape: the Users tab reports its selection up so it survives a pill switch. */
  protected onSelectedSessionChange(sessionId: number): void {
    this.selectedSessionId.set(sessionId ?? 0);
  }

  protected getDataToStore(): DisplayJobsStorageEntity {
    return {
      ActiveTab: this.activeTab(),
      SelectedSessionId: this.selectedSessionId(),
      Title: this.title,
    };
  }

  /**
   * Entry access log. `GenericID` carries the function code so the row is identifiable in the audit
   * trail; every patient/encounter/employee OID is zeroed because this is a system-level function.
   * `Action` stays null, matching legacy — `General.SetAccessLogAction` is only invoked for
   * Patient/Encounter-level functions (`FormFunctions/General.vb:55-73`).
   */
  private logEntry(): void {
    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = MidasFunctions.DJB;
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = 0;
    accessLog.GenericID = MidasFunctions.DJB;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.subSink.sink = this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.accessLogId = logId;
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      },
    });
  }

  private accessLogId = 0;

  /**
   * Exit access log. Legacy writes it manually in `btnClose_Click` (`:670-676`) because
   * `ModuleBaseForm.FormClose` never runs on this form; the same is true here — there is no save path
   * to hang it off, so `ngOnDestroy` is the one place every exit path (pill ✕, navigation, app close)
   * converges. Fire-and-forget, deliberately not on `subSink`, so the teardown does not cancel it.
   */
  private logExit(): void {
    if (!this.accessLogId) {
      return;
    }

    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = MidasFunctions.DJB;
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = false;
    accessLog.OID = this.accessLogId;
    accessLog.GenericID = MidasFunctions.DJB;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => {
        console.error('Failed to create exit access log:', err);
      },
    });
  }

  /** No save, no dirty state, no unsaved-changes gate — legacy is "no save, no warning, just close". */
  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  override ngOnDestroy(): void {
    this.logExit();

    // OpenComponent.ngOnDestroy only unsubscribes — the pill's session-storage write is the derived
    // class's job, so the active tab and the selected session survive navigating away and back.
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
