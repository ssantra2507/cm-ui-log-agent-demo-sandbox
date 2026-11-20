import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  computed,
  effect,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  Validators,
  ValidatorFn,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Observable, of, timer } from 'rxjs';
import { catchError, filter, map, switchMap, take } from 'rxjs/operators';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';

import { AccessLogAction, MidasAuthType, MidasFunctions, SecurityDefn } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { ModalResponseButton } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { FormFooterComponent, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import {
  DictTermRef,
  ROLE_DEFINITION_TABS,
  USER_DEFINITION_TABS,
  UserDefinitionEntity,
  UserDefinitionLookup,
  UserDefinitionLookupItem,
  UserDefinitionStorageEntity,
  UserDefinitionTabDescriptor,
  UserDefinitionTabId,
  UserDefnRecord,
  UserDefnSystemSecurity,
  UserDefnTreeNodeDefinition,
} from 'src/cm-model/user-definition';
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
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { SYSTEM_MANAGER_SECURITY_OID } from './tabs/system-tab/system-security-tree/system-security-tree.component';
import { UserDefinitionEmailGroupsTabComponent } from './tabs/email-groups-tab/email-groups-tab.component';
import { UserDefinitionFacilitiesTabComponent } from './tabs/facilities-tab/facilities-tab.component';
import { UserDefinitionIndicatorsTabComponent } from './tabs/indicators-tab/indicators-tab.component';
import { UserDefinitionPayersTabComponent } from './tabs/payers-tab/payers-tab.component';
import { UserDefinitionSystemTabComponent } from './tabs/system-tab/system-tab.component';
import { UserDefinitionUserTabComponent } from './tabs/user-tab/user-tab.component';
import { UserDefinitionWorklistTabComponent } from './tabs/worklist-tab/worklist-tab.component';
import { UserDefinitionTestIds } from './user-definition.testids';

/**
 * The masked placeholder shown in the Password box for an active user.
 *
 * Legacy's `msDummyPsw` is 14 X's plus an ASCII-1 terminator so that a literal 14 X's is still a usable
 * password (UserDefinition.vb:3283-3284). The same trick is not needed here — the client sends
 * `NewPassword: null` when the box still holds this exact value, so the *identity* of the string is what
 * signals "unchanged", not its content — but the length is kept so the field looks the same as legacy's.
 */
const PASSWORD_PLACEHOLDER = '\u0001XXXXXXXXXXXXXX';

/**
 * Node-name prefixes excluded from both security trees. Seeker is out of scope for this migration, so its
 * branch is not rendered — see the engg-task's divergence table. An excluded security a record already
 * holds is still round-tripped, so hiding the branch never revokes it.
 */
const EXCLUDED_TREE_BRANCHES = ['seeker'];

/**
 * System Management -> System/User Securities -> **User Definition** (detail view).
 *
 * Legacy: `SystemManager/UserDefinition.vb` instantiated with `ServerClasses.Context.User`
 * (`MainMDI/GetFormInstance.vb:618`, `Case "DP"`).
 *
 * ### Function code: `DP`, single, no Inquiry sibling
 * The engg-task specified `USRDEFE`/`USRDEFI`; neither exists in `MidasFunctions` in either repo. The real
 * code is `DP` (and `ROLEDF` for Role Definition, which is 18.22). There is **no `DPI`**, so:
 * - `CMFunctionsTree.UserDefinition` declares `IDEdit` only. `getViewFromEdit('DP')` therefore returns
 *   `''`, which means the locked-record modal's **"Open as Read-Only"** relaunch cannot resolve an inquiry
 *   code and the user gets *"Available in desktop application only"* instead
 *   (`launch-paths-pattern.md` §3(g) consequence 1). That is faithful to legacy, which has one code and
 *   converts the *form* rather than the function — but it is a real limitation and is recorded here rather
 *   than papered over.
 * - Read-only is driven by the GET's `LockMessage`, the same arrangement `SystemSecurityController`
 *   documents for SD/SCM/CS.
 *
 * ### The lock
 * `UserDefnGet` **takes the lock** and returns `LockID`/`LockMessage`; legacy calls `HandleLockInfo` with
 * them immediately (UserDefinition.vb:3257). `UserOID = 0` is also the new-record call, and a non-empty
 * `LockMessage` on *that* is legacy's abort-the-Add condition (:3661-3670) — mirrored by
 * {@link handleLockInfo} refusing the load for a new entry, exactly as `ModuleBaseForm.HandleLockInfo`
 * does with *"Data cannot be entered at this time."*. The lock is released through
 * {@link cleanupPage}, which every exit path reaches.
 *
 * Because `FeatureLevel.System` pins `Navigation`'s pre-navigation `lockCheckID` to the constant `1`
 * (`navigation.ts`), that check always passes here and contributes nothing — the payload's own
 * `LockMessage` is the only real contention signal, so it is surfaced in a persistent message bar *and* a
 * one-per-session modal rather than silently degrading the form (CF-024's third mechanism).
 */
@Component({
  selector: 'cm-user-definition',
  standalone: true,
  // Alloy <sympl-tabs> needs unencapsulated styles for the tab chrome, as system-security does.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './user-definition.component.html',
  styleUrls: ['./user-definition.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    SelectFirstInvalidDirective,
    UserDefinitionUserTabComponent,
    UserDefinitionSystemTabComponent,
    UserDefinitionFacilitiesTabComponent,
    UserDefinitionPayersTabComponent,
    UserDefinitionIndicatorsTabComponent,
    UserDefinitionWorklistTabComponent,
    UserDefinitionEmailGroupsTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionComponent
  extends ModuleComponent<UserDefinitionEntity, UserDefinitionStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds = UserDefinitionTestIds.detail;
  readonly TabId = UserDefinitionTabId;
  protected readonly context = signal<'U' | 'R'>('U');
  readonly allTabs = computed(() => (this.context() === 'U' ? USER_DEFINITION_TABS : ROLE_DEFINITION_TABS));
  readonly excludedTreeBranches = EXCLUDED_TREE_BRANCHES;

  /** System tab component, to read SubLevelSecurity values from its tree when building the save payload. */
  @ViewChild(UserDefinitionSystemTabComponent) private systemTabComponent?: UserDefinitionSystemTabComponent;

  protected readonly activeTabId = signal<UserDefinitionTabId>(USER_DEFINITION_TABS[0].id);
  protected readonly lockMessage = signal('');
  protected readonly saveInFlight = signal(false);

  /** Focus trigger for `[(appSelectFirstInvalid)]` — the base does not focus for Alloy-tab forms. */
  protected focusInvalidField = false;

  /** Reference data for the two security trees. */
  protected readonly securities = signal<UserDefnSystemSecurity[]>([]);
  protected readonly treeDefinitions = signal<UserDefnTreeNodeDefinition[]>([]);
  protected readonly hasPasswordSecurityOnly = signal(false);

  /**
   * The System/Worklist trees' expand/collapse state — round-tripped the same way
   * `system-security.component.ts` round-trips `secureCommentsExpandedState` for its own `p-tree`:
   * bound down via `[initialExpandedPositions]` and kept current via `(expandedPositionsChange)`
   * reflecting straight back onto this same field. **Deliberately a plain field, not a `signal()`** —
   * a signal write re-triggers the OnPush tree's own `ngOnChanges` on every emission (a fresh `string[]`
   * reference every time, even when the values are unchanged), which would re-run `buildTree()` and
   * re-emit in a loop; a plain field is read fresh on the next ordinary change-detection pass (already
   * guaranteed by the Angular event binding that invoked this write) without that extra reactive hookup.
   * `null` until a restore (or the tree's own first build) actually hands one back, so a genuinely
   * fresh pill still gets the tree's own first-build default (root expanded) instead of an invented
   * "everything collapsed". See `SystemSecurityTreeComponent.initialExpandedPositions` (AB#1809346).
   */
  protected systemTreeExpandedPositions: string[] | null = null;
  protected worklistTreeExpandedPositions: string[] | null = null;

  /** The dictionary-backed pick lists, one signal per surface. */
  protected readonly roles = signal<UserDefinitionLookupItem[]>([]);
  protected readonly users = signal<UserDefinitionLookupItem[]>([]); // For Role context (Users tab)
  protected readonly dashboards = signal<UserDefinitionLookupItem[]>([]);

  /**
   * OIDs appended into {@link roles} that aren't in the server's pickable catalog (`GET
   * api/UserDefinition/lookup/Roles`, `DictFilter.UserDefnActiveRoles`) — today just the distributed
   * "Midas+ Emergency Access" Role, which that filter deliberately excludes (AB#1778217). Legacy itself
   * merges that Role into `UserDefn.Roles` only while the user's Emergency Access session is active
   * (confirmed live: absent when EA is off, present when on) — the server already hands it to us on the
   * record; this just means the row has nowhere to render unless we add it ourselves. Set in
   * {@link sortCheckboxListsBySelection}, read by the User-context Roles grid to lock just that row.
   */
  protected readonly disabledRoleOIDs = signal<number[]>([]);

  /**
   * The pristine Roles catalog as returned by the server lookup, before the EA Role (and
   * `disabledRoleOIDs`) is merged into {@link roles} by {@link sortCheckboxListsBySelection}. Kept
   * separately because that method must stay idempotent: diffing against `roles()` itself would
   * compare the EA role against a catalog that already contains it (after the first call, or after
   * a pill-restore round-trip persists the merged list), making it look like it was never missing
   * and silently dropping its `disabledRoleOIDs` lock.
   */
  private rolesCatalog: UserDefinitionLookupItem[] = [];

  /** Selected OIDs for reactive binding to OnPush child components. Updated when form is patched. */
  protected readonly selectedRoleOIDs = signal<number[]>([]);
  protected readonly selectedUserOIDs = signal<number[]>([]); // For Role context (Users tab)
  protected readonly selectedDashboardOIDs = signal<number[]>([]);

  /** Loading state to prevent timing issues between reference data and user data loading. */
  protected readonly referenceDataLoaded = signal(false);
  protected readonly userDataLoaded = signal(false);

  /** `UserDefn.RoleDefinesEmergencyAccess` from the loaded record — set in {@link patchForm}. */
  private readonly roleDefinesEmergencyAccess = signal(false);

  /**
   * True only in Role context, for the one distributed Role flagged `RoleDefinesEmergencyAccess`
   * (`UserDefinition.vb:3321-3327`). Legacy locks the Allow Emergency Access checkbox, the Users grid, the
   * Deactivate button, Code and Description on that record — this covers the first three (Code/Description
   * are not yet editable fields on this screen).
   */
  protected readonly isDistributedEARole = computed(
    () => this.context() === 'R' && this.roleDefinesEmergencyAccess()
  );

  // Per-tab data loading state for lazy loading optimization
  private readonly criticalDataLoaded = signal(false); // User tab + user record
  private readonly systemTabDataLoaded = signal(false);
  private readonly facilitiesTabDataLoaded = signal(false);
  private readonly payersTabDataLoaded = signal(false);
  private readonly indicatorsTabDataLoaded = signal(false);
  private readonly worklistTabDataLoaded = signal(false);
  private readonly emailGroupsTabDataLoaded = signal(false);
  /** Overall loading state - true when initial data is still loading (prevents tab switching). */
  protected readonly isLoadingData = computed(() => !this.referenceDataLoaded() || !this.userDataLoaded());

  /** True if the currently active tab's data is still loading (for tab-level spinner). */
  protected readonly isActiveTabLoading = computed(() => {
    const tabId = this.activeTabId();
    switch (tabId) {
      case UserDefinitionTabId.User:
        // User/Users tab loading is covered by the full-page spinner (isLoadingData), no tab spinner needed
        return false;
      case UserDefinitionTabId.System:
        return !this.systemTabDataLoaded();
      case UserDefinitionTabId.Facilities:
        return !this.facilitiesTabDataLoaded();
      case UserDefinitionTabId.Payers:
        return !this.payersTabDataLoaded();
      case UserDefinitionTabId.Indicators:
        return !this.indicatorsTabDataLoaded();
      case UserDefinitionTabId.Worklist:
        return !this.worklistTabDataLoaded();
      case UserDefinitionTabId.EmailGroups:
        return !this.emailGroupsTabDataLoaded();
      default:
        return false;
    }
  });
  /** Incremented when form is patched - triggers child tabs to refresh their computed selections. */
  protected readonly formPatchRevision = signal(0);
  protected readonly facilities = signal<UserDefinitionLookupItem[]>([]);
  protected readonly payers = signal<UserDefinitionLookupItem[]>([]);
  protected readonly indicators = signal<UserDefinitionLookupItem[]>([]);
  protected readonly focusStudies = signal<UserDefinitionLookupItem[]>([]);
  protected readonly emailGroups = signal<UserDefinitionLookupItem[]>([]);
  protected readonly reviewers = signal<UserDefinitionLookupItem[]>([]);

  /** The record as loaded, so every member the UI does not render survives the save. */
  protected loadedUser: UserDefnRecord | null = null;

  /**
   * True when the loaded record is deactivated — legacy's test, verbatim: `UserID` is blank
   * (UserDefinition.vb:3282-3288). Not `LockedOut`, which is an independent flag deactivation never
   * touches, and not a separate "Active" boolean (the record has one, but legacy derives the state from
   * `UserID` and so does this).
   */
  protected readonly isDeactivated = signal(false);

  /**
   * Legacy's `mbSSOEnabled` (`UserDefinition.vb:3067`): `AuthenticationType = "SSO" AndAlso mContext =
   * Context.User`. Drives the header's Password/Locked-Out <-> SSO LoginId swap (fix for AB#1775177 — the
   * `SSOLogin` control existed in {@link getReactiveForm} and the save payload, but had no field in the
   * template at all, under any condition, so the header never showed it for an SSO site).
   */
  protected readonly isSSOEnabled = signal(false);

  /** True when the site runs EUM authentication and this is User context — shows the EUM LoginId field. */
  protected readonly isEUMEnabled = signal(false);

  /** SSO or EUM — both hide the same header items (Password, Locked Out, Deactivate). */
  protected readonly isExternalAuthEnabled = computed(() => this.isSSOEnabled() || this.isEUMEnabled());

  /**
   * True when the site runs AD or CWUC network authentication and this is User context. Used to conditionally
   * show the Network ID field on the User tab (UserDefinition.vb:2830-2834, gated behind
   * `sChk = "AD" OrElse sChk = "CWUC"`).
   */
  protected readonly isNetworkAuthEnabled = signal(false);

  private userOID = 0;
  private copyFromOID = 0;
  /** The `dup` matrix param — see role-definition-list.component.ts's duplicateRole / user-definition-list.component.ts's duplicateUser for why this exists. */
  private dupNonce = 0;
  /** The `new` matrix param — see role-definition-list.component.ts's createRole / user-definition-list.component.ts's createUser for why this exists. */
  private newNonce = 0;
  private lockId = 0;
  private lockMessageShown = false;
  private loaded = false;

  /**
   * Legacy `msDescText` (`dicDesc_Validating`, MaintenanceBaseForm.vb:363) — the last Name value the
   * duplicate-name check accepted (via Yes, or because there was no duplicate), reverted to on a
   * declined warning. Set from {@link patchForm}'s loaded value so a load/pill-restore never re-prompts
   * for a Name the record already holds.
   */
  private lastAcceptedName = '';

  /**
   * True once the user has confirmed Yes on the duplicate-name warning for the value currently sitting in
   * Name — drives the info line under the field (not an error: legacy allows the duplicate, it only
   * warns). Cleared the moment the field changes to anything else, in {@link onNameBlur}.
   */
  protected nameDuplicateConfirmed = false;

  /**
   * The plaintext the user typed, or `null` while the masked placeholder is untouched. Held here rather
   * than read off the control at save time so the three legacy branches stay distinguishable: the control
   * cannot tell "never touched" from "retyped the placeholder".
   */
  private newPassword: string | null = null;

  /**
   * Dedicated "has the user left the Password field at least once" flag, deliberately **not** read off
   * `Password.touched`: `UIControlComponent.runChange()` (uicontrol.component.ts) calls `onTouchedFn()` on
   * every keystroke, not just on blur, so Angular's own `touched` goes true the instant typing starts —
   * using it as the on-blur gate meant the length error flashed mid-type instead of waiting for blur. Set
   * only from {@link onPasswordBlur}, reset on a fresh {@link patchForm}, and round-tripped through the
   * pill's session storage the same way {@link newPassword} is, so a pill switch does not silently drop an
   * already-surfaced error.
   */
  private passwordBlurred = false;

  /**
   * Password min/max length (plus complexity/expiration, unused here) from System Security > Security
   * Definition (`SecurityDefn.MinNumberChars`/`MaxNumberChars`). Fetched once per `ngOnInit` via the same
   * `AuthenticationService.getPasswordInfo()` call `changepassword.component.ts` uses — an `AllowAnonymous`,
   * server-cached endpoint, so no `[RequiredPermissions(SD)]` gate to worry about for a user who can only
   * reach User Definition.
   */
  private passwordSecurityDefn: SecurityDefn | null = null;

  /**
   * The site's configured network authentication mode (`AuthController.GetAuthType`, wrapping
   * `SiteParameterGet("NETWORK AUTHENTICATION IN USE")`). Fetched once per `ngOnInit`, same pattern as
   * {@link passwordSecurityDefn} — needed by {@link passwordMandatoryOnEdit} to port legacy's AD/CWUC
   * password-mandatory relaxation (`UserDefinition.vb:3318-3328`).
   */
  private midasAuthType: MidasAuthType | null = null;

  /**
   * True only while this record has never been saved. `UserDefnGet(0)` allocates a real, non-zero OID for
   * a brand-new record too (see {@link loadUser}'s doc comment) — legacy's own Add path takes the lock the
   * same way an existing row does — so `userOID > 0` cannot tell "new" apart from "existing". A blank
   * `UserID` on load sets {@link isDeactivated} `true` for both a genuinely deactivated existing user AND
   * an unsaved new one (:3282-3288's test is symmetric) — distinguishing the two matters for
   * {@link logAccessOnSave}'s Create/Modify test. Flips to `false` the first time a save succeeds (see
   * {@link afterSave}).
   */
  protected isNewRecord = false;

  /**
   * `secureComments`/`secureOverride` — inherited plain booleans, not new signals: `ModuleComponent`
   * already declares both (round-tripped through pill storage at getDataToStore/assignDataFromStorage),
   * and re-declaring them as signals here collides with the base type. Set by
   * {@link loadSecureCommentSettings} for `UserDefn.Comments` — the same `getSecureComment` + `ESCM` check
   * system-security.component.ts runs for `CONFIDENTIALITYSTATEMENT_FACILITY.CONFIDENTIALITYSTATEMENT`.
   * There is no legacy field id to inherit — legacy never exposed Comments in the UserDefinition form (see
   * the engg-task's open item) — so the id follows `secure-comments-pattern.md`'s `<ServerClasses
   * class>.<field>` derivation: `UserDefn.Comments`.
   */

  /**
   * The Comments panel's open state as of the moment this pill lost focus.
   *
   * `sidebarEnabled` cannot be read straight into {@link getDataToStore}: `showCommentSidebar` is a shared
   * root-level BehaviorSubject, so {@link ngOnDestroy} has to close the panel before the next screen
   * inherits it — and that emission flips `sidebarEnabled` back to `false` through this screen's own
   * subscription BEFORE the base persists state. Latching the value first is how avoidable-denied
   * (avoidable-denied.component.ts:289) keeps the same thing from happening.
   */
  private lastCommentStatus = false;

  protected readonly activeTabDescriptor = computed<UserDefinitionTabDescriptor | undefined>(() =>
    this.allTabs().find((tab) => tab.id === this.activeTabId())
  );

  /**
   * Deactivate is offered for any saved record in edit mode — including an already-deactivated one.
   * Legacy's `btnAddActDeact` shows "Deactivate" once `dicDesc.OID <> 0` (:3632-3638) and, on an
   * already-deactivated record, **disables** it rather than hiding it (`btnAddActDeact.Enabled = False`,
   * :3288-3289) — the button stays visible, just inert. {@link isDeactivated} drives that `disabled`
   * state directly in the template rather than being folded into this visibility check, so the two match
   * legacy's own Visible/Enabled split instead of collapsing both into one hide/show condition.
   * A `computed()`, not a getter — the standards forbid a template-bound getter doing real work.
   *
   * Reads {@link isDeactivated} unconditionally first purely as a reactivity anchor — same reasoning as
   * `pageTitle`/`isPasswordRequired` below: `userOID`/`isInquiryMode` are plain fields, not signals, so a
   * `computed()` reading only those two would never re-track and would stay stuck at whatever it first
   * evaluated to (typically `false`, before `loadUser()` resolves) for the rest of the record's lifetime.
   *
   * Also hidden entirely under SSO (fix for AB#1780326) — legacy's `DeactivateBtnHideForSSO`
   * (`UserDefinition.vb:3651-3659`) hides, rather than merely disables, `btnAddActDeact` once an
   * existing record's button text has flipped to "Deactivate" and `mbSSOEnabled` is true.
   * {@link isSSOEnabled} is already `Context.User`-scoped, matching legacy's own
   * `mContext = Context.User` guard on `mbSSOEnabled`, so Role Definition is unaffected.
   */
  protected readonly showDeactivate = computed(() => {
    this.isDeactivated();
    return !this.isInquiryMode && this.userOID > 0 && !this.isExternalAuthEnabled();
  });

  /** "Deactivate User" / "Deactivate Role" — the plain "Deactivate" label didn't say which record it acted on. */
  protected readonly deactivateButtonText = computed(() => `Deactivate ${this.context() === 'U' ? 'user' : 'role'}`);

  /**
   * Password is mandatory on create, always. On edit it's mandatory too, **unless** the site runs AD/CWUC
   * network authentication and this user has a `NetworkID` (SSO-managed account) — the direct port of
   * legacy's `SetMandatory(txtPassword, objUserDefn.NetworkID = String.Empty)` gated behind
   * `sChk = "AD" OrElse sChk = "CWUC"` (`UserDefinition.vb:3318-3328`). See {@link passwordMandatoryOnEdit}
   * (fix for AB#1775140 — an earlier version of this computed dropped the AD/CWUC precondition and made
   * every edit optional, for every site). Deactivating an existing record (clearing UserID+Password
   * together) must stay exempt — see the `!isDeactivated()` guard, `:2262-2269`.
   * `computed()` so the label's `required` class updates when the record loads. Reads `isDeactivated()` as
   * a reactivity anchor the same way `pageTitle` does, since `userOID` itself is a plain field.
   */
  protected readonly isPasswordRequired = computed(() => {
    const deactivated = this.isDeactivated();
    if (this.isExternalAuthEnabled()) {
      // Password is hidden entirely under SSO/EUM (`UserDefinition.vb:3072-3073`), so it is never mandatory.
      return false;
    }
    return this.userOID === 0 || (!deactivated && this.passwordMandatoryOnEdit());
  });

  /**
   * "Edit"/"Create" prefix per the design — legacy's title bar never distinguished the two. Reads
   * `isDeactivated()` purely as a reactivity anchor: `userOID` itself is a plain field (set at
   * `loadUser`'s response, right alongside the `isDeactivated.set(...)` on the same line), not a signal,
   * so without a signal read inside, this `computed()` would never re-run once memoized.
   * Context-aware: shows "User Definition" or "Role Definition" based on context.
   */
  protected readonly pageTitle = computed(() => {
    this.isDeactivated();
    const entity = this.context() === 'U' ? 'User' : 'Role';
    return this.userOID > 0 ? `Edit ${entity} Definition` : `Create ${entity} Definition`;
  });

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
    private readonly userDefinitionService: UserDefinitionService,
    private readonly dashboardService: DashboardService,
    private readonly location: Location
  ) {
    // Determine the correct module function based on the route's function code
    // User Definition uses DP (MidasFunctions.DP), Role Definition uses ROLEDF (MidasFunctions.ROLEDF)
    const functionCode = route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    const moduleFunction =
      functionCode === MidasFunctions.ROLEDF ? CMFunctionsTree.RoleDefinition : CMFunctionsTree.UserDefinition;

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
      moduleFunction,
      helpService,
      toastService
    );
    this.formName = functionCode === MidasFunctions.ROLEDF ? 'Role Definition' : 'User Definition';

    // Control full-page spinner based on loading state
    let hasShown = false;
    effect(() => {
      if (this.isLoadingData()) {
        hasShown = true;
        this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      } else if (hasShown) {
        this.spinner?.hide();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * Root group: a `Header` group plus one group per tab.
   *
   * Called **twice** — the base constructor runs `this.theForm = this.getReactiveForm()` before this
   * subclass's field initializers exist, so the first call must be harmless. `allTabs` is a `readonly`
   * class field and is undefined at that point, which is the guard.
   *
   * The header lives in its own group rather than loose on the root so `getTabReferences` can map every
   * control name to a tab index without the header's names colliding with a tab's.
   */
  protected override getReactiveForm(): UntypedFormGroup {
    if (!this.allTabs) {
      return this.fb.group({});
    }

    const cv = this.customValidators;

    const isRole = this.context() === 'R';

    return this.fb.group({
      Header: this.fb.group({
        // Legacy runs MandatoryValidator over Name and UserID (and clears both when deactivating).
        // Name validation is context-aware:
        // - User context: requires "Last,First" format per validate.vb:181-206 ValidateField.Name()
        // - Role context: no comma allowed (legacy: "no commas allowed in role names to distinguish
        //   them from user names, which must have commas" - UserDefinition.vb around dicDesc validation)
        // AB#1772523 — Name has no ported max length; legacy's Name control is the dicDesc
        // DictionaryLookup bound to Dictionary.UserDefn_2006, whose 80-char cap lives in Caché/IRIS
        // dictionary metadata (not visible as a .vb MaxLength), same for both User and Role context.
        Name: [
          '',
          isRole
            ? [Validators.required, cv.noCommaValidator(), cv.noInvalidCacheCharacters(), Validators.maxLength(80)]
            : [
                Validators.required,
                cv.nameFirstLastValidator(),
                cv.noInvalidCacheCharacters(),
                Validators.maxLength(80),
              ],
        ],
        // UserID: required + no invalid chars + unique (async). The uniqueness check debounces and excludes
        // the current record's OID, matching legacy's base-class duplicate check but surfaced inline rather
        // than via modal on save.
        // AB#1772523 — maxLength(25) matches legacy's shared ID control: UserDefinition.vb:221
        // `Me.txtCode.MaxLength = 25`, used for both UserID and RoleID.
        UserID: [
          '',
          [Validators.required, cv.noInvalidCacheCharacters(), Validators.maxLength(25)],
          [this.createUserIdUniqueValidator()],
        ],
        // Legacy's password rule is SetInvalidCharacters(txtPassword, "~\^") — which is EXACTLY the set
        // noInvalidCacheCharacters() blocks (^ ~ \). So the shared validator is the legacy rule here, not
        // a codebase-standard addition on top of it. Requiredness is applied dynamically in
        // applyPasswordMandatory(): legacy only mandates the password when NetworkID is blank.
        Password: ['', [cv.noInvalidCacheCharacters()]],
        Employee: [null],
        Provider: [null],
        LockedOut: [false],
        SSOLogin: ['', [cv.noInvalidCacheCharacters()]],
        // Always an email address. Optional, unlike its SSO twin, so it is never made mandatory.
        // The async validator is the duplicate check — an EUM LoginId may belong to only one user.
        EUMEmail: ['', [cv.emailValidator(), cv.noInvalidCacheCharacters()], [this.createEUMEmailUniqueValidator()]],
        Comments: ['', [cv.noInvalidCacheCharacters()]],
      }),
      [UserDefinitionTabId.User]: this.fb.group({
        PrivacyProfile: [null],
        EMailAddress: ['', [cv.emailValidator(), cv.noInvalidCacheCharacters()]],
        NetworkID: ['', [cv.noInvalidCacheCharacters()]],
        AllowUserToChangePassword: [false],
        PatientLvlSecurity: [false],
        RoleOIDs: [[] as number[]], // User context: selected roles
        UserOIDs: [[] as number[]], // Role context: selected users assigned to this role
        DashboardOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.System]: this.fb.group({
        SystemManager: [false],
        AllowEmergencyAccess: [false],
        SecurityOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.Facilities]: this.fb.group({
        AllEntry: [false],
        AllInquiry: [false],
        AllReporting: [false],
        EntryOIDs: [[] as number[]],
        InquiryOIDs: [[] as number[]],
        ReportingOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.Payers]: this.fb.group({
        AllEntry: [false],
        AllInquiry: [false],
        EntryOIDs: [[] as number[]],
        InquiryOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.Indicators]: this.fb.group({
        IndicatorOIDs: [[] as number[]],
        FocusOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.Worklist]: this.fb.group({
        WorklistOIDs: [[] as number[]],
        ReviewerOIDs: [[] as number[]],
      }),
      [UserDefinitionTabId.EmailGroups]: this.fb.group({
        EmailGroupOIDs: [[] as number[]],
      }),
    });
  }

  /**
   * Control name -> tab index, so `processInvalidSave` can name the offending tab and switch to it.
   *
   * Header controls deliberately do **not** map onto tab index 0 (or any tab): the Name/UserID/Password/
   * etc. card sits above the tabset, in its own section, and already carries its own inline error text and
   * red border per field — it is not part of the "User" tab's content. Mapping them to 0 previously made
   * every brand-new record (Name/UserID/Password all blank-and-required) light up the User tab's
   * `si-alert-triangle` icon even though nothing inside that tab was actually invalid, which read as a
   * false alarm. `-1` is not a key `tabsEnum` ever produces, so `getFirstInvalidField`'s
   * `addInvalidTab(tabsEnum[-1], ...)` call resolves to `undefined` and is a no-op (`addInvalidTab`'s own
   * `if (tabKey)` guard) — a header-only invalid state never populates `invalidTabAndFields` and
   * `isTabValid` stays true for every tab. Focus still lands on the bad header field regardless, via
   * `appSelectFirstInvalid` (`focusInvalidField`, set in `completeSave`), not through this tab-indexing path.
   */
  protected override getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};
    if (!this.allTabs || !this.theForm) {
      return { ByField: byField };
    }

    const header = this.theForm.get('Header') as UntypedFormGroup;
    for (const controlName of Object.keys(header?.controls ?? {})) {
      byField[controlName] = -1;
    }

    this.allTabs().forEach((tab, index) => {
      const group = this.tabForm(tab.id);
      for (const controlName of Object.keys(group?.controls ?? {})) {
        byField[controlName] = index;
      }
    });

    return { ByField: byField };
  }

  /**
   * Required by `ModuleComponent`. Nothing to normalise here: {@link buildPayload} composes the record
   * explicitly from the form rather than mutating `theData` in place, so there is no half-written state for
   * a post-save pass to tidy up.
   */
  protected cleanUpForm(): void {
    // Intentionally empty — see the doc comment.
  }

  protected tabForm(tabId: UserDefinitionTabId): UntypedFormGroup {
    return this.theForm?.get(tabId) as UntypedFormGroup;
  }

  protected get headerForm(): UntypedFormGroup {
    return this.theForm?.get('Header') as UntypedFormGroup;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    // A Favorite / mega-menu click can re-navigate to this same path with a different OID; without this
    // Angular reuses the instance and ngOnInit never re-runs. Mirrors system-security.component.ts.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.DP;
    // Set context based on function code: DP = User ('U'), ROLEDF = Role ('R')
    this.context.set(this.functionCode === MidasFunctions.ROLEDF ? 'R' : 'U');
    // Pill name/description and help lookups must reflect the context the route resolved to, not the
    // constructor-time default — the same screen serves both /user-definition and /role-definition.
    this.formName = this.context() === 'R' ? 'Role Definition' : 'User Definition';
    // `UserOID` is normally a plain numeric OID (existing record) or `0` (brand-new, no nonce — e.g. a
    // Favorite/mega-menu launch, which always re-focuses the one blank "new" pill rather than minting its
    // own). The List page's own New/Duplicate actions instead encode a per-click nonce straight into this
    // SAME segment as `new-<nonce>` / `dup-<copyFromOID>-<nonce>` — a plain `/`-delimited path segment, not
    // a matrix param (`;new=`) or query param (`?new=`). A query param is stripped off `router.url` before
    // the footer's pill-route comparison (`OpenComponent.getOrInitializePill` matches by route before
    // componentKey), which made Create and Duplicate collide on the same pill — see
    // role-definition-list.component.ts's `duplicateRole`. A matrix param survives that strip, but does NOT
    // survive the footer's own `router.navigate([<the-whole-stored-route-as-one-string>])` call when a pill
    // is reopened: Angular percent-encodes the `;` instead of matrix-parsing it, so the nonce is lost on
    // revisit and a second, disconnected pill gets minted. A plain path segment has neither problem — it is
    // ordinary path text, so it round-trips through every navigation call the same way an OID digit does.
    const rawUserOID = this.route.snapshot.paramMap.get('UserOID') ?? '0';
    const newMatch = /^new-(\d+)$/.exec(rawUserOID);
    const dupMatch = /^dup-(\d+)-(\d+)$/.exec(rawUserOID);
    this.userOID = newMatch || dupMatch ? 0 : Number(rawUserOID) || 0;
    this.newNonce = newMatch ? Number(newMatch[1]) || 0 : 0;
    this.copyFromOID = dupMatch ? Number(dupMatch[1]) || 0 : 0;
    this.dupNonce = dupMatch ? Number(dupMatch[2]) || 0 : 0;
    // Captured from the ROUTE param, before `loadUser` overwrites `userOID` with the allocated OID — see
    // the field's own doc comment for why the allocated OID cannot be used for this test.
    this.isNewRecord = this.userOID === 0;

    // CF-030: a system-level screen must drop any patient a previous pill left in the service.
    this.patientService.clearPatient();

    // theData must exist before anything can prompt: the base's cancelForm only opens the Unsaved-Changes
    // modal when theForm and theData are both truthy.
    this.theData = this.theData ?? { OID: this.userOID };
    this.theForm = this.getReactiveForm();

    this.initializePageTracking();

    // Reset loading signals and flags AFTER initializePageTracking() restores pill state.
    // BUT only if the OID changed - don't reload if returning to the same record (preserves unsaved changes).
    // Pill restoration sets this.loaded = true and this.theData.OID; if they match the route OID, keep them.
    const oidChanged = this.theData?.OID !== this.userOID;
    // Check the correct signal based on context: roles() for User context, users() for Role context
    const hasRestoredReferenceData = this.context() === 'R' ? this.users().length > 0 : this.roles().length > 0;

    if (oidChanged || !this.loaded) {
      // OID changed or first load - need to fetch everything fresh
      this.loaded = false;
      this.referenceDataLoaded.set(false);
      this.userDataLoaded.set(false);
      this.selectedRoleOIDs.set([]);
      this.selectedUserOIDs.set([]);
      this.selectedDashboardOIDs.set([]);
      this.loadReferenceData();
    } else if (hasRestoredReferenceData) {
      // Returning to same pill with restored reference data - instant, no API call needed
      const oids = <T>(rows: T[], pick: (row: T) => { OID: number } | null | undefined): number[] =>
        (rows ?? []).map((row) => pick(row)?.OID ?? 0).filter((oid) => oid > 0);
      const restoredUser = this.loadedUser ?? this.theData?.user;
      this.selectedRoleOIDs.set(oids(restoredUser?.Roles ?? [], (row) => row.Role));
      this.selectedUserOIDs.set(oids(restoredUser?.RoleUsers ?? [], (row) => row.User));
      this.selectedDashboardOIDs.set(oids(restoredUser?.Dashboards ?? [], (row) => row.Dashboard));
      this.referenceDataLoaded.set(true); // Reference data was restored from storage
      this.userDataLoaded.set(true); // User data is restored, don't reload
      // Sort checkbox lists to show selected items first
      if (restoredUser) {
        this.sortCheckboxListsBySelection(restoredUser);
      }
    } else {
      // Returning to same pill but no restored reference data (shouldn't happen, but fallback)
      const oids = <T>(rows: T[], pick: (row: T) => { OID: number } | null | undefined): number[] =>
        (rows ?? []).map((row) => pick(row)?.OID ?? 0).filter((oid) => oid > 0);
      const restoredUser = this.loadedUser ?? this.theData?.user;
      this.selectedRoleOIDs.set(oids(restoredUser?.Roles ?? [], (row) => row.Role));
      this.selectedUserOIDs.set(oids(restoredUser?.RoleUsers ?? [], (row) => row.User));
      this.selectedDashboardOIDs.set(oids(restoredUser?.Dashboards ?? [], (row) => row.Dashboard));
      this.userDataLoaded.set(true); // User data is restored, don't reload
      this.loadReferenceData(); // Need to fetch reference data
    }

    this.loadSecureCommentSettings();
    this.loadPasswordSecurityDefn();
    this.loadMidasAuthType();
    this.registerForSidebarComments();
    this.subscribeToFormChanges();

    if (!this.loaded) {
      this.loadUser();
    }
  }

  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    if (this.selectedTab) {
      this.setActiveTab();
    }

    // Re-open the Comments panel a pill restore said was open. Deferred one turn rather than pushed here
    // synchronously: `setCommentSidebarStatus` drives app-sidebar, a component in a different branch of the
    // tree that has already been checked this cycle (NG0100 otherwise). `registerForSidebarComments` is
    // already subscribed from ngOnInit, so this emission is what re-publishes the comment details —
    // including the restored, still-unsaved comment text — to the panel.
    //
    // Tested against `lastCommentStatus`, NOT `sidebarEnabled`: that subscription attaches AFTER
    // `assignDataFromStorage` has run and its BehaviorSubject replays the shared `false` the previous
    // screen's teardown left behind, which overwrites the restored `sidebarEnabled` on the way past.
    if (this.lastCommentStatus) {
      setTimeout(() => this.sidebarCommentService.setCommentSidebarStatus(true));
    }
  }

  /**
   * The lock is released only when the page is torn down for good — `pageCleanup === true` means
   * {@link cleanupPage} already ran. `pageCleanup === false` with a logged-in user means the **pill stays
   * open** and the base is about to persist state: the record is still open as far as the user is
   * concerned, exactly as a legacy MDI child form left in the background still holds its lock. The
   * remaining case is a logout, where nothing will come back for it.
   */
  override ngOnDestroy(): void {
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.releaseLock();
    }
    // `showCommentSidebar` is a root-level BehaviorSubject shared by every screen (SidebarCommentsService),
    // not scoped to this component — leaving it `true` on navigation away carries the panel into whichever
    // screen loads next (avoidable-denied.component.ts:290 closes it here for the same reason). Latched
    // first: closing it emits, and the emission clears `sidebarEnabled` before state is persisted.
    this.lastCommentStatus = this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    super.ngOnDestroy();
  }

  /**
   * Non-patient pill / audit init — mirrors `SystemSecurityComponent.initializePageTracking`, skipping
   * `beforeOnInit`'s `getPatDemo` for OIDs this screen does not have.
   */
  /** Pill name/description for an unsaved record: "Duplicate" when it was started via the row Duplicate
   *  action (`copyFromOID` set), "New" for a plain Create — both land on `UserOID` 0, so the label is the
   *  only user-visible cue distinguishing which action opened the pill.
   */
  private newRecordLabel(): string {
    const noun = this.context() === 'R' ? 'Role' : 'User';
    return this.copyFromOID > 0 ? `Duplicate ${noun}` : `New ${noun}`;
  }

  protected initializePageTracking(): void {
    // The record is appended to the pill key so this view never shares a key with the LIST pill (the bare
    // `DP` that `GetPillKey` returns). Without it the detail opened *inside the list's pill*:
    // `getOrInitializePill` tries route first, and `/user-definition/DP/123` did correctly miss the list's
    // `/user-definition/DP` — but it then fell through to the componentKey lookup and matched there.
    // `new` rather than `0` for an unsaved record, so this can also never collide with the key a mega-menu
    // or Favorites launch resolves through `Navigation`, which passes `patientOID = 0` at this
    // FeatureLevel and must re-focus the list — that path carries no `new`/`dup` nonce, so it still
    // resolves to the plain `new` key and re-focuses whatever blank pill is already open, unchanged.
    //
    // A Create or Duplicate started from the LIST page's own buttons, though, carries a nonce
    // (`new`/`dup`) baked in by role-definition-list.component.ts / user-definition-list.component.ts
    // specifically so each button click gets its OWN key: without it, two New clicks (or two Duplicate
    // clicks on the same source) would both resolve to the same `new` / `new-copy-<copyFromOID>` key and
    // the second click would silently re-open (and overwrite the unsaved edits in) the first one's pill.
    const recordKey =
      this.userOID > 0
        ? `${this.userOID}`
        : this.copyFromOID > 0
        ? `new-copy-${this.copyFromOID}-${this.dupNonce}`
        : this.newNonce > 0
        ? `new-${this.newNonce}`
        : 'new';
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, this.userOID, 0, 0)}|${recordKey}`;
    // Route, not routeArr.join('/'): DefaultRoute ends in '/' and joining produces a double slash, which
    // then never matches on a later pill lookup. `copyFrom`/the nonce ride the `UserOID` path segment
    // itself (`dup-<copyFromOID>-<nonce>`), so they stay part of this stripped route (unlike a query
    // param) and keep Duplicate's route distinct from Create's — and because it's a plain path segment,
    // not a matrix param, it also survives the footer's `router.navigate([route])` round-trip unchanged
    // when the pill is reopened (a matrix param does not: see the `UserOID` parsing above in ngOnInit).
    const route = this.router.url.split('?')[0].split('#')[0];

    const fromStorage = this.getOrInitializePill({
      Name: this.formName,
      Description: this.userOID > 0 ? '' : this.newRecordLabel(),
      Route: route,
      componentKey,
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.AccessLogID = stored.accessLogID;
        this.isDirty = stored.isDirty;
        this.submittedInvalid = stored.submittedInvalid ?? false;
        this.invalidTabAndFields = stored.invalidTabAndFields ?? this.invalidTabAndFields;
        this.assignDataFromStorage(stored);
      }
    }

    // Mirrors the Description guard just above: an existing record (userOID > 0) has no name to show
    // until `loadUser()` resolves, and `newRecordLabel()` is only correct for an actually-new/duplicate
    // record. Falling back to it here for an existing OID is what flashed "New User" on the pill before
    // the real name arrived (`loadUser()`'s own `updateMyFooter` below overwrites it once loaded).
    this.updateMyFooter({
      componentKey,
      description: this.loadedUser?.Name ?? (this.userOID > 0 ? '' : this.newRecordLabel()),
    });

    if (!fromStorage) {
      // Access on first open only; a pill restore is not a new access (the Create/Modify/Access matrix).
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }

    // CF-005: the pill "X" must run the same path as Cancel. Outside the fromStorage branch — a freshly
    // opened pill must be able to close itself too.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  /**
   * The two tree sources, the narrower password-only permission, and all eight pick lists, in one
   * `forkJoin`. Each call's failure is caught **inside** it so one unavailable dictionary cannot blank the
   * whole screen — except the two tree sources, which are allowed to fail loudly: an empty security tree
   * the user could then save over would revoke every permission the record has.
   */
  /**
   * Subscribes to form control value changes to keep signals in sync for OnPush child components.
   * The User tab's access grids bind to these signals for reactive checkbox updates.
   */
  private subscribeToFormChanges(): void {
    const userTab = this.tabForm(UserDefinitionTabId.User);
    if (!userTab) {
      return;
    }

    // Keep selectedRoleOIDs signal in sync when user checks/unchecks roles
    this.subSink.sink = userTab.get('RoleOIDs')?.valueChanges.subscribe((oids: number[]) => {
      this.selectedRoleOIDs.set(oids ?? []);
    });

    // Keep selectedUserOIDs signal in sync when user checks/unchecks users (Role context)
    this.subSink.sink = userTab.get('UserOIDs')?.valueChanges.subscribe((oids: number[]) => {
      this.selectedUserOIDs.set(oids ?? []);
    });

    // Keep selectedDashboardOIDs signal in sync when user checks/unchecks dashboards
    this.subSink.sink = userTab.get('DashboardOIDs')?.valueChanges.subscribe((oids: number[]) => {
      this.selectedDashboardOIDs.set(oids ?? []);
    });
  }

  /**
   * Load only the critical data needed for the User/Users tab (tab 1) - the fast path.
   * Other tabs' data will be prefetched in the background after the form is visible.
   */
  private loadReferenceData(): void {
    const isRole = this.context() === 'R';

    const lookup = (which: UserDefinitionLookup) =>
      this.userDefinitionService.getLookup(which).pipe(catchError(() => of([] as UserDefinitionLookupItem[])));

    // Dashboards use the cached list from dashboard service (loaded at app startup), no API call needed
    // Loaded for BOTH contexts: User context uses it, Role context uses it (UserDefinition.vb:3092)
    const dashboards$ = of(
      (this.dashboardService.dashboards ?? []).map(
        (d) =>
          ({
            OID: d.ID ?? 0,
            Code: d.Name ?? '',
            Name: d.Name ?? '',
          } as UserDefinitionLookupItem)
      )
    );

    // AB#1773590: legacy rebuilds the server-side Dashboard lookup unconditionally on every form load
    // (UserDefinition.vb:3189, `MidasObj.Server.DashboardBuildLU`), right before the Dashboard Access
    // grid's dependent-field lookup can be used. The port had dropped this call entirely, relying solely
    // on the app-startup-cached list above — a dashboard the server-side lookup never saw (e.g. one
    // created since app startup) could then fail to round-trip through the grid.
    //
    // Fired independently, NOT as a forkJoin member: forkJoin only completes once every member has
    // emitted, so folding this in (even behind catchError) would make a slow DashboardBuildLU endpoint
    // delay the critical-path form load it has nothing to do with — the opposite of "fire-and-forget".
    this.subSink.sink = this.dashboardService
      .buildDashboardLookup()
      .pipe(catchError(() => of(false)))
      .subscribe();

    // CRITICAL PATH: Only load what's needed for User/Users tab (tab 1)
    this.subSink.sink = forkJoin({
      // For User context, load Roles; for Role context, load Users (same lookup, different filter)
      rolesOrUsers: lookup(isRole ? UserDefinitionLookup.Users : UserDefinitionLookup.Roles),
      dashboards: dashboards$,
    }).subscribe({
      next: (data) => {
        // Context-aware: rolesOrUsers is Roles for User context, Users for Role context
        if (isRole) {
          this.users.set(data.rolesOrUsers);
        } else {
          this.roles.set(data.rolesOrUsers);
          this.rolesCatalog = data.rolesOrUsers;
        }
        // Dashboards used in BOTH contexts (User context and Role context per legacy UserDefinition.vb:3092)
        this.dashboards.set(data.dashboards);

        this.criticalDataLoaded.set(true);
        this.referenceDataLoaded.set(true); // Allow form to show

        // Sort checkbox lists if user data is already loaded (otherwise sort will happen in patchForm)
        if (this.userDataLoaded() && this.loadedUser) {
          this.sortCheckboxListsBySelection(this.loadedUser);
        }

        // Start prefetching remaining tabs' data in the background
        this.prefetchRemainingTabs();

        this.cd?.detectChanges();
      },
      error: () => {
        this.toastService.genericToast('Reference data could not be loaded', 'Try again, or contact support.', 'error');
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Prefetch all remaining tabs' data in the background after the form is visible.
   * Runs asynchronously so user can start interacting with User/Users tab immediately.
   */
  private prefetchRemainingTabs(): void {
    const lookup = (which: UserDefinitionLookup) =>
      this.userDefinitionService.getLookup(which).pipe(catchError(() => of([] as UserDefinitionLookupItem[])));

    // Load System tab data
    this.subSink.sink = forkJoin({
      securities: this.userDefinitionService.getSecurities(),
      treeDefinitions: this.userDefinitionService.getTreeDefinitions(),
      passwordOnly: this.userDefinitionService.hasPasswordSecurityOnly().pipe(catchError(() => of(false))),
    }).subscribe({
      next: (data) => {
        this.securities.set(data.securities?.SystemSecurities ?? []);
        this.treeDefinitions.set(data.treeDefinitions?.TreeNodeDefinition ?? []);
        this.hasPasswordSecurityOnly.set(data.passwordOnly);
        this.systemTabDataLoaded.set(true);
        this.worklistTabDataLoaded.set(true); // Worklist uses treeDefinitions
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] System tab data failed to load');
      },
    });

    // Load Facilities tab data
    this.subSink.sink = lookup(UserDefinitionLookup.Facilities).subscribe({
      next: (data) => {
        this.facilities.set(data);
        this.facilitiesTabDataLoaded.set(true);
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] Facilities tab data failed to load');
      },
    });

    // Load Payers tab data
    this.subSink.sink = lookup(UserDefinitionLookup.Payers).subscribe({
      next: (data) => {
        this.payers.set(data);
        this.payersTabDataLoaded.set(true);
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] Payers tab data failed to load');
      },
    });

    // Load Indicators/Focus tab data
    this.subSink.sink = forkJoin({
      indicators: lookup(UserDefinitionLookup.Indicators),
      focusStudies: lookup(UserDefinitionLookup.FocusStudies),
    }).subscribe({
      next: (data) => {
        this.indicators.set(data.indicators);
        this.focusStudies.set(data.focusStudies);
        this.indicatorsTabDataLoaded.set(true);
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] Indicators/Focus tab data failed to load');
      },
    });

    // Load Worklist tab data (reviewers - tree already loaded with System tab)
    this.subSink.sink = lookup(UserDefinitionLookup.Reviewers).subscribe({
      next: (data) => {
        this.reviewers.set(data);
        // worklistTabDataLoaded already set to true with System tab (treeDefinitions)
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] Worklist reviewers data failed to load');
      },
    });

    // Load Email Groups tab data
    this.subSink.sink = lookup(UserDefinitionLookup.EmailGroups).subscribe({
      next: (data) => {
        this.emailGroups.set(data);
        this.emailGroupsTabDataLoaded.set(true);
        this.cd?.detectChanges();
      },
      error: () => {
        console.error('[prefetch] Email Groups tab data failed to load');
      },
    });
  }

  /**
   * Loads the record — and, on a Duplicate, the source record too.
   *
   * `UserDefnGet(0)` is the new-record call, not a no-op: it allocates the blank record and acquires the
   * lock, which is legacy's own Add path.
   */
  private loadUser(): void {
    // Page-level spinner removed - the tab-level spinner for roles/dashboards is sufficient
    // OIDs are globally unique - UserDefinitionService handles both users and roles
    const target = this.userDefinitionService.getUser(this.userOID);
    const source =
      this.copyFromOID > 0 ? this.userDefinitionService.getUser(this.copyFromOID) : of(null as UserDefnRecord | null);

    this.subSink.sink = forkJoin({ target, source }).subscribe({
      next: ({ target: user, source: copyFrom }) => {
        if (!this.handleLockInfo(user)) {
          return;
        }

        const record = copyFrom ? this.applyCopyFrom(user, copyFrom) : user;
        this.loadedUser = record;
        this.userOID = record.OID;
        this.theData = {
          OID: record.OID,
          user: record,
          passwordPlaceholderShown: (record.UserID ?? '') !== '',
        };
        this.isDeactivated.set((record.UserID ?? '') === '');
        this.patchForm(record);
        this.loaded = true;
        this.userDataLoaded.set(true);
        this.updateMyFooter({ description: record.Name || this.newRecordLabel() });
        this.cd?.detectChanges();
      },
      error: () => {
        this.toastService.genericToast('User could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }

  /**
   * Legacy's `HandleLockInfo` for this form.
   *
   * Contention does **not** refuse an existing record — it converts the form to read-only and *says so*
   * (`ModuleBaseForm.HandleLockInfo`). A **new entry** is refused outright, because a read-only blank form
   * is useless; legacy's own words are *"Data cannot be entered at this time."*
   *
   * Announcing it is the point: forcing read-only without surfacing `LockMessage` is the silent degrade
   * CF-024's third mechanism describes, and it is why the message goes in a persistent bar as well as a
   * one-per-session modal.
   *
   * @returns false when the load must be abandoned.
   */
  private handleLockInfo(user: UserDefnRecord): boolean {
    this.lockId = user?.LockID ?? 0;
    const message = user?.LockMessage ?? '';

    if (!message) {
      return true;
    }

    this.lockMessage.set(message);

    if (this.userOID === 0) {
      this.showLockModal(`${message}\n\nData cannot be entered at this time.`, true);
      return false;
    }

    this.isInquiryMode = true;
    this.theForm?.disable({ emitEvent: false });
    if (!this.lockMessageShown) {
      this.lockMessageShown = true;
      this.showLockModal(`${message}\n\nFunction will be converted to Inquiry mode.`, false);
    }
    return true;
  }

  private showLockModal(message: string, closeOnOk: boolean): void {
    this.showUserMessage(
      'Record is Locked',
      message,
      MessageIcon.warning,
      [{ text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }],
      () => {
        if (closeOnOk) {
          this.leavePage(this.theData, this.accessLog);
        }
      }
    );
  }

  /**
   * Applies legacy's **Copy From** contract — `dicCopyFrom_Validated` (UserDefinition.vb:3879-3942).
   *
   * The copy set is "everything the control-binding hashtable carries, minus an explicit exclusion list".
   * Reproduced by starting from the *blank* record and taking only the members legacy does not remove:
   *
   * | Copied | Not copied |
   * |---|---|
   * | System / Facilities / Payers / Indicators / Focus / Worklist / E-mail Groups, the Seeker-organization and Case-Manager collections that are carried but not rendered, Roles, Privacy Profile, `AllowUserToChangePassword`, `PatientLvlSecurity`, `AllowEmergencyAccess`, Dashboards | `Name`, `UserID`, `LockedOut`, `RoleUsers`, `EMailAddress`, `Comments`, `Employee`, `NetworkID`, `Provider`, `SSOLogin`, `EUMEmail` |
   *
   * `Password` is never in the hashtable at all, so it is untouched by a copy and stays blank.
   *
   * Two things this deliberately does NOT do: it does not carry `OID`, `LockID` or `LockMessage` from the
   * source (the new record keeps its own, or the lock would be double-counted), and it does not apply the
   * four extra exclusions legacy adds — `Roles`, `AllowUserToChangePassword`, `PatientLvlSecurity`,
   * `PrivacyProfile` — because those apply only when the same handler is reused from Role Definition
   * (`mContext = Context.Role`, :3920-3925). Those four **are** copied here.
   */
  private applyCopyFrom(blank: UserDefnRecord, source: UserDefnRecord): UserDefnRecord {
    return {
      ...source,

      // The new record's own identity and lock, never the source's.
      OID: blank.OID,
      LockID: blank.LockID,
      LockMessage: blank.LockMessage,

      // The exclusion list, verbatim.
      Name: '',
      UserID: '',
      LockedOut: false,
      RoleUsers: [],
      EMailAddress: '',
      Comments: '',
      Employee: { OID: 0, Name: '', Code: '' },
      NetworkID: '',
      Provider: { OID: 0, Name: '', Code: '' },
      SSOLogin: '',
      EUMEmail: '',

      // Not part of the binding hashtable, so untouched by a copy.
      Password: '',
      SSOID: '',

      // Primary facility/organization follow Entry Facilities/Organizations rather than being copied;
      // the server re-derives them from the stored record, which for a new record is nothing.
      PrimaryFacility: { OID: 0, Name: '', Code: '' },
      PrimaryCredOrg: { OID: 0, Name: '', Code: '' },
    };
  }

  /** Reflects the loaded record onto the form. */
  private patchForm(user: UserDefnRecord): void {
    const oids = <T>(rows: T[], pick: (row: T) => { OID: number } | null | undefined): number[] =>
      (rows ?? []).map((row) => pick(row)?.OID ?? 0).filter((oid) => oid > 0);

    const systemManager = (user.SystemSecurity ?? []).some(
      (security) => security?.Security?.OID === SYSTEM_MANAGER_SECURITY_OID
    );

    const isRole = this.context() === 'R';
    this.roleDefinesEmergencyAccess.set(user.RoleDefinesEmergencyAccess === true);

    this.theForm.patchValue(
      {
        Header: {
          Name: user.Name,
          UserID: user.UserID,
          // The placeholder, not the stored value — the server never sends one. Its identity is what
          // signals "unchanged" at save time.
          Password: (user.UserID ?? '') !== '' ? PASSWORD_PLACEHOLDER : '',
          Employee: user.Employee?.OID ? user.Employee : null,
          Provider: user.Provider?.OID ? user.Provider : null,
          LockedOut: user.LockedOut,
          SSOLogin: user.SSOLogin,
          EUMEmail: user.EUMEmail ?? '',
          Comments: user.Comments ?? '',
        },
        [UserDefinitionTabId.User]: {
          PrivacyProfile: user.PrivacyProfile?.OID ? user.PrivacyProfile : null,
          EMailAddress: user.EMailAddress,
          NetworkID: user.NetworkID ?? '',
          AllowUserToChangePassword: user.AllowUserToChangePassword,
          PatientLvlSecurity: user.PatientLvlSecurity,
          // Context-aware: User context populates RoleOIDs from Roles, Role context populates UserOIDs from RoleUsers
          RoleOIDs: isRole ? [] : oids(user.Roles, (row) => row.Role),
          UserOIDs: isRole ? oids(user.RoleUsers, (row) => row.User) : [],
          DashboardOIDs: oids(user.Dashboards, (row) => row.Dashboard),
        },
        [UserDefinitionTabId.System]: {
          SystemManager: systemManager,
          AllowEmergencyAccess: user.AllowEmergencyAccess,
          // When System Manager is set, legacy stores that one security and nothing else, so there is no
          // per-node selection to show — consistent with the System tab hiding the tree in that state.
          SecurityOIDs: systemManager
            ? []
            : (user.SystemSecurity ?? []).map((security) => security?.Security?.OID ?? 0).filter((oid) => oid > 0),
        },
        [UserDefinitionTabId.Facilities]: {
          AllEntry: user.AllEntryFacilities,
          AllInquiry: user.AllInquiryFacilities,
          AllReporting: user.AllReportingFacilities,
          EntryOIDs: oids(user.EntryFacilities, (row) => row.EntryFacilities),
          InquiryOIDs: oids(user.InquiryFacilities, (row) => row.InquiryFacilities),
          ReportingOIDs: oids(user.ReportingFacilities, (row) => row.ReportingFacilities),
        },
        [UserDefinitionTabId.Payers]: {
          AllEntry: user.AllEntryPayers,
          AllInquiry: user.AllInquiryPayers,
          EntryOIDs: oids(user.EntryPayers, (row) => row.EntryPayers),
          InquiryOIDs: oids(user.InquiryPayers, (row) => row.InquiryPayers),
        },
        [UserDefinitionTabId.Indicators]: {
          IndicatorOIDs: oids(user.IndicatorRestrictions, (row) => row.IndicatorRestrictions),
          FocusOIDs: oids(user.FocusRestrictions, (row) => row.FocusRestrictions),
        },
        [UserDefinitionTabId.Worklist]: {
          WorklistOIDs: oids(user.WorklistAdditionalFunctions, (row) => row.WorklistAdditionalFunctions),
          ReviewerOIDs: oids(user.WorklistReviewerRestrictions, (row) => row.WorklistReviewerRestrictions),
        },
        [UserDefinitionTabId.EmailGroups]: {
          EmailGroupOIDs: oids(user.PasswordGroups, (row) => row.PasswordGroups),
        },
      },
      { emitEvent: false }
    );

    this.newPassword = null;
    this.passwordBlurred = false;
    this.lastAcceptedName = user.Name ?? '';
    this.nameDuplicateConfirmed = false;
    this.applyPasswordMandatory();
    this.theForm.markAsPristine();
    // `ModuleComponent.ngDoCheck` (modulecomponent.ts) only ever LATCHES the pill dirty — it sets
    // `isDirty: true` whenever `theForm.dirty` ticks true but has no corresponding `false` branch, so any
    // transient dirty tick during load (e.g. a lock/inquiry-mode conversion disabling the form after a
    // control was briefly touched) leaves the pill permanently marked dirty for the rest of the session,
    // same as `afterSave` already resets it below after a save. A fresh load/patch is the other moment the
    // form is authoritatively clean, so it must reset the latch too, not just the form's own `pristine`.
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);

    // Update signals for OnPush child components (User tab's access grids)
    this.selectedRoleOIDs.set(oids(user.Roles, (row) => row.Role));
    this.selectedUserOIDs.set(oids(user.RoleUsers, (row) => row.User));
    this.selectedDashboardOIDs.set(oids(user.Dashboards, (row) => row.Dashboard));

    // Sort checkbox lists if reference data is already loaded (otherwise sort will happen when ref data loads)
    if (this.referenceDataLoaded()) {
      this.sortCheckboxListsBySelection(user);
    }

    // Increment revision to trigger child tabs (Facilities, Payers) to refresh their computed selections.
    // This also triggers the System tab to pass the user's SystemSecurity array (with actual SubLevelSecurity
    // values) to the tree component.
    this.formPatchRevision.update((value) => value + 1);

    // CF-014: re-apply the disable AFTER the patch. `setInquiryMode`/`disable()` is a point-in-time
    // operation, and a group populated later is enabled again unless the disable is repeated.
    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
    }
  }

  /**
   * Sorts checkbox lists with selected items first (on initial load only).
   *
   * Applies to: Roles, Dashboards, Indicators, Focus Studies, Reviewer Restrictions, Email Groups.
   * Does NOT apply to: Trees (System/Worklist security), Entry/Inquiry lists (Facilities/Payers).
   *
   * Selected items appear at the top in their original relative order, followed by unselected items
   * in their original relative order. This makes it easy to see which items are already assigned
   * when opening a user with many selections.
   */
  private sortCheckboxListsBySelection(user: UserDefnRecord): void {
    const oids = <T>(rows: T[], pick: (row: T) => { OID: number } | null | undefined): number[] =>
      (rows ?? []).map((row) => pick(row)?.OID ?? 0).filter((oid) => oid > 0);

    // Helper to sort items with selected ones first
    const sortBySelection = (items: UserDefinitionLookupItem[], selectedOIDs: number[]): UserDefinitionLookupItem[] => {
      const selectedSet = new Set(selectedOIDs);
      const selected: UserDefinitionLookupItem[] = [];
      const unselected: UserDefinitionLookupItem[] = [];

      items.forEach((item) => {
        if (selectedSet.has(item.OID)) {
          selected.push(item);
        } else {
          unselected.push(item);
        }
      });

      return [...selected, ...unselected];
    };

    // User tab: context-aware
    // User context: Roles and Dashboards
    const roleOIDs = oids(user.Roles, (row) => row.Role);

    // A selected Role may not be in the pickable catalog at all (the distributed EA Role is deliberately
    // excluded from `UserDefinitionLookup.Roles` — see AB#1778217). Append it from the data already on
    // `user.Roles` rather than a second lookup call, and track it separately so the grid can lock just
    // that row instead of either dropping it silently or disabling the whole grid.
    const catalogOIDs = new Set(this.rolesCatalog.map((role) => role.OID));
    const missingRoles = (user.Roles ?? [])
      .map((row) => row.Role)
      .filter((role): role is UserDefinitionLookupItem => !!role?.OID && !catalogOIDs.has(role.OID));
    this.disabledRoleOIDs.set(missingRoles.map((role) => role.OID));

    const catalogWithMissing = missingRoles.length > 0 ? [...this.rolesCatalog, ...missingRoles] : this.rolesCatalog;
    this.roles.set(roleOIDs.length > 0 ? sortBySelection(catalogWithMissing, roleOIDs) : catalogWithMissing);

    // Role context: Users assigned to this role
    const userOIDs = oids(user.RoleUsers, (row) => row.User);
    if (userOIDs.length > 0) {
      this.users.set(sortBySelection(this.users(), userOIDs));
    }

    // Both contexts: Dashboards
    const dashboardOIDs = oids(user.Dashboards, (row) => row.Dashboard);
    if (dashboardOIDs.length > 0) {
      this.dashboards.set(sortBySelection(this.dashboards(), dashboardOIDs));
    }

    // Indicators tab: Indicators and Focus Studies
    const indicatorOIDs = oids(user.IndicatorRestrictions, (row) => row.IndicatorRestrictions);
    if (indicatorOIDs.length > 0) {
      this.indicators.set(sortBySelection(this.indicators(), indicatorOIDs));
    }

    const focusOIDs = oids(user.FocusRestrictions, (row) => row.FocusRestrictions);
    if (focusOIDs.length > 0) {
      this.focusStudies.set(sortBySelection(this.focusStudies(), focusOIDs));
    }

    // Worklist tab: Reviewer Restrictions only (not the tree)
    const reviewerOIDs = oids(user.WorklistReviewerRestrictions, (row) => row.WorklistReviewerRestrictions);
    if (reviewerOIDs.length > 0) {
      this.reviewers.set(sortBySelection(this.reviewers(), reviewerOIDs));
    }

    // Email Groups tab
    const emailGroupOIDs = oids(user.PasswordGroups, (row) => row.PasswordGroups);
    if (emailGroupOIDs.length > 0) {
      this.emailGroups.set(sortBySelection(this.emailGroups(), emailGroupOIDs));
    }
  }

  /**
   * Password is mandatory on **create**, always, and mandatory on **edit** too unless the site runs
   * AD/CWUC network authentication and this user has a `NetworkID` — a direct port of legacy's
   * `SetMandatory(txtPassword, objUserDefn.NetworkID = String.Empty)` gated behind
   * `sChk = "AD" OrElse sChk = "CWUC"` (`UserDefinition.vb:3318-3328`). See
   * {@link passwordMandatoryOnEdit}. (Fix for AB#1775140 — an earlier version of this method generalized
   * that conditional relaxation into "always optional on edit," for every site/user, dropping the
   * AD/CWUC+NetworkID precondition entirely.) Deactivating an existing record (clearing UserID+Password
   * together, `:2262-2269`) must stay exempt from this, via the `!isDeactivated()` guard.
   *
   * Role context never renders this control (template: `@if (context() === 'U')`) and never sends it
   * (`buildPayload` always posts `Password: ''` for a Role) — roles have no password, so this logic runs
   * for User context only. Without the guard, a brand-new Role (`userOID === 0`) got `Validators.required`
   * on a control the user cannot see or fill, so `theForm` stayed invalid and Save failed with "One or more
   * problems found" and no visible field error. The control's only other validator — `noInvalidCacheCharacters()`,
   * set once in `getReactiveForm` — is harmless left alone: the field is never rendered or touched for a Role.
   */
  private applyPasswordMandatory(): void {
    if (this.context() === 'R') {
      return;
    }
    const control = this.headerForm?.get('Password');
    if (!control) {
      return;
    }
    const required =
      !this.isExternalAuthEnabled() &&
      (this.userOID === 0 || (!this.isDeactivated() && this.passwordMandatoryOnEdit()));
    const validators: ValidatorFn[] = [this.customValidators.noInvalidCacheCharacters()];
    if (this.passwordSecurityDefn) {
      validators.push(this.passwordLengthValidator(this.passwordSecurityDefn));
    }
    if (required) {
      validators.unshift(Validators.required);
    }
    control.setValidators(validators);
    control.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Mirrors legacy's `MandatoryValidator1.SetMandatory(txtSSOLoginId, True)`, applied only while the field
   * is shown (`UserDefinition.vb:3075-3078`) — mandatory exactly when {@link isSSOEnabled} is true, never
   * for Role context (the control is not rendered there either).
   */
  private applySSOLoginMandatory(): void {
    const control = this.headerForm?.get('SSOLogin');
    if (!control) {
      return;
    }
    const validators: ValidatorFn[] = [this.customValidators.noInvalidCacheCharacters()];
    if (this.isSSOEnabled()) {
      validators.unshift(Validators.required);
    }
    control.setValidators(validators);
    control.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Legacy's AD/CWUC password-mandatory relaxation, ported verbatim (`UserDefinition.vb:3318-3328`):
   * mandatory is skipped only for a site running AD/CWUC network authentication **and** a user whose
   * `NetworkID` is populated (an SSO-managed account that doesn't carry a local password at all). Every
   * other combination — standard auth, or AD/CWUC auth but a user with no `NetworkID` — keeps Password
   * mandatory on edit, same as legacy's unconditional `SetMandatory(txtPassword, True)` default
   * (`:2765`).
   */
  private passwordMandatoryOnEdit(): boolean {
    const isNetworkAuth = this.midasAuthType === MidasAuthType.AD || this.midasAuthType === MidasAuthType.CWUC;
    const hasNetworkId = !!this.loadedUser?.NetworkID;
    return !(isNetworkAuth && hasNetworkId);
  }

  /**
   * Fetches the site's network authentication mode once per record visit, mirroring
   * {@link loadPasswordSecurityDefn}. Needed by {@link passwordMandatoryOnEdit} (fix for AB#1775140).
   */
  private loadMidasAuthType(): void {
    this.subSink.sink = this.authenticationService.getAuthType().subscribe({
      next: (authType) => {
        this.midasAuthType = authType;
        this.isSSOEnabled.set(authType === MidasAuthType.SSO && this.context() === 'U');
        this.isEUMEnabled.set(authType === MidasAuthType.EUM && this.context() === 'U');
        const networkAuthEnabled = (authType === MidasAuthType.AD || authType === MidasAuthType.CWUC) && this.context() === 'U';
        this.isNetworkAuthEnabled.set(networkAuthEnabled);

        // Pre-populate LDAP cache so <cm-dictionary dictionary="LDAPList1"> can work.
        // The standard dictionary lookup expects ^TPO("SESSION",SessionID,"LDAPList",...) to already
        // be populated, which only happens via UserDefinitionController.GetLookup(NetworkUsers).
        if (networkAuthEnabled) {
          this.subSink.sink = this.userDefinitionService.primeNetworkUsersCache().subscribe();
        }

        this.applyPasswordMandatory();
        this.applySSOLoginMandatory();
      },
      error: () => {
        this.midasAuthType = null;
        this.isSSOEnabled.set(false);
        this.isEUMEnabled.set(false);
        this.isNetworkAuthEnabled.set(false);
        this.applyPasswordMandatory();
        this.applySSOLoginMandatory();
      },
    });
  }

  /**
   * Legacy's `CheckPWRules` (Utilities.vb:1467-1527) checks typed password length against
   * `SecurityDefn.MinNumberChars`/`MaxNumberChars` only at Save, server-side (ported in
   * `SaveUserDefinitionCommand.CheckPasswordRules`). This mirrors that same check client-side, on blur, so
   * the error surfaces immediately instead of only after a round-trip — never against the masked
   * {@link PASSWORD_PLACEHOLDER}, which is an unchanged existing password, not a new one being typed.
   */
  private passwordLengthValidator(defn: SecurityDefn): ValidatorFn {
    const min = Number(defn.MinNumberChars) || 0;
    const max = Number(defn.MaxNumberChars) || 0;
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (!value || value === PASSWORD_PLACEHOLDER || !min || !max) {
        return null;
      }
      return value.length < min || value.length > max ? { lengthRange: { min, max } } : null;
    };
  }

  /** Loads the min/max password length (and complexity settings, unused here) once per record visit. */
  private loadPasswordSecurityDefn(): void {
    this.subSink.sink = this.authenticationService.getPasswordInfo().subscribe({
      next: (response) => {
        this.passwordSecurityDefn = response;
        this.applyPasswordMandatory();
      },
      error: () => {
        this.passwordSecurityDefn = null;
      },
    });
  }

  /**
   * Async validator that checks if a User ID is already in use. Debounces to avoid excessive server calls
   * and excludes the current record's OID so editing an existing user doesn't flag its own User ID as a
   * duplicate. Matches legacy's base-class duplicate-UserID check but surfaces inline as validation text
   * rather than via modal on save.
   */
  private createUserIdUniqueValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const userId = `${control.value ?? ''}`.trim();

      // Don't validate if empty (required validator handles that)
      if (!userId) {
        return of(null);
      }

      // Don't validate while initial data is still loading - this prevents the validator from firing
      // during form patching when the component is still initializing
      if (!this.loaded) {
        return of(null);
      }

      // Debounce to avoid hitting the server on every keystroke
      return timer(400).pipe(
        switchMap(() => {
          // Read the current userOID at execution time, not at validator creation time
          const currentOID = this.userOID;
          return this.userDefinitionService.checkUserIdExists(userId, currentOID, this.context()).pipe(
            map((exists) => (exists ? { userIdTaken: true } : null)),
            catchError(() => of(null)) // On error, don't block the form
          );
        }),
        take(1)
      );
    };
  }

  /**
   * Refuses an EUM LoginId another user already holds — the EUM twin of
   * {@link createUserIdUniqueValidator}. Shows "Already in use." inline ({@link validationError}) and
   * blocks the save; `beforeSave` re-runs it on every Save attempt, so a value that went stale on an open
   * form is still caught. This is the only duplicate feedback the user gets — the server's step-1b check
   * is a silent guard with no message of its own.
   *
   * A duplicate is a security defect, not untidiness: `UserDefnSet` stores EUM Email without checking its
   * own index, and EUM sign-in then resolves the shared address to one of the two users arbitrarily.
   *
   * No server call when the address is blank (the field is optional), the site is not EUM, the record is
   * still loading, or the address is already malformed (its format error is the message worth showing).
   */
  private createEUMEmailUniqueValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const eumEmail = `${control.value ?? ''}`.trim();

      if (!eumEmail || !this.isEUMEnabled() || !this.loaded) {
        return of(null);
      }

      if (control.hasError('invalidEmail') || control.hasError('invalidCacheCharacters')) {
        return of(null);
      }

      // Debounce to avoid hitting the server on every keystroke of an address.
      return timer(400).pipe(
        switchMap(() =>
          // userOID read at execution time, not at validator-creation time (it is 0 until the first save).
          this.userDefinitionService.checkEUMEmailDuplicate(eumEmail, this.userOID).pipe(
            // The name is not kept: the inline message does not use it.
            map((duplicateUserName) => (duplicateUserName ? { eumEmailTaken: true } : null)),
            // On error, don't block the form — step 1b still guards the database, if only with a
            // generic toast. A usable form beats a save blocked by a transient check failure.
            catchError(() => of(null))
          )
        ),
        take(1)
      );
    };
  }

  // ---------------------------------------------------------------------------
  // Header interaction
  // ---------------------------------------------------------------------------

  /**
   * Tracks the three password branches. The control's value alone cannot distinguish "never touched" from
   * "retyped the placeholder", so the *first* edit is what flips this out of the untouched state.
   */
  protected onPasswordChanged(): void {
    const value = `${this.headerForm?.get('Password')?.value ?? ''}`;
    this.newPassword = value === PASSWORD_PLACEHOLDER ? null : value;
  }

  /**
   * Name blur — legacy `dicDesc_Validating` (UserDefinition.vb:3751 -> MaintenanceBaseForm.vb:363).
   *
   * `cm-text.onBlur` never calls `onTouchedFn()` (`text.component.ts`), so the control itself never
   * becomes Angular-`touched` on blur unless asked to explicitly — `markAsTouched()` is that ask, and it
   * is what lets the template read the control's own `touched` for the required-on-blur display instead
   * of a parallel flag.
   *
   * The duplicate check itself is a **soft** warning: a hit never blocks or prompts, it just keeps the
   * typed value and flips {@link nameDuplicateConfirmed} so the template shows its inline info line
   * ("Name already exists. You can still use it.").
   *
   * Gated on the control being dirty and having actually changed since the last accepted value, so
   * tabbing back through an untouched field — or back onto a value already checked this session — never
   * re-fires the API call.
   */
  protected onNameBlur(): void {
    const control = this.headerForm?.get('Name');
    control?.markAsTouched();

    const name = `${control?.value ?? ''}`.trim();

    if (!control?.dirty || name === this.lastAcceptedName) {
      return;
    }

    this.nameDuplicateConfirmed = false;

    if (!name) {
      this.lastAcceptedName = name;
      return;
    }

    this.subSink.sink = this.userDefinitionService.checkNameExists(name, this.userOID).subscribe({
      next: (exists) => {
        if (!exists) {
          this.lastAcceptedName = name;
          return;
        }

        this.lastAcceptedName = name;
        this.nameDuplicateConfirmed = true;
      },
      error: () => {
        this.toastService.genericToast('Unable to check for a duplicate name', 'Try again before saving.', 'warning');
      },
    });
  }

  /** Legacy upper-cases the user code on validation (`txtCode_Validating`, :3781). */
  protected onUserIdBlur(): void {
    const control = this.headerForm?.get('UserID');
    const value = `${control?.value ?? ''}`.toUpperCase();
    if (control && value !== control.value) {
      control.setValue(value);
    }
  }

  /**
   * Override to handle custom errors from validators.
   * Delegates to the base class for all other errors.
   */
  public override validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    if (field?.hasError('userIdTaken')) {
      return 'ID is already in use';
    }
    if (field?.hasError('invalidName')) {
      return 'Enter in LastName,FirstName format';
    }
    if (field?.hasError('commaNotAllowed')) {
      return 'Role names cannot contain a comma';
    }
    // Does not name the other user: the record is usually one this admin cannot see.
    if (field?.hasError('eumEmailTaken')) {
      return 'Already in use.';
    }
    return super.validationError(field, fieldLabel);
  }

  /**
   * Name's own `hasError`: the shared `hasError()` already surfaces every non-`required` error on this
   * field unconditionally (`Utilities.hasError` only gates `required`/`conditionallyRequired` on
   * `submittedInvalid`) — the `|| (field.touched && field.hasError('required'))` is only what's missing,
   * a blank-on-blur showing immediately rather than waiting for Save. Reads the control's own `touched`,
   * which {@link onNameBlur} sets explicitly since `cm-text.onBlur` does not.
   */
  protected nameHasError(): boolean {
    const field = this.headerForm?.get('Name');
    return this.hasError(field) || (!!field?.touched && field.hasError('required'));
  }

  /** Name's own `validationError`, paired with {@link nameHasError}. */
  protected nameValidationError(): string | boolean {
    const field = this.headerForm?.get('Name');
    if (field?.touched && field.hasError('required')) {
      return 'Name is required';
    }
    return this.validationError(field, 'Name');
  }

  /**
   * UserID's own `hasError`: a locked-record load converts the form to read-only via
   * `handleLockInfo` → `theForm.disable()`, but Angular's `AbstractControl.disable()` does not cancel an
   * async validator already in flight (`createUserIdUniqueValidator`'s debounced `check-userid` call) —
   * when that resolves it calls `setErrors()` on the now-disabled control regardless, and the shared
   * `hasError()`/`Utilities.hasError` has no disabled check, so the control's own prior-session
   * `userIdTaken` result can flash onto a record the user never typed a conflicting ID into. Gating here
   * — rather than in the shared `Utilities.hasError` every other screen also calls — keeps the fix scoped
   * to the one field whose async validator can outlive a disable.
   */
  protected userIdHasError(): boolean {
    const field = this.headerForm?.get('UserID');
    if (field?.disabled) {
      return false;
    }
    return this.hasError(field);
  }

  /** Password blur — `cm-password.onBlur` never calls `onTouchedFn()` either, so mark it explicitly. */
  protected onPasswordBlur(): void {
    this.headerForm?.get('Password')?.markAsTouched();
    this.passwordBlurred = true;
  }

  /**
   * Password's own `hasError`: the shared `hasError()` would otherwise surface `lengthRange` immediately
   * on every keystroke (it only gates `required`/`conditionallyRequired` on `submittedInvalid`) — gating it
   * on {@link passwordBlurred} instead keeps the length error an on-blur reveal, matching the ask, without
   * touching how `noInvalidCacheCharacters`/`required` already display. Field's own `touched` cannot do
   * this gating itself — see {@link passwordBlurred}.
   */
  protected passwordHasError(): boolean {
    const field = this.headerForm?.get('Password');
    if (field?.hasError('lengthRange') && !this.passwordBlurred) {
      return false;
    }
    return this.hasError(field);
  }

  /** Password's own `validationError`, paired with {@link passwordHasError}. */
  protected passwordValidationError(): string | boolean {
    const field = this.headerForm?.get('Password');
    if (this.passwordBlurred && field?.hasError('lengthRange')) {
      const { min, max } = field.errors.lengthRange;
      return `Password must be between ${min} and ${max} characters in length`;
    }
    return this.validationError(field, 'Password');
  }

  /** SSO LoginId's own `hasError`, same shape as {@link userIdHasError} — only shown/mandatory under SSO. */
  protected ssoLoginHasError(): boolean {
    const field = this.headerForm?.get('SSOLogin');
    return this.hasError(field);
  }

  /**
   * EUM LoginId's own `hasError` — the EUM twin of {@link ssoLoginHasError}, with
   * {@link userIdHasError}'s disabled guard: `disable()` does not cancel an in-flight async validator, so
   * a check started before the form locked would otherwise leave an error on a read-only record.
   */
  protected eumLoginHasError(): boolean {
    const field = this.headerForm?.get('EUMEmail');
    if (field?.disabled) {
      return false;
    }
    return this.hasError(field);
  }

  /**
   * One `getSecureComment` + one `ESCM` check, mirroring `loadSecureCommentSettings` on system-security.
   *
   * `getSecureComment` is a real HTTP call (uncached on the first hit of a session —
   * `CoreService.commentsCache`) so `secureComments` can still be `false` after the user has already
   * opened the Comments panel. Re-pushing the details here (AB#1775179) closes that window: if the panel
   * is already open when this resolves, the panel's `[secure]`/`[override]` inputs get refreshed instead
   * of staying frozen on the stale snapshot taken at toggle-time (see {@link pushSidebarCommentDetails}).
   */
  private loadSecureCommentSettings(): void {
    this.secureOverride =
      this.authenticationService?.hasFunctionOrWorklistFunctionSecurity('ESCM', true, false, true, false) ?? false;
    this.subSink.sink = this.coreService?.getSecureComment('UserDefn.Comments').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured ?? false;
        this.pushSidebarCommentDetails();
      },
      error: () => {
        this.secureComments = false;
        this.pushSidebarCommentDetails();
      },
    });
  }

  protected toggleCommentSidebar(): void {
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }

  /**
   * `cm-form-header`'s `helpDocumentKey` is left blank for this form (no static CSHID), so Help is wired
   * dynamically instead, matching `userprompts.component.ts`'s live `getFieldHelp` pattern. `formName` is
   * already "User Definition"/"Role Definition" (set in the constructor); the legacy form class behind
   * both contexts is `UserDefinition` (`SystemManager/UserDefinition.vb`).
   */
  protected onHelp(): void {
    this.helpService.getFieldHelp(this.formName, 'UserDefinition', 'CareMgmt');
  }

  /** Pushes the sidebar Comments panel's current state. No-op while the panel is closed. */
  private pushSidebarCommentDetails(): void {
    if (!this.sidebarEnabled) return;
    this.sidebarCommentService.setCommentDetails({
      id: 'sidebarComment',
      label: 'Comments',
      commentsData: this.headerForm?.get('Comments')?.value,
      isSecure: this.secureComments,
      overrideSecure: this.secureOverride,
      inSidebar: true,
      showNewCommentLabel: true,
      isInquiryMode: this.isInquiryMode,
    });
  }

  private registerForSidebarComments(): void {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          this.pushSidebarCommentDetails();
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.headerForm?.get('Comments')?.patchValue(commentsData);
        this.headerForm?.get('Comments')?.markAsDirty();
      });
  }

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  /**
   * Create vs. Modify for this form, overriding the base's test.
   *
   * `ModuleComponent.logAccessOnSave` decides with `(theData?.OID ?? 0) === 0` — which **cannot work here**:
   * `UserDefnGet(0)` allocates a real, non-zero OID for a brand-new record before the user has typed
   * anything (see {@link isNewRecord}'s note and {@link loadUser}), so `theData.OID` is already positive on
   * a record that has never been saved. The base test therefore logged **Modify** for every first save — the
   * "New → Save → Create" row of the audit matrix (`target-repo-standards.md` §3) could never pass.
   *
   * {@link isNewRecord} is the authoritative test: it is taken from the ROUTE param before the allocated OID
   * overwrites `userOID`, and {@link afterSave} clears it once a save succeeds, so Save → Save → Save&Close
   * on a new record logs Create, Modify, Modify. Everything else — the pre-save timing (CF-034), the
   * `accessLogAdd` call, the returned action — is the base's shape, kept identical.
   */
  protected override logAccessOnSave(theData: UserDefinitionEntity): AccessLogAction {
    const action = this.isNewRecord ? AccessLogAction.Create : AccessLogAction.Modify;
    this.accessLogAdd(action, this.accessLog, this.functionCode, theData);
    return action;
  }

  protected onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  public saveForm(saveAndClose: boolean = false): void {
    if (this.isInquiryMode || this.saveInFlight()) {
      return;
    }
    this.saveInFlight.set(true);

    // beforeSave clears the invalid-tab map and runs updateFormValidity over the whole form, so group
    // validators actually run before .valid is read.
    this.beforeSave();

    // updateFormValidity() re-triggers the async duplicate validators (UserID's and EUMEmail's), each of
    // which flips its control — and therefore theForm — to PENDING until its debounced check resolves.
    // .valid reads as false while PENDING regardless of the actual result, which blocked every Save — dup
    // or not — the moment the async validator was added. Wait for the status to settle before deciding.
    if (this.theForm.pending) {
      this.subSink.sink = this.theForm.statusChanges
        .pipe(
          filter((status) => status !== 'PENDING'),
          take(1)
        )
        .subscribe(() => this.completeSave(saveAndClose));
      return;
    }

    this.completeSave(saveAndClose);
  }

  private completeSave(saveAndClose: boolean, confirmedNoSecurities = false, confirmedBlankAccess = false): void {
    if (!this.theForm.valid) {
      this.saveInFlight.set(false);
      this.processInvalidSave(this.tabsEnum);
      // `processInvalidSave`'s own focus step is tab-scoped (`this.formTabs`/`cmAlloyTabs` tab lookup) and
      // never reaches the header card, where Name/UserID live outside any tab — same gap
      // system-security.component.ts's own `focusInvalidField` documents for Alloy-tab forms.
      // `appSelectFirstInvalid` searches the whole form instead.
      this.focusInvalidField = true;
      return;
    }

    this.submittedInvalid = false;

    // The no-securities and blank-facilities/payers checks are SERVER predicates because they require
    // checking role inheritance (a user with no direct securities but a role that HAS securities should
    // not trigger the warning). The server has all the role data and inheritance logic, so let it handle
    // these validations. The server will return RequiresNoSecuritiesConfirmation or
    // RequiresBlankAccessConfirmation, and we'll show the modals and retry with the confirmation flags.
    this.persist(saveAndClose, confirmedNoSecurities, confirmedBlankAccess);
  }

  /**
   * Posts the save, then re-posts once per acknowledged warning.
   *
   * The two Save-time warnings are **server predicates** (`Roles`/securities emptiness is cheap, but
   * `UserDefnCheck`'s facility/payer/organization combination is not reproducible on the client), so the
   * server refuses and names which warning; the client shows legacy's exact text and re-posts with that
   * confirmation set. Both default to **No** — the risky-save default is itself the business decision
   * (`MessageBoxDefaultButton.Button2`, UserDefinition.vb:3457 / :3478), so the secondary button is the
   * primary-styled one here.
   *
   * **Client-side pre-validation** is now in {@link completeSave}, which checks both conditions before
   * calling this method. The server-side checks remain as a fallback for any edge cases the client might miss.
   */
  private persist(saveAndClose: boolean, confirmedNoSecurities: boolean, confirmedBlankAccess: boolean): void {
    this.saveInFlight.set(true);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // AB#1773590: captured BEFORE the call — `afterSave` overwrites `this.userOID` with the server-
    // assigned OID, so this is the only point that still knows whether this save is a Create.
    const wasNewRecord = this.userOID === 0;

    // OIDs are globally unique - UserDefinitionService handles both users and roles
    this.subSink.sink = this.userDefinitionService
      .saveUser({
        User: this.buildPayload(),
        NewPassword: this.newPassword,
        IsDeactivating: false,
        ConfirmedNoSecurities: confirmedNoSecurities,
        ConfirmedBlankAccess: confirmedBlankAccess,
      })
      .subscribe({
        next: (result) => {
          this.saveInFlight.set(false);

          if (result.Saved) {
            // Post the access log only when save succeeds - not on failed attempts that need confirmation
            const action = this.logAccessOnSave(this.theData);
            this.finishSaveWithDashboardRetry(
              result.UserOID,
              wasNewRecord,
              confirmedNoSecurities,
              confirmedBlankAccess,
              saveAndClose,
              action
            );
            return;
          }

          this.spinner?.hide();

          if (result.PasswordRuleMessage) {
            this.showBlockingMessage('Password', result.PasswordRuleMessage);
            return;
          }
          if (result.DuplicateSSOLoginUserName) {
            this.showBlockingMessage(
              'SSO Login ID',
              `SSO Login ID is associated with\n${result.DuplicateSSOLoginUserName}. Please use a different SSO Login ID.`
            );
            return;
          }
          if (result.RequiresNoSecuritiesConfirmation) {
            this.confirmAndRetry(
              'This user does not have any securities assigned.\nIf saved, this user will not be able to\naccess any functions. Save anyway?',
              () => this.persist(saveAndClose, true, confirmedBlankAccess)
            );
            return;
          }
          if (result.RequiresBlankAccessConfirmation) {
            this.confirmAndRetry(
              'This user has either blank facilities or payers.\nIf the record is saved in this state, the user will be unable to\naccess Patient data. Save anyway?',
              () => this.persist(saveAndClose, confirmedNoSecurities, true)
            );
            return;
          }

          this.toastService.genericToast(
            'Changes could not be saved',
            'The server refused the save. Your changes are still on the form — try again.',
            'error'
          );
        },
        error: () => {
          this.spinner?.hide();
          this.saveInFlight.set(false);
          this.toastService.genericToast(
            'Changes could not be saved',
            'Your changes are still on the form — try again.',
            'error'
          );
        },
      });
  }

  /**
   * AB#1773590: the Dashboard Access grid's selection is confirmed (via live network capture) to leave
   * the client correctly — the `saveUser` request carries the checked `Dashboards` entries whether the
   * record is new or existing — yet a dashboard assigned on a brand-new user/role never comes back on
   * reopen, while the exact same assignment made on an already-existing record round-trips correctly.
   * That split (works on update, fails only on create) points at `UserDefnSet`'s IRIS-side insert path
   * dropping/orphaning the `Dashboards` child collection when it is written in the same call that
   * allocates the parent's OID — code this port cannot see or change (`grc-cm-database-iris` is not a
   * cloned repo here).
   *
   * Workaround, entirely in this layer: when the save that just succeeded was a **Create** (`wasNewRecord`)
   * and the user actually selected a Dashboard, immediately re-issue the identical save as an **Update**
   * against the OID the Create just allocated — the path already proven to persist Dashboards correctly.
   * `NewPassword: null` on the retry means "leave the stored password alone" (see the `persist` method's
   * `NewPassword` remarks) since the Create call already applied it; re-encrypting/re-validating it a
   * second time is unnecessary. `confirmedNoSecurities`/`confirmedBlankAccess` are passed through
   * unchanged rather than forced — the Create already resolved them for this exact record.
   */
  private finishSaveWithDashboardRetry(
    savedOID: number,
    wasNewRecord: boolean,
    confirmedNoSecurities: boolean,
    confirmedBlankAccess: boolean,
    saveAndClose: boolean,
    action: AccessLogAction
  ): void {
    const dashboardOIDs = (this.tabForm(this.allTabs()[0].id).get('DashboardOIDs')?.value as number[] | null) ?? [];
    const hasDashboards = dashboardOIDs.some((oid) => oid > 0);

    if (!wasNewRecord || !hasDashboards || savedOID <= 0) {
      this.spinner?.hide();
      this.afterSave(savedOID, saveAndClose, action);
      return;
    }

    this.userOID = savedOID;

    this.subSink.sink = this.userDefinitionService
      .saveUser({
        User: this.buildPayload(),
        NewPassword: null,
        IsDeactivating: false,
        ConfirmedNoSecurities: confirmedNoSecurities,
        ConfirmedBlankAccess: confirmedBlankAccess,
      })
      .subscribe({
        // Either way the record exists and was already reported Saved — the retry only concerns the
        // Dashboards collection, so a retry failure must not block the rest of the save flow (toast,
        // navigate, pristine) over a field the user may not even notice was dropped a second time.
        next: () => {
          this.spinner?.hide();
          this.afterSave(savedOID, saveAndClose, action);
        },
        error: () => {
          this.spinner?.hide();
          this.afterSave(savedOID, saveAndClose, action);
        },
      });
  }

  private afterSave(savedOID: number, saveAndClose: boolean, action: AccessLogAction): void {
    // The success-side half of logAccessOnSave, which the base documents as mandatory on EVERY successful
    // save path: it sets `AccessLogSaved` (so a later teardown cannot post an exit row over a save that
    // already closed the entry log)
    this.afterAccessLoggedSave(action);

    // AB#1778958: no follow-up postAccessLogUpdate. logAccessOnSave's accessLogAdd already wrote the save row -
    // closing the entry row, or, when the entry id never landed, as its own closed row - so a follow-up Create
    // would be a duplicate. The record OID travels as `UserDefinitionOID` (the DP case in accessLogAdd).

    this.userOID = savedOID || this.userOID;
    this.isNewRecord = false;
    if (this.loadedUser) {
      this.loadedUser = { ...this.loadedUser, OID: this.userOID };
    }
    this.rewriteURL();
    this.theData = { ...this.theData, OID: this.userOID, user: this.loadedUser ?? undefined };
    this.isDeactivated.set(`${this.headerForm?.get('UserID')?.value ?? ''}` === '');
    this.newPassword = null;
    this.headerForm?.get('Password')?.setValue(this.isDeactivated() ? '' : PASSWORD_PLACEHOLDER, { emitEvent: false });
    this.theForm.markAsPristine();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateMyFooter({ description: `${this.headerForm?.get('Name')?.value ?? ''}` });

    // noAccessLog: the Create/Modify entry was already posted before the call (CF-034).
    this.afterSuccessfulSave(true, !saveAndClose, false, null);
    this.cd?.detectChanges();
  }

  /**
   * Rewrites the trailing `/0` in the address bar to the OID a first Save just allocated, and updates this
   * pill's stored `route`/`componentKey` to match — the same pattern `avoidable-denied.component.ts` and
   * `support-services-entry.component.ts` use for their own OID-in-path routes.
   *
   * Without this, the URL and this pill's stored `Route` both stay `/user-definition/DP/0` after Save.
   * `OpenComponent.getOrInitializePill` matches an existing pill **by route before componentKey**
   * (`opencomponent.ts`), so the next time the list's New button navigates to that same `/DP/0` path — for
   * a second, genuinely new record, without closing the first — it resolves back to THIS pill instead of
   * opening a blank one. `Location.go` rewrites history in place rather than `router.navigate`, so this
   * never re-triggers `ngOnInit`/a reload on the record that just saved.
   */
  private rewriteURL(): void {
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree.root.children.primary?.segments;
    if (!segments?.length) {
      return;
    }

    // Overwrites the entire segment text, so a Create's `new-<nonce>` or a Duplicate's
    // `dup-<copyFromOID>-<nonce>` is replaced outright, not just prefixed — once saved, the record is
    // keyed by its own real OID and the source role/user it was copied from is no longer part of the
    // pill's identity.
    segments[segments.length - 1].path = `${this.userOID}`;
    const componentKey = `${this.moduleFunction.GetPillKey(this.functionCode, this.userOID, 0, 0)}|${this.userOID}`;
    const newUrl = this.router.serializeUrl(currentUrlTree);
    this.updateMyFooter({ route: newUrl, componentKey });
    this.location.go(newUrl);
  }

  /**
   * Builds the payload by **spreading over the loaded record**, so every member the web UI does not render
   * — the Seeker-organization collections, the Case Manager restrictions, `RoleUsers`, the login-audit
   * strings, `Product`, `RDESystemPassword`, the Interqual credentials — reaches IRIS unchanged. Posting a
   * freshly-constructed object instead would blank all of them for the legacy client on the first web
   * save: a *successful* save whose values legacy can no longer see (CF-027).
   */
  private buildPayload(): UserDefnRecord {
    const isRole = this.context() === 'R';
    const header = this.headerForm.getRawValue() as Record<string, unknown>;
    // Context-aware: Tab 1 is different (User tab vs Users tab)
    const tab1 = this.tabForm(this.allTabs()[0].id).getRawValue() as Record<string, unknown>;
    const system = this.tabForm(this.allTabs()[1].id).getRawValue() as Record<string, unknown>;
    const facilities = this.tabForm(this.allTabs()[2].id).getRawValue() as Record<string, unknown>;
    const payers = this.tabForm(this.allTabs()[3].id).getRawValue() as Record<string, unknown>;
    const indicators = this.tabForm(this.allTabs()[4].id).getRawValue() as Record<string, unknown>;
    const worklist = this.tabForm(this.allTabs()[5].id).getRawValue() as Record<string, unknown>;
    const emailGroups = this.tabForm(this.allTabs()[6].id).getRawValue() as Record<string, unknown>;

    const base: UserDefnRecord =
      this.loadedUser ?? ({ OID: this.userOID, LockID: this.lockId, LockMessage: '' } as UserDefnRecord);

    const numbers = (value: unknown): number[] => ((value as number[]) ?? []).filter((oid) => oid > 0);

    return {
      ...base,
      OID: this.userOID,
      LockID: this.lockId,
      // Context-aware: map internal 'U'/'R' to enum values 'User'/'Role' the server expects
      Context: (this.context() === 'U' ? 'User' : 'Role') as 'U' | 'R',

      Name: `${header.Name ?? ''}`,
      UserID: `${header.UserID ?? ''}`,
      // The plaintext travels in the command's own NewPassword; the record's Password is always empty.
      Password: '',
      Employee: this.term(header.Employee),
      Provider: this.term(header.Provider),
      LockedOut: header.LockedOut === true,
      SSOLogin: `${header.SSOLogin ?? ''}`,
      EUMEmail: `${header.EUMEmail ?? ''}`,
      Comments: this.prepCommentForSave(`${header.Comments ?? ''}`),

      // Context-aware: User context has privacy/email/NetworkID/roles/dashboards, Role context has assigned users
      PrivacyProfile: isRole ? base.PrivacyProfile ?? { OID: 0, Name: '', Code: '' } : this.term(tab1.PrivacyProfile),
      EMailAddress: isRole ? base.EMailAddress ?? '' : `${tab1.EMailAddress ?? ''}`,
      NetworkID: isRole ? base.NetworkID ?? '' : `${tab1.NetworkID ?? ''}`,
      AllowUserToChangePassword: isRole ? false : tab1.AllowUserToChangePassword === true,
      PatientLvlSecurity: isRole ? false : tab1.PatientLvlSecurity === true,
      Roles: isRole
        ? base.Roles ?? []
        : numbers(tab1.RoleOIDs).map((oid) => ({ Role: this.lookupTerm(this.roles(), oid) })),
      // Dashboard Access is rendered and editable in BOTH contexts (user-tab.component.html's
      // Role-context branch, legacy UserDefinition.vb:3092) — unlike Roles/RoleUsers, it must never be
      // dropped behind the isRole branch, or every Dashboard Access edit on a Role saves as a no-op
      // (AB#1773590).
      Dashboards: numbers(tab1.DashboardOIDs).map((oid) => ({
        Dashboard: this.lookupDashboard(this.dashboards(), oid),
      })),
      // RoleUsers: populated for Role context from tab1.UserOIDs
      RoleUsers: isRole
        ? numbers(tab1.UserOIDs).map((oid) => ({ User: this.lookupTerm(this.users(), oid) }))
        : base.RoleUsers ?? [],

      AllowEmergencyAccess: system.AllowEmergencyAccess === true,
      SystemSecurity: this.buildSystemSecurity(system),

      AllEntryFacilities: facilities.AllEntry === true,
      AllInquiryFacilities: facilities.AllInquiry === true,
      AllReportingFacilities: facilities.AllReporting === true,
      EntryFacilities: numbers(facilities.EntryOIDs).map((oid) => ({
        EntryFacilities: this.lookupTerm(this.facilities(), oid),
      })),
      InquiryFacilities: numbers(facilities.InquiryOIDs).map((oid) => ({
        InquiryFacilities: this.lookupTerm(this.facilities(), oid),
      })),
      ReportingFacilities: numbers(facilities.ReportingOIDs).map((oid) => ({
        ReportingFacilities: this.lookupTerm(this.facilities(), oid),
      })),

      AllEntryPayers: payers.AllEntry === true,
      AllInquiryPayers: payers.AllInquiry === true,
      EntryPayers: numbers(payers.EntryOIDs).map((oid) => ({ EntryPayers: this.lookupTerm(this.payers(), oid) })),
      InquiryPayers: numbers(payers.InquiryOIDs).map((oid) => ({ InquiryPayers: this.lookupTerm(this.payers(), oid) })),

      IndicatorRestrictions: numbers(indicators.IndicatorOIDs).map((oid) => ({
        IndicatorRestrictions: this.lookupTerm(this.indicators(), oid),
      })),
      FocusRestrictions: numbers(indicators.FocusOIDs).map((oid) => ({
        FocusRestrictions: this.lookupTerm(this.focusStudies(), oid),
      })),

      WorklistAdditionalFunctions: numbers(worklist.WorklistOIDs).map((oid) => ({
        // Each worklist grant carries its own SubLevelSecurity. Read the loaded value back rather than
        // writing '0' for everything, which would downgrade restrictions set in the legacy client.
        SubLevelSecurity: this.loadedWorklistSubLevel(oid),
        WorklistAdditionalFunctions: this.securityTerm(oid),
      })),
      WorklistReviewerRestrictions: numbers(worklist.ReviewerOIDs).map((oid) => ({
        WorklistReviewerRestrictions: this.lookupTerm(this.reviewers(), oid),
      })),

      // The E-mail Groups tab persists to PasswordGroups — legacy's own member name, not a typo.
      PasswordGroups: numbers(emailGroups.EmailGroupOIDs).map((oid) => ({
        PasswordGroups: this.lookupTerm(this.emailGroups(), oid),
      })),
    };
  }

  /**
   * Either the single SYSTEM MANAGER security, or the tree's own selection — never both.
   *
   * Legacy's own either/or (:3419-3432): with `chkSystemManager` checked it writes the one OID-1 security
   * and discards the tree; otherwise it walks the tree. And when the signed-in administrator holds only
   * password rights, legacy preserves the record's existing securities untouched (:3447-3449) — mirrored
   * here by returning the loaded array, because an empty array would revoke everything.
   *
   * **SubLevelSecurity**: reads the actual values from the System tab's tree component, which holds the
   * user-selected radio values. Without this, SubLevelSecurity would always save as empty string regardless
   * of what the user set via the radio buttons.
   */
  private buildSystemSecurity(system: Record<string, unknown>): UserDefnSystemSecurity[] {
    if (this.hasPasswordSecurityOnly()) {
      return this.loadedUser?.SystemSecurity ?? [];
    }

    if (system.SystemManager === true) {
      const manager =
        this.securities().find((security) => security?.Security?.OID === SYSTEM_MANAGER_SECURITY_OID) ??
        ({
          IndependentNode: '',
          Security: { OID: SYSTEM_MANAGER_SECURITY_OID, Name: 'SYSTEM MANAGER', Code: '' },
          SecurityCode: '',
          SubLevelSecurity: '',
        } as UserDefnSystemSecurity);
      return [manager];
    }

    return ((system.SecurityOIDs as number[]) ?? [])
      .filter((oid) => oid > 0)
      .map((oid) => {
        // Get the current SubLevelSecurity value from the tree component
        const treeSecurityData = this.systemTabComponent?.tree?.getSecurity(oid);
        const subLevelSecurity = treeSecurityData?.SubLevelSecurity ?? '';

        const found = this.securities().find((security) => security?.Security?.OID === oid);
        if (found) {
          // Update the SubLevelSecurity from the tree component's current state
          return {
            ...found,
            SubLevelSecurity: subLevelSecurity,
          };
        }

        // Fallback if not found in loaded securities
        return {
          IndependentNode: '',
          Security: { OID: oid, Name: '', Code: '' },
          SecurityCode: '',
          SubLevelSecurity: subLevelSecurity,
        } as UserDefnSystemSecurity;
      });
  }

  private loadedWorklistSubLevel(oid: number): string {
    const existing = (this.loadedUser?.WorklistAdditionalFunctions ?? []).find(
      (row) => row?.WorklistAdditionalFunctions?.OID === oid
    );
    return existing?.SubLevelSecurity ?? '';
  }

  private securityTerm(oid: number): DictTermRef {
    const security = this.securities().find((candidate) => candidate?.Security?.OID === oid);
    return security?.Security ?? { OID: oid, Name: '', Code: '' };
  }

  private lookupTerm(items: UserDefinitionLookupItem[], oid: number): DictTermRef {
    const item = items.find((candidate) => candidate.OID === oid);
    return { OID: oid, Name: item?.Name ?? '', Code: item?.Code ?? '' };
  }

  /**
   * Lookup term for Dashboard - returns only OID and Name (no Code property).
   * MidasPlus.Dashboard has {Name, Title, OID} but no Code property, so sending Code causes
   * deserialization errors in IRIS.
   */
  private lookupDashboard(items: UserDefinitionLookupItem[], oid: number): { OID: number; Name: string } {
    const item = items.find((candidate) => candidate.OID === oid);
    return { OID: oid, Name: item?.Name ?? '' };
  }

  private term(value: unknown): DictTermRef {
    const candidate = value as DictTermRef;
    return {
      Code: candidate?.Code ?? '',
      Name: candidate?.Name ?? '',
      OID: candidate?.OID ?? 0,
    };
  }

  // ---------------------------------------------------------------------------
  // Deactivate
  //
  // Reactivation has no button of its own, in either context — legacy has none either: a deactivated
  // record is reactivated by typing a UserID/Role ID back in and saving, the load-time active/inactive
  // test in reverse (:3282-3288). The fields stay editable after Deactivate (only inquiry mode disables
  // the form), so that is already possible without any further affordance here.
  // ---------------------------------------------------------------------------

  /**
   * Legacy's Deactivate: count reminder notes, offer to delete them, then clear `UserID` **and**
   * `Password` and save on the same OID (:3725-3745). It is a soft delete — the row survives, and
   * `LockedOut` is not touched.
   */
  protected onDeactivate(): void {
    // showDeactivate() is now purely a visibility check (the button also renders, disabled, on an
    // already-deactivated record — see its own doc comment); isDeactivated() is the click-safety guard,
    // same role the template's [disabled] binding plays, in case this is ever invoked another way.
    // isDistributedEARole() guards the same way for the one distributed EA Role (UserDefinition.vb:3326
    // `MakeButtonReadOnly(btnAddActDeact, True)`).
    if (!this.showDeactivate() || this.isDeactivated() || this.isDistributedEARole()) {
      return;
    }

    this.subSink.sink = this.userDefinitionService.getReminderNoteCount(this.userOID).subscribe({
      next: (count) => {
        if (count > 0) {
          this.confirmAndRetry(
            'User has reminder notes.  Delete reminder notes?',
            () => this.runDeactivate(true),
            () => this.runDeactivate(false)
          );
          return;
        }
        this.runDeactivate(false);
      },
      // The count is advisory; a failed read must not block the deactivation, but it must not silently
      // claim there were no notes either.
      error: () => {
        this.toastService.genericToast(
          'Reminder notes could not be checked',
          'Deactivating anyway; any reminder notes are left in place.',
          'warning'
        );
        this.runDeactivate(false);
      },
    });
  }

  private runDeactivate(deleteReminderNotes: boolean): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // OIDs are globally unique - UserDefinitionService handles both users and roles
    this.subSink.sink = this.userDefinitionService
      .deactivateUser({ User: this.buildPayload(), DeleteReminderNotes: deleteReminderNotes })
      .subscribe({
        next: (result) => {
          this.spinner?.hide();
          if (!result.Saved) {
            this.toastService.genericToast('User could not be deactivated', 'Try again, or contact support.', 'error');
            return;
          }

          // Post the access log only when deactivate succeeds
          const action = this.logAccessOnSave(this.theData);

          // Same pairing and the same one-exit-log rule as afterSave — see the comments there. Deactivate is
          // legacy's soft delete (User ID + password cleared, record kept), and legacy logs it through the
          // ordinary save exit log, NOT `DataDeletedUsingFunction`, so this stays Modify rather than becoming
          // an AccessLogAction.Delete.
          this.afterAccessLoggedSave(action);

          // Reflect the soft delete: both fields blank, LockedOut untouched, same OID.
          this.headerForm?.patchValue({ Password: '', UserID: '' }, { emitEvent: false });
          this.newPassword = null;
          this.isDeactivated.set(true);
          if (this.loadedUser) {
            this.loadedUser = { ...this.loadedUser, UserID: '', Password: '' };
          }
          this.applyPasswordMandatory();
          this.theForm.markAsPristine();
          this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
          this.updateMyFooter({ description: `${this.headerForm?.get('Name')?.value ?? ''}` });

          // Close the form after deactivation (same as Save and Close)
          // noAccessLog: the Modify entry was already posted before the call (CF-034).
          this.cd?.detectChanges();
          this.afterSuccessfulSave(true, false, false, null);
        },
        error: () => {
          this.spinner?.hide();
          this.toastService.genericToast('User could not be deactivated', 'Try again, or contact support.', 'error');
        },
      });
  }

  // ---------------------------------------------------------------------------
  // Tabs, modals, teardown
  // ---------------------------------------------------------------------------

  override onTabSelect(event): void {
    super.onTabSelect(event);
    const name: string = event?.detail?.name ?? '';
    const tab = this.allTabs().find((candidate) => candidate.label === name);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }
    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
  }

  /**
   * Tab index -> tab key, in rendered order. The base uses it to name the offending tab.
   *
   * Plus one extra entry, `-1 -> 'Header'`, matching {@link getTabReferences}' sentinel for the header
   * card's own fields (Name/UserID/Password/etc.) — not a real `<sympl-tab>`, so `isTabValid` is never
   * called with it and no tab icon lights up for it, but it is still a truthy key `addInvalidTab` will
   * record, so the generic "Cannot Save Form" toast still fires when only header fields are invalid.
   * Inserted after the numeric tab indices, so `processInvalidSave`'s own tab-priority scan (`for (let
   * value of Object.values(tabsEnum))`) only falls back to it once every real tab has been checked first.
   */
  private get tabsEnum(): { [key: number]: string } {
    const result: { [key: number]: string } = {};
    this.allTabs().forEach((tab, index) => (result[index] = tab.id));
    result[-1] = 'Header';
    return result;
  }

  protected onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /**
   * Legacy's incomplete-tree warning — "All securities not displayed." (:4990).
   *
   * The legacy text contains a typo ("Please contas Midas+ Support."); it is corrected here, which is the
   * one message on this form that is not carried verbatim.
   */
  protected onTreeBuildIncomplete(nodeName: string): void {
    this.showBlockingMessage(
      'Securities',
      `All securities not displayed.\n${nodeName}\nPlease contact Midas+ Support.`
    );
  }

  private showBlockingMessage(title: string, message: string): void {
    this.showUserMessage(title, message, MessageIcon.warning, [
      { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]);
  }

  /**
   * A Yes/No confirm whose **default is Yes**. Yes is the primary-styled button on the right,
   * No is the secondary button on the left.
   */
  private confirmAndRetry(message: string, onYes: () => void, onNo?: () => void): void {
    this.showUserMessage(
      'Midas',
      message,
      MessageIcon.warning,
      [
        { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value: string) => {
        if (value === 'yes') {
          onYes();
        } else if (onNo) {
          onNo();
        }
      }
    );
  }

  /**
   * Opens a message modal and routes the chosen button's value to `onClose`.
   *
   * Thin wrapper over the base's modal plumbing so the six call sites above read as intent. The result is
   * taken from `content.value` inside `onHide`, which is the repo's convention.
   */
  private showUserMessage(
    title: string,
    message: string,
    icon: MessageIcon,
    buttons: ModalResponseButton[],
    onClose?: (value: string) => void
  ): void {
    const onHide = this.showMessage(title, message, icon, buttons);
    // `showMessage` returns `modalService.onHide`, which is the service-wide emitter — it fires for every
    // modal in the app. Unsubscribing on the first emission is what keeps this handler from running again
    // the next time any other dialog closes.
    const subscription = onHide.subscribe(() => {
      subscription.unsubscribe();
      const value = `${(this.saveWarningRef?.content as { value?: string })?.value ?? ''}`;
      if (onClose) {
        onClose(value);
      }
    });
  }

  /**
   * Releases the record lock on the way out, then lets the base purge the pill and clear the patient.
   *
   * `super.cleanupPage(0)` with an explicit 0 because the base would call
   * `lockingService.removeLock(lockOID)`, which posts to `CoreController.UnlockFunction` — a different
   * server routine from the `LockRelease` this record's lock needs, exactly as System Security documents.
   *
   * Reached from every exit path: Save & close (via `afterSuccessfulSave`), Cancel, pill X and route
   * discard (via `cancelForm` -> `leavePage`).
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseLock(lockOID);
    super.cleanupPage(0);
  }

  /**
   * Fire-and-forget release. Deliberately **not** routed through `subSink`: this runs while the page is
   * being torn down and `ngOnDestroy` -> `subSink.unsubscribe()` would cancel the request, leaving the
   * record locked for everyone — including the legacy WinForms client, which shares the same globref.
   * Releasing an already-released or zero lock is a server-side no-op.
   */
  private releaseLock(extraLockId?: number): void {
    const ids = new Set<number>([this.lockId, extraLockId ?? 0]);
    this.lockId = 0;
    // OIDs are globally unique - UserDefinitionService handles both users and roles
    const entityName = this.context() === 'R' ? 'Role Definition' : 'User Definition';
    ids.forEach((lockId) => {
      if (lockId > 0) {
        this.userDefinitionService.releaseLock(lockId).subscribe({
          error: (err) => console.error(`Unable to release ${entityName} lock ${lockId}`, err),
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  /**
   * `Comments` is deliberately put back as the RAW control value, overriding the payload's stripped one.
   * {@link buildPayload} exists for the save path, where the inherited {@link prepCommentForSave} must
   * remove cm-comment's charCode(4) staging line — but session storage is not a save: storing the stripped
   * text means a pill round-trip hands the panel an uncommitted new comment that no longer looks new,
   * merging it into the old-comment block and losing its header. Avoidable-denied has the same split — it
   * stores the raw form value and calls `prepCommentForSave` only at save time.
   */
  protected override getDataToStore(): UserDefinitionStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: {
        ...this.theData,
        user: { ...this.buildPayload(), Comments: `${this.headerForm?.get('Comments')?.value ?? ''}` },
      },
      commentSidebarState: this.lastCommentStatus,
      activeTabId: this.activeTabId(),
      loaded: this.loaded,
      readOnly: this.isInquiryMode,
      lockMessage: this.lockMessage(),
      lockId: this.lockId,
      lockMessageShown: this.lockMessageShown,
      newPassword: this.newPassword,
      passwordBlurred: this.passwordBlurred,
      nameDuplicateConfirmed: this.nameDuplicateConfirmed,
      lastAcceptedName: this.lastAcceptedName,
      selectedTab: this.selectedTab,
      referenceData: {
        roles: this.roles(),
        rolesCatalog: this.rolesCatalog,
        users: this.users(),
        dashboards: this.dashboards(),
        facilities: this.facilities(),
        payers: this.payers(),
        indicators: this.indicators(),
        focusStudies: this.focusStudies(),
        emailGroups: this.emailGroups(),
        reviewers: this.reviewers(),
        securities: this.securities(),
        treeDefinitions: this.treeDefinitions(),
        hasPasswordSecurityOnly: this.hasPasswordSecurityOnly(),
        // Read as plain fields, not pulled from the tree via ViewChild at this (destroy-time) moment —
        // both fields are kept continuously current by `(expandedPositionsChange)` reflecting every
        // genuine change straight back onto them (see their own doc comment), the same way
        // `system-security.component.ts` reads `secureCommentsExpandedState` here rather than reaching
        // into `SecureCommentsComponent` late. A lazy destroy-time pull is exactly what AB#1809346 was:
        // by the time ngOnDestroy ran, a `sympl-tabs` MutationObserver churn had already corrupted the
        // live tree without this component ever being told.
        // `V2` key — see `UserDefinitionStorageEntity.referenceData`'s own doc comment for why.
        systemTreeExpandedPositionsV2: this.systemTreeExpandedPositions ?? undefined,
        worklistTreeExpandedPositionsV2: this.worklistTreeExpandedPositions ?? undefined,
      },
    } as UserDefinitionStorageEntity;
  }

  /**
   * Restores the pill.
   *
   * `loaded` is restored **before** anything can trigger a fetch, so a round-trip does not re-GET — which
   * would also take a second lock on a record this session already holds. `lockMessageShown` is restored
   * for the same reason the modal is once-per-session: coming back must not re-prompt.
   */
  protected override assignDataFromStorage(stored: UserDefinitionStorageEntity): void {
    if (!stored) {
      return;
    }

    this.theData = stored.theData ?? this.theData;
    this.loadedUser = stored.theData?.user ?? null;
    this.loaded = stored.loaded === true;
    this.isInquiryMode = stored.readOnly === true;
    this.lockMessage.set(`${stored.lockMessage ?? ''}`);
    this.lockMessageShown = stored.lockMessageShown === true;
    // Session storage is client-writable, so the lock id is untrusted input: only a positive integer can
    // become a lock this screen will later try to release.
    this.lockId = Number.isInteger(stored.lockId) && stored.lockId > 0 ? stored.lockId : 0;
    this.newPassword = typeof stored.newPassword === 'string' ? stored.newPassword : null;
    this.passwordBlurred = stored.passwordBlurred === true;
    this.nameDuplicateConfirmed = stored.nameDuplicateConfirmed === true;
    this.lastAcceptedName = typeof stored.lastAcceptedName === 'string' ? stored.lastAcceptedName : '';
    // Restored here, acted on in ngAfterViewInit once the view (and the panel's host) exists.
    this.sidebarEnabled = stored.commentSidebarState === true;
    this.lastCommentStatus = this.sidebarEnabled;

    const restoredTab = this.allTabs().find((tab) => tab.id === stored.activeTabId);
    if (restoredTab) {
      this.activeTabId.set(restoredTab.id);
      this.selectedTab = restoredTab.label;
    }

    // Restore reference data if available - avoids re-fetching from API on pill round-trip
    if (stored.referenceData) {
      this.roles.set(stored.referenceData.roles ?? []);
      this.rolesCatalog = stored.referenceData.rolesCatalog ?? stored.referenceData.roles ?? [];
      this.users.set(stored.referenceData.users ?? []);
      this.dashboards.set(stored.referenceData.dashboards ?? []);
      this.facilities.set(stored.referenceData.facilities ?? []);
      this.payers.set(stored.referenceData.payers ?? []);
      this.indicators.set(stored.referenceData.indicators ?? []);
      this.focusStudies.set(stored.referenceData.focusStudies ?? []);
      this.emailGroups.set(stored.referenceData.emailGroups ?? []);
      this.reviewers.set(stored.referenceData.reviewers ?? []);
      this.securities.set(stored.referenceData.securities ?? []);
      this.treeDefinitions.set(stored.referenceData.treeDefinitions ?? []);
      this.hasPasswordSecurityOnly.set(stored.referenceData.hasPasswordSecurityOnly ?? false);
      // `?? null`, not `?? []`: an older stored pill (saved before this fix) or a tab that was never
      // rendered this visit has no entry here, and must fall back to the tree's own first-build default
      // rather than being read as "collapse everything" — see AB#1809346. `V2` key — see
      // `UserDefinitionStorageEntity.referenceData`'s own doc comment for why.
      this.systemTreeExpandedPositions = stored.referenceData.systemTreeExpandedPositionsV2 ?? null;
      this.worklistTreeExpandedPositions = stored.referenceData.worklistTreeExpandedPositionsV2 ?? null;
      // Mark reference data as loaded so patchForm() will sort the lists immediately
      this.referenceDataLoaded.set(true);
      // Mark all tabs as loaded since we restored everything from storage
      this.criticalDataLoaded.set(true);
      this.systemTabDataLoaded.set(true);
      this.facilitiesTabDataLoaded.set(true);
      this.payersTabDataLoaded.set(true);
      this.indicatorsTabDataLoaded.set(true);
      this.worklistTabDataLoaded.set(true);
      this.emailGroupsTabDataLoaded.set(true);
    }

    if (this.loadedUser) {
      this.userOID = this.loadedUser.OID ?? this.userOID;
      this.isDeactivated.set((this.loadedUser.UserID ?? '') === '');
      // patchForm() unconditionally resets newPassword/passwordBlurred/nameDuplicateConfirmed/
      // lastAcceptedName (correct for a fresh loadUser() fetch, where there is no in-progress edit yet) —
      // but this is a pill round-trip, so the values just restored above ARE the in-progress edit and must
      // survive the call, not be clobbered by it.
      const restoredNewPassword = this.newPassword;
      const restoredPasswordBlurred = this.passwordBlurred;
      const restoredNameDuplicateConfirmed = this.nameDuplicateConfirmed;
      const restoredLastAcceptedName = this.lastAcceptedName;
      this.patchForm(this.loadedUser);
      this.newPassword = restoredNewPassword;
      this.passwordBlurred = restoredPasswordBlurred;
      this.nameDuplicateConfirmed = restoredNameDuplicateConfirmed;
      this.lastAcceptedName = restoredLastAcceptedName;
      // The typed plaintext survives the round-trip, so put it back on the control too. `setValue` still
      // runs the validators (`emitEvent` only suppresses the valueChanges/statusChanges emission), so the
      // `lengthRange` error recomputes immediately — `passwordBlurred` above is what lets it surface again.
      if (this.newPassword !== null) {
        this.headerForm?.get('Password')?.setValue(this.newPassword, { emitEvent: false });
        if (this.passwordBlurred) {
          this.headerForm?.get('Password')?.markAsTouched();
        }
      }
    }
  }
}