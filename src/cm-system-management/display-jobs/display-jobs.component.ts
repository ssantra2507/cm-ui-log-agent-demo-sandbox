import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild, computed, effect, signal, ChangeDetectionStrategy } from '@angular/core';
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
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES, DisplayJobsUserRow, formatMessage } from './display-jobs.model';
import { DisplayJobsTestIds } from './display-jobs.testids';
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
 * **Resolved (18.20).** The session panel's `Open User Definition` link (D-6) is gated on
 * `MidasFunctions.DP` — the User Definition form's own code, not `DJB` (CF-026) — and navigates to
 * `/user-definition/DP/<UserOID>`.
 *
 * The placeholder this replaces assumed no User Definition code existed, because the search was for a
 * `USRDEF*` member. The real legacy code is `DP` (`MainMDI/GetFormInstance.vb:618`, `Case "DP"`), it was
 * already present in `MidasFunctions`, and `CMFunctionsTree.UserDefinition` now exists — so both the
 * permission gate and the route resolve. See {@link DisplayJobsComponent.onOpenUserDefinition}.
 *
 * Kept as a named export because it was exported before; it now names the code rather than `null`, so any
 * existing reference keeps compiling and gets the right answer.
 */
export const USER_DEFINITION_FUNCTION_CODE_TODO: MidasFunctions = MidasFunctions.DP;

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
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, AlloyFormsModule, TooltipModule, UsersTabComponent, JobsTabComponent, SessionPanelComponent],
})
export class DisplayJobsComponent extends OpenComponent<DisplayJobsStorageEntity> implements OnInit, OnDestroy {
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

  /**
   * Open User Definition is **hidden**, not disabled, without `DP` — same rule as Message Queue above, and
   * gated on the **target** form's code rather than this screen's `DJB` (CF-026).
   *
   * This replaces `USER_DEFINITION_FUNCTION_CODE_TODO`, which stood in while User Definition (18.20) had no
   * Angular implementation and therefore no resolvable function code.
   */
  protected canOpenUserDefinition = false;

  protected readonly messages = DISPLAY_JOBS_MESSAGES;

  protected readonly testIds: Readonly<Record<string, string>> = DisplayJobsTestIds;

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
    private encounterService: EncounterService,
    private sidebarCommentService: SidebarCommentsService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);

    // Favorites and the session panel are mutually exclusive on this screen — same coordination as
    // Move Encounter's own panel (`layout.component.ts`'s `getDisplayJobsSessionSidebarStatus`
    // subscription + `onSidebarTogglerClicked`'s `displayJobsSessionPanelEnabled` branch): this mirrors
    // `showSessionPanel` into the shared, app-root-scoped `SidebarCommentsService` so `LayoutComponent`
    // can force Favorites closed whenever this panel opens, and route a Favorites-toggler click while
    // this panel is open into a close-request instead of blindly toggling the sidebar. Reacting to a
    // request/response through a single shared source of truth (rather than each side watching the
    // other's signal locally) is what avoids the double-click race the old local `effect()` had.
    effect(() => this.sidebarCommentService.setDisplayJobsSessionSidebarStatus(this.showSessionPanel()));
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

    // CF-026, the other direction of the same rule: the session panel's Open User Definition link is gated
    // on DP — the target form's own code — not on DJB.
    this.canOpenUserDefinition = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.DP,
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

    // Mirrors `move-encounter-tab.component.ts`'s own `moveEncounterCloseRequest$` subscription: when
    // the user opens Favorites/Notifications while this panel is open, `LayoutComponent` asks this panel
    // to close itself — then reopens Favorites once `setDisplayJobsSessionSidebarStatus(false)` confirms
    // the close (see the `effect` in the constructor).
    this.subSink.sink = this.sidebarCommentService.displayJobsSessionCloseRequest$.subscribe(() => {
      this.selectedSessionId.set(0);
      if (this.usersTab) {
        this.usersTab.selectSession(null);
      }
    });

    // CF-034, Access-on-load half: legacy posts an entry log on open (`FormDataLoad`) and an exit log
    // on close (`btnClose_Click`, `JobStatus.vb:667-693`). Unconditional on a fresh pill — no `OID !== 0` gate, which
    // is the shape ModuleComponent.onAssignedField() uses.
    if (!foundPill) {
      this.logEntry();
    }

    this.loadLockOutStatus(false);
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
        // removeLockConfirm carries no {area} token (prototype wording) — only lockOutConfirm (legacy
        // verbatim) needs substitution.
        message: locking
          ? formatMessage(DISPLAY_JOBS_MESSAGES.lockOutConfirm, { area })
          : DISPLAY_JOBS_MESSAGES.removeLockConfirm,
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

    // AB#1778958: not on subSink - a quick close cancelled it after the row was written, so its id (and exit) was lost
    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.accessLogId = logId;
        if (this.accessLogDestroyed) {
          this.logExit();
        }
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      },
    });
  }

  private accessLogId = 0;

  /** AB#1778958: the page is gone - an entry id that lands later is closed at once. */
  private accessLogDestroyed = false;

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
    this.accessLogId = 0;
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

  /**
   * Opens **User Definition** for the selected session's user — the outbound half of the cross-connection
   * this screen has had a placeholder for since 18.37 (CF-026).
   *
   * Three things this deliberately gets right, because each is its own failure mode:
   * 1. **The target's own code.** The link is gated on `DP` (see `canOpenUserDefinition`), not on this
   *    screen's `DJB`. A user who can see who is logged in does not automatically get to edit them.
   * 2. **No save-before-traverse gate is needed.** This screen has no form and nothing to save — the gate
   *    exists on forms whose record must be persisted before it can be linked, which is not the case here.
   * 3. **The real OID reaches the target.** `DisplayJobsUser.UserOID` is the record identity, and the route
   *    carries it; navigating without it would open a *new* user, and the lock check on the way in would be
   *    handed 0 (CF-024). A row with no `UserOID` is refused with a reason rather than navigating to 0.
   */
  /**
   * Opens **Message Queue** (18.38) — the title-row link gated on `ERR` (see `canOpenMessageQueue`).
   * No OID to carry, unlike `onOpenUserDefinition`: the screen takes only the function code.
   */
  protected onOpenMessageQueue(): void {
    this.router.navigate([`/message-queue/${MidasFunctions.ERR}`]);
  }

  protected onOpenUserDefinition(session: DisplayJobsUserRow): void {
    const userOID = session?.UserOID ?? 0;
    if (userOID <= 0) {
      this.toastService.genericToast(
        'User record unavailable',
        'This session does not carry a user record, so User Definition cannot be opened for it.',
        'warning'
      );
      return;
    }

    this.router.navigate([`/user-definition/${MidasFunctions.DP}/${userOID}`]);
  }

  /** No save, no dirty state, no unsaved-changes gate — legacy is "no save, no warning, just close". */
  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  override ngOnDestroy(): void {
    this.accessLogDestroyed = true;
    this.logExit();

    // Without this, navigating away while the session panel is still open leaves
    // `showDisplayJobsSessionSidebar` stuck `true` in the shared, app-root-scoped
    // `SidebarCommentsService` — the constructor's `effect` stops mirroring `showSessionPanel` once this
    // component is destroyed, so it never gets a final `false`. `LayoutComponent` would then read that
    // stale `true` forever, routing every future Favorites click into a close-request that is a no-op
    // once this component is gone, instead of opening Favorites. Same fix as Move Encounter's own
    // `ngOnDestroy` (`move-encounter-tab.component.ts:302`).
    this.sidebarCommentService.setDisplayJobsSessionSidebarStatus(false);

    // OpenComponent.ngOnDestroy only unsubscribes — the pill's session-storage write is the derived
    // class's job, so the active tab and the selected session survive navigating away and back.
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
