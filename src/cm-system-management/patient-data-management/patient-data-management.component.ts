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
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';

import { AccessLog, AccessLogAction, AccessLogApplication, Dictionary, MidasFunctions } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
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
import { EncFacilityChangeDataService } from 'src/cm-services/system-management/enc-facility-change.service';
import { EncMergeDataService } from 'src/cm-services/system-management/enc-merge.service';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';
import { PatMergeDataService } from 'src/cm-services/system-management/pat-merge.service';
import { SuspectDuplicateDataService } from 'src/cm-services/system-management/suspect-duplicate.service';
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
  EncFacilityChangeState,
  MergeEncounterState,
  MergePatientState,
  MoveEncounterState,
  RecordDeleteState,
  SuspectDuplicateState,
} from './models/patient-data-management-tab';
import {
  MULTI_TAB_UNSAVED_CHANGES_TITLE,
  multiTabUnsavedChangesMessage,
  singleTabUnsavedChangesMessage,
  SUSPECT_DUPLICATE_PENDING_REQUESTS_MESSAGE,
} from './patient-data-management.constants';
import { PatientDataManagementTestIds } from './patient-data-management.testids';
import { ChangeEncounterFacilitySidebarComponent } from './tabs/change-encounter-facility/change-encounter-facility-sidebar/change-encounter-facility-sidebar.component';
import { ChangeEncounterFacilityTabComponent } from './tabs/change-encounter-facility/change-encounter-facility-tab.component';
import { MergeEncounterTabComponent } from './tabs/merge-encounter/merge-encounter-tab.component';
import { MergePatientTabComponent } from './tabs/merge-patient/merge-patient-tab.component';
import { MoveEncounterSidebarComponent } from './tabs/move-encounter/move-encounter-sidebar/move-encounter-sidebar.component';
import { MoveEncounterTabComponent } from './tabs/move-encounter/move-encounter-tab.component';
import { messageToHtml } from './tabs/record-delete/record-delete.constants';
import { RecordDeleteTabComponent } from './tabs/record-delete/record-delete-tab.component';
import { SuspectDuplicateTabComponent } from './tabs/suspect-duplicate/suspect-duplicate-tab.component';

/**
 * System Management -> Patient / Encounter Data.
 *
 * The shared shell for the five legacy System Manager patient/encounter data-correction utilities
 * (divergence D-2). **All five tabs are now implemented**, so no tab renders placeholder scaffolding
 * any more (`ReservedTabComponent` is consequently no longer referenced from here): Change Encounter
 * Facility (`CFAC`, legacy `SystemManager/EncFacilityChange.vb`, task 18.28), Move Encounter (`MVENC`,
 * `SystemManager/EncMove.vb`, 18.27), Merge Patient (`MG`) and Merge Encounter (`MGENC`) — the two
 * halves of `SystemManager/PatEncMerge.vb`, 18.26a/b — and Record Delete (`PTDEL`,
 * `SystemManager/PatDelete.vb`, 18.25).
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
    ChangeEncounterFacilityTabComponent,
    ChangeEncounterFacilitySidebarComponent,
    MoveEncounterTabComponent,
    MoveEncounterSidebarComponent,
    MergeEncounterTabComponent,
    RecordDeleteTabComponent,
    MergePatientTabComponent,
    SuspectDuplicateTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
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
   * Derived from the descriptors rather than hand-written, so a tab appears here the moment it gains a
   * function code — which is how Change Encounter Facility (`CFAC`) entered this map when 18.28 landed,
   * with no edit needed here. The `!!tab.functionCode` filter remains because a codeless tab could never
   * be the target of a Favorite or mega-menu click, and mapping one would register a `null` key no
   * emission can ever match. **All five tabs now carry a real code**, so the filter is currently a no-op.
   */
  private readonly tabToFunctionCode = Object.fromEntries(
    PATIENT_DATA_MANAGEMENT_TABS.filter((tab) => !!tab.functionCode).map((tab) => [tab.id, tab.functionCode])
  ) as Record<PatientDataManagementTabId, MidasFunctions>;

  private readonly destroyRef = inject(DestroyRef);
  private readonly encMove = inject(EncMoveDataService);
  /**
   * Injected for the **merge-lock release** in `cleanupPage` alone.
   *
   * The Merge Encounter tab releases its own lock on its own exit paths, but page/pill teardown is the
   * one path the tab cannot see — and this lock is session-keyed against the shared globref, so a
   * missed release would lock that patient for every session including the legacy WinForms client.
   */
  private readonly encMerge = inject(EncMergeDataService);
  private readonly recordDelete = inject(RecordDeleteDataService);

  /**
   * Injected for the **Change Encounter Facility lock release** in `cleanupPage` alone — page/pill
   * teardown is the one exit path the tab cannot see for itself. This is an ordinary *record* lock on the
   * selected encounter (taken server-side by `EncFacilityChangeGet`, released by id), i.e. the same
   * mechanism Move Encounter's lock uses and a different one from the two session-keyed merge locks.
   */
  private readonly encFacilityChange = inject(EncFacilityChangeDataService);

  /**
   * Injected at the shell level for exactly one reason: releasing the Merge Patient lock from
   * `cleanupPage`, which runs while the tab is already being destroyed and so cannot delegate to it.
   */
  private readonly patMerge = inject(PatMergeDataService);

  /**
   * Injected for the **Suspected Duplicate queue-lock release** in `cleanupPage` alone — page/pill
   * teardown is the one exit path the tab cannot see for itself.
   *
   * This is a lock-**by-id** (like Move Encounter's and Change Encounter Facility's, unlike either
   * merge tab's session-keyed one): `SuspectDupGetDupMsg` returns a real `LockID`, so the release takes
   * it as an argument and is ownership-checked server-side against the session it was handed to.
   */
  private readonly suspectDuplicate = inject(SuspectDuplicateDataService);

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
   * Reference to the mounted Change Encounter Facility tab (task 18.28) — exactly the relationship
   * `moveEncounterTabComponent` has, for exactly the same reason: `<cm-change-encounter-facility-sidebar>`
   * is mounted HERE, at the shell level, inside the shared `.patient-data-management-sidebar-area`
   * wrapper, so the shell has to read that tab's signals and call its methods through this reference to
   * bind the panel's inputs and outputs.
   */
  @ViewChild(ChangeEncounterFacilityTabComponent)
  changeEncounterFacilityTabComponent?: ChangeEncounterFacilityTabComponent;

  /**
   * Reference to the mounted Merge Encounter tab (18.26b), the same relationship
   * `moveEncounterTabComponent` has. Used only by `saveForm()`, which must route the Unsaved-Changes
   * modal's *Save Changes* to whichever tab actually has the pending edit.
   */
  @ViewChild(MergeEncounterTabComponent) mergeEncounterTabComponent?: MergeEncounterTabComponent;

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
   * Reference to the mounted Merge Patient tab (task 18.26a). Unlike Move Encounter, this tab has no
   * docked sidebar — its single mutating action lives in its own content area — so this reference is
   * used only to dispatch the page-level Save (`saveForm()`) onto the tab's `mergePatient()`.
   */
  @ViewChild(MergePatientTabComponent) mergePatientTabComponent?: MergePatientTabComponent;

  /**
   * Reference to the mounted Suspected Duplicate tab (task 18.29). No docked sidebar and no mirrored
   * signals — the tab renders entirely inside its own template — so this is used only to dispatch the
   * page-level footer actions (`Process Requests` / `Clear All Requests`) and the Unsaved-Changes
   * modal's *Save Changes* onto the tab's own methods.
   */
  @ViewChild(SuspectDuplicateTabComponent) suspectDuplicateTabComponent?: SuspectDuplicateTabComponent;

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
   *
   * Merge Patient has no docked sidebar of its own (its single mutating action lives in the tab's own
   * content area), so this is the only tab that can ever open the shared sidebar wrapper.
   */
  readonly showMoveEncounterSidebar = computed(
    () => this.moveEncounterPanelOpen() && this.isTabActive(PatientDataManagementTabId.MoveEncounter)
  );

  /**
   * Shell-owned mirror of the Change Encounter Facility tab's `panelOpen` signal, on the same terms as
   * `moveEncounterPanelOpen`: set from that tab's `(stateChange)`, so the docked layout still reflects the
   * right state across a pill restore (before the tab's own view exists) and while the tab is momentarily
   * unmounted by a tab switch.
   */
  readonly encFacilityChangePanelOpen = signal(false);

  /**
   * The Change Encounter Facility panel's visibility, gated on its OWN tab being active — the same
   * one-panel-per-wrapper rule `showMoveEncounterSidebar` follows, which is what keeps a sidebar owned by
   * one tab from bleeding into another now that two tabs can open the shared wrapper.
   */
  readonly showEncFacilityChangeSidebar = computed(
    () => this.encFacilityChangePanelOpen() && this.isTabActive(PatientDataManagementTabId.ChangeEncounterFacility)
  );

  /** True when the shared sidebar wrapper should be docked open. */
  readonly showAnySidebar = computed(() => this.showMoveEncounterSidebar() || this.showEncFacilityChangeSidebar());

  /**
   * Shell-owned mirror of the Suspected Duplicate tab's queue length, set from its `(stateChange)` —
   * the same persister-not-owner relationship `moveEncounterPanelOpen` has to that tab's `panelOpen`.
   *
   * A **signal mirror rather than a read through `suspectDuplicateTabComponent`**, for two reasons that
   * both bite in the template: the `ViewChild` is `undefined` until the `sympl-tab`'s content projects
   * (so the footer would render enabled-looking on the frame that happens, and after a pill restore),
   * and reading a non-signal through a `?.` chain in a binding gives change detection nothing to track.
   * Mirroring it here lets {@link suspectDuplicateFooterLabels} be a real `computed()` instead of an
   * object literal reallocated on every change-detection tick.
   */
  readonly suspectDuplicatePendingCount = signal(0);

  /**
   * Shell-owned mirror of the Suspected Duplicate tab's `lockMessage`, same `(stateChange)`-sourced
   * relationship as {@link suspectDuplicatePendingCount} above (and for the identical reason — the
   * footer binding needs a signal, not a `ViewChild` read). `SuspectDuplicateState` already round-trips
   * `lockMessage` across a pill destroy/recreate (tab switch, Favorites reopen, leave-module-and-return),
   * so this mirror — and the footer's disabled state driven by it — survives those the same way.
   */
  readonly suspectDuplicateLockMessage = signal('');

  /**
   * The Suspected Duplicate footer's three labels — legacy's `btnCancel` / `btnClear` / `btnDoReqs`.
   *
   * `Process Requests` carries the queue count in parentheses once there is one, which is the design's
   * own affordance for "this button is about to do N irreversible things" and has no legacy equivalent
   * (legacy relies on its separate `lblReqs` banner). The count is dropped entirely at zero rather than
   * rendering `(0)`, since the button is disabled there anyway and `(0)` reads like a defect.
   */
  readonly suspectDuplicateFooterLabels = computed(() => {
    const count = this.suspectDuplicatePendingCount();
    return {
      cancel: 'Cancel',
      save: 'Clear All Requests',
      saveClose: count > 0 ? `Process Requests (${count})` : 'Process Requests',
      close: 'Close',
    };
  });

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
   * The latest Merge Encounter tab state, mirrored up via `(stateChange)`.
   *
   * Same persister-not-owner relationship as `moveEncounterState`. Note this one carries **no PHI** — it
   * is identifiers and verdicts only, deliberately, because `getDataToStore` writes to unencrypted
   * session storage and the merge cards' bodies are server-authored `Prompt`/`Value` rows whose
   * sensitivity the client cannot assess. `cleanupPage` reads `mergeLockHeld` off it.
   */
  private mergeEncounterState: MergeEncounterState | null = null;

  /** Merge state handed to the tab on creation after a pill restore, `null` on a fresh open. */
  restoredMergeEncounterState: MergeEncounterState | null = null;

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

  /**
   * The latest Merge Patient tab state, mirrored up via `(stateChange)` — persisted by `getDataToStore`
   * and read by `cleanupPage` when the tab is already being destroyed.
   *
   * Unlike `moveEncounterState` this carries no lock **id**, only `lockHeld`: the patient-merge lock is
   * keyed on the session (`PatMergeUnlock` takes a session id and nothing else), so the shell releases
   * "the session's merge lock" rather than a specific one.
   */
  private mergePatientState: MergePatientState | null = null;

  /** Merge Patient state handed to the tab on creation after a pill restore. */
  restoredMergePatientState: MergePatientState | null = null;

  /**
   * The latest Suspected Duplicate tab state, mirrored up via `(stateChange)` — the same
   * persister-not-owner relationship as `moveEncounterState`, and read by `cleanupPage` for the queue
   * lock id at a point where the tab is already being destroyed.
   *
   * Carries **no demographics** — see `SuspectDuplicateState`. This one matters more than on the
   * sibling tabs: that payload has named `SelectedPatSSN`/`SuspectedDupPatSSN` fields for two patients,
   * and `getDataToStore` writes to unencrypted session storage. What it does carry that nothing else
   * can reproduce is the **pending request queue**, which exists nowhere but the client until Process
   * Requests commits it.
   */
  private suspectDuplicateState: SuspectDuplicateState | null = null;

  /** Suspected Duplicate state handed to the tab on creation after a pill restore. */
  restoredSuspectDuplicateState: SuspectDuplicateState | null = null;

  /**
   * The latest Change Encounter Facility tab state, mirrored up via `(stateChange)` — the same
   * persister-not-owner relationship as `moveEncounterState`, and for the same two reasons:
   * `getDataToStore` writes it to session storage, and `cleanupPage` reads the **record lock id** out of it
   * at a point where the tab is already being destroyed and can no longer be asked.
   */
  private encFacilityChangeState: EncFacilityChangeState | null = null;

  /** Change Encounter Facility state handed to the tab on creation after a pill restore. */
  restoredEncFacilityChangeState: EncFacilityChangeState | null = null;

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
   * Handles the Unsaved Changes modal's "Save Changes" button when the user tries to leave the page
   * (Cancel, pill close) with pending edits. Direct footer button clicks are routed in `onSave()` instead,
   * which dispatches by active tab so validation errors show correctly even when nothing is selected.
   *
   * A no-op when the tab is not mounted, which cannot happen through the modal (the modal only shows
   * when `theForm.dirty`, which is only ever set once the tab exists to report a destination pick) but
   * is still checked so a call from anywhere else can never throw on a null `ViewChild`.
   *
   * **Dispatched to the tab that actually has the pending edit** — not to the active tab. Three tabs now
   * claim this one entry point (Merge Patient, Merge Encounter, Move Encounter) and their actions are not
   * interchangeable (a merge is irreversible; a move is not), and the page's dirty flag is the *union* of
   * all three, so the user can pick a merge duplicate, switch to a sibling tab, hit Cancel, and get the
   * Unsaved-Changes prompt for an edit that lives on the tab they are no longer looking at. Dispatching on
   * the active tab there would run nothing and silently discard the pending merge; dispatching on the
   * pending state performs it. All three tabs are mounted whenever accessible (never gated on
   * `isTabActive`), so every `ViewChild` reference stays valid regardless of which tab is visible.
   *
   * Checked in a fixed order — Merge Patient, then Merge Encounter, then Move Encounter — since at most
   * one can ever be genuinely pending (each tab clears its own state on completion) and the order costs
   * nothing when only one condition is ever true.
   *
   * Both Merge Encounter and Merge Patient are passed `false` — the tab resets to its default (empty)
   * state and the pill stays open, matching the footer button's own behaviour. The user can then close
   * the pill manually if they still wish to leave. See AB#1767619 (Merge Patient) for the original fix;
   * Merge Encounter was subsequently aligned to the same pattern.
   */
  public saveForm(): void {
    // Suspected Duplicate first — `false`, same as every other sibling below: the queue is a work list,
    // not a one-shot edit, so Save Changes here commits the pending requests and stays on the reloaded
    // queue in its default state rather than closing the pill. Legacy's own "There are pending
    // merge/remove requests. Do you wish to do them?" → Yes closes the form (`SuspectDuplicate.vb:637-651`),
    // but that close-after-commit behaviour is a deliberate divergence here, aligned to the footer
    // "Process Requests" button's own `processRequests(false)` and to Merge Patient/Merge Encounter's
    // AB#1767619 fix below — the user can still close the pill manually afterward if they want to leave.
    if (this.isSuspectDuplicatePending()) {
      this.suspectDuplicateTabComponent?.processRequests(false);
      return;
    }

    if (this.isMergePatientPending()) {
      this.mergePatientTabComponent?.mergePatient(false);
      return;
    }

    const mergeEncounterPending =
      (this.mergeEncounterState?.duplicateEncounterOID ?? 0) > 0 ||
      (this.mergeEncounterState?.keeperEncounterOID ?? 0) > 0;
    if (mergeEncounterPending) {
      // AB#1767619 (same fix as Merge Patient): pass false so the Unsaved-Changes "Save Changes" path
      // behaves like the footer "Merge encounter" button — the tab resets to empty and the pill stays open.
      this.mergeEncounterTabComponent?.mergeEncounter(false);
      return;
    }

    // Change Encounter Facility, on the same "dispatch to the tab that actually has the pending edit"
    // rule: a facility picked but not yet applied is what made the page dirty, so it is what this Save
    // must perform. Its own `changeFacility()` re-validates before it does anything, and emits
    // `changeSucceeded` on success, which is what actually closes the page.
    if (this.isEncFacilityChangePending()) {
      this.changeEncounterFacilityTabComponent?.changeFacility();
      return;
    }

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
   * A completed facility change, on identical terms to `onMoveEncounterSucceeded`: `noAccessLog: true`
   * because the tab already posted the specific `Modify` row (carrying `IncorrectFacilityOID` — the
   * pre-change facility, which only the client knows), and the fourth argument is omitted so
   * `afterSuccessfulSave` does not fire a second toast over the tab's own.
   *
   * Bound for parity with, and on the same contract as, `(moveSucceeded)`: both tabs deliberately keep the
   * pill open after their own in-panel action, so neither actually emits today. The binding exists so that
   * the shell-driven save-then-leave path is already wired if that decision is revisited, rather than the
   * output silently having no listener.
   */
  onEncFacilityChangeSucceeded(): void {
    this.afterSuccessfulSave(true, false, false);
  }

  /**
   * Kept for parity with `onMoveEncounterSucceeded` and in case a future caller passes `closeOnSuccess:
   * true`. Today nothing does — `saveForm()` was aligned to pass `false` (same as Merge Patient, see
   * AB#1767619), so this handler is never reached. If it ever fires, it closes the page on the same
   * terms as the other siblings: `noAccessLog: true` (the tab already posted the Modify row) and the
   * fourth argument omitted (no second toast).
   */
  onMergeEncounterSucceeded(): void {
    this.afterSuccessfulSave(true, false, false);
  }

  /**
   * A completed patient merge that should close the page. The Merge Patient tab emits `mergeSucceeded`
   * solely when called as `mergePatient(true)`; since AB#1767619 nothing does — both the footer button and
   * `saveForm()` pass `false` and keep the pill open. The binding is kept for parity with the siblings.
   *
   * Same contract as `onMoveEncounterSucceeded`: the tab's own success path has already reset its state,
   * toasted, and posted the detailed Modify entry naming **both** patient OIDs, so `noAccessLog: true`
   * stops the base posting a second, less specific one and the omitted fourth argument stops a second
   * toast. `cleanupPage`/`router.navigate` still run, so a Save-and-close from the Unsaved-Changes modal
   * actually leaves the page.
   */
  onMergePatientSucceeded(): void {
    this.afterSuccessfulSave(true, false, false);
  }

  /**
   * Page-level footer: `true`/`false` = Save & close / Save (this screen only shows Save & close,
   * via `[showSave]="false"`), `null` = a split-button option (none here). Mirrors
   * `SystemSecurityComponent.onSave` — `saveForm()` takes no argument because the Move Encounter
   * action is atomic; there is no "stay open after Move" state to distinguish.
   *
   * Routes to the correct tab's action based on which tab is active, so each tab can show its own
   * validation errors even when nothing is selected.
   */
  onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }

    // Route to the active tab's method directly so validation errors show correctly
    if (this.isTabActive(PatientDataManagementTabId.RecordDelete)) {
      this.recordDeleteTabComponent?.requestDelete();
      return;
    }
    // Footer "Merge encounter" button — closeOnSuccess:false so the reconciliation notice (D-13)
    // survives. The Unsaved-Changes "Save Changes" path uses saveForm() → mergeEncounter(true).

    if (this.isTabActive(PatientDataManagementTabId.MergePatient)) {
      this.mergePatientTabComponent?.mergePatient(false);
      return;
    }

    if (this.isTabActive(PatientDataManagementTabId.MergeEncounter)) {
      this.mergeEncounterTabComponent?.mergeEncounter(false);
      return;
    }

    // Footer "Process Requests (N)" — `closeOnSuccess: false`, so the tab stays on a freshly reloaded
    // queue. A reviewer works a queue rather than one pair, and every shipped sibling here keeps its
    // pill open after its own action for the same reason. Legacy closes the form instead
    // (`SuspectDuplicate.vb:1271-1274`) — a deliberate divergence, recorded on `processRequests`.
    if (this.isTabActive(PatientDataManagementTabId.SuspectDuplicate)) {
      this.suspectDuplicateTabComponent?.processRequests(false);
      return;
    }

    // For Move Encounter or other tabs, use saveForm which handles Unsaved Changes flow
    this.saveForm();
  }

  /**
   * Footer "Clear All Requests" — Suspected Duplicate only.
   *
   * Routed through the footer's `showSave` (secondary) slot rather than a hand-built button, which is
   * what gives this tab its three-action footer (`Exit review` / `Clear All Requests` /
   * `Process Requests`) out of `cm-form-footer`'s existing three slots, with no change to the shared
   * footer component. See the template for why the slot mapping lands the buttons in the right visual
   * order.
   */
  onClearRequests(): void {
    if (this.isTabActive(PatientDataManagementTabId.SuspectDuplicate)) {
      this.suspectDuplicateTabComponent?.clearAllRequests();
    }
  }

  /**
   * The Suspected Duplicate footer's `(save)` output, which carries **two different actions** because
   * this tab uses both save slots: `false` is the secondary button (Clear All Requests) and `true` is
   * the primary one (Process Requests).
   *
   * Split out into a named handler rather than a ternary in the template: the two branches do opposite
   * things (one discards the queue, one commits it irreversibly), and that is not a distinction to bury
   * in a binding expression.
   */
  onSuspectDuplicateFooterSave(saveAndClose: boolean | null): void {
    if (saveAndClose === false) {
      this.onClearRequests();
      return;
    }
    this.onSave(saveAndClose);
  }

  /**
   * Kept for parity with `onMergeEncounterSucceeded`/`onMergePatientSucceeded`, in case a future caller
   * passes `processRequests(true)`. Today nothing does — `saveForm()` was aligned to pass `false` (the
   * queue is a work list, not a one-shot edit: Save Changes from the Unsaved-Changes modal now commits
   * and stays on the reloaded queue, matching the footer "Process Requests" button), so this handler is
   * never reached. If it ever fires, it closes the page on the same terms as the other siblings:
   * `noAccessLog: true` (the tab already posted its own Modify entry) and the omitted fourth argument
   * (no second toast). `cleanupPage` is also what would release the queue lock, which this screen's
   * commit (unlike `EncMoveSet`) does not release for us.
   */
  onSuspectDuplicateProcessed(): void {
    this.afterSuccessfulSave(true, false, false);
  }

  /**
   * Footer Cancel — routes through {@link closeShell}, the one gate every way of closing this page
   * shares with the pill's own "X" (`pillCloseEvent`, in `initializePageTracking`).
   */
  onCancel(): void {
    this.closeShell(false);
  }

  /**
   * The single gate every "close this page" path must go through — today that is the footer Cancel
   * button above and the pill's own "X" — so neither can silently skip whichever warning the other
   * shows. `closeDirtyForm` is threaded through unchanged from `pillCloseEvent`'s own flag: when some
   * upstream flow (e.g. a forced logout) has already decided this page closes regardless of dirty state,
   * this gate must not re-prompt either.
   *
   * A single active tab still gets the base class's own Unsaved-Changes modal (`cancelForm`'s existing
   * `theForm.dirty` check) — one tab's pending edit is one thing to reason about, and that modal already
   * names the fact there is one. **Two or more** active tabs at once is different: closing would discard
   * several, unrelated pieces of in-progress work in a single action, so this raises its own warning
   * naming every affected tab first — reusing Record Delete's own confirm-before-destructive-action shape
   * (`openMessage`, warning icon, No/Yes, value read back with no `formsaved` gate) rather than inventing
   * a new modal pattern. Confirming "Yes" there bypasses the base modal via `cancelForm`'s existing
   * `closeDirtyForm` escape hatch, straight into `leavePage()` — the same lock-release/audit/navigate
   * logic every other Cancel already runs, not a second copy of it.
   */
  private closeShell(closeDirtyForm: boolean): void {
    if (!closeDirtyForm) {
      const activeTabNames = this.dirtyPatientDataManagementTabNames();
      if (activeTabNames.length > 1) {
        this.confirmMultiTabUnsavedChanges(activeTabNames);
        return;
      }
      // Suspected Duplicate, alone, gets legacy's own verbatim question instead of the generic
      // "unsaved changes in this tab" wording — the base modal's Cancel/Discard/Save buttons already
      // ARE legacy's YesNoCancel, so only the sentence needed replacing. Checked before the generic
      // single-tab branch below, and only when it is the sole dirty tab: with two tabs pending, the
      // multi-tab warning above has already named them both and a per-tab sentence would contradict it.
      if (
        activeTabNames.length === 1 &&
        activeTabNames[0] === this.tabLabel(PatientDataManagementTabId.SuspectDuplicate)
      ) {
        this.cancelForm(
          this.theForm,
          this.theData,
          this.accessLog,
          closeDirtyForm,
          messageToHtml(SUSPECT_DUPLICATE_PENDING_REQUESTS_MESSAGE)
        );
        return;
      }
      if (activeTabNames.length === 1) {
        // Names the one dirty tab in the base class's own modal via its `customMessage` override — the
        // modal only actually shows when `theForm.dirty` is also true (this list is broader than that:
        // Record Delete never sets it, and the other four tabs' own bar for "dirty" is narrower than
        // "any activity" — see `computeIsDirty()`), so a merely-picked-but-incomplete tab still leaves
        // silently, exactly as before; this only changes what the popup says when it was already going
        // to show. Passed through `messageToHtml()` — the same `[innerHTML]` sink the multi-tab warning
        // renders into — so the tab name's own line actually breaks instead of collapsing.
        this.cancelForm(
          this.theForm,
          this.theData,
          this.accessLog,
          closeDirtyForm,
          messageToHtml(singleTabUnsavedChangesMessage(activeTabNames[0]))
        );
        return;
      }
    }
    this.cancelForm(this.theForm, this.theData, this.accessLog, closeDirtyForm);
  }

  /**
   * The footer "X" on an *inactive* pill (this screen navigated away from, not currently mounted)
   * doesn't go through `closeShell` — there is no mounted component for `pillCloseEvent` to reach.
   * Instead the footer remounts this screen (restoring from pill storage) and leaves
   * `pendingCancelPillIndex` set; the base's `ngAfterViewInit` -> `checkPendingCancel()`
   * (`modulecomponent.ts`) then calls `cancelForm` directly, bypassing `closeShell` entirely — so left
   * un-overridden this third path skips not just the single-tab tab-naming the other two paths already
   * get, but the multi-tab warning too. Routed through `closeShell` instead, the same gate `onCancel`
   * and the pill "X" already share, rather than duplicating its branching here.
   */
  protected override checkPendingCancel(): void {
    const isTargeted = this.openItemsService.pendingCancelPillIndex === this.footerItemIndex;
    if (isTargeted || this.authenticationService.loggingOut) {
      if (this.authenticationService.loggingOut) {
        this.functionCode = null;
      }
      if (isTargeted) {
        this.openItemsService.pendingCancelPillIndex = null;
      }
      this.closeShell(false);
    }
  }

  /**
   * The cross-tab Unsaved-Changes warning `closeShell` raises when more than one tab has activity.
   *
   * Button labels/roles mirror the base class's own single-tab Unsaved-Changes modal exactly (`Cancel` —
   * tertiary, closes the modal, nothing else happens — and `Discard Changes` — secondary, the destructive
   * path) rather than a bare Yes/No, so the choice reads the same way across both the single- and
   * multi-tab prompts. `Discard Changes` bypasses the base modal via `cancelForm`'s own `closeDirtyForm`
   * escape hatch straight into `leavePage()` — the same lock-release/audit/navigate logic every other
   * Cancel already runs, so "release every lock and close" is not a second copy of that logic.
   *
   * Guarded on `modalService.getModalsCount() === 0`, the same re-entrancy check `cancelForm` itself uses
   * before it calls `modalService.show(...)` — `openMessage` has no such guard of its own, so without this
   * a double Cancel-click (or Cancel racing the pill's own "X") would stack a second identical modal on
   * top of the first instead of no-op'ing like every other Unsaved-Changes prompt in the app does.
   *
   * The subscription is routed through `subSink` (unlike the base class's own `openMessage` callers, which
   * self-unsubscribe only on first emission) because `modalService.onHide` is one `EventEmitter` shared by
   * every modal in the app: if this component were destroyed while the warning was still open — a forced
   * navigation away, not a button click — an un-sunk subscription would keep listening for the *next*
   * unrelated modal anywhere in the app to close and then call `cancelForm` on an already-destroyed
   * instance. `ngOnDestroy` already calls `subSink.unsubscribe()`, so this closes that window for free.
   */
  private confirmMultiTabUnsavedChanges(tabNames: string[]): void {
    if (this.modalService.getModalsCount() !== 0) {
      return;
    }
    const onHide = this.openMessage(
      MULTI_TAB_UNSAVED_CHANGES_TITLE,
      messageToHtml(multiTabUnsavedChangesMessage(tabNames)),
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
        {
          text: 'Discard Changes',
          value: 'Discard',
          buttonType: MessageButtonType.secondary,
          action: MessageAction.save,
        },
      ]
    );
    let confirmSubscription: Subscription | undefined;
    confirmSubscription = onHide?.subscribe(() => {
      confirmSubscription?.unsubscribe();
      if (this.messageRef?.content?.value === 'Discard') {
        this.cancelForm(this.theForm, this.theData, this.accessLog, true);
      }
    });
    if (confirmSubscription) {
      this.subSink.sink = confirmSubscription;
    }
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
      (tab) =>
        !tab.functionCode || this.authenticationService.getSubLevelSecurityLevelForFunction(tab.functionCode) >= 0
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

    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTabDescriptor?.label ?? '',
      // Use the actual router URL (path only, no query params or fragment) rather than
      // GetRouteParams(...).join('/') — the latter produces a double slash ('/patient-data-management//CFAC')
      // because DefaultRoute ends with '/' and GetRouteParams returns ['/patient-data-management/', functionCode].
      // The double slash means subsequent route lookups in getOrInitializePill fail once the stored pill's
      // route is later rewritten to a clean URL by syncPillToTab. Mirrors system-security.component.ts.
      Route: this.router.url.split('?')[0].split('#')[0],
      componentKey,
    });

    // AB#1762452 (issue 1): when APIs are slow, a destroyed HomeComponent's async continuation
    // (`loadClientOnlyURL` awaits getSystemInfo then encryptString) finally calls its own
    // initializePageTracking() → getOrInitializePill → selectItem(homeIndex), which deselects this pill,
    // then hideSelf() → hidePill() → notifyPillEvent. `hidePill` never clears `selected`, so the Home
    // pill ends up selected-but-hidden and no visible pill looks selected — which the user sees after the
    // Patient Look-up round trip simply because that interaction is long enough for the continuation to
    // land. Re-assert selection on each notifyPillEvent so this pill stays selected while alive.
    // Same guard as system-security.component.ts.
    this.subSink.sink = this.openItemsService.notifyPillEvent.subscribe(() => {
      const myPill = this.openItemsService.getItem(this.footerItemIndex);
      if (myPill && !myPill.isHidden && !myPill.selected) {
        this.openItemsService.selectItem(this.footerItemIndex);
      }
    });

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
    }

    // Set footer AFTER assignDataFromStorage so activeTabDescriptor reflects the restored tab rather
    // than the stale initial-route tab. Still before listenForSiblingTabSwitch so the sync
    // not-mounted-case replay (requestedSiblingFunctionCode → syncPillToTab) can override componentKey
    // without being overwritten by this call. Mirrors system-security.component.ts.
    this.updateMyFooter({ componentKey, description: this.activeTabDescriptor?.label ?? '' });

    // Covers both sibling-switch delivery paths (a live `pillTabSwitch` emission when this shell is
    // already mounted, and a replayed `requestedSiblingFunctionCode` when it was just constructed for
    // the click). Called before the access-log call below reads `activeTabId()`, so a not-mounted-case
    // correction lands before it — otherwise a Favorite click for a sibling code would log Access
    // against the wrong tab. Mirrors files-and-interfaces.component.ts / system-security.component.ts.
    this.listenForSiblingTabSwitch(this.tabToFunctionCode, (tabId) => this.focusSiblingTab(tabId), this.destroyRef);

    if (!fromStorage) {
      // Access audit on first open only (the Create/Modify/Access matrix): a pill restore is not a new
      // access. Logged against the tab the user actually landed on, which can differ from the
      // requested code when that code's tab was not accessible. Routed through the same
      // `logTabAccessOnce` gate every later tab switch uses, so switching away and back to this same
      // tab within the visit never logs Access twice.
      this.logTabAccessOnce(this.activeTabDescriptor);
    }

    // CF-005: the pill "X" must run the same path as Cancel, and the subscription has to be outside
    // the `fromStorage` branch — the footer only emits for the selected pill, and a freshly opened
    // pill must be able to close itself too. Routed through `closeShell` (not `cancelForm` directly) so
    // the pill "X" gets the identical cross-tab check the footer Cancel button does.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeShell(!!event.closeDirtyForm);
      }
    });
  }

  /**
   * Which tabs have already logged their once-per-session Access entry, and the `AccessLogID` each of
   * them logged it under. Mirrors `SystemSecurityComponent`'s own `accessLoggedTabs` (`Set`) /
   * `tabAccessLogIds` (`Map`) pairing exactly: the Set is the "don't log Access twice for the same tab"
   * gate, checked and marked *before* the POST fires so a fast double-call (e.g. re-selecting a tab
   * during a slow request) can't double-log while the first is still in flight; the Map exists so a
   * *later* Modify entry for the same tab (Move Encounter, Change Facility, a merge, a delete) updates
   * that same row instead of inserting an unrelated second one.
   */
  private readonly accessLoggedTabs = new Set<PatientDataManagementTabId>();
  private readonly tabAccessLogIds = new Map<PatientDataManagementTabId, number>();

  /**
   * The once-per-tab-per-session Access gate — call this, never {@link logTabAccessLog} directly, for an
   * Access entry. Mirrors `SystemSecurityComponent.logTabAccessOnce` exactly.
   */
  private logTabAccessOnce(tab: PatientDataManagementTabDescriptor | undefined): void {
    if (!tab || this.accessLoggedTabs.has(tab.id)) {
      return;
    }
    this.accessLoggedTabs.add(tab.id);
    this.logTabAccessLog(tab, AccessLogAction.Access);
  }

  /**
   * Returns the tab-specific access log ID for the given tab, or 0 if the tab hasn't logged an Access
   * entry yet. Used to pass the correct access log ID to each tab component so server-side Modify entries
   * update the correct row (AB#1767077).
   */
  getTabAccessLogId(tabId: PatientDataManagementTabId): number {
    return this.tabAccessLogIds.get(tabId) ?? 0;
  }

  /**
   * Writes one audit entry against the given tab's function code. Reused for both the first-open Access
   * entry (from `initializePageTracking`, replacing the old shell-level `logAccessOnce`) and every later
   * tab switch, so a user reaching Move Encounter, Merge Patient, Merge Encounter, or Record Delete via
   * the mega menu (which always lands on Change Encounter Facility first) or a Favorite deep-linking
   * straight to one of them still gets an Access entry for the tab they actually land on, not just the
   * one the page happened to open on.
   *
   * Not routed through `subSink`: an audit entry that has been earned must not be cancelled by a
   * teardown that happens to arrive first (the same reasoning `SystemSecurityComponent.logTabAccessLog`
   * documents).
   */
  private logTabAccessLog(tab: PatientDataManagementTabDescriptor, action: AccessLogAction): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    // Prefer accessLogCode when set: MGENC is a routing discriminator that has no IRIS FunctionList
    // entry, so access logs must use the real function code MG instead.
    const code = tab.accessLogCode ?? tab.functionCode;
    if (!code) {
      // A reserved tab has no code, so there is no function to log an access against. Nothing is read
      // and nothing is shown, so there is also nothing to audit.
      return;
    }

    let accessLog: AccessLog;
    const existingId = this.tabAccessLogIds.get(tab.id);

    // AB#1778958: a close (Cancel) exits the tab's own Access row
    const isExit = action === AccessLogAction.Cancel;
    if (tab.id === PatientDataManagementTabId.SuspectDuplicate && !isExit) {
      // AB#1771383: this exact field set — no more, no less — is confirmed live to produce exactly
      // one Access row for SDUP, matching legacy's own AccessLog payload. Built as its own literal
      // rather than `GetDefaultAccessLog()` + deletions, since that shared builder's shape (meant for
      // every other PDM tab, which DO want `GenericID`/`FocusName`/etc.) kept growing a field this
      // confirmed-working payload doesn't have — deleting fields one at a time after the fact is how
      // the previous round missed some of them. This is the one tab where the whole shape is pinned.
      //
      // `satisfies Pick<AccessLog, ...>` (not a plain `AccessLog`-typed literal) is what actually
      // guarantees this stays pinned: TypeScript's excess-property check only fires for a literal
      // checked against an object type with a CLOSED key set, so narrowing to exactly these 18 keys
      // here means a future edit that adds one more field fails to compile, instead of silently
      // widening the request the way `GetDefaultAccessLog()`'s broader shape did every round so far.
      accessLog = {
        Action: AccessLogAction.Access,
        DataSaved: false,
        DictionaryNumber: Dictionary.None,
        DictionaryOID: 0,
        EmployeeOID: 0,
        EmerAccessActivateorEnd: false,
        EncounterOID: 0,
        EntryLog: true,
        FunctionCode: code,
        NonPatientName: '',
        OID: 0,
        PatientOID: 0,
        UserDefinitionOID: 0,
        IncorrectFacilityOID: 0,
        IncorrectPatientOID: 0,
        IncorrectEncounterOID: 0,
        DataDeletedUsingFunction: false,
        Application: AccessLogApplication.Web,
      } satisfies Pick<
        AccessLog,
        | 'Action'
        | 'DataSaved'
        | 'DictionaryNumber'
        | 'DictionaryOID'
        | 'EmployeeOID'
        | 'EmerAccessActivateorEnd'
        | 'EncounterOID'
        | 'EntryLog'
        | 'FunctionCode'
        | 'NonPatientName'
        | 'OID'
        | 'PatientOID'
        | 'UserDefinitionOID'
        | 'IncorrectFacilityOID'
        | 'IncorrectPatientOID'
        | 'IncorrectEncounterOID'
        | 'DataDeletedUsingFunction'
        | 'Application'
      >;
    } else {
      accessLog = this.accesslogService.setAccessLogAction(action, existingId, GetDefaultAccessLog());

      // A system-wide utility with no record of its own: no patient, encounter, employee or record
      // OID at shell level. `GenericID` carries the function code so the tab is identifiable in the
      // trail. The mutating action itself posts its own Modify entry, with both patient OIDs, from
      // inside the tab.
      accessLog.FunctionCode = code;
      accessLog.GenericID = code;
      accessLog.EncounterOID = 0;
      accessLog.PatientOID = 0;
      accessLog.EmployeeOID = 0;
      accessLog.IncorrectPatientOID = 0;
      accessLog.NonPatientName = null;
      accessLog.EntryLog = !isExit;
      accessLog.OID = isExit ? existingId : 0;
      // PatientEncMerge = 'E'/'P' tells the server to display "MERGE (Encounter)"/"MERGE (Patient)"
      // in the Function column of the access log report. Legacy sets this on every access log entry
      // for the PatEncMerge form. Empty string when not a merge tab.
      if (tab.patientEncMerge) {
        accessLog.PatientEncMerge = tab.patientEncMerge;
      }

      if (accessLog.Action === null) {
        return;
      }
    }

    this.accesslogService.addAuditLog(accessLog).subscribe({
      next: (response) => {
        if (!existingId && !isExit) {
          this.tabAccessLogIds.set(tab.id, response);
          if (!this.AccessLogID) {
            this.AccessLogID = response;
          }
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
   * It does, however, release the two **session-scoped** merge/delete locks any of the five tabs may be
   * holding on the way out. Switching away is an exit path none of them can see on their own — every tab
   * stays mounted (Alloy's `<sympl-tabs>` hides an inactive tab rather than destroying it), so neither
   * that tab's own `ngOnDestroy` nor the shell's `cleanupPage` fires for it.
   *
   * Move Encounter's and Change Encounter Facility's own **record** locks are deliberately NOT released
   * here (unlike an earlier version of this method, which released all five unconditionally). Record
   * Delete's/Merge Patient's/Merge Encounter's locks are session-keyed housekeeping locks with no
   * cross-screen contention story; releasing them on tab-switch-away is still correct (D-4). But Move
   * Encounter and Change Encounter Facility are the same *record* lock legacy's two independent MDI child
   * forms each take and hold until closed — switching which one has focus never released either in
   * legacy, and same-session cross-tab contention (confirmed live against legacy: lock encounter X in
   * Move Encounter, then open the same encounter in Change Encounter Facility — legacy shows the lock
   * message and goes read-only) can only ever be detected on the *second* tab if the *first* tab's lock is
   * still standing when it checks. Releasing it here on the way out — before the sibling tab ever gets a
   * chance to see it — silently defeated `EncounterCrossScreenLockRegistry` every time: the very case this
   * method's own long-standing comment worried about ("picking an encounter... then working in a sibling
   * tab, left it locked with nothing on screen to say so") was not a bug to fix by releasing it; it was the
   * missing lock-contention UI this shell now has. The lock still releases correctly on every path that
   * *is* legacy's own close: Cancel, a different encounter picked on the same tab, and page/pill teardown
   * (`cleanupPage`, which still calls both unconditionally, same as before).
   *
   * It also logs the tab being switched TO, via `logTabAccessOnce` — mirrors
   * `SystemSecurityComponent.onTabSelect`'s own `ensureTabLoaded`/`logTabAccessOnce` pairing (the Access
   * matrix requires one entry per function a user actually reaches, not just the one they land on).
   * Without this, only the tab the page opened on ever got an Access entry — clicking through the other
   * four left no audit trail for them at all, whether the page was reached via the mega menu (which lands
   * on Change Encounter Facility) or a Favorite deep-linking straight to a different tab.
   */
  override onTabSelect(event): void {
    super.onTabSelect(event);

    const name: string = event?.detail?.name ?? '';
    const tab = this.accessibleTabs.find((candidate) => candidate.label === name);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }

    this.releaseHeldEncounterMergeLock();
    this.releaseRecordDeleteLock();
    this.releaseHeldPatientMergeLock();
    // The **Suspected Duplicate queue lock is deliberately NOT released here**, on the same reasoning
    // that exempts Move Encounter's and Change Encounter Facility's record locks above: it is a
    // lock-by-id over a record (here, the whole review queue) that legacy holds for as long as its MDI
    // form is open, and switching which window has focus never released it in legacy either. The web
    // equivalent of "the form is still open" is "the pill is still open", which a tab switch does not
    // change. Releasing it here would also strand the tab: it stays mounted across a tab switch
    // (`<sympl-tabs>` hides rather than destroys), so it would come back holding a zeroed lock id with
    // a populated queue and no way to release anything. It still releases on every path that IS legacy's
    // own close — each re-filter, the post-commit reload, and page/pill teardown via `cleanupPage`.
    // (The task file proposed releasing on tab-switch-away; this is a deliberate departure from it.)

    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
    this.syncPillToTab(tab.functionCode);
    this.logTabAccessOnce(tab);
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
  /** AB#1778958: tab ids are not kept with the pill, so every tab's Access row other than AccessLogID (which the
   * pill keeps and the base class closes) is closed when the page goes away - a pill switch included. */
  override ngOnDestroy(): void {
    this.closeTabAccessRows();
    super.ngOnDestroy();
  }

  private closeTabAccessRows(): void {
    this.allTabs
      .filter((tab) => this.tabAccessLogIds.get(tab.id) > 0 && this.tabAccessLogIds.get(tab.id) !== this.AccessLogID)
      .forEach((tab) => this.logTabAccessLog(tab, AccessLogAction.Cancel));
    this.tabAccessLogIds.clear();
  }

  override cleanupPage(lockOID?: number): void {
    this.closeTabAccessRows();
    this.releaseHeldLock(lockOID);
    this.releaseHeldFacilityChangeLock();
    this.releaseHeldEncounterMergeLock();
    this.releaseRecordDeleteLock();
    this.releaseHeldPatientMergeLock();
    this.releaseHeldSuspectDuplicateLock();
    super.cleanupPage(0);
  }

  /**
   * Fire-and-forget release of the **Suspected Duplicate queue** lock on page/pill teardown.
   *
   * Released **by id**, like Move Encounter's and Change Encounter Facility's and unlike either merge
   * lock: `SuspectDupGetDupMsg` returns a real `LockID`. The tab releases it on the paths it can see
   * (every re-filter, and after `Exit review`'s commit); this is the one it cannot — teardown, where the
   * tab is already being destroyed and only the mirrored state still holds the id.
   *
   * **This release is more load-bearing here than on any sibling tab**, because unlike `EncMoveSet` the
   * commit does *not* consume the lock — so there is no path on which the server frees it for us. A
   * missed release leaves the whole review queue locked for every session, including the legacy WinForms
   * client, which contends over the same globref.
   *
   * Deliberately **not** routed through `subSink`, for the same reason as `releaseHeldLock`: teardown
   * would cancel the in-flight request, which is exactly the stranded lock this exists to prevent. The
   * id is zeroed first so a second teardown path cannot release a since-recycled id belonging to another
   * session; releasing an already-released lock is a server-side no-op, so the double release (tab +
   * shell) is safe.
   */
  private releaseHeldSuspectDuplicateLock(): void {
    const lockId = this.suspectDuplicateState?.lockId ?? 0;
    if (!(lockId > 0)) {
      return;
    }
    this.suspectDuplicateState = { ...this.suspectDuplicateState, lockId: 0 };

    this.suspectDuplicate.releaseLock(lockId).subscribe({
      error: (err) => console.error(`Unable to release the suspected duplicate queue lock ${lockId}`, err),
    });
  }

  /**
   * Fire-and-forget release of the **Change Encounter Facility** record lock on page/pill teardown.
   *
   * Released **by id**, like Move Encounter's and unlike either merge lock: `EncFacilityChangeGet` takes an
   * ordinary record lock on the selected encounter and legacy releases it through `LockRelease`
   * (`EncFacilityChange.vb`'s own `CleanUpForm`). The tab releases it on every exit path it can see; this is
   * the one it cannot — teardown, where the tab is already being destroyed and only the mirrored state still
   * has the id.
   *
   * Deliberately **not** routed through `subSink`, for the same reason as `releaseHeldLock`: teardown would
   * cancel the in-flight request and leave the encounter locked for every session, including the legacy
   * WinForms client, which contends over the same Cache globref. The id is zeroed first so a second teardown
   * path cannot release a since-recycled id belonging to another session. Releasing an already-released lock
   * is a server-side no-op, so the double release (tab + shell) is safe.
   */
  private releaseHeldFacilityChangeLock(): void {
    const lockId = this.encFacilityChangeState?.lockId ?? 0;
    if (!(lockId > 0)) {
      return;
    }
    this.encFacilityChangeState = { ...this.encFacilityChangeState, lockId: 0 };

    this.encFacilityChange.releaseLock(lockId).subscribe({
      error: (err) => console.error(`Unable to release encounter lock ${lockId}`, err),
    });
  }

  /**
   * Fire-and-forget release of the **Merge Encounter** lock, which is a different animal from the record
   * lock above: `PatMergeLock` locks the *patient* for the *session* and returns a message rather than a
   * lock id, and `PatMergeUnlock(SessionID)` takes only the session — so there is no id to pass, only a
   * flag to check.
   *
   * Deliberately **not** routed through `subSink`, for the same reason as `releaseHeldLock`: teardown
   * would cancel the request, and a session-keyed patient lock left standing blocks every session
   * including the legacy WinForms client, which shares the same globref. Releasing when nothing is held
   * is a server-side no-op, so the double release (tab + shell) is safe.
   */
  private releaseHeldEncounterMergeLock(): void {
    if (!this.mergeEncounterState?.mergeLockHeld) {
      return;
    }
    this.mergeEncounterState = { ...this.mergeEncounterState, mergeLockHeld: false };
    this.encMerge.releaseLock().subscribe({
      error: (err) => console.error('Unable to release the merge lock', err),
    });
  }

  /**
   * Releases the **session-scoped** merge/delete lock (`PatMergeUnlock`) the Record Delete tab's server
   * handler takes per delete — divergence D-4.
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
   * Fire-and-forget release of the **Merge Patient** lock on page teardown.
   *
   * Separate from `releaseHeldLock` and `releaseHeldEncounterMergeLock` because these are three
   * different mechanisms, not variations of one: the encounter record lock is released **by id**
   * (`LockRelease`), while both merge locks are released **by session** (`PatMergeUnlock`) and have no id
   * at all — merging any of these would mean inventing an id for something that has none.
   *
   * Deliberately **not** routed through `subSink`, for the same reason as `releaseHeldLock`: this runs
   * while the page is being torn down, and `ngOnDestroy` -> `subSink.unsubscribe()` would cancel the
   * in-flight request and leave both patients locked for the rest of the session — including for the
   * legacy WinForms client, which contends over the same Cache globref.
   *
   * Guarded on `lockHeld` so a page that never took the lock does not post a pointless request, and the
   * flag is cleared first so a second teardown path cannot fire it twice (harmless server-side, but the
   * guard is what makes that fact untested rather than relied on).
   */
  private releaseHeldPatientMergeLock(): void {
    if (!this.mergePatientState?.lockHeld) {
      return;
    }

    this.mergePatientState = { ...this.mergePatientState, lockHeld: false, lockMessage: '' };

    this.patMerge.releaseLock().subscribe({
      error: (err) => console.error('Unable to release the patient merge lock', err),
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
    this.isDirty = this.computeIsDirty();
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
   * The Change Encounter Facility tab's state, mirrored up on every transition — the same contract as
   * `onMoveEncounterStateChange`, including the two-flag dirty reset (`setFormStatus()` for `theForm`, plus
   * the explicit `setItemIsDirty` because the base's `ngDoCheck` latch only ever sets that flag `true` and
   * nothing clears it back).
   *
   * Kept on `theData` as well as in the field, because `getDataToStore` is called by the base at arbitrary
   * times — including from `ngOnDestroy`, after the tab may already be gone — and reads `theData`.
   */
  onEncFacilityChangeStateChange(state: EncFacilityChangeState): void {
    this.encFacilityChangeState = state;
    this.encFacilityChangePanelOpen.set(state.panelOpen);
    this.theData = { ...(this.theData ?? { OID: 0 }), encFacilityChange: state };

    this.isDirty = this.computeIsDirty();
    this.setFormStatus();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  /**
   * The Merge Encounter tab's state, mirrored up on every transition — same contract as
   * `onMoveEncounterStateChange`, including the two-flag dirty reset (`setFormStatus()` for `theForm`,
   * plus the explicit `setItemIsDirty` because the base's `ngDoCheck` latch only ever sets that flag
   * `true` and nothing clears it).
   *
   * **Dirty on *either* card populated**, not just the second. A merge in progress is a pending
   * irreversible action from the first pick onward: the duplicate pick alone has already taken the
   * patient lock's prerequisite state and cleared any keeper, so leaving at that point is something the
   * user should be asked about.
   */
  onMergeEncounterStateChange(state: MergeEncounterState): void {
    this.mergeEncounterState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), mergeEncounter: state };

    this.isDirty = this.computeIsDirty();
    this.setFormStatus();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  /**
   * The Record Delete tab's state, mirrored up on every transition.
   *
   * Kept on `theData` for the same reason as Move Encounter's: `getDataToStore` reads `theData`, and it
   * can be called after the tab is already gone.
   *
   * **It deliberately does not touch the dirty flag.** Nothing on that tab is pending — the delete is
   * immediate and irreversible — so there is no unsaved edit to warn about.
   */
  onRecordDeleteStateChange(state: RecordDeleteState): void {
    this.recordDeleteState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), recordDelete: state };
  }

  /**
   * The Suspected Duplicate tab's state, mirrored up on every transition — same contract as
   * `onMoveEncounterStateChange`, including keeping it on `theData` because `getDataToStore` is called
   * by the base at arbitrary times (including from `ngOnDestroy`, after the tab may already be gone).
   *
   * Dirty is folded into the same `computeIsDirty()` union, scoped to **a non-empty request queue** —
   * this tab's exact analogue of Move Encounter's "destination picked". Note the asymmetry with the
   * other tabs: here a pending edit is not a *selection*, it is a batch of decisions the reviewer has
   * explicitly recorded and which exist nowhere but this client until committed. Losing them silently
   * would discard real work, which is why the gate is "any queued request" rather than anything
   * narrower.
   */
  onSuspectDuplicateStateChange(state: SuspectDuplicateState): void {
    this.suspectDuplicateState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), suspectDuplicate: state };
    this.suspectDuplicatePendingCount.set((state?.pendingMerge?.length ?? 0) + (state?.pendingRemove?.length ?? 0));
    this.suspectDuplicateLockMessage.set(state?.lockMessage ?? '');

    this.isDirty = this.computeIsDirty();
    this.setFormStatus();

    // Same one-way-latch reset as the Move Encounter handler: the base's `ngDoCheck` only ever sets the
    // pill-level dirty flag to true, so without this explicit clear, processing or clearing the queue
    // would leave the PILL reporting dirty forever and every later exit would raise a stale prompt.
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  onRecordDeleteSucceeded(): void {
    this.isDirty = false;
    this.setFormStatus();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.saveDataToSessionStorage();
  }

  /**
   * The Merge Patient tab's state, mirrored up on every transition — same contract as
   * `onMoveEncounterStateChange`, including keeping it on `theData` because `getDataToStore` is called by
   * the base at arbitrary times (including from `ngOnDestroy`, after the tab may already be gone).
   *
   * Dirty is folded into the same `computeIsDirty()` union as the other two tabs, scoped to a
   * **complete, distinct pair** — the merge's exact analogue of Move Encounter's "destination picked":
   * one patient selected is not yet a pending change, and two selections that are the same patient can
   * never be committed. Anything wider would raise an Unsaved-Changes prompt on a page with nothing to
   * save.
   */
  onMergePatientStateChange(state: MergePatientState): void {
    this.mergePatientState = state;
    this.theData = { ...(this.theData ?? { OID: 0 }), mergePatient: state };

    this.isDirty = this.computeIsDirty();
    this.setFormStatus();

    // Same one-way-latch reset as the Move Encounter handler: the base's `ngDoCheck` only ever sets the
    // pill-level dirty flag to true, so without this explicit clear, closing the panel leaves the PILL
    // reporting dirty forever and every later exit raises a stale Unsaved-Changes prompt.
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.isDirty);
  }

  /**
   * The page's dirty flag, as the **union** of every tab's pending edit.
   *
   * Computed rather than assigned per tab because three tabs now write this one flag, and a tab
   * reporting *its* state cleared must not clear a sibling tab's still-pending edit — the user would
   * otherwise leave a picked-but-unmerged encounter (or patient pair) behind with no Unsaved-Changes
   * prompt. Each tab contributes its own condition; the page is dirty if any of them holds. Also used by
   * `saveForm()` (via `isMergePatientPending()`/the inline Merge Encounter check) to dispatch to whichever
   * tab actually has the pending edit, not the merely-active one.
   */
  private computeIsDirty(): boolean {
    const movePending = (this.moveEncounterState?.destinationPatientOID ?? 0) > 0;
    const mergeEncounterPending =
      (this.mergeEncounterState?.duplicateEncounterOID ?? 0) > 0 ||
      (this.mergeEncounterState?.keeperEncounterOID ?? 0) > 0;
    return (
      movePending ||
      mergeEncounterPending ||
      this.isMergePatientPending() ||
      this.isEncFacilityChangePending() ||
      this.isSuspectDuplicatePending()
    );
  }

  /**
   * Whether the Suspected Duplicate tab has queued decisions waiting to be committed.
   *
   * Extracted so `saveForm()` can dispatch on the same condition `computeIsDirty()` raised the prompt
   * for, without the two drifting apart — the same reason `isMergePatientPending()` and
   * `isEncFacilityChangePending()` exist.
   *
   * Reads the mirrored state rather than the tab, so it is still correct while the tab is unmounted or
   * already being destroyed.
   */
  private isSuspectDuplicatePending(): boolean {
    const state = this.suspectDuplicateState;
    return (state?.pendingMerge?.length ?? 0) > 0 || (state?.pendingRemove?.length ?? 0) > 0;
  }

  /**
   * Whether the Change Encounter Facility tab has a pending change — a locked encounter *and* a new
   * facility chosen. That pair is this tab's exact analogue of Move Encounter's "destination picked": with
   * only the encounter selected there is nothing to apply and nothing to warn about, and without the lock
   * the change cannot be performed at all. Extracted so `saveForm()` can dispatch on the same condition
   * `computeIsDirty()` raised the prompt for, without the two drifting apart.
   *
   * `lockId > 0` is required here too, matching `changeFacility()`'s own `NO_LOCK_HELD_MESSAGE` guard — a
   * restored pill state can carry a stale `selectedEncounterOID`/`newFacilityOID` pair with a since-zeroed
   * or expired lock, and without this check that state would still raise the Unsaved-Changes prompt, whose
   * "Save Changes" dispatches straight into `changeFacility()`'s own guard — surfacing a confusing second
   * modal instead of the dirty flag never having been raised at all.
   */
  private isEncFacilityChangePending(): boolean {
    const state = this.encFacilityChangeState;
    return (state?.selectedEncounterOID ?? 0) > 0 && (state?.newFacilityOID ?? 0) > 0 && (state?.lockId ?? 0) > 0;
  }

  /**
   * Whether the Merge Patient tab has a complete, distinct pair chosen — its exact analogue of Move
   * Encounter's "destination picked". Extracted out of `computeIsDirty()` so `saveForm()` can check this
   * one tab's condition without duplicating it (and without the two ever silently drifting apart).
   */
  private isMergePatientPending(): boolean {
    const state = this.mergePatientState;
    return (
      (state?.sourcePatientOID ?? 0) > 0 &&
      (state?.destinationPatientOID ?? 0) > 0 &&
      state.sourcePatientOID !== state.destinationPatientOID
    );
  }

  /**
   * The display names (from `PATIENT_DATA_MANAGEMENT_TABS`) of whichever of Change Encounter Facility,
   * Move Encounter, Merge Patient, or Merge Encounter currently has a patient (or encounter pair)
   * selected — read by Record Delete's own `openWindowsRefusal()` gate so its refusal message can name
   * the specific tab(s), rather than the generic "close all other windows" text Step 4 uses for pills
   * outside this shell.
   *
   * **Why Record Delete needs this at all.** In legacy, `EncFacilityChange.vb`, `EncMove.vb`,
   * `PatEncMerge.vb` and `PatDelete.vb` are four *separate* MDI child forms, each self-registering into
   * `FormsCollection.Forms` (`ModuleBaseForm`'s own base behaviour) — so `PatDelete`'s
   * `FormsOpenForPatient` scan naturally caught "one of the other three is open" the exact same way it
   * catches any other open window (see the tautology proof on `record-delete-tab.component.ts`'s own
   * `openWindowsRefusal()`). Collapsing all five into tabs of one shell/pill (this shell's own design) is
   * what makes `IGNORED_OPEN_ITEM_ROUTE` deliberately exclude this shell's own pill from that scan — and
   * without this signal, that exclusion would leave a real gap legacy never had: a sibling tab holding a
   * picked (and possibly locked) patient or encounter would go completely unnoticed by a delete attempted
   * from the same shell's Record Delete tab.
   *
   * Deliberately broader than `computeIsDirty()`'s per-tab predicates: those gate the Unsaved-Changes
   * prompt on a *complete* pending edit (both sides of a pair, a lock held), but the data-corruption risk
   * here starts the moment ANY patient is picked on a sibling tab, complete or not — Move Encounter's own
   * source patient, picked before any destination or lock, is already enough to want that tab left alone.
   */
  /**
   * Last array this method returned, kept so an unchanged result can be handed back **by reference**
   * rather than as a freshly-allocated array every call.
   *
   * Load-bearing, not tidiness: this method is bound as `[activeSiblingTabNames]="…()"` in the template
   * (Record Delete's own `@Input()`), which Angular's change detection runs on every cycle. A plain
   * `[]`/`.push()` allocation returns a new reference every time even when the *contents* have not
   * changed, and a new reference is exactly what Angular treats as "the input changed" — so the child
   * tab would see a constant stream of changed-input signals for a value that, in practice, is stable
   * for almost every tick.
   */
  private cachedActiveTabNames: string[] = [];

  activePatientDataManagementTabNames(): string[] {
    const names: string[] = [];
    if ((this.encFacilityChangeState?.sourcePatientOID ?? 0) > 0) {
      names.push(this.tabLabel(PatientDataManagementTabId.ChangeEncounterFacility));
    }
    if ((this.moveEncounterState?.sourcePatientOID ?? 0) > 0) {
      names.push(this.tabLabel(PatientDataManagementTabId.MoveEncounter));
    }
    if ((this.mergePatientState?.sourcePatientOID ?? 0) > 0) {
      names.push(this.tabLabel(PatientDataManagementTabId.MergePatient));
    }
    // `patientOID` is derived from `duplicateEncounterOID` and never picked directly (D-2) — checking the
    // encounter OIDs themselves is the direct "has the user picked something" signal.
    if (
      (this.mergeEncounterState?.duplicateEncounterOID ?? 0) > 0 ||
      (this.mergeEncounterState?.keeperEncounterOID ?? 0) > 0
    ) {
      names.push(this.tabLabel(PatientDataManagementTabId.MergeEncounter));
    }
    // Record Delete is deliberately NOT included here: this method's one consumer today
    // (`[activeSiblingTabNames]` on `<cm-record-delete-tab>`, Step 5 of its own `openWindowsRefusal()`)
    // reads it as "which OTHER tab is active", and Record Delete itself always has a patient loaded while
    // it is the one asking — including it here would make every delete attempt see itself as its own
    // blocking sibling. `dirtyPatientDataManagementTabNames()` adds Record Delete back in for the one
    // caller (the Cancel/close gate) that genuinely means "any of the five tabs, including this one" —
    // AB#1770549: that caller also needed this method's broader "patient loaded" tabs replaced with the
    // narrow "has a pending save" ones for the other four, which is why it is no longer built from this
    // method directly (see that method's own doc comment).

    const unchanged =
      names.length === this.cachedActiveTabNames.length &&
      names.every((name, i) => name === this.cachedActiveTabNames[i]);
    if (!unchanged) {
      this.cachedActiveTabNames = names;
    }
    return this.cachedActiveTabNames;
  }

  /**
   * The tabs to name in the Cancel/pill-close Unsaved-Changes prompt — genuinely **pending, unsaved**
   * edits only, plus Record Delete's own "a patient is loaded" inclusion (kept deliberately, see below).
   *
   * AB#1770549: this used to delegate to {@link activePatientDataManagementTabNames}, which is
   * deliberately *broader* than "has a pending edit" — it means "has a patient loaded at all", because
   * its real job is the cross-tab data-corruption guard (`siblingTabsUsingPatients`): a sibling tab that
   * merely has a patient loaded, pending edit or not, is reason enough to refuse a delete. That breadth
   * is correct there and wrong here. Reusing it for this prompt meant a tab whose own change had already
   * been saved — `sourcePatientOID` deliberately stays non-zero after a successful save; see
   * `onChangeSucceeded`'s "the pill deliberately stays open and the source patient stays loaded" — kept
   * being listed as having unsaved changes forever after, as soon as *any other* tab's genuine pending
   * edit triggered this prompt. Each row below instead reuses the exact same narrow predicate
   * {@link computeIsDirty} itself gates on, so a tab only appears here when it is part of why the prompt
   * fired in the first place.
   *
   * Record Delete is the one deliberate exception, carried over unchanged: it is never part of
   * `computeIsDirty()`'s union (a delete is immediate, nothing is ever "pending" to save), but a loaded
   * delete-candidate patient still deliberately earns a mention here — this is the one caller that means
   * "any of the five tabs has activity worth asking about", not "has a pending save".
   *
   * Not cached: this is read once per close attempt, not once per change-detection tick from a template
   * binding, so the reference-stability concern {@link activePatientDataManagementTabNames} has does not
   * apply here.
   */
  private dirtyPatientDataManagementTabNames(): string[] {
    const names: string[] = [];
    if (this.isEncFacilityChangePending()) {
      names.push(this.tabLabel(PatientDataManagementTabId.ChangeEncounterFacility));
    }
    if ((this.moveEncounterState?.destinationPatientOID ?? 0) > 0) {
      names.push(this.tabLabel(PatientDataManagementTabId.MoveEncounter));
    }
    if (this.isMergePatientPending()) {
      names.push(this.tabLabel(PatientDataManagementTabId.MergePatient));
    }
    if (
      (this.mergeEncounterState?.duplicateEncounterOID ?? 0) > 0 ||
      (this.mergeEncounterState?.keeperEncounterOID ?? 0) > 0
    ) {
      names.push(this.tabLabel(PatientDataManagementTabId.MergeEncounter));
    }
    if ((this.recordDeleteState?.patientOID ?? 0) > 0) {
      names.push(this.tabLabel(PatientDataManagementTabId.RecordDelete));
    }
    // Suspected Duplicate counts as active only once it has queued decisions — merely paging the queue
    // changes nothing and should not make closing the page raise a warning. Deliberately NOT added to
    // `activePatientDataManagementTabNames()` above: that method's one consumer is Record Delete's
    // "which other tab is holding one of these patients" refusal, which matches on **patient OIDs** —
    // and this tab holds none. Everything it identifies is a *positional index* into a session global
    // (`SelectedPatTPOOID` into `^TPO(…,"SDUP")`, `SuspectedDupNumOID` into `^MSDUP`), resolvable to a
    // real `^MPT` OID only by an explicit `SuspectDupGetPatOIDs` call. So it cannot answer "are you
    // using patient 12345?" without a round trip per pair, and listing it there unconditionally would
    // block deletes it has no actual conflict with. Recorded as a real, narrow gap rather than faked.
    if (this.isSuspectDuplicatePending()) {
      names.push(this.tabLabel(PatientDataManagementTabId.SuspectDuplicate));
    }
    return names;
  }

  /**
   * Returns the display names of sibling tabs (OTHER than Merge Patient) that are currently using the
   * specified patient OID(s). Used by Merge Patient to refuse a merge when either the source or destination
   * patient is already in use by another tab in the same module.
   *
   * Checks Move Encounter, Change Encounter Facility, Merge Encounter, and Record Delete tabs.
   * Does NOT check the Merge Patient tab itself (since the caller is Merge Patient checking its own patients).
   *
   * Similar to {@link activePatientDataManagementTabNames} but filtered to specific patient OIDs and
   * excluding Merge Patient.
   */
  siblingTabsUsingPatients(patientOIDs: number[]): string[] {
    const names: string[] = [];
    const oidSet = new Set(patientOIDs.filter((oid) => oid > 0));

    if (oidSet.size === 0) {
      return names;
    }

    // Change Encounter Facility
    if (oidSet.has(this.encFacilityChangeState?.sourcePatientOID ?? 0)) {
      names.push(this.tabLabel(PatientDataManagementTabId.ChangeEncounterFacility));
    }

    // Move Encounter - check both source and destination
    const moveSource = this.moveEncounterState?.sourcePatientOID ?? 0;
    const moveDest = this.moveEncounterState?.destinationPatientOID ?? 0;
    if (oidSet.has(moveSource) || oidSet.has(moveDest)) {
      names.push(this.tabLabel(PatientDataManagementTabId.MoveEncounter));
    }

    // Merge Encounter - check patientOID
    if (oidSet.has(this.mergeEncounterState?.patientOID ?? 0)) {
      names.push(this.tabLabel(PatientDataManagementTabId.MergeEncounter));
    }

    // Record Delete
    if (oidSet.has(this.recordDeleteState?.patientOID ?? 0)) {
      names.push(this.tabLabel(PatientDataManagementTabId.RecordDelete));
    }

    return names;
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

    // Change Encounter Facility restores on the same terms and through the same one-shot hand-down. Its
    // tab's own `applyState` coerces every field — including the lock id, so a hand-edited session-storage
    // value can never become a lock id a change request would send.
    this.encFacilityChangeState = this.theData?.encFacilityChange ?? null;
    this.restoredEncFacilityChangeState = this.encFacilityChangeState;
    this.encFacilityChangePanelOpen.set(this.encFacilityChangeState?.panelOpen ?? false);

    // Merge Encounter state is identifiers + verdicts only; the tab re-GETs the card bodies in its own
    // `ngOnInit` (no PHI is persisted). Passed through the tab's defensive `applyState`, which coerces
    // every field because session storage is client-writable.
    this.mergeEncounterState = this.theData?.mergeEncounter ?? null;
    this.restoredMergeEncounterState = this.mergeEncounterState;

    // Same one-shot hand-down, same untrusted source. The Record Delete tab's own `applyState` coerces
    // every field and routes the stored `scope` into a *separate* signal from live selections, so a
    // hand-edited scope can never outlive the tree refetch it is checked against.
    this.recordDeleteState = this.theData?.recordDelete ?? null;
    this.restoredRecordDeleteState = this.recordDeleteState;

    // Merge Patient restores on the same terms: session storage is client-writable, so the state is
    // handed to the tab through its own defensive `applyState`, which coerces every field (including both
    // patient OIDs, so a tampered value cannot become an OID a merge would act on).
    this.mergePatientState = this.theData?.mergePatient ?? null;
    this.restoredMergePatientState = this.mergePatientState;

    // Suspected Duplicate restores on the same terms. Its state is positions, a lock id and the pending
    // request queue — no demographics at all — so the tab re-reads the pair itself in its own `ngOnInit`
    // from the stored anchor. Passed through the tab's defensive `applyState`, which coerces every field
    // and rebuilds each queued row property by property, so a hand-edited session-storage value can
    // never become a queue position (or a `MergeOption` direction) that a commit would act on.
    this.suspectDuplicateState = this.theData?.suspectDuplicate ?? null;
    this.restoredSuspectDuplicateState = this.suspectDuplicateState;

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
