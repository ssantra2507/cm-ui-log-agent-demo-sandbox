import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';

import {
  PATIENT_DATA_MANAGEMENT_TABS,
  PatientDataManagementEntity,
  PatientDataManagementStorageEntity,
  PatientDataManagementTabDescriptor,
  PatientDataManagementTabId,
  MoveEncounterState,
  RecordDeleteState,
} from './models/patient-data-management-tab';
import { PatientDataManagementTestIds } from './patient-data-management.testids';
import { MoveEncounterSidebarComponent } from './tabs/move-encounter/move-encounter-sidebar/move-encounter-sidebar.component';
import { MoveEncounterTabComponent } from './tabs/move-encounter/move-encounter-tab.component';
import { RecordDeleteTabComponent } from './tabs/record-delete/record-delete-tab.component';
import { ReservedTabComponent } from './tabs/reserved-tab/reserved-tab.component';

/**
 * System Management -> Patient / Encounter Data.
 *
 * The shared shell for the five legacy System Manager patient/encounter data-correction utilities
 * (divergence D-2). Two tabs are implemented: **Move Encounter** (`MVENC`, legacy
 * `SystemManager/EncMove.vb`, task 18.27) and **Record Delete** (`PTDEL`, legacy
 * `SystemManager/PatDelete.vb`, task 18.25). The other three are reserved scaffolding rendered by
 * `ReservedTabComponent` and will be filled in by their own tasks — Change Encounter Facility (18.28),
 * Merge Patient (18.26), Merge Encounter.
 *
 * ## Why this is a `ModuleComponent` with a one-action footer
 *
 * `ModuleComponent` for the pill lifecycle, the audit log, the Unsaved-Changes modal and
 * `cleanupPage` — all of which this screen needs. The layout is still `common-layout-pattern.md`'s
 * **Exception B** (master-detail, list-driven) in spirit, and neither footer variant has a plain Save
 * (`[showSave]="false"`): each implemented tab's mutating action is a single atomic operation, so a
 * "save but stay" state does not exist. Move Encounter's footer is exit-only — its Move is triggered
 * from the docked sidebar — while Record Delete's carries the one form-level Delete on this screen, in
 * the `saveClose` slot, which is why `onSave` dispatches on the *active tab* rather than on its
 * argument.
 *
 * There is no reactive form to validate — `theForm` stays an empty group — but it is **not always
 * pristine**: `onMoveEncounterStateChange` marks it dirty the moment a destination patient is picked, so
 * trying to leave the page (footer Cancel, pill close) with a move in progress gets the same
 * Unsaved-Changes prompt every other module shows, and `saveForm` runs the move itself when that
 * prompt's own Save is clicked. **Record Delete never marks it dirty**: nothing there is pending, and
 * that prompt's own "Save Changes" button would otherwise perform a permanent delete from a dialog about
 * losing edits — see `onRecordDeleteStateChange`.
 *
 * Being patient-less it does its own init rather than calling the patient-centric `beforeOnInit()`,
 * mirroring `SystemSecurityComponent` and `CpmsMappingComponent`.
 *
 * ## Three lock mechanisms, all released here
 *
 * - **Move Encounter** — an ordinary *record* lock on the selected encounter, taken server-side by
 *   `EncMoveGetEncData` at row-selection time (never at page load — there is no record to lock until an
 *   encounter is picked) and released by id. The tab owns it and releases it on its own exit paths; this
 *   shell mirrors the tab's state via `(stateChange)` for the one path the tab cannot see, page/pill
 *   teardown, and releases it in `cleanupPage` through `releaseHeldLock`.
 * - **Record Delete** — `PatMergeLock`, keyed by *session* rather than by record, taken per delete inside
 *   the command handler, and **shared with the merge utilities**. Released in `cleanupPage` and on
 *   tab-switch-away (`onTabSelect`) through `releaseRecordDeleteLock` (divergence D-4).
 * - **The base's own** `lockingService.removeLock(lockOID)` (`CoreController.UnlockFunction`), which
 *   neither of the above is — hence `super.cleanupPage(0)` with an explicit `0`.
 *
 * `FeatureLevel.System` means there is no record OID at page load, so the base's pre-navigation
 * `lockCheck` is a no-op here for both tabs; every lock on this screen is acquired later, by selection.
 */
@Component({
  selector: 'cm-patient-data-management',
  standalone: true,
  // Alloy <sympl-tabs> needs unencapsulated styles for the tab chrome, as System Security does.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './patient-data-management.component.html',
  styleUrls: ['./patient-data-management.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    MoveEncounterTabComponent,
    MoveEncounterSidebarComponent,
    RecordDeleteTabComponent,
    ReservedTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PatientDataManagementComponent
  extends ModuleComponent<PatientDataManagementEntity, PatientDataManagementStorageEntity>
  implements OnInit, AfterViewInit
{
  readonly testIds = PatientDataManagementTestIds;
  readonly TabId = PatientDataManagementTabId;
  /** Confirmed from the design screenshot — was previously "Patient / Encounter Data" (D-2 revised). */
  readonly title = 'Patient Data Management';

  /** Every tab, in the fixed order. Never re-sorted — see PATIENT_DATA_MANAGEMENT_TABS. */
  readonly allTabs = PATIENT_DATA_MANAGEMENT_TABS;

  /**
   * Tab -> function code, for `OpenComponent.listenForSiblingTabSwitch`.
   *
   * Only tabs with a real code are included: the three reserved tabs (Change Encounter Facility, Merge
   * Patient, Merge Encounter) have `functionCode: null` and
   * cannot be the target of a Favorite or mega-menu click, so mapping them would register a `null` key
   * that no emission can ever match. As each sibling task lands, its tab gains a code and appears here
   * automatically.
   */
  private readonly tabToFunctionCode = Object.fromEntries(
    PATIENT_DATA_MANAGEMENT_TABS.filter((tab) => !!tab.functionCode).map((tab) => [tab.id, tab.functionCode])
  ) as Record<PatientDataManagementTabId, MidasFunctions>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly encMove = inject(EncMoveDataService);
  private readonly recordDelete = inject(RecordDeleteDataService);

  /** The active tab, as a signal so the one shared Help key can be a `computed()`. */
  readonly activeTabId = signal<PatientDataManagementTabId | null>(null);

  /**
   * Reference to the mounted Move Encounter tab, mirroring `IndicatorLandingComponent`'s
   * `@ViewChild(ProfileTabComponent) profileTabComponent`. `<cm-move-encounter-sidebar>` is mounted
   * HERE, at the shell level — sibling to the content area, not nested inside the tab's own template —
   * the same way `<cm-app-crosstab-sidebar>` is mounted inside `.indicator-sidebar-area`, sibling to
   * `.indicator-content-area`, in `indicator-landing.component.html`. The shell reads the tab's signals
   * and calls its methods through this reference for all of the sidebar's inputs/outputs.
   *
   * `indicator-landing` uses a shared `SidebarCommentsService` as the open/close channel between its
   * tab and shell (`ProfileTabComponent.sidebarService.setCrossTabSidebarStatus(...)`, read back via
   * `showCrossTabSidebar`); that service is app-wide and already carries crosstab-specific state
   * (`crossTabDetails`, `crossTabCheckedCount`) bolted on for that one feature. Retrofitting it with
   * Move-Encounter-specific state for a single sidebar was judged more invasive than reusing the
   * channel this component already has: `MoveEncounterTabComponent`'s existing `(stateChange)` output
   * already carries `panelOpen` on every transition, so `moveEncounterPanelOpen` below mirrors it
   * exactly the way `showCrossTabSidebar` mirrors the service — same shape, different channel.
   */
  @ViewChild(MoveEncounterTabComponent) moveEncounterTabComponent?: MoveEncounterTabComponent;

  /**
   * Reference to the mounted Record Delete tab, used for exactly one thing: forwarding the footer's
   * `Delete` into `requestDelete()`.
   *
   * No sidebar and no mirrored signals here — unlike Move Encounter, this tab renders entirely inside
   * its own template. `?.` throughout because the reference is undefined until the `sympl-tab`'s content
   * projects, and the footer can be clicked on the frame that happens.
   */
  @ViewChild(RecordDeleteTabComponent) recordDeleteTabComponent?: RecordDeleteTabComponent;

  /**
   * The no-access bar, which has to be `show()`n to render at all — see the note at its declaration in
   * the template. Optional because it only exists in the `hasNoAccessibleTab` branch.
   *
   * The `no-undef` disable is the repo's standing convention for Alloy's `HTMLSympl*Element` globals —
   * they are ambient DOM types the rule cannot resolve, so every call site suppresses it the same way
   * (`sidebar.component.ts:133`, `toast.component.ts:44`, `dashboard.component.ts:91-109`).
   */
  // eslint-disable-next-line no-undef
  @ViewChild('noAccessBar') noAccessBar?: ElementRef<HTMLSymplMessageBarElement>;

  /**
   * Shell-owned mirror of the Move Encounter tab's `panelOpen` signal — set from `(stateChange)`, the
   * same relationship `showCrossTabSidebar` has to the sidebar service. This, not the tab's own
   * signal, drives `.patient-data-management-content-area`'s `.with-sidebar` class and
   * `.patient-data-management-sidebar-area`'s `.visible` class, so the docked layout still reflects
   * the right state across a pill restore (before the tab's own view even exists) and while the tab is
   * momentarily unmounted (tab switch).
   */
  readonly moveEncounterPanelOpen = signal(false);

  /**
   * Drives both `.patient-data-management-content-area`'s `.with-sidebar` class and
   * `.patient-data-management-sidebar-area`'s `.visible` class — gated on the Move Encounter tab
   * actually being the active one, the same way `indicator-landing.component.html`'s crosstab sidebar
   * gates on `activeTab === 'ProfileTab'` so a sidebar owned by one tab never bleeds into another.
   */
  readonly showMoveEncounterSidebar = computed(
    () => this.moveEncounterPanelOpen() && this.isTabActive(PatientDataManagementTabId.MoveEncounter)
  );

  /**
   * **One** Help affordance for the whole screen, whose topic follows the active tab. Empty for every
   * tab today, which makes `cm-form-header` emit `helpRequested` instead of loading a document;
   * `onHelpRequested` then opens the help index rather than doing nothing.
   */
  readonly activeTabHelpKey = computed<string>(() => {
    const id = this.activeTabId();
    return this.allTabs.find((tab) => tab.id === id)?.helpDocumentKey ?? '';
  });

  /**
   * The latest Move Encounter tab state, mirrored up via `(stateChange)`.
   *
   * The shell is the *persister* of this state, not its owner: it exists here so `getDataToStore` can
   * write it to session storage and `cleanupPage` can read the lock id out of it when the tab is
   * already being destroyed. It is pushed back down as a one-shot `[restoredState]`, never as a live
   * two-way binding, so an emission cannot echo back and overwrite the signal it came from.
   */
  private moveEncounterState: MoveEncounterState | null = null;

  /** State handed to the tab on creation after a pill restore, `null` on a fresh open. */
  restoredMoveEncounterState: MoveEncounterState | null = null;

  /**
   * The latest Record Delete tab state, mirrored up via `(stateChange)` — same persister-not-owner
   * relationship as `moveEncounterState`.
   *
   * Also the flag that decides whether page teardown releases the shared merge/delete session lock: the
   * lock can only have been taken by a delete, and a delete can only have happened if this is non-null.
   */
  private recordDeleteState: RecordDeleteState | null = null;

  /** State handed to the Record Delete tab on creation after a pill restore, `null` on a fresh open. */
  restoredRecordDeleteState: RecordDeleteState | null = null;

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
    toastService: ToastNotificationService,
    private readonly location: Location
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
      CMFunctionsTree.PatientDataManagement,
      helpService,
      toastService
    );
    this.formName = this.title;
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * An empty group — this screen has no *typed* controls of its own, every value being either
   * read-only or resolved through the shared patient-lookup modal (the Move button's enablement is a
   * `computed()` inside the tab, not a validator on this group). The base class still dereferences
   * `theForm` in `cancelForm`, `setFormStatus` and `getDataToStore`, so a real (if empty) group is
   * created rather than left undefined.
   *
   * It is **not** always pristine, though: `onMoveEncounterStateChange` marks it dirty the moment a
   * destination patient is picked, purely so `cancelForm`'s existing `theForm.dirty` check can do its
   * job — the same Unsaved-Changes prompt every other module gets when the user tries to leave a
   * pending move in progress.
   */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({});
  }

  /**
   * No field-to-tab map: with no validated controls, `processInvalidSave` / `getFirstInvalidField`
   * have nothing to resolve. Still implemented (it is abstract on the base) and still returns a real
   * empty map rather than `null`, so the base can index it without a guard.
   */
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  protected cleanUpForm(): void {
    // Nothing to normalise: the move payload is built explicitly inside the tab.
  }

  /**
   * There is still no footer Save — the only way this is reached is the base's `cancelForm`'s own
   * "Save Changes" button, when the user tries to leave the page (Cancel, pill close) while a
   * destination patient is picked. Performs the same atomic Move the panel's own Move Encounter button
   * does; there is nothing else on this screen a generic Save could mean.
   *
   * A no-op when the tab is not mounted, which cannot happen through the modal (the modal only shows
   * when `theForm.dirty`, which is only ever set once the tab exists to report a destination pick) but
   * is still checked so a call from anywhere else can never throw on a null `ViewChild`.
   */
  public saveForm(): void {
    this.moveEncounterTabComponent?.moveEncounter();
  }

  /**
   * `moveEncounter()`'s own success path already resets the tab's state, toasts, and posts the
   * detailed Modify audit entry (both patient OIDs) — `noAccessLog: true` here stops the base's own
   * generic `accessLogAdd` from posting a second, less specific entry, and omitting the fourth
   * argument (rather than passing `null`) stops `afterSuccessfulSave` from firing a second toast.
   * `cleanupPage`/`router.navigate` still run, so a Save-and-close from the Unsaved-Changes modal
   * actually leaves the page — the same as every other module's save-then-close path.
   */
  onMoveEncounterSucceeded(): void {
    this.afterSuccessfulSave(true, false, false);
  }

  /**
   * Page-level footer: `true`/`false` = Save & close / Save (this screen only shows Save & close,
   * via `[showSave]="false"`), `null` = a split-button option (none here). Mirrors
   * `SystemSecurityComponent.onSave` — `saveForm()` takes no argument because the Move Encounter
   * action is atomic; there is no "stay open after Move" state to distinguish.
   */
  onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }

    // Record Delete's footer puts `Delete` in the same `saveClose` slot, so it arrives here too — and it
    // must never reach `saveForm()`, which unconditionally performs a *Move Encounter*. Dispatching on
    // the active tab, rather than on `saveAndClose`, is what keeps the two apart: both tabs send `true`.
    if (this.isTabActive(PatientDataManagementTabId.RecordDelete)) {
      this.recordDeleteTabComponent?.requestDelete();
      return;
    }

    this.saveForm();
  }

  /**
   * Footer Cancel — runs the same dirty-check flow as every other module's Cancel
   * (`ModuleComponent.cancelForm`): prompts Unsaved-Changes when a destination patient is picked,
   * closes immediately otherwise. Mirrors `SystemSecurityComponent.onCancel`.
   */
  onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  // ---------------------------------------------------------------------------
  // Permissions
  // ---------------------------------------------------------------------------

  /**
   * Which tabs render.
   *
   * A tab with a real function code is gated on it (the same per-tab
   * `getSubLevelSecurityLevelForFunction(...) >= 0` rule System Security and Files & Interfaces use —
   * `>= 0` because sub-level 0 is full access, not "no access"). A reserved tab has no code yet and
   * renders for anyone who can reach the shell, showing only its placeholder: it exposes no data and
   * performs no action, so there is nothing for a permission to protect, and gating it on `MVENC`
   * would make a future sibling's real gate look like it already existed.
   */
  private setTabAccess(): void {
    const accessible = this.allTabs.filter(
      (tab) => !tab.functionCode || this.authenticationService.getSubLevelSecurityLevelForFunction(tab.functionCode) >= 0
    );
    this.accessibleTabs = accessible;

    const requested = accessible.find((tab) => tab.functionCode === this.functionCode);
    // Prefer the launching code's tab; otherwise the first *implemented* accessible tab, so a launch
    // never lands the user on a placeholder while a working tab sits next to it.
    const fallback = accessible.find((tab) => tab.implemented) ?? accessible[0];
    this.activeTabId.set(requested?.id ?? fallback?.id ?? null);
    this.selectedTab = this.activeTabDescriptor?.label ?? '';
  }

  /** The tabs this user may see, filtered out of `allTabs` in place (so index order is preserved). */
  accessibleTabs: readonly PatientDataManagementTabDescriptor[] = [];

  /** True when the user reached the page without access to any tab on it. */
  get hasNoAccessibleTab(): boolean {
    return this.accessibleTabs.length === 0;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    // Without this, Angular reuses this instance when a Favorite/mega-menu link re-navigates here with
    // a different FunctionCode while the route path itself has not changed — the URL updates but
    // ngOnInit never re-runs. Mirrors system-security.component.ts / files-and-interfaces.component.ts.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    // CF-030: a system-level screen with no <app-patheader> must drop any patient the previous pill
    // left in the service, or the header keeps showing a patient banner this screen has no context
    // for. Especially load-bearing here: this screen's own patient pickers are per-selection state,
    // deliberately NOT the global "current patient" (divergence D-5).
    this.patientService.clearPatient();

    // theData must exist before anything can prompt: the base's cancelForm only opens the
    // Unsaved-Changes modal when `theForm && theData` are both truthy.
    this.theData = this.theData ?? { OID: 0 };

    this.setTabAccess();
    this.theForm = this.getReactiveForm();

    this.initializePageTracking();
  }

  /**
   * Non-patient pill / audit init — mirrors `SystemSecurityComponent.initializePageTracking`, skipping
   * `beforeOnInit`'s `getPatDemo` for OIDs this screen does not have.
   */
  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0);
    const routeArr = this.moduleFunction.GetRouteParams(this.moduleFunction.DefaultRoute, this.functionCode, 0, 0, 0);

    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTabDescriptor?.label ?? '',
      Route: routeArr.join('/'),
      componentKey,
    });

    // Covers both sibling-switch delivery paths (a live `pillTabSwitch` emission when this shell is
    // already mounted, and a replayed `requestedSiblingFunctionCode` when it was just constructed for
    // the click). Called before the access-log call below reads `activeTabId()`, so a not-mounted-case
    // correction lands before it — otherwise a Favorite click for a sibling code would log Access
    // against the wrong tab. Mirrors files-and-interfaces.component.ts / system-security.component.ts.
    this.listenForSiblingTabSwitch(this.tabToFunctionCode, (tabId) => this.focusSiblingTab(tabId), this.destroyRef);

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = stored.isDirty;
        this.assignDataFromStorage(stored);
        // `setFormStatus()` reapplies `this.isDirty` onto `theForm` — without it, a pill restored with
        // a destination patient still picked would stay pristine until the next state change, and
        // Cancel/pill-close would skip the Unsaved-Changes prompt it should still show. The explicit
        // `setItemIsDirty` alongside it is the same one-way-latch fix `onMoveEncounterStateChange` needs
        // (see there) — `getOrInitializePill` may have found a pill whose stored dirty flag predates
        // this restore, and only an explicit call here can ever set it back to `false`.
        this.setFormStatus();
        this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
      }
    } else {
      // Access audit on first open only (the Create/Modify/Access matrix): a pill restore is not a new
      // access. Logged against the tab the user actually landed on, which can differ from the
      // requested code when that code's tab was not accessible.
      this.logAccessOnce();
    }

    this.updateMyFooter({ componentKey, description: this.activeTabDescriptor?.label ?? '' });

    // CF-005: the pill "X" must run the same path as Cancel, and the subscription has to be outside
    // the `fromStorage` branch — the footer only emits for the selected pill, and a freshly opened
    // pill must be able to close itself too.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /**
   * One Access entry for the shell, on first open.
   *
   * Not routed through `subSink`: an audit entry that has been earned must not be cancelled by a
   * teardown that happens to arrive first (the same reasoning `SystemSecurityComponent.logTabAccessLog`
   * documents).
   */
  private logAccessOnce(): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    const code = this.activeTabDescriptor?.functionCode ?? this.functionCode;
    if (!code) {
      // A reserved tab has no code, so there is no function to log an access against. Nothing is read
      // and nothing is shown, so there is also nothing to audit.
      return;
    }

    const accessLog = this.accesslogService.setAccessLogAction(AccessLogAction.Access, 0, GetDefaultAccessLog());

    // A system-wide utility with no record of its own: no patient, encounter, employee or record OID
    // at shell level. `GenericID` carries the function code so the tab is identifiable in the trail.
    // The move itself posts its own Modify entry, with both patient OIDs, from inside the tab.
    accessLog.FunctionCode = code;
    accessLog.GenericID = code;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accesslogService.addAuditLog(accessLog).subscribe({
      next: (response) => {
        if (!this.AccessLogID) {
          this.AccessLogID = response;
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /**
   * Switches to `tabId`'s tab exactly as a real click on it would — the `listenForSiblingTabSwitch`
   * callback for both delivery paths. `setActiveTab()` is a safe no-op before `ngAfterViewInit`; the
   * `selectedTab` set here is what that hook then picks up once the view exists.
   */
  private focusSiblingTab(tabId: PatientDataManagementTabId): void {
    const tab = this.accessibleTabs.find((candidate) => candidate.id === tabId);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }
    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
    this.syncPillToTab(tab.functionCode);
    this.setActiveTab();
  }

  /**
   * Keeps the URL and this pill's own `componentKey`/`route` in step with the active tab.
   *
   * Without it, `componentKey` stays fixed at whichever code first launched the pill, so a later
   * Favorite click on that code resolves "already open" against a URL that never changed and
   * `router.navigate()` to an identical URL is a silent no-op — the screen stays on whatever tab
   * happened to be showing. See `system-security.component.ts`'s `syncPillToTab` for the full trace.
   *
   * A no-op for a reserved tab (`functionCode: null`): there is no code to key the pill by, and
   * rewriting the URL's last segment to `null` would produce a route nothing can restore.
   *
   * `replaceState`, not `go`/`pushState`: a tab switch is not a navigable event a user should have to
   * step back through before leaving this screen.
   */
  private syncPillToTab(functionCode: MidasFunctions | null): void {
    if (!functionCode) {
      return;
    }
    this.functionCode = functionCode;
    this.updateMyFooter({ componentKey: functionCode });

    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = functionCode;
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.updateMyFooter({ route: newUrl });
    this.location.replaceState(newUrl);
  }

  /**
   * Restores the tab the user left, after the base's `selectTab(0)`.
   *
   * Also shows the no-access bar, which is inert until told to show. `hasNoAccessibleTab` is decided from
   * permissions read in `ngOnInit`, so by this hook the branch — and therefore the `@ViewChild` — is
   * already settled; the `?.` covers the ordinary case where the user *does* have access and the element
   * does not exist. `show()` is async on the component, and nothing here depends on its completion.
   */
  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    void this.noAccessBar?.nativeElement?.show?.();
    if (this.selectedTab) {
      this.setActiveTab();
    }
  }

  /**
   * Tab switching never saves and is never gated on dirty state — there is nothing to save.
   *
   * It does, however, release Record Delete's session lock on the way out (D-4). Switching away is an
   * exit path the tab itself cannot see — it stays mounted, so neither `ngOnDestroy` nor `cleanupPage`
   * fires — and the lock it may hold is the one Merge Patient, Merge Encounter and Move Encounter share,
   * so leaving it held would lock the user out of the very tab they just switched to.
   */
  override onTabSelect(event): void {
    super.onTabSelect(event);

    const name: string = event?.detail?.name ?? '';
    const tab = this.accessibleTabs.find((candidate) => candidate.label === name);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }

    if (this.activeTabId() === PatientDataManagementTabId.RecordDelete) {
      this.releaseRecordDeleteLock();
    }

    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
    this.syncPillToTab(tab.functionCode);
  }

  // ---------------------------------------------------------------------------
  // Locks
  // ---------------------------------------------------------------------------

  /**
   * Releases the encounter lock the Move Encounter tab holds when the page is torn down for good.
   *
   * Overridden rather than relying on `super`'s `lockingService.removeLock(lockOID)` because those are
   * two different server routines: `removeLock` posts to `CoreController.UnlockFunction` (SessionID +
   * FuncCode + LockID), while `EncMoveGetEncData` takes an ordinary record lock that legacy releases by
   * id through `LockRelease` (`ModuleBaseForm.LockRelease`). `super.cleanupPage(0)` is called with an
   * explicit 0 so the base still does the pill purge and patient clear but does not also call the wrong
   * routine.
   *
   * Reached from every exit path: Cancel, pill close, and route discard.
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseHeldLock(lockOID);
    this.releaseRecordDeleteLock();
    super.cleanupPage(0);
  }

  /**
   * Releases the **session-scoped** merge/delete lock (`PatMergeUnlock`) the Record Delete tab's server
   * handler takes per delete — divergence D-4.
   *
   * A third lock mechanism, distinct from both of the two above: `PatMergeLock(patOID, 0, SessionID)` is
   * keyed by *session*, not by record or by function, and it is **shared** with Merge Patient, Merge
   * Encounter and Move Encounter. That sharing is what makes a missed release worse than it looks — a
   * lock this tab strands does not merely block itself, it blocks every sibling utility for the rest of
   * the session, and the legacy WinForms client too, since all of them contend over the same globref.
   *
   * The server already releases in a `finally` on every outcome (success, refusal, lock rejection,
   * failure, exception — legacy leaks it on the failure path, deliberately corrected). This is the
   * safety net for the one case the server cannot cover: a request that never arrived, or whose response
   * was lost after it locked. Needs no lock id, and unlocking a session that holds none is a no-op.
   *
   * Gated on `recordDeleteState`: only a delete can have taken the lock, and only a tab that reported
   * state can have performed one, so an untouched tab issues no call.
   *
   * Not routed through `subSink`, for the same reason `releaseHeldLock` is not — this runs during
   * teardown, and a cancelled release is exactly the stranded lock it exists to prevent.
   */
  private releaseRecordDeleteLock(): void {
    if (!this.recordDeleteState) {
      return;
    }
    this.recordDelete.releaseLock().subscribe({
      error: (err) => console.error('Unable to release the record delete session lock', err),
    });
  }

  /**
   * Fire-and-forget release of the encounter lock.
   *
   * Deliberately **not** routed through `subSink`: this runs while the page is being torn down, and
   * `ngOnDestroy` -> `subSink.unsubscribe()` would cancel the in-flight request, leaving the encounter
   * locked for everyone — including the legacy WinForms client, which shares the same globref.
   * Releasing an already-released or zero lock is a server-side no-op, so calling it twice is safe;
   * that matters because the tab releases the same lock on its own exit paths.
   */
  private releaseHeldLock(extraLockId?: number): void {
    const ids = new Set<number>();
    const stateLockId = this.moveEncounterState?.lockId ?? 0;
    if (stateLockId > 0) {
      ids.add(stateLockId);
    }
    if (extraLockId > 0) {
      ids.add(extraLockId);
    }
    if (this.moveEncounterState) {
      this.moveEncounterState = { ...this.moveEncounterState, lockId: 0 };
    }

    ids.forEach((lockId) => {
      this.encMove.releaseLock(lockId).subscribe({
        error: (err) => console.error(`Unable to release encounter lock ${lockId}`, err),
      });
    });
  }

  /**
   * The tab's state, mirrored up on every transition.
   *
   * Kept on `theData` as well as in the field, because `getDataToStore` is called by the base at
   * arbitrary times (including from `ngOnDestroy`, after the tab may already be gone) and reads
   * `theData`.
   */
  onMoveEncounterStateChange(state: MoveEncounterState): void {
    this.moveEncounterState = state;
    this.moveEncounterPanelOpen.set(state.panelOpen);
    this.theData = { ...(this.theData ?? { OID: 0 }), moveEncounter: state };

    // Dirty tracking: `cancelForm`'s Unsaved-Changes prompt (Cancel, pill close) reads `theForm.dirty`,
    // and `getDataToStore` persists `this.isDirty` — `setFormStatus()` (the base's own helper) keeps
    // the two in sync from this one flag, the same contract every other module's isDirty already
    // follows, rather than a second, form-only one. Scoped to a destination pick specifically, per the
    // confirmed requirement — opening the panel or picking only a source patient is not a pending edit.
    this.isDirty = state.destinationPatientOID > 0;
    this.setFormStatus();

    // `setFormStatus()` only touches `theForm` — the base's own `ngDoCheck` (:364-366) is a one-way
    // latch onto `openItemsService`'s pill-level dirty flag: it sets it to `true` whenever `theForm` is
    // dirty, but nothing anywhere clears it back to `false` when the form goes pristine again.
    // `cancelForm`'s guard ORs both flags together, so without this explicit reset, closing the
    // sidebar's own panel (which correctly clears `theForm`) left the PAGE-level pill still reporting
    // dirty forever after — a stale Unsaved-Changes prompt on a page with nothing left to save.
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  /**
   * The Record Delete tab's state, mirrored up on every transition.
   *
   * Kept on `theData` for the same reason as Move Encounter's: `getDataToStore` reads `theData`, and it
   * can be called after the tab is already gone.
   *
   * **It deliberately does not touch the dirty flag.** Nothing on that tab is pending — the delete is
   * immediate and irreversible — so there is no unsaved edit to warn about. More importantly, the
   * Unsaved-Changes modal that `isDirty` arms carries a "Save Changes" button that routes through
   * `onSave` and would therefore *perform a permanent delete* from a prompt about losing edits. The
   * cross-tab obligation this tab does have is the lock release in `onTabSelect` / `cleanupPage`, not a
   * dirty flag.
   */
  onRecordDeleteStateChange(state: RecordDeleteState): void {
    this.recordDeleteState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), recordDelete: state };
  }

  /**
   * A deletion succeeded.
   *
   * **Resets, never closes** — product **R34** / divergence D-11. Legacy ends a whole-patient delete with
   * `btnCancel.PerformClick()`; here the user stays in the function with the pill and the sibling tabs
   * open, and the tab itself has already cleared or refreshed and re-offered Patient Lookup. So this is
   * emphatically **not** `afterSuccessfulSave` (which calls `cleanupPage` + `router.navigate`), and there
   * is no `pillCloseEvent` on this path.
   *
   * The tab posts its own Delete audit entry (with the entry log's id, the scope's OIDs and
   * `PatDeleteGlobal`), so nothing generic is logged here either — a second, less specific entry would
   * misreport which record was removed.
   *
   * The pill's stored state is refreshed so a reopen cannot resurrect a scope pointing at a record that
   * no longer exists.
   */
  onRecordDeleteSucceeded(): void {
    this.isDirty = false;
    this.setFormStatus();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.saveDataToSessionStorage();
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected getDataToStore(): PatientDataManagementStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: this.theData ?? { OID: 0 },
      activeTabId: this.activeTabId() ?? this.allTabs[0].id,
      selectedTab: this.selectedTab,
      accessLogID: this.AccessLogID,
      isDirty: this.isDirty,
    };
  }

  /**
   * Restores the pill.
   *
   * Session storage is client-writable, so everything coming out of it is untrusted: the active tab is
   * accepted only if it names a tab this user can actually see, and the Move Encounter state is passed
   * to the tab through its own defensive `applyState` (which coerces every field, including the lock
   * id, so a tampered value cannot become a lock id a save would send).
   */
  protected assignDataFromStorage(stored: PatientDataManagementStorageEntity): void {
    if (!stored) {
      return;
    }

    this.theData = stored.theData ?? this.theData;
    this.moveEncounterState = this.theData?.moveEncounter ?? null;
    this.restoredMoveEncounterState = this.moveEncounterState;
    this.moveEncounterPanelOpen.set(this.moveEncounterState?.panelOpen ?? false);

    // Same one-shot hand-down, same untrusted source. The Record Delete tab's own `applyState` coerces
    // every field and routes the stored `scope` into a *separate* signal from live selections, so a
    // hand-edited scope can never outlive the tree refetch it is checked against.
    this.recordDeleteState = this.theData?.recordDelete ?? null;
    this.restoredRecordDeleteState = this.recordDeleteState;

    if (stored.activeTabId && this.accessibleTabs.some((tab) => tab.id === stored.activeTabId)) {
      this.activeTabId.set(stored.activeTabId);
      this.selectedTab = this.activeTabDescriptor?.label ?? this.selectedTab;
    }
  }

  // ---------------------------------------------------------------------------
  // Template helpers
  // ---------------------------------------------------------------------------

  /** True when this tab is rendered — i.e. the user has access to its function code. */
  isTabRendered(tabId: PatientDataManagementTabId): boolean {
    return this.accessibleTabs.some((tab) => tab.id === tabId);
  }

  /** True when this tab is selected. */
  isTabActive(tabId: PatientDataManagementTabId): boolean {
    return this.activeTabId() === tabId;
  }

  /** One tab's descriptor, by id. */
  tabDescriptor(tabId: PatientDataManagementTabId): PatientDataManagementTabDescriptor | undefined {
    return this.allTabs.find((tab) => tab.id === tabId);
  }

  /** One tab's caption. */
  tabLabel(tabId: PatientDataManagementTabId): string {
    return this.tabDescriptor(tabId)?.label ?? '';
  }

  /** The active tab's descriptor. */
  get activeTabDescriptor(): PatientDataManagementTabDescriptor | undefined {
    const id = this.activeTabId();
    return this.allTabs.find((tab) => tab.id === id);
  }

  /** Opens the help document for the active tab, falling back to the help index when unmapped. */
  onHelpRequested(): void {
    this.helpService?.loadHelpDocument(this.activeTabHelpKey());
  }
}
