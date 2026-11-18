import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  computed,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import {
  AccessLogAction,
  ConfidentialityStatement,
  ConfidentialityStatementFacility,
  MidasFunctions,
  SecureCommentInfo,
  SecurityDefn,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ModalResponseButton } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { FormFooterComponent, FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SystemSecurityService } from 'src/cm-services/system-security/system-security.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';

import {
  SYSTEM_SECURITY_TABS,
  SystemSecurityEntity,
  SystemSecurityStorageEntity,
  SystemSecurityTabDescriptor,
  SystemSecurityTabId,
} from './models/system-security-tab';
import { SystemSecurityTestIds } from './system-security.testids';
import {
  CONFIDENTIALITY_STATEMENT_CONTROL,
  CONFIDENTIALITY_STATEMENT_MAXLENGTH,
  ConfidentialityStatementComponent,
} from './tabs/confidentiality-statement/confidentiality-statement.component';
import { SECURE_COMMENTS_CONTROL, SecureCommentsComponent } from './tabs/secure-comments/secure-comments.component';
import { SecurityDefinitionComponent } from './tabs/security-definition/security-definition.component';
import {
  SECURITY_DEFINITION_CONTROLS,
  SECURITY_DEFINITION_GROUP_ERRORS,
  securityDefinitionGroupValidators,
} from './tabs/security-definition/security-definition.validators';

/** One tab's outcome in the save fan-out, so a partial failure can name the tabs on both sides. */
interface TabSaveResult {
  tab: SystemSecurityTabDescriptor;
  ok: boolean;
}

/**
 * System Management -> System/User Securities -> **System Security**.
 *
 * One screen consolidating three legacy WinForms utilities as permission-gated tabs:
 *
 * | Tab | Legacy form                          | Function code | Locks on GET |
 * |-----|--------------------------------------|---------------|--------------|
 * | 1   | SystemManager/SecurityDefn.vb        | SD            | no           |
 * | 2   | SystemManager/SecureCommentMaint.vb  | SCM           | yes          |
 * | 3   | SystemManager/ConfidentialityStatementDefn.vb | CS    | yes          |
 *
 * **This component owns every cross-tab concern** and each child renders one slice and owns nothing
 * global: permissions and tab visibility, per-tab lazy loading, per-tab locks and read-only state,
 * the save fan-out and its toasters, dirty evaluation, pill state and the audit log. The single
 * reactive form is a root `FormGroup` with one child group per *accessible* tab, keyed by
 * `SystemSecurityTabId` — which is also the `invalidTabAndFields` key and the storage key, so one
 * identifier serves the form, the validity map and session storage.
 *
 * Extends `ModuleComponent` (not `OpenComponent`) because the screen needs the pill lifecycle, the
 * `updateFormValidity` -> `processInvalidSave` save gate, `isTabValid` for the tab warning icons, the
 * audit log and the Unsaved-Changes modal. Being patient-less it does its own init rather than
 * calling the patient-centric `beforeOnInit()`, mirroring `CpmsMappingComponent` and the
 * form-definition ModuleComponent.
 *
 * Change detection is left at the default rather than OnPush: three child tab components are driven
 * by `@Input()`s that change on load, on lock contention and on save (`theModel`, `isInquiry`,
 * `lockMessage`, `submittedInvalid`), and the base class mutates state from callbacks it owns
 * (`processInvalidSave`, `setFormStatus`, `cancelForm`). Signals are still used for the active tab so
 * the single Help key can be a `computed()`.
 */
@Component({
  selector: 'cm-system-security',
  standalone: true,
  // Alloy <sympl-tabs> needs unencapsulated styles for the tab chrome, as claims-mgmt does.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './system-security.component.html',
  styleUrls: ['./system-security.component.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NgxSpinnerModule,
    CmCoreModule,
    FormHeaderComponent,
    FormFooterComponent,
    SelectFirstInvalidDirective,
    SecurityDefinitionComponent,
    SecureCommentsComponent,
    ConfidentialityStatementComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SystemSecurityComponent
  extends ModuleComponent<SystemSecurityEntity, SystemSecurityStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds = SystemSecurityTestIds;
  readonly TabId = SystemSecurityTabId;
  readonly title = 'System Security';

  /** Every tab, in the fixed order. Never re-sorted — see SYSTEM_SECURITY_TABS. */
  readonly allTabs = SYSTEM_SECURITY_TABS;

  /**
   * Tab -> function code, for `OpenComponent.listenForSiblingTabSwitch` (see `initializePageTracking`):
   * SD/SCM/CS now each key their own pill entry (`CMFunctionsTree.SystemSecurity.GetPillKey` etc.), so
   * a Favorite/mega-menu click on a *different* code while this screen is already open arrives here as
   * a `pillTabSwitch` emission (or, if this shell wasn't mounted yet, a replayed
   * `requestedSiblingFunctionCode`) rather than a route change — mirrors
   * `files-and-interfaces.component.ts`'s `tabToFunctionCode`.
   */
  private readonly tabToFunctionCode: Record<SystemSecurityTabId, MidasFunctions> = Object.fromEntries(
    SYSTEM_SECURITY_TABS.map((tab) => [tab.id, tab.functionCode])
  ) as Record<SystemSecurityTabId, MidasFunctions>;

  private readonly destroyRef = inject(DestroyRef);

  /**
   * The tabs this user may see, filtered out of `allTabs` **in place**. The template renders from
   * this array, so the rendered tab index and `tabsEnum`/`ByField` indexes are the same numbers the
   * base's `selectTab(index)` clicks.
   */
  accessibleTabs: SystemSecurityTabDescriptor[] = [];

  /** The active tab, as a signal so the one shared Help key can be a `computed()`. */
  readonly activeTabId = signal<SystemSecurityTabId | null>(null);

  /**
   * **One** Help affordance for the whole screen, whose topic follows the active tab — not one icon
   * per tab. Empty today for all three tabs (see SystemSecurityTabDescriptor.helpDocumentKey: the
   * topic map has no define for any of them), which makes `cm-form-header` emit `helpRequested`
   * instead of loading a document; `onHelpRequested` then opens the help index explicitly rather
   * than doing nothing.
   */
  readonly activeTabHelpKey = computed<string>(() => {
    const id = this.activeTabId();
    return this.allTabs.find((tab) => tab.id === id)?.helpDocumentKey ?? '';
  });

  /** Focus trigger for `[(appSelectFirstInvalid)]` — the base does not focus for Alloy-tab forms. */
  focusInvalidField = false;

  /** Tabs already fetched. A tab's GET fires on first activation only, never on re-activation. */
  private readonly loadedTabs = new Set<SystemSecurityTabId>();
  /** Tabs whose GET is in flight, so a fast double tab-click cannot fire two GETs (and two locks). */
  private readonly loadingTabs = new Set<SystemSecurityTabId>();
  /** Tabs the server reported as locked by someone else — read-only for **that tab only**. */
  private readonly readOnlyTabs = new Set<SystemSecurityTabId>();
  /** Tabs whose lock modal has already been shown once this session. */
  private readonly lockMessageShownTabs = new Set<SystemSecurityTabId>();
  /** Per-tab lock-contention message, kept so the persistent bar survives a pill round-trip. */
  private readonly lockMessages = new Map<SystemSecurityTabId, string>();
  /** Per-tab lock id, so every lock this screen holds can be released on every exit path. */
  private readonly lockIds = new Map<SystemSecurityTabId, number>();
  /**
   * Per-tab AccessLogID. This screen has three independent legacy records (SD/SCM/CS) sharing one
   * pill, so the base class's single `this.AccessLogID` cannot be reused across tabs — doing so
   * would fold tab 2/3's Access entry into tab 1's audit row instead of creating its own, and would
   * later post tab 1's Modify against the wrong row. Keyed and persisted the same way as `lockIds`.
   */
  private readonly tabAccessLogIds = new Map<SystemSecurityTabId, number>();
  /**
   * Tabs an Access entry has already been posted for, set synchronously the moment the POST is
   * fired (not when it resolves) so a fast double-load can never post twice while the first request
   * is still in flight.
   */
  private readonly accessLoggedTabs = new Set<SystemSecurityTabId>();

  /**
   * Tab 2's tree expand/collapse snapshot, keyed by the node key `SecureCommentsComponent` assigns
   * (content-derived — a leaf's `Code`, or a grouping tier's own label under its parent's key, never
   * array position; see that component's `buildNode`) — bound down via `[expandedState]` and kept current via
   * `(expandedStateChange)`. Held here rather than only inside that child because a pill round-trip
   * (module switch away and back) destroys the whole tab tree, including the child component; this
   * is what survives the destruction, via `getDataToStore`/`assignDataFromStorage`, so the user's own
   * expand/collapse choices — not just "expand everything again" — come back with them.
   */
  secureCommentsExpandedState: Record<string, boolean> = {};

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
    private readonly systemSecurity: SystemSecurityService,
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
      CMFunctionsTree.SystemSecurity,
      helpService,
      toastService
    );
    this.formName = this.title;
  }

  // ---------------------------------------------------------------------------
  // Form construction
  // ---------------------------------------------------------------------------

  /**
   * Root group with **one child group per accessible tab**. A tab the user cannot see contributes no
   * group at all, so it can never be validated, saved or counted as dirty.
   *
   * Called **twice**, and the first call has to be a no-op. The base's constructor already runs
   * `this.theForm = this.getReactiveForm()` (modulecomponent.ts:336), which happens before this
   * subclass's field initializers have run at all — `activeTabId`, `allTabs` and `accessibleTabs` are
   * still undefined at that point, so building for real there would throw. The guard returns an empty
   * group, and `ngOnInit` rebuilds once `functionCode` is known; that ordering is also what lets the
   * launching code decide the first tab, which the constructor could not do because the route
   * parameter has not been read yet.
   *
   * Every group starts **disabled**. That is the resolution of the unvisited-tab ambiguity (task
   * §3.7 step 1): a disabled group is excluded from `theForm.valid`, from `theForm.value` and from
   * `theForm.dirty` by Angular itself, so a tab the user never opened cannot fail validation on
   * defaults it never saw and cannot be saved with them either. Validating an unvisited tab *for
   * real* would mean GETting it, and for tabs 2 and 3 that means taking a lock on a record the user
   * never asked for — strictly worse than not validating it. Each group is enabled by
   * `ensureTabLoaded` when its data arrives (unless the tab came back locked).
   */
  protected getReactiveForm(): UntypedFormGroup {
    if (!this.allTabs) {
      // Base-constructor call, before this class's fields exist. ngOnInit builds the real form.
      return this.fb.group({});
    }

    this.setTabAccess();

    const root: Record<string, UntypedFormGroup> = {};

    for (const tab of this.accessibleTabs) {
      switch (tab.id) {
        case SystemSecurityTabId.SecurityDefinition:
          root[tab.id] = this.buildSecurityDefinitionGroup();
          break;
        case SystemSecurityTabId.SecureComments:
          root[tab.id] = this.buildSecureCommentsGroup();
          break;
        case SystemSecurityTabId.ConfidentialityStatement:
          root[tab.id] = this.buildConfidentialityStatementGroup();
          break;
      }
      root[tab.id].disable();
    }

    return this.fb.group(root);
  }

  /**
   * Tab 1's nine controls.
   *
   * All seven numerics are mandatory (legacy runs `MandatoryValidator` over the whole form). Six take
   * `nonNegativeInteger()`; *Days until password expires* takes `integer()` instead because `-1` is a
   * meaningful sentinel there and a non-negative validator would reject it. The four cross-field rules
   * are group validators so each can read two controls — `security-definition.validators.ts`.
   *
   * Values stay **strings** end to end: `SecurityDefn`'s seven numerics are typed `string` on the wire
   * because legacy stores them as text and `-1` / `0` must survive the round trip untouched.
   */
  private buildSecurityDefinitionGroup(): UntypedFormGroup {
    const c = SECURITY_DEFINITION_CONTROLS;
    const nonNegative = () => [Validators.required, this.customValidators.nonNegativeInteger()];

    return this.fb.group(
      {
        // `0` is a valid entry, per legacy and per the engineering task's own `integer(0, 99)` range:
        // the field type is `NonNegativeInteger` (`SecurityDefn.vb:244`) with no lower bound, and V1
        // deliberately skips the min/max comparison when the minimum is `0` (`If iMinChar > 0 Then`,
        // `:388`) — its message names `0` as the bottom of the range. No `Validators.min` here.
        [c.minNumberChars]: ['', nonNegative()],
        [c.maxNumberChars]: ['', nonNegative()],
        [c.daysUntilPasswordCanChange]: ['', nonNegative()],
        [c.daysUntilPasswordExpires]: ['', [Validators.required, this.customValidators.integer()]],
        [c.numberPasswordsInHistory]: ['', nonNegative()],
        [c.numberGraceLogins]: ['', nonNegative()],
        [c.numberPasswordAttempts]: ['', nonNegative()],
        [c.requireComplexPasswords]: [false],
        [c.displayDateLastSuccessfulLogin]: [false],
      },
      { validators: securityDefinitionGroupValidators() }
    );
  }

  /**
   * Tab 2 holds exactly one control: the tree's selected nodes.
   *
   * It is a real `FormControl` inside tab 2's own group — not a plain component field — because that
   * is the only thing that makes the tree's selection participate in `theForm.dirty`, in the pill's
   * dirty flag and therefore in the Unsaved-Changes modal and the dirty-driven save. The child marks
   * it dirty explicitly on `(selectionChange)`.
   */
  private buildSecureCommentsGroup(): UntypedFormGroup {
    return this.fb.group({ [SECURE_COMMENTS_CONTROL]: [[]] });
  }

  /**
   * Tab 3 holds the statement text. `maxLength` is applied **here**, on the control, because
   * `cm-comment` has no `maxlength` input to cap its own typing (see the child's `statementError`
   * docblock); the target reports the overflow where legacy silently refused the keystroke.
   *
   * `noInvalidCacheCharacters()` is **legacy-verified, not a blanket codebase-standard addition**:
   * legacy's own `WordProcessTextBoxNew.Validating` (:884-897) runs `HasInvalidCharacters()` ->
   * `Functions.InvalidCharacterPos(text, "^\~")` over this very field, i.e. exactly the three
   * characters this validator rejects. Omitting it here would make a statement containing `^`, `\` or
   * `~` saveable in the target where the desktop client refused it, and those characters are Cache
   * delimiters — silent corruption rather than a rejected save.
   */
  private buildConfidentialityStatementGroup(): UntypedFormGroup {
    return this.fb.group({
      [CONFIDENTIALITY_STATEMENT_CONTROL]: [
        '',
        [Validators.maxLength(CONFIDENTIALITY_STATEMENT_MAXLENGTH), this.customValidators.noInvalidCacheCharacters()],
      ],
    });
  }

  /**
   * Field -> rendered tab index, for `processInvalidSave` / `getFirstInvalidField`.
   *
   * Keyed on **leaf** control names only. `getFirstInvalidField` recurses into a child `FormGroup`
   * precisely when `ByField[<groupName>]` is undefined, so leaving the three group names out is what
   * makes it walk into them; adding them would stop the walk at the group and lose the field.
   */
  protected getTabReferences(): { ByField; ByTab? } {
    const byField: Record<string, number> = {};

    // Also called from the base constructor (modulecomponent.ts:335), before this class's fields
    // exist. `processInvalidSave` refreshes it (modulecomponent.ts:1716), so the early empty map is
    // never the one the save gate reads.
    (this.accessibleTabs ?? []).forEach((tab, index) => {
      const group = this.tabForm(tab.id);
      if (!group) {
        return;
      }
      for (const controlName of Object.keys(group.controls)) {
        byField[controlName] = index;
      }
    });

    return { ByField: byField };
  }

  /** Tab index -> tab key, in rendered order. The base uses it to name the offending tab. */
  private get tabsEnum(): { [key: number]: string } {
    const result: { [key: number]: string } = {};
    this.accessibleTabs.forEach((tab, index) => (result[index] = tab.id));
    return result;
  }

  protected cleanUpForm(): void {
    // Nothing to normalise: the payloads are built explicitly in buildXyzPayload().
  }

  // ---------------------------------------------------------------------------
  // Permissions
  // ---------------------------------------------------------------------------

  /**
   * Which tabs this user may see. `AlternateFunctionCodes` gets the user onto the page with any ONE
   * of SD / SCM / CS, so each tab is then gated on its own code — the same OR-then-per-tab rule
   * `files-and-interfaces.component.ts` uses, with the same five-argument access shape.
   *
   * The order of `SYSTEM_SECURITY_TABS` is preserved by `filter`, so the default active tab is the
   * first *accessible* tab in the fixed order — unless the launching function code names a tab the
   * user does have, in which case that one wins (a Favorite on CS must not land on Security
   * Definition).
   */
  /**
   * Per-tab access — deliberately bypasses `hasFunctionOrWorklistFunctionSecurity`'s own-code check and
   * reads `AuthFunctionsObj` directly per tab, the same way `IndicatorLandingComponent.getIndicatorTabAccess`
   * does for GIND/RIND/MIND/QIND. That shared method's `fc === 'SD'` OR-across-SCM/CS rule is correct for
   * deciding whether the *consolidated screen* is reachable at all, but must not leak into which
   * *individual tab* is shown — a user with only SCM/CS must still not see the Security Definition tab.
   */
  /**
   * AB#1780622: Security Definition ("Security Parameters") sets the local-Midas-password policy —
   * meaningless once the site authenticates via SSO, so this tab is pulled entirely for every user,
   * not just an SSO-managed one. Site-wide, not per-user: `authenticationService.isSiteSSO()` is a
   * synchronous read of the site's cached auth mode (populated at login, any auth mode, by
   * `AuthenticationService.setUserToken` → `cacheSiteAuthType`) — **not** the narrower per-record
   * `isSSOEnabled` on `user-definition.component.ts`, which hides one user's password field based on
   * whether *that user* is SSO-managed. Being synchronous and already resolved well before this screen
   * mounts, this folds straight into the existing permission filter below rather than needing a
   * separate async correction pass once the tab list is already built.
   */
  private setTabAccess(): void {
    this.accessibleTabs = this.allTabs.filter(
      (tab) =>
        this.authenticationService.getSubLevelSecurityLevelForFunction(tab.functionCode) >= 0 &&
        !(tab.id === SystemSecurityTabId.SecurityDefinition && this.authenticationService.isSiteSSO())
    );

    const requested = this.accessibleTabs.find((tab) => tab.functionCode === this.functionCode);
    this.activeTabId.set(requested?.id ?? this.accessibleTabs[0]?.id ?? null);
    this.selectedTab = this.activeTabDescriptor?.label ?? '';
  }

  /** True when the user reached the page through a code whose tab they do not have. */
  get hasNoAccessibleTab(): boolean {
    return this.accessibleTabs.length === 0;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------

  ngOnInit(): void {
    // Without this, Angular reuses this instance when a Favorite/mega-menu link re-navigates here
    // with a different FunctionCode while the route path itself hasn't changed — the URL updates but
    // ngOnInit never re-runs. SD/SCM/CS now each key their own pill entry (see
    // `CMFunctionsTree.SystemSecurity.GetPillKey`), so that re-navigation is the normal same-shell
    // path, not just the sibling-pill-switch one below. Mirrors files-and-interfaces.component.ts:171.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    // CF-030: a system-level screen must drop any patient the previous pill left in the service, or
    // the header keeps showing a patient banner this screen has no context for.
    this.patientService.clearPatient();

    // theData must exist before anything can prompt: the base's cancelForm only opens the
    // Unsaved-Changes modal when `theForm && theData` are both truthy, so a screen that leaves
    // theData undefined until its first GET would silently discard edits on Cancel.
    this.theData = this.theData ?? { OID: 0 };

    this.theForm = this.getReactiveForm();

    this.initializePageTracking();

    // One secure-comment lookup and one ESCM check for the screen; passed down to tab 3.
    this.loadSecureCommentSettings();

    // Only the tab the user actually lands on is fetched. The other one or two fetch on first
    // activation — which for tabs 2 and 3 also means their locks are not taken until then.
    const active = this.activeTabId();
    if (active && !this.loadedTabs.has(active)) {
      this.ensureTabLoaded(active);
    }
  }

  /**
   * Non-patient pill / audit init — mirrors `CpmsMappingComponent.initializePageTracking`, skipping
   * `beforeOnInit`'s `getPatDemo` for OIDs this screen does not have.
   */
  protected initializePageTracking(): void {
    const componentKey = this.moduleFunction.GetPillKey(this.functionCode, 0, 0, 0);

    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTabDescriptor?.label ?? '',
      // Use the actual router URL (path only, no query params or fragment) rather than
      // routeArr.join('/') — the latter produces a double slash ('/system-security//SD') because
      // DefaultRoute ends with '/' and GetRouteParams returns ['/system-security/', functionCode].
      // The double slash means subsequent route lookups in getOrInitializePill fail when the stored
      // pill's route was later rewritten to a clean URL by syncPillToTab. Query params and fragments
      // are stripped so they are not baked into the canonical route, which would break pill matching
      // when the component is initialised with a URL that carries transient extras.
      Route: this.router.url.split('?')[0].split('#')[0],
      componentKey,
    });

    // When APIs are slow, a destroyed HomeComponent's async continuation (encryptString resolves
    // after ~7 s) calls initializePageTracking() → selectItem(homeIndex), deselecting this pill,
    // then hideSelf() → hidePill() → notifyPillEvent. Re-assert selection on each notifyPillEvent
    // so the pill stays selected for as long as this component is alive.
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
        this.submittedInvalid = stored.submittedInvalid ?? false;
        this.invalidTabAndFields = stored.invalidTabAndFields ?? this.invalidTabAndFields;
        this.secureComments = stored.secureComments ?? false;
        this.secureOverride = stored.secureOverride ?? false;
        this.assignDataFromStorage(stored);
      }
    }

    // Set footer AFTER assignDataFromStorage so activeTabDescriptor reflects the restored tab
    // rather than the stale initial-route tab. Still before listenForSiblingTabSwitch so the sync
    // not-mounted-case replay (requestedSiblingFunctionCode → syncPillToTab) can override
    // componentKey without being overwritten by a subsequent updateMyFooter call.
    this.updateMyFooter({ componentKey, description: this.activeTabDescriptor?.label ?? '' });

    // Covers both the live-switch case (this shell already mounted, a different code just clicked —
    // arrives as a `pillTabSwitch` emission) and the not-mounted case (this instance was just
    // constructed for the click because `Navigation.renavigate()` had to re-navigate here to the
    // sibling pill's OWN route, carrying the actually-requested code via nav state instead — replayed
    // synchronously by `listenForSiblingTabSwitch` itself). Placed AFTER `assignDataFromStorage` so
    // the not-mounted-case sync replay wins over the session-stored tab (assignDataFromStorage
    // restores the last active tab, which would otherwise override the tab the user actually clicked).
    // Still before the access-log call below, so a not-mounted-case correction lands before it —
    // otherwise a Favorite click for e.g. CS while SD's pill was open would log Access against SD.
    // Mirrors files-and-interfaces.component.ts:220.
    this.listenForSiblingTabSwitch(this.tabToFunctionCode, (tabId) => this.focusSiblingTab(tabId), this.destroyRef);

    if (!fromStorage) {
      // Access audit on first open only (D-16 / the Create-Modify-Access matrix): a pill restore is
      // not a new access. Logged against the tab the user actually landed on (`activeTabId`), which
      // can differ from the requested `functionCode` when that code turned out not to be accessible
      // and `setTabAccess` fell back to the first tab the user does hold.
      const landedTab = this.allTabs.find((tab) => tab.id === this.activeTabId());
      if (landedTab) {
        this.logTabAccessOnce(landedTab);
      }
    }

    // CF-005: the pill "X" must run the same path as Cancel, and the subscription has to be outside
    // the `fromStorage` branch — the footer only emits for the selected pill, and a freshly opened
    // pill must be able to close itself too.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm, this.unsavedChangesMessage());
      }
    });
  }

  /**
   * Switches to `tabId`'s tab exactly as a real click on it would (see `onTabSelect`) — the
   * `listenForSiblingTabSwitch` callback for both delivery paths (a live `pillTabSwitch` emission, or
   * a replayed `requestedSiblingFunctionCode` at construction). `setActiveTab()` is a safe no-op when
   * called before `ngAfterViewInit` (the not-mounted-case replay runs synchronously during
   * construction, before the view exists) — the corrected `selectedTab` set here is what
   * `ngAfterViewInit`'s own `setActiveTab()` call then picks up once the view is ready.
   */
  private focusSiblingTab(tabId: SystemSecurityTabId): void {
    const tab = this.accessibleTabs.find((candidate) => candidate.id === tabId);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }
    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
    this.syncPillToTab(tab.functionCode);
    this.ensureTabLoaded(tab.id);
    this.setActiveTab();
  }

  /**
   * Keeps the URL and this pill's own `componentKey`/`route` in step with the active tab — mirrors
   * `files-and-interfaces.component.ts`'s `rewriteURL`.
   *
   * `CMFunctionsTree.SystemSecurity`'s three entries each return their own launching function code
   * from `GetPillKey` now (not a shared constant), so `Navigation.renavigate()`'s `openPill` lookup
   * resolves "already open" by matching that code against this pill's `componentKey` — see
   * `navigation.ts`'s `pillkey`/`openPill`. Without this, `componentKey` stays fixed at whichever
   * code first launched the pill: switching tabs in-page (via a click or a sibling Favorite) never
   * moves it, so a *later* Favorite click on that same original code finds `openPill` truthy against
   * the **current** URL — which also never changed — and `router.navigate()` to an identical URL is a
   * silent no-op; the screen stays on whatever tab happened to be showing instead of switching back.
   * Only the tab that originally opened the pill was ever affected; every other tab always missed the
   * `componentKey` match and fell through to the (working) `pillTabSwitch` sibling path — this is a
   * general fix for the tab currently holding the componentKey, not one code specifically.
   *
   * The `componentKey` update is unconditional and does not wait on the URL rewrite below succeeding
   * — `Navigation.renavigate()`'s lookup is what this bug is actually about, and it does not care
   * whether the address bar was also updated. The URL/address-bar rewrite is a separate, best-effort
   * refinement (so a refresh lands back on the right tab) and degrades gracefully when the current
   * URL has no parseable segment to rewrite.
   *
   * `replaceState`, not `go`/`pushState`: a tab switch is not a navigable event a user should be able
   * to step through with the browser Back button — three clicks across tabs must not push three
   * history entries that Back then walks one at a time before it ever leaves this screen. This only
   * keeps the already-visible URL in sync with state that changed in place.
   */
  private syncPillToTab(functionCode: MidasFunctions): void {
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

  /** Restores the tab the user left, after the base's `selectTab(0)`. */
  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    if (this.selectedTab) {
      this.setActiveTab();
    }
  }

  /**
   * Releases the locks this screen holds when the page is being torn down for good, and only then.
   *
   * `pageCleanup === true` means `cleanupPage` already ran (Save & close, Cancel, pill close, route
   * discard) and the locks are gone. `pageCleanup === false` with a logged-in user means the **pill
   * stays open** and the base is about to write this screen's state to session storage — the record
   * is still open as far as the user is concerned, exactly as a legacy MDI child form left open in
   * the background still holds its lock, so the locks are deliberately retained and `loadedTabIds`
   * keeps the restore from re-GETting (and re-locking) them. The remaining case is a logout, where
   * nothing will ever come back for them.
   */
  override ngOnDestroy(): void {
    if (!this.pageCleanup && !this.authenticationService.isUserLoggedIn()) {
      this.releaseHeldLocks();
    }
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Tab activation + lazy load
  // ---------------------------------------------------------------------------

  /**
   * Tab switching **never saves and is never gated on dirty state** (divergence D-7/D-10: legacy's
   * radio-switch-while-dirty prompt is dropped, and the multi-tab-changes advisory belongs to the
   * Save action only). All it does is record the new tab and fetch it if this is its first activation.
   */
  override onTabSelect(event): void {
    super.onTabSelect(event);

    const name: string = event?.detail?.name ?? '';
    const tab = this.accessibleTabs.find((candidate) => candidate.label === name);
    if (!tab || tab.id === this.activeTabId()) {
      return;
    }

    this.activeTabId.set(tab.id);
    this.selectedTab = tab.label;
    this.updateMyFooter({ description: tab.label });
    this.syncPillToTab(tab.functionCode);
    this.ensureTabLoaded(tab.id);
  }

  /** The GET fires on **first** activation only. Re-activating a loaded tab is free. */
  private ensureTabLoaded(tabId: SystemSecurityTabId): void {
    if (this.loadedTabs.has(tabId) || this.loadingTabs.has(tabId)) {
      return;
    }
    this.loadingTabs.add(tabId);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    switch (tabId) {
      case SystemSecurityTabId.SecurityDefinition:
        this.loadSecurityDefinition();
        break;
      case SystemSecurityTabId.SecureComments:
        this.loadSecureComments();
        break;
      case SystemSecurityTabId.ConfidentialityStatement:
        this.loadConfidentialityStatement();
        break;
    }
  }

  private loadSecurityDefinition(): void {
    this.subSink.sink = this.systemSecurity.getSecurityDefinition().subscribe({
      next: (definition) => {
        this.theData = { ...this.theData, SecurityDefinition: definition ?? {} };
        this.tabForm(SystemSecurityTabId.SecurityDefinition)?.patchValue(
          {
            ...(definition ?? {}),
            [SECURITY_DEFINITION_CONTROLS.requireComplexPasswords]: definition?.RequireComplexPasswords ?? false,
            [SECURITY_DEFINITION_CONTROLS.displayDateLastSuccessfulLogin]:
              definition?.DisplayDateLastSuccessfulLogin ?? false,
          },
          { emitEvent: false }
        );
        // Tab 1 takes no lock, so it is never read-only for lock reasons.
        this.finishTabLoad(SystemSecurityTabId.SecurityDefinition);
      },
      error: () => this.failTabLoad(SystemSecurityTabId.SecurityDefinition, 'Security Definition'),
    });
  }

  private loadSecureComments(): void {
    this.subSink.sink = this.systemSecurity.getSecureComments().subscribe({
      next: (tree) => {
        this.theData = { ...this.theData, SecureComments: tree ?? {} };
        this.applyLockState(SystemSecurityTabId.SecureComments, tree?.LockID, tree?.LockMessage);
        this.finishTabLoad(SystemSecurityTabId.SecureComments);
      },
      error: () => this.failTabLoad(SystemSecurityTabId.SecureComments, 'Secure Comment Maintenance'),
    });
  }

  private loadConfidentialityStatement(): void {
    this.subSink.sink = this.systemSecurity.getConfidentialityStatement().subscribe({
      next: (statement) => {
        this.theData = { ...this.theData, ConfidentialityStatement: statement ?? {} };
        // Round-trip contract: the text legacy reads back lives at
        // Facilities[0].ConfidentialityStatement, so it is written onto the control the save payload
        // reads rather than only being displayed.
        let statementText = (statement?.Facilities?.[0]?.ConfidentialityStatement ?? '').replace(/\r/g, '').replace(/\n+$/, '');
        if (statementText.charCodeAt(0) === 4) {
          statementText = statementText.split('\n').slice(1).join('\n');
        }
        this.tabForm(SystemSecurityTabId.ConfidentialityStatement)
          ?.get(CONFIDENTIALITY_STATEMENT_CONTROL)
          ?.setValue(statementText, { emitEvent: false });
        this.applyLockState(SystemSecurityTabId.ConfidentialityStatement, statement?.LockID, statement?.LockMessage);
        this.finishTabLoad(SystemSecurityTabId.ConfidentialityStatement);
      },
      error: () => this.failTabLoad(SystemSecurityTabId.ConfidentialityStatement, 'Confidentiality Statement'),
    });
  }

  /**
   * Records the lock the GET took, and forces **this tab only** read-only when the server reports
   * contention.
   *
   * The modal is shown **once per session per tab**: dismissing it and coming back to the same tab
   * later in the same session is silently read-only, with the persistent message bar in the tab
   * carrying the reason (CF-024 — on a `FeatureLevel.System` screen the pre-navigation lock check
   * can never see this contention, so the payload's message is the only signal there is). Buttons are
   * OK/Continue only: the user may still be entitled to edit the other two tabs, so neither "Cancel"
   * (leave the page) nor "Open as Read-Only" (which is already the state) applies here.
   */
  private applyLockState(tabId: SystemSecurityTabId, lockId?: number, lockMessage?: string): void {
    if (lockId > 0) {
      this.lockIds.set(tabId, lockId);
    }

    if (!lockMessage) {
      return;
    }

    this.readOnlyTabs.add(tabId);
    this.lockMessages.set(tabId, lockMessage);

    if (this.lockMessageShownTabs.has(tabId)) {
      return;
    }
    this.lockMessageShownTabs.add(tabId);

    const label = this.allTabs.find((tab) => tab.id === tabId)?.label ?? this.title;
    const buttons: ModalResponseButton[] = [
      { text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ];
    const sub = this.openMessage(
      `${label} is locked`,
      `${lockMessage} This tab is read-only. Other tabs you have access to are unaffected.`,
      MessageIcon.warning,
      buttons
    )?.subscribe(() => sub?.unsubscribe());
  }

  /** Enables the loaded tab's group (unless it came back locked) and marks the load done. */
  private finishTabLoad(tabId: SystemSecurityTabId): void {
    this.loadedTabs.add(tabId);
    this.loadingTabs.delete(tabId);

    // Access audit on this tab's own first successful load. Guarded by `accessLoggedTabs`, which
    // `initializePageTracking` already populated for the tab the user landed on — so this only
    // fires for tab 2/3 the first time the user clicks to a tab they haven't opened yet this
    // session (D-16: a tab click is an access, but only the first one).
    const tab = this.allTabs.find((candidate) => candidate.id === tabId);
    if (tab) {
      this.logTabAccessOnce(tab);
    }

    const group = this.tabForm(tabId);
    if (group && !this.readOnlyTabs.has(tabId)) {
      group.enable({ emitEvent: false });
    }
    group?.markAsPristine();

    this.refreshInquiryMode();
    this.spinner?.hide();
    this.cd?.detectChanges();
  }

  /**
   * Posts an Access entry for one tab, the first time only. Guards on `accessLoggedTabs` (set here,
   * synchronously) rather than on `tabAccessLogIds` (only populated once the POST resolves), so a
   * fast double-load can never fire the request twice while the first is still in flight.
   */
  private logTabAccessOnce(tab: SystemSecurityTabDescriptor): void {
    if (this.accessLoggedTabs.has(tab.id)) {
      return;
    }
    this.accessLoggedTabs.add(tab.id);
    this.logTabAccessLog(tab, AccessLogAction.Access);
  }

  /**
   * Posts an audit-log entry scoped to one tab's own function code, tracking that tab's own
   * AccessLogID in `tabAccessLogIds` rather than the base class's single `this.AccessLogID`.
   *
   * Deliberately does not call the shared `ModuleComponent.accessLogAdd()` — that method is built
   * around one AccessLogID per component instance, which is correct for the ~1-record-per-form
   * shape every other caller has. This screen has three independent legacy records (SD/SCM/CS)
   * sharing one pill: reusing the shared property across tabs would fold a later tab's Access entry
   * into an earlier tab's row (or a save's Modify onto the wrong tab's row) instead of keeping three
   * separate audit rows, one per tab, the way the three separate legacy MDI forms always did.
   */
  private logTabAccessLog(tab: SystemSecurityTabDescriptor, action: AccessLogAction): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const existingId = this.tabAccessLogIds.get(tab.id);
    const accessLog = this.accesslogService.setAccessLogAction(action, existingId, GetDefaultAccessLog());

    // Mirrors the SD/SCM/CS case in `ModuleComponent.accessLogAdd` (modulecomponent.ts:1264-1279):
    // system-wide singletons, no patient/encounter/employee/record OID. GenericID carries the
    // function code so the three tabs are distinguishable in the audit trail.
    accessLog.FunctionCode = tab.functionCode;
    accessLog.GenericID = tab.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    // AB#1778958: each tab's rows (its Access row, one Modify per Save) are kept under a sub-scope of the page and
    // stay open until the tab is closed; a close (Cancel) then closes all of them, so they share the close time as
    // their Date/Time Out. The base class's page close closes every tab's sub-scope too.
    const scope = `${this.accessLogScope}:tab:${tab.id}`;
    if (action === AccessLogAction.Cancel) {
      this.accessLogRows.closeScope(scope);
      return;
    }
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    // Deliberately NOT `this.subSink.sink = ...`: a Modify entry here is only ever posted after the
    // save it belongs to has already succeeded (see `persist()`), and a successful Save & close
    // navigates immediately afterward, which destroys this component and runs `subSink.unsubscribe()`
    // synchronously. Tying this POST to subSink would let that teardown cancel an entry that has
    // already been earned. `addAuditLog` is a one-shot HTTP call that completes on its own, so
    // letting it run detached from the component's lifecycle here is safe — there is nothing left to
    // leak once the response (or error) arrives.
    this.accessLogRows.openRow(this.accessLogEntryClosed ? null : scope, accessLog).subscribe({
      next: (response) => {
        if (!existingId && action === AccessLogAction.Access) {
          this.tabAccessLogIds.set(tab.id, response);
        }
      },
      // Matches every other `accessLogAdd` caller in the codebase: console.error, no retry.
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /**
   * A failed GET leaves the tab **unloaded and disabled** — deliberately. An enabled group over an
   * empty payload would let the user "edit" values that were never read and then save them over the
   * real record.
   */
  private failTabLoad(tabId: SystemSecurityTabId, label: string): void {
    this.loadingTabs.delete(tabId);
    this.spinner?.hide();
    this.toastService.ErrorToast('Unable to load', `${label} could not be loaded. Close and reopen this page.`);
    this.cd?.detectChanges();
  }

  /**
   * The footer switches to inquiry only when **every** accessible tab is read-only. Read-only is a
   * per-tab fact here, so a locked tab 2 must not disable tab 1's Save.
   */
  private refreshInquiryMode(): void {
    this.isInquiryMode =
      this.accessibleTabs.length > 0 && this.accessibleTabs.every((tab) => this.readOnlyTabs.has(tab.id));
  }

  /** One `getSecureComment` + one `ESCM` check for the screen; both are passed down to tab 3. */
  private loadSecureCommentSettings(): void {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    // Field id is DERIVED as <ServerClasses class>.<field> — the nested class
    // ConfidentialityStatement_Facility holds the statement string (Globals/ServerClasses.vb:556-564),
    // so the securable id is CONFIDENTIALITYSTATEMENT_FACILITY.CONFIDENTIALITYSTATEMENT. The
    // designer's empty SecureCommentFieldName does not mean "not securable".
    this.subSink.sink = this.coreService
      ?.getSecureComment('CONFIDENTIALITYSTATEMENT_FACILITY.CONFIDENTIALITYSTATEMENT')
      .subscribe({
        next: (response) => {
          this.secureComments = response?.Secured ?? false;
          this.cd?.detectChanges();
        },
        error: (err) => console.error('Unable to read secure-comment setting', err),
      });
  }

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  /** Footer output: `true` = Save & close, `false` = Save, `null` = a split-button option (none). */
  onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  /**
   * The cross-tab save.
   *
   * 1. `beforeSave()` clears the invalid-tab map and runs `updateFormValidity` over the whole form.
   * 2. Every **loaded, editable** tab is validated — field errors *and* the four group-level rules.
   *    `processInvalidSave` switches to the first offending tab and toasts; a group-level failure is
   *    added to the map explicitly, because `getFirstInvalidField` only ever finds *field* errors and
   *    would leave a group-only failure with no tab flagged and no warning icon.
   * 3. The save is **dirty-driven**: zero dirty tabs calls no endpoint at all, and one/two/three dirty
   *    tabs call exactly those, in parallel.
   */
  public saveForm(saveAndClose: boolean = false): void {
    if (this.isInquiryMode || this.saveClicked) {
      return;
    }

    // Set as soon as a save attempt begins, not only once `persist()` is reached: the multi-tab
    // confirm modal sits between this point and `persist()`, and without this the footer's Save
    // button stayed enabled (and a second click could reopen the confirm modal) while it was open.
    // Every exit below resets it, so it can never stay stuck at `true`.
    this.saveClicked = true;

    this.beforeSave();

    if (!this.validateBeforeSave()) {
      return;
    }

    const dirtyTabs = this.dirtyTabs();

    if (dirtyTabs.length === 0) {
      // Nothing changed: no save endpoint is called at all. Legacy still records the Modify attempt,
      // but only for the tab(s) the user actually opened this session (`accessLoggedTabs` — the same
      // set `logTabAccessOnce` guards on) — a tab never visited never got an Access entry either, so
      // it must not get a Modify one now. A read-only tab (locked, or the user holds it in inquiry
      // only) is excluded too, the same way `dirtyTabs()` excludes it — there was never a save to
      // attempt on it.
      for (const tab of this.accessibleTabs) {
        if (this.accessLoggedTabs.has(tab.id) && !this.readOnlyTabs.has(tab.id)) {
          this.logTabAccessLog(tab, AccessLogAction.Modify);
        }
      }
      this.saveClicked = false;
      if (saveAndClose) {
        this.afterSuccessfulSave(true, false, false, null);
      } else {
        this.toastService.successToast();
      }
      return;
    }

    if (dirtyTabs.length > 1) {
      this.confirmMultiTabSave(dirtyTabs, saveAndClose);
      return;
    }

    this.persist(dirtyTabs, saveAndClose);
  }

  /**
   * Validates every loaded, editable tab — including one the user has not visited **in this
   * session** but which was loaded before a pill round-trip.
   *
   * Returns false when the save must stop. A group-level violation is registered against its own tab
   * with the control legacy focuses (`SECURITY_DEFINITION_GROUP_ERRORS`), so the tab shows its
   * warning icon and `appSelectFirstInvalid` has something to focus.
   */
  private validateBeforeSave(): boolean {
    let invalid = false;

    for (const tab of this.accessibleTabs) {
      const group = this.tabForm(tab.id);
      if (!group || group.disabled) {
        continue;
      }
      if (group.invalid) {
        invalid = true;
      }
    }

    if (!invalid) {
      return true;
    }

    // Field-level errors: registers each invalid tab (`addInvalidTab`). `displayMessage: false` —
    // the toast is NOT delegated to this call; it is fired once, centrally, below, after the leftmost
    // invalid tab is known. Relying on processInvalidSave's own internal toast would silently drop the
    // message if that method's default ever changes or it's called in a context where it stays quiet —
    // owning the toast here makes it unconditional on reaching the block below, not on a side effect of
    // another method's internals.
    this.processInvalidSave(this.tabsEnum, false);

    // Group-level (cross-field) errors carry no invalid *control*, so they have to be registered by
    // hand or the tab is never flagged.
    const definitionGroup = this.tabForm(SystemSecurityTabId.SecurityDefinition);
    const groupErrors = definitionGroup?.errors ?? null;
    if (groupErrors) {
      for (const [errorKey, controlName] of Object.entries(SECURITY_DEFINITION_GROUP_ERRORS)) {
        if (groupErrors[errorKey]) {
          this.addInvalidTab(SystemSecurityTabId.SecurityDefinition, controlName);
        }
      }
    }

    // Land on the LEFTMOST invalid tab, in the fixed §3.3 left-to-right order — never whichever tab
    // `processInvalidSave` happened to select and never the currently-active tab. `processInvalidSave`
    // only detects field-level errors, so a tab whose only problem is a Security Definition cross-field
    // rule (V1/V2'/V4/V5) is registered above but is not necessarily the tab it landed on. This pass is
    // authoritative and always runs, so e.g. a group-level error on Security Definition (tab 1) plus a
    // field-level error on Confidentiality Statement (tab 3) always resolves to tab 1, not tab 3.
    const leftmostInvalidTab = this.accessibleTabs.find((tab) => this.invalidTabAndFields.has(tab.id));
    if (leftmostInvalidTab) {
      const leftmostIndex = this.accessibleTabs.findIndex((tab) => tab.id === leftmostInvalidTab.id);
      // Guaranteed >= 0 — leftmostInvalidTab came from this same array's `.find()` — but the tab
      // switch and the `activeTabId`/`selectedTab` state it drives must move together or not at all:
      // updating the state fields while skipping `selectTab` would leave them pointing at a tab the
      // UI never actually navigated to.
      if (leftmostIndex > -1) {
        this.selectTab(leftmostIndex);
        this.activeTabId.set(leftmostInvalidTab.id);
        this.selectedTab = leftmostInvalidTab.label;
      }
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
    }

    this.submittedInvalid = true;
    this.focusInvalidField = true;
    this.saveClicked = false;
    return false;
  }

  /** Tabs that are loaded, editable and actually changed. Each child group is judged on its own. */
  private dirtyTabs(): SystemSecurityTabDescriptor[] {
    return this.accessibleTabs.filter((tab) => {
      const group = this.tabForm(tab.id);
      return !!group && !group.disabled && group.dirty && !this.readOnlyTabs.has(tab.id);
    });
  }

  /**
   * Names the dirty tab(s) in the base class's own Unsaved-Changes modal, via `cancelForm`'s
   * `customMessage` override (`modulecomponent.ts`) — the same mechanism, and the same line-per-tab
   * message shape, Patient Data Management's `closeShell` uses for its own multi-tab shell
   * (`patient-data-management.constants.ts`'s `singleTabUnsavedChangesMessage`/
   * `multiTabUnsavedChangesMessage`). Keeps the base's own closing question verbatim; only names
   * which tab(s) it is about, each on its own line.
   *
   * `MessageComponent`'s `message` binds via `[innerHTML]` (`message.component.html:14`), so a plain
   * `\n` would collapse rather than break the line — `<br>` is used directly instead of going through
   * Patient Data Management's own `messageToHtml()` escaping helper, since a tab label is always plain
   * text (never user-entered), so there is nothing to escape.
   *
   * Returns `undefined` when nothing is dirty — `cancelForm`'s `theForm.dirty` check already gates
   * whether the modal shows at all, so there is nothing to name and the base's default message
   * (unused in that case) is left alone.
   */
  private unsavedChangesMessage(): string | undefined {
    const names = this.dirtyTabs().map((tab) => tab.label);
    if (names.length === 0) {
      return undefined;
    }
    const heading = names.length === 1 ? 'You have unsaved changes in the following tab:' : 'You have unsaved changes in the following tabs:';
    return `${heading}<br>${names.join('<br>')}<br>Would you like to save your changes before closing this page?`;
  }

  /**
   * The footer "X" on an *inactive* pill (this screen navigated away from, not currently mounted)
   * doesn't go through the live `pillCloseEvent` subscription in `ngOnInit` — there is no mounted
   * component to receive it. Instead the footer remounts this screen (restoring from pill storage)
   * and leaves `pendingCancelPillIndex` set; the base's `ngAfterViewInit` -> `checkPendingCancel()`
   * (`modulecomponent.ts`) then calls `cancelForm` with no `customMessage`, so left un-overridden this
   * third path falls back to the generic message while the other two already name the dirty tab(s).
   * Duplicated rather than added to the base, matching the task's "scoped to System Security, no
   * shared-component changes" constraint — same reasoning as `onCancel`'s override below.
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
      this.cancelForm(this.theForm, this.theData, this.accessLog, false, this.unsavedChangesMessage());
    }
  }

  /**
   * Advisory shown when more than one tab has changes — **from the Save action only**, never from tab
   * navigation. Three legacy screens are being saved at once and each writes a different record, so
   * the user is told exactly what is about to be written before anything is.
   */
  private confirmMultiTabSave(dirtyTabs: SystemSecurityTabDescriptor[], saveAndClose: boolean): void {
    const names = dirtyTabs.map((tab) => tab.label).join(', ');
    const buttons: ModalResponseButton[] = [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Continue', value: 'Continue', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ];

    // The first sentence is the copy §3.7 step 3 specifies verbatim; the second names the tabs, because
    // "all changes" is not self-evident when three legacy records are about to be written at once.
    const sub = this.openMessage(
      'Save changes on multiple tabs',
      `You have changes in multiple tabs. Do you want to save all changes? Saving will update: ${names}.`,
      MessageIcon.warning,
      buttons
    )?.subscribe(() => {
      sub?.unsubscribe();
      if (this.messageRef?.content?.value === 'Continue') {
        this.persist(dirtyTabs, saveAndClose);
      } else {
        this.saveClicked = false;
      }
    });
  }

  /**
   * Calls exactly the dirty tabs' save endpoints in parallel via `forkJoin`, with each call's failure
   * caught **inside** the call (`catchError` -> `{ ok: false }`) rather than left to reach the join. A
   * bare `forkJoin` errors on the first failure and unsubscribes the siblings, which would leave the
   * user with no idea which of three records was written; mapping each result to a flag instead means
   * the join always completes and the outcome is known per tab.
   *
   * Modify is posted **only after a tab's save has actually succeeded**, and only for that tab —
   * never pre-emptively, so a failed save (on either plain Save or Save & close) can never produce a
   * false "Modify" audit row. Save & close then navigates on full success; `logTabAccessLog`'s POST
   * is deliberately not tied to `subSink` (see its own comment) so that navigation's synchronous
   * `ngOnDestroy` cannot cancel an entry that has already been confirmed as earned.
   *
   * Posted via `logTabAccessLog`, not the shared `accessLogAdd`, so the Modify updates *that tab's
   * own* AccessLogID rather than the base class's single shared one.
   */
  private persist(dirtyTabs: SystemSecurityTabDescriptor[], saveAndClose: boolean): void {
    this.saveClicked = true;
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    const calls = dirtyTabs.map((tab) =>
      this.saveCall(tab).pipe(
        map((ok) => ({ tab, ok })),
        catchError(() => of({ tab, ok: false }))
      )
    );

    this.subSink.sink = forkJoin(calls).subscribe((results: TabSaveResult[]) => {
      this.saveClicked = false;
      this.spinner?.hide();

      const saved = results.filter((result) => result.ok);
      const failed = results.filter((result) => !result.ok);

      // Only the tabs that actually persisted go pristine; a failed tab stays dirty so the user can
      // retry it and so the Unsaved-Changes modal still protects it.
      for (const result of saved) {
        this.tabForm(result.tab.id)?.markAsPristine();
      }
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.theForm.dirty);

      // Modify only for the tabs that actually persisted — a failed tab gets no entry at all.
      for (const result of saved) {
        this.logTabAccessLog(result.tab, AccessLogAction.Modify);
      }

      if (failed.length === 0) {
        // All good: one generic success toaster, and Save & close cleans up (releasing every lock via
        // the cleanupPage override) and navigates. noAccessLog because every tab was logged above.
        this.afterSuccessfulSave(true, !saveAndClose, false, null);
        this.cd?.detectChanges();
        return;
      }

      // Partial (or total) failure: name both sides and stay on the form, on Save AND on Save & close.
      // Closing here would strand the user with unsaved changes and no way back to them.
      const failedNames = failed.map((result) => result.tab.label).join(', ');
      if (saved.length > 0) {
        const savedNames = saved.map((result) => result.tab.label).join(', ');
        this.toastService.genericToast('Changes saved', `Saved: ${savedNames}.`, 'success');
      }
      this.toastService.genericToast(
        'Some changes could not be saved',
        `Not saved: ${failedNames}. Your changes are still on the form — try again.`,
        'error'
      );
      this.cd?.detectChanges();
    });
  }

  /** One tab's save request, normalised to `Observable<boolean>` so the fan-out is uniform. */
  private saveCall(tab: SystemSecurityTabDescriptor): Observable<boolean> {
    switch (tab.id) {
      case SystemSecurityTabId.SecurityDefinition:
        // SecurityDefnSet's return code: 1 is success, any other value (including 0) is a failure.
        return this.systemSecurity
          .saveSecurityDefinition(this.buildSecurityDefinitionPayload())
          .pipe(map((result) => result === 1));
      case SystemSecurityTabId.SecureComments:
        return this.systemSecurity.saveSecureComments(this.buildSecureCommentsPayload()).pipe(map((ok) => ok === true));
      case SystemSecurityTabId.ConfidentialityStatement:
        // ConfidentialityStatementSet's return code: 1 is success, any other value (including 0) is a
        // failure — same convention as SecurityDefnSet, not the more common "0 is success" one.
        return this.systemSecurity
          .saveConfidentialityStatement(this.buildConfidentialityStatementPayload())
          .pipe(map((result) => result === 1));
      default:
        return of(false);
    }
  }

  /**
   * Tab 1's payload. The seven numerics are sent as **strings**, trimmed but otherwise untouched, so
   * `-1` and `0` reach the setter exactly as typed; the two flags are booleans, which the modern
   * setter maps to legacy's `Y`/`N`.
   */
  private buildSecurityDefinitionPayload(): SecurityDefn {
    const value = this.tabForm(SystemSecurityTabId.SecurityDefinition)?.value ?? {};
    const asText = (raw): string => `${raw ?? ''}`.trim();
    const c = SECURITY_DEFINITION_CONTROLS;

    return {
      ...(this.theData?.SecurityDefinition ?? {}),
      MinNumberChars: asText(value[c.minNumberChars]),
      MaxNumberChars: asText(value[c.maxNumberChars]),
      DaysUntilPasswordCanChange: asText(value[c.daysUntilPasswordCanChange]),
      DaysUntilPasswordExpires: asText(value[c.daysUntilPasswordExpires]),
      NumberPasswordsInHistory: asText(value[c.numberPasswordsInHistory]),
      NumberGraceLogins: asText(value[c.numberGraceLogins]),
      NumberPasswordAttempts: asText(value[c.numberPasswordAttempts]),
      RequireComplexPasswords: value[c.requireComplexPasswords] === true,
      DisplayDateLastSuccessfulLogin: value[c.displayDateLastSuccessfulLogin] === true,
    };
  }

  /**
   * Tab 2's payload is the **whole tree**, root node included, exactly as it was loaded — the child
   * writes each node's `Secured` flag back onto that same graph, so nothing is rebuilt from view
   * state (a rebuild would drop `Code` / `Name` / `Product` / `DisplayContext` on every node and
   * silently un-secure every comment field whose node the user never touched).
   */
  private buildSecureCommentsPayload(): SecureCommentInfo {
    return this.theData?.SecureComments ?? {};
  }

  /**
   * Tab 3's payload.
   *
   * `Facilities[0]` is preserved rather than recreated so nothing else on the row is lost, but its
   * `Facility.Name` is **forced** to the literal `"SERVER"` rather than echoed back from the GET.
   * Legacy does exactly that on every save (`ConfidentialityStatementDefn.vb:359-360`, after having
   * relabelled the same value to `"DEFAULT"` for display at `:445`), and `"SERVER"` is the literal the
   * report engine matches on (`ProcessReportrackReportHandler.cs:129`). Echoing the GET's value
   * instead would persist a blank name — and an unreadable statement — whenever the server returned
   * one, which is a silent-data-loss shape no error would report.
   *
   * `LockID` rides on the object via the spread because `ConfidentialityStatementSet` takes no session
   * id (`ServerMethods.vb:542-548`) — `obj.LockID` is the only channel the server has for releasing
   * the lock its own GET took, so this spread must never be narrowed to named fields.
   */
  private buildConfidentialityStatementPayload(): ConfidentialityStatement {
    const existing = this.theData?.ConfidentialityStatement ?? {};
    let text: string = (
      this.tabForm(SystemSecurityTabId.ConfidentialityStatement)?.get(CONFIDENTIALITY_STATEMENT_CONTROL)?.value ?? ''
    ).replace(/\r/g, '').replace(/\n+$/, '');

    // cm-comment's updateValues() writes a charCode(4)-prefixed staging value back to the external
    // control to signal an uncommitted new comment. Strip that internal marker (and its header line)
    // before sending to the server — cm-comment's own code documents this as a required pre-save step.
    if (text.charCodeAt(0) === 4) {
      text = text.split('\n').slice(1).join('\n');
    }

    const facilities: ConfidentialityStatementFacility[] = [...(existing.Facilities ?? [])];
    const existingRow = facilities[0] ?? {};
    facilities[0] = {
      ...existingRow,
      Facility: {
        OID: existingRow.Facility?.OID ?? 0,
        Code: existingRow.Facility?.Code ?? '',
        Name: SystemSecurityService.ServerStatementType,
      },
      ConfidentialityStatement: text,
    };

    return { ...existing, Facilities: facilities };
  }

  // ---------------------------------------------------------------------------
  // Locks
  // ---------------------------------------------------------------------------

  /**
   * Releases **every** lock this screen holds, not the single `theData.LockID` the base would pass.
   *
   * Overridden rather than relying on `super`'s `lockingService.removeLock(lockOID)` because those are
   * two different server routines: `removeLock` posts to `CoreController.UnlockFunction`, which wraps
   * Cache's UNLOCK for a `LockFunction` (SessionID + FuncCode + LockID), while tabs 2 and 3 hold
   * ordinary record locks that legacy releases by id through `LockRelease`
   * (`ModuleBaseForm.LockRelease:2340-2356`). `super.cleanupPage(0)` is called with an explicit 0 so
   * the base does the pill purge and patient clear but does *not* also call the wrong routine.
   *
   * Reached from every exit path: Save & close (via `afterSuccessfulSave`) and Cancel/pill close
   * (via `cancelForm` -> `leavePage`).
   */
  override cleanupPage(lockOID?: number): void {
    this.releaseHeldLocks(lockOID);
    // AB#1778958: close every tab's Access row - the base class only knows AccessLogID, which this page never uses
    if (!this.pageCleanup) {
      this.allTabs
        .filter((tab) => this.tabAccessLogIds.get(tab.id) > 0)
        .forEach((tab) => this.logTabAccessLog(tab, AccessLogAction.Cancel));
      this.tabAccessLogIds.clear();
    }
    super.cleanupPage(0);
  }

  /**
   * Fire-and-forget release of each held lock.
   *
   * Deliberately **not** routed through `subSink`: this runs while the page is being torn down, and
   * `ngOnDestroy` -> `subSink.unsubscribe()` would cancel the in-flight request, leaving the record
   * locked for everyone including the legacy WinForms client (the same race `logAccessOnSave` documents
   * for the audit POST). Releasing an already-released or zero lock is a server-side no-op, so calling
   * this more than once is safe.
   */
  private releaseHeldLocks(extraLockId?: number): void {
    const ids = new Set<number>(this.lockIds.values());
    if (extraLockId > 0) {
      ids.add(extraLockId);
    }
    this.lockIds.clear();

    ids.forEach((lockId) => {
      if (lockId > 0) {
        this.systemSecurity.releaseLock(lockId).subscribe({
          error: (err) => console.error(`Unable to release System Security lock ${lockId}`, err),
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------

  protected getDataToStore(): SystemSecurityStorageEntity {
    // Snapshot current form values into theData so user edits survive a pill round-trip.
    // The payload builders already read the form and spread over theData, so server-only fields
    // (LockID, OIDs, etc.) are preserved while edited controls override the loaded values.
    if (this.loadedTabs.has(SystemSecurityTabId.SecurityDefinition)) {
      this.theData = { ...this.theData, SecurityDefinition: this.buildSecurityDefinitionPayload() };
    }
    if (this.loadedTabs.has(SystemSecurityTabId.ConfidentialityStatement)) {
      this.theData = { ...this.theData, ConfidentialityStatement: this.buildConfidentialityStatementPayload() };
    }

    return {
      functionCode: this.functionCode,
      theData: this.theData,
      activeTabId: this.activeTabId() ?? this.allTabs[0].id,
      loadedTabIds: Array.from(this.loadedTabs),
      readOnlyTabIds: Array.from(this.readOnlyTabs),
      // Snapshotted from each tab's OWN `FormGroup.dirty` — before teardown, while it is still
      // readable — not the base class's single whole-form bit, which cannot say which tab it came
      // from. This is what `assignDataFromStorage` re-applies per tab on restore (AB#1764018).
      dirtyTabIds: this.dirtyTabs().map((tab) => tab.id),
      lockMessageShownTabIds: Array.from(this.lockMessageShownTabs),
      lockMessages: Object.fromEntries(this.lockMessages),
      lockIds: Object.fromEntries(this.lockIds),
      tabAccessLogIds: Object.fromEntries(this.tabAccessLogIds),
      secureCommentsExpandedState: this.secureCommentsExpandedState,
      selectedTab: this.selectedTab,
    };
  }

  /**
   * Restores the pill.
   *
   * `loadedTabIds` is restored **before** anything can trigger a fetch, so a round-trip re-GETs
   * nothing — which for tabs 2 and 3 also means it does not take a second lock on a record this
   * session already holds. The lock-message-shown set is restored for the same reason the modal is
   * once-per-session: coming back to a locked tab must not re-prompt.
   *
   * `tabAccessLogIds` is restored the same way, and `accessLoggedTabs` is derived from the restored
   * `loadedTabs` rather than stored separately — a tab only ever reaches `loadedTabs` after
   * `logTabAccessOnce` has already run for it, so the two are always in lockstep. This is what keeps
   * "Access once per tab per session" true across a pill round-trip / module switch away and back,
   * not just within one component instance.
   */
  protected assignDataFromStorage(stored: SystemSecurityStorageEntity): void {
    if (!stored) {
      return;
    }

    this.theData = stored.theData ?? this.theData;
    // Session storage is client-writable, so every tab id coming out of it is untrusted input: a
    // tampered entry naming a bogus id, or one of the real ids but for a tab this user has no
    // function-code access to, must not be able to inject a fabricated lock id / read-only state /
    // payload onto this screen. Restrict everything below to ids the user is actually entitled to.
    const isAccessibleTabId = (id: unknown): id is SystemSecurityTabId =>
      this.accessibleTabs.some((tab) => tab.id === id);

    (stored.loadedTabIds ?? []).filter(isAccessibleTabId).forEach((id) => {
      this.loadedTabs.add(id);
      // A tab that was already loaded this session was already Access-logged — restoring the pill
      // (module switch away and back) must not log it again.
      this.accessLoggedTabs.add(id);
    });
    (stored.readOnlyTabIds ?? []).filter(isAccessibleTabId).forEach((id) => this.readOnlyTabs.add(id));
    (stored.lockMessageShownTabIds ?? []).filter(isAccessibleTabId).forEach((id) => this.lockMessageShownTabs.add(id));
    Object.entries(stored.lockMessages ?? {})
      .filter(([id]) => isAccessibleTabId(id))
      .forEach(([id, message]) => this.lockMessages.set(id as SystemSecurityTabId, `${message ?? ''}`));
    Object.entries(stored.lockIds ?? {})
      .filter(([id, lockId]) => isAccessibleTabId(id) && Number.isInteger(lockId) && lockId > 0)
      .forEach(([id, lockId]) => this.lockIds.set(id as SystemSecurityTabId, lockId));
    Object.entries(stored.tabAccessLogIds ?? {})
      .filter(([id, logId]) => isAccessibleTabId(id) && Number.isInteger(logId) && logId > 0)
      .forEach(([id, logId]) => this.tabAccessLogIds.set(id as SystemSecurityTabId, logId));
    // Node keys are positional (`SecureCommentsComponent.buildNode`), not tab ids, so they cannot be
    // checked against `isAccessibleTabId` — sanitised by type instead (a tampered boolean-shaped
    // entry can only make a node open/closed on restore, nothing more).
    this.secureCommentsExpandedState = Object.fromEntries(
      Object.entries(stored.secureCommentsExpandedState ?? {}).filter(([, expanded]) => typeof expanded === 'boolean')
    );

    // Re-hydrate each loaded tab's controls from the stored payload and re-enable it, so a restored
    // tab is immediately editable again without a fetch.
    if (this.loadedTabs.has(SystemSecurityTabId.SecurityDefinition)) {
      const definition = this.theData?.SecurityDefinition ?? {};
      this.tabForm(SystemSecurityTabId.SecurityDefinition)?.patchValue(definition, { emitEvent: false });
      this.enableRestoredTab(SystemSecurityTabId.SecurityDefinition);
    }
    if (this.loadedTabs.has(SystemSecurityTabId.SecureComments)) {
      this.enableRestoredTab(SystemSecurityTabId.SecureComments);
    }
    if (this.loadedTabs.has(SystemSecurityTabId.ConfidentialityStatement)) {
      let restoredText = (
        this.theData?.ConfidentialityStatement?.Facilities?.[0]?.ConfidentialityStatement ?? ''
      ).replace(/\r/g, '').replace(/\n+$/, '');
      if (restoredText.charCodeAt(0) === 4) {
        restoredText = restoredText.split('\n').slice(1).join('\n');
      }
      this.tabForm(SystemSecurityTabId.ConfidentialityStatement)
        ?.get(CONFIDENTIALITY_STATEMENT_CONTROL)
        ?.setValue(restoredText, {
          emitEvent: false,
        });
      this.enableRestoredTab(SystemSecurityTabId.ConfidentialityStatement);
    }

    if (stored.activeTabId && this.accessibleTabs.some((tab) => tab.id === stored.activeTabId)) {
      this.activeTabId.set(stored.activeTabId);
      this.selectedTab = this.activeTabDescriptor?.label ?? this.selectedTab;
    }

    this.refreshInquiryMode();

    // The user left this form dirty; the base's setFormStatus() restores the flag on the root group,
    // but `dirtyTabs()` (and therefore the whole save fan-out) reads each *child* group's own dirty
    // flag, which `markAsDirty()` on the root does not touch — so only the tabs `getDataToStore()`
    // actually snapshotted as dirty (`stored.dirtyTabIds`) are re-marked here.
    //
    // AB#1764018: this used to re-mark EVERY loaded, editable tab whenever `stored.isDirty` was true
    // — the base class's one whole-form bit, which says "something on this screen was dirty" but not
    // which tab. Editing only Comments Security Maintenance, visiting Confidentiality Statement, then
    // leaving and returning re-dirtied both, plus the auto-loaded Security Parameters tab — so Save's
    // "changes on multiple tabs" modal named all three even though only one was ever touched.
    // `dirtyTabIds` is untrusted input like everything else restored above, so `isAccessibleTabId`
    // alone does not guarantee every entry is still one this instance can actually mark: eligibility
    // (loaded and not read-only) is resolved fully BEFORE touching `theForm`, so a stored id that no
    // longer qualifies can never leave the root group dirty with no child group to match it.
    const eligibleDirtyGroups = (stored.dirtyTabIds ?? [])
      .filter(isAccessibleTabId)
      .filter((id) => this.loadedTabs.has(id) && !this.readOnlyTabs.has(id))
      .map((id) => this.tabForm(id))
      .filter((group): group is UntypedFormGroup => !!group);

    if (eligibleDirtyGroups.length > 0) {
      this.theForm.markAsDirty();
      eligibleDirtyGroups.forEach((group) => group.markAsDirty());
    }
  }

  private enableRestoredTab(tabId: SystemSecurityTabId): void {
    if (!this.readOnlyTabs.has(tabId)) {
      this.tabForm(tabId)?.enable({ emitEvent: false });
    }
  }

  // ---------------------------------------------------------------------------
  // Template helpers
  // ---------------------------------------------------------------------------

  /** One tab's child group, typed for the children's `theForm` input. */
  tabForm(tabId: SystemSecurityTabId): UntypedFormGroup {
    return this.theForm?.get(tabId) as UntypedFormGroup;
  }

  /** True when this tab is rendered — i.e. the user has access to its function code. */
  isTabRendered(tabId: SystemSecurityTabId): boolean {
    return this.accessibleTabs.some((tab) => tab.id === tabId);
  }

  /** True when this tab is selected. */
  isTabActive(tabId: SystemSecurityTabId): boolean {
    return this.activeTabId() === tabId;
  }

  /** Per-tab read-only: lock contention on one tab must not disable another. */
  isTabInquiry(tabId: SystemSecurityTabId): boolean {
    return this.readOnlyTabs.has(tabId) || !this.loadedTabs.has(tabId);
  }

  /** The persistent lock bar's text for one tab, or `''`. */
  lockMessageFor(tabId: SystemSecurityTabId): string {
    return this.lockMessages.get(tabId) ?? '';
  }

  /** The active tab's descriptor. */
  get activeTabDescriptor(): SystemSecurityTabDescriptor | undefined {
    const id = this.activeTabId();
    return this.allTabs.find((tab) => tab.id === id);
  }

  /** Opens the help document for the currently active tab. Falls back to the help index when no
   * topic is mapped yet for that tab. */
  onHelpRequested(): void {
    this.helpService?.loadHelpDocument(this.activeTabHelpKey());
  }

  /** Footer Cancel / Close. The base's modal already spans all three tabs — the root group is dirty
   * whenever any child group is — and now names whichever tab(s) are actually dirty via
   * `unsavedChangesMessage()`, so no cm-core change is needed to make it cross-tab or tab-aware. */
  onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog, false, this.unsavedChangesMessage());
  }
}
