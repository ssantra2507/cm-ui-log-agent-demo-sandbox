import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
  ElementRef,
  Renderer2,
  AfterViewChecked,
  OnDestroy,
  ViewRef,
  inject,
} from '@angular/core';
import { Location } from '@angular/common';
import { EMPTY, Subscription, delay, forkJoin, mergeMap, of, retry, switchMap, take, tap } from 'rxjs';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  FocusCriteriaDefn,
  MidasFunctions,
  AccessLog,
  AccessLogAction,
  AccessLogApplication,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  FocusService,
  UserFormDefnRule,
  DictLookupResults,
  DictTerm,
  FocusCriteriaDefnCriteria,
} from 'projects/cm-midas-api';
import { RulesTabService } from 'src/cm-services/core/rules-tab.service';
import {
  constantRDE,
  placeHolderText,
  quickMenu,
  constantFocusDefinition,
  constantMedicalRecordsDefinition,
  defTypeArray,
  deleteFMsg,
  fieldsTabComponentText,
  theDataInterface,
  warningMessages,
} from 'src/cm-core/classes/constant';
import { countInlineErrors, showProblemsFoundToast } from 'src/cm-core/classes/grid-messages';
import { ModuleComponent, neverReuseRoute } from 'src/cm-core/classes/modulecomponent';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  FORM_DEFINITION_SPINNER,
  FormDefinitionStorageEntity,
  RDETabs,
  UFDTabs,
  FDTabs,
  RDEFormTypeWithMandatory,
  RDEEntryCodeByType,
  FocusFormDefinitionTabs,
  UFFormDefinitionTabs,
  RDEFormDefinitionTabs,
  GetFocusFormDefinition,
  GetUFFormDefinition,
  GetRDEFormDefinition,
  GetMRSFormDefinition,
  MRSFormDefinitionTabs,
  validationMessage,
} from 'src/cm-model/form-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { FinalDataCheckError, FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { DxClickCacheService } from 'src/cm-services/core/dx-click-cache.service';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';
import { RdeService } from 'src/cm-services/core/rde.service';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FocusService as coreFocusService } from 'src/cm-services/core/focus.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { PreviewLoadFailure } from 'src/cm-form-preview/component/form-preview-form/form-preview-form.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { RulesTabComponent } from '../rules-tab/rules-tab.component';
import { FieldsTabV2Component } from '../fields-tab-v2/fields-tab-v2.component';
import { QualifyingCreteriaModalComponent } from '../qualifying-creteria-modal/qualifying-creteria-modal.component';
import {
  StudyDetailsModalComponent,
  StudyDetailsResult,
} from '../study-details-modal/study-details-modal.component';
import { FormPreviewModalComponent } from '../form-preview-modal/form-preview-modal.component';
import { RDE_LINKED_UF_DEFINITIONS } from '../../form-definition.constant';
import { RDE_ORIGIN_TO_CODE, RDE_TYPE_LABEL } from '../../rde-definition-list/rde-definition-list.component';
import { IndexDbService } from './service/index-db.service';
import { FormDefinitionTestIds } from './form-definition.testids';
/** 3.9 (Q9): the help topic per RDE origin. Employee Health has none. */
const RDE_HELP_TOPIC: Partial<Record<FocusDefnCriteriaOrigin, string>> = {
  [FocusDefnCriteriaOrigin.RiskManagement]: 'RiskRemoteDataEntryDefinition_RdeDefinition',
  [FocusDefnCriteriaOrigin.PatientRelations]: 'PatRelRemoteDataEntryDefinition_RdeDefinition',
  [FocusDefnCriteriaOrigin.RiskRdeEmphealth]: '',
};
/**
 * One delayed retry for the best-effort Cache calls that fire right after a Save (the condition-dictionary
 * rebuild and the RDE required-fields load). Cache intermittently fails them together after ~11s straight
 * after a save; the same request succeeds a moment later.
 */
const POST_SAVE_CACHE_RETRY = { count: 1, delay: 1500 };

/** The message modal renders its text as HTML; a field or definition name must not be read as markup. */
const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

@Component({
  standalone: false,
  selector: 'cm-app-formdefinition',
  templateUrl: './form-definition.component.html',
  styleUrls: ['./form-definition.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormDefinitionComponent
  extends ModuleComponent<FocusCriteriaDefn, FormDefinitionStorageEntity>
  implements OnInit, AfterViewInit, AfterViewChecked, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = FormDefinitionTestIds;

  /**
   * Releases DevExtreme's last-click cache on destroy: the Cancel / Close click that leaves this page would
   * otherwise keep the whole destroyed designer (and its 1000-row model) in memory until the next click.
   */
  private readonly dxClickCache = inject(DxClickCacheService);


  public headerContextMenu: Array<{}> = []; // This will hold conext menu items list
  /** variable holds list of focus definition type */
  public fdList: Array<[]>;
  /** rdeForm is the form group for remote data entry */
  /**Name : for storing formName */
  public name: string;
  /** Focus Entry Form */
  public theForm = this.getDefaultFormDefinition();
  //FormOID - form OID */
  public formOID: number = 0;

  /**
   * True while this pill holds an **unsaved** definition.
   *
   * The Focus Study Definition listing opens every `Create Focus Study` click on its own
   * synthetic **negative** `FormOID` slot (`-1`, `-2`, …) so two unsaved definitions get two
   * distinct pill keys (`FD|0|0|-1|0`). New-mode is therefore `formOID <= 0`, never `=== 0` —
   * a `=== 0` test would put a slot pill into edit mode and try to load OID `-1`.
   */
  public get isNewFormSlot(): boolean {
    return !(this.formOID > 0);
  }

  /**
   * The OID that may be sent to the server. A negative slot is a client-side pill discriminator
   * only and must never reach `GetUserFormDefinition` / `SetUserFormDefinition` or a lock check
   * (`CF-024` — never act on a non-positive OID).
   */
  public get serverFormOID(): number {
    return this.formOID > 0 ? this.formOID : 0;
  }

  /**
   * IndexedDB database/store name for **this pill**.
   *
   * The Fields-tab `Criteria` rows live only in IndexedDB (`getDataToStore()` deliberately omits
   * them), and the store used to be named after the function code alone — so every open definition
   * of the same code shared one database holding one record. With the listing screen opening
   * several definitions at once that meant: `addDataIntoStore` silently no-oped for the second
   * pill onwards (`onupgradeneeded` only fires for a brand-new DB), `updateStore`'s `clear()` wiped
   * a sibling's state, `getAll()[0]` returned whichever pill wrote last, and closing one pill
   * `deleteDatabase`'d the state of all the others.
   *
   * Appending `footerItemIndex` — the same discriminator `openItemKey` uses for sessionStorage —
   * gives each pill its own database, which makes every existing `IndexDbService` method correct
   * as written. `deleteAllDataBase()` at logout still enumerates and drops them all.
   */
  public get storeName(): string {
    return this.functionCode + '|' + this.footerItemIndex;
  }
  /**   constantRDE  for constants */
  constantRDE = constantRDE;
  placeHolderText = placeHolderText;
  constantFocusDefinition = constantFocusDefinition;
  /**   Tabs for UFD */
  public tabsUFD: string[] = Object.keys(UFDTabs).filter((x) => isNaN(Number(x)));
  /**   Tabs for FD */
  public tabsFD: string[] = Object.keys(FDTabs).filter((x) => isNaN(Number(x)));
  /**   Tabs for UFD */
  public tabsRDE: string[] = Object.keys(RDETabs).filter((x) => isNaN(Number(x)));
  //public formtab: ISymplContextualMenuItem[] = [];
  /** isEdit to check the for is edit mode or create mode */
  public isEdit: boolean;
  public fieldsTabData = [];
  public rdesaveOptionsData: {};
  public formsTabData: {};
  /**type will find the form type eg: encounter,patient */
  public deftype: string = null;
  /**type will find the form type eg: encounter,patient */
  public type: string;
  public rulesTabData: UserFormDefnRule[];
  /** `SystemFocus` off the definition — a system-owned definition is read-only wholesale (D-3(a)). */
  public systemFocus: boolean = false;
  /** isEsd is used to check form type is user definition */
  public isEsd: boolean = false;
  public isRDE: boolean = false;
  public isFD: boolean = false;
  /**
   * Medical Records Definition (`MRS`, engg-task 11.12) — the fourth definition type on the Focus Study
   * shell. Set in `getDefinitionName` (the first thing `ngOnInit` resolves), like `isRDE`, because the
   * new-definition defaults it forces (`enforceMrsDefinitionFlags`) must land before any restore or load.
   */
  public isMrs: boolean = false;
  /**
   * `MRS` only (Q3, D-9): the Settings `Display inactive items` toggle is a **UI-only** grid filter. It is
   * bound to the Criteria grid in place of `displayDeactivatedItems`, never written to that control, never
   * dirties the form and never reaches the save payload — which sends back the value the definition was
   * loaded with. Survives a pill switch through the pill state only.
   */
  public showInactiveItems: boolean = false;
  /**
   * Whether the header identity row renders any tag after the name. Mirrors the `@if` conditions on those
   * tags so the name's trailing `|` divider only shows when something follows it — an MRS definition with
   * `Display inactive items` off has no tags at all.
   */
  get hasIdentityTags(): boolean {
    return (
      (this.functionCode !== 'ESD' && !this.isMrs && !!this.deftype) ||
      !!this.draft ||
      this.isEsd ||
      (!!this.authentication && this.functionCode !== 'ESD') ||
      !!(this.isMrs ? this.showInactiveItems : this.displayDeactivatedItems) ||
      !!this.preview
    );
  }
  /**
   * The redesigned Focus Study shell — full-width Fields grid, Preview in a modal, no legacy side
   * preview panel. Focus Definition (`FD`) and User Fields Definition (`ESD`) both use it; the RDE
   * definitions keep the pre-redesign split view. A plain boolean set once in `ngAfterViewInit`,
   * like `isFD` / `isEsd`, rather than a template-bound getter.
   */
  public usesFocusShell: boolean = false;
  /**
   * The only one of the four display options that starts `true` — deliberately: a brand-new
   * definition is a draft and never goes through `loadData`, so this default *is* the new-form
   * behaviour (matched by `draft: new FormControl(true)`). For an existing definition `loadData`
   * overwrites it from `response.Draft`, so the `true` is only ever seen before that response lands.
   */
  public draft: boolean = true;
  public authentication: boolean = false;
  public displayDeactivatedItems: boolean = false;
  public preview: boolean = false;
  public qualifyingCriteria: string = '';
  public formTitle: string;
  public closeBtnLabel: string = 'Close';
  protected breadCrumbValues: ISymplrBreadCrumb[] = [{ text: '', key: '' }]; // Default values need to set
  public isTabDevice: boolean = false;
  focusRestrictionValue: string;
  items: ISymplContextualMenuItem[];
  contextVisible: boolean = false;
  public disabledAddabove: boolean = true;
  screenMode: string = 'default';
  public isTabPanelMaximize: boolean = true;
  public isViewPanelMaximize: boolean = true;
  public isDuplicateName: boolean = false;
  public isExistingFormName: boolean = false;
  public DuplicateErrorMessage: string;
  public NotDuplicateFormName: string;
  public isDataLoaded: boolean = false;
  protected ipadTabValue: boolean = false;
  private saveAnCancelStatus: boolean = false;
  containerClass: string;
  scrollbarRDE: string;
  cmFunctions;
  maxcount: number = 35;
  @ViewChild('headerheight', { static: true }) myElementRef: ElementRef;
  @ViewChild(RulesTabComponent) rulesTab: RulesTabComponent;
  @ViewChild(FieldsTabV2Component) fieldsTabComponent: FieldsTabV2Component;
  /**
   * The `Settings` popover. `sympl-overlay-panel` is a web component, so it is driven through its
   * own `show()`/`hide()`/`visible` rather than an Angular binding — same as the Scheduled Reports
   * calendar filter panel (`report-calendar.component.ts`).
   */
  @ViewChild('settingsOverlay') settingsOverlay: ElementRef<HTMLElement>;
  /** The open `Study details` modal, so a second click cannot stack a second one. */
  private studyDetailsRef: BsModalRef;
  /**
   * True once the new-definition prompt has been shown for this pill. A pill restored from the
   * session snapshot re-runs `ngAfterViewInit`, and without this the modal would reappear over a
   * definition the user has already named.
   */
  private studyDetailsPrompted: boolean = false;
  /**
   * True once this page has *asked* for its Access row. `AccessLogID` only arrives with the POST's
   * response, so it cannot gate a second call made while the first is still in flight.
   */
  private accessLogRequested: boolean = false;
  /** True once the Access row's exit log has been posted - see `closeAccessLog`. */
  private accessExitPosted: boolean = false;
  /** The open `Preview` modal, so a second click cannot stack a second one. */
  private previewRef: BsModalRef;
  /**
   * Set when `Preview` was asked for on a definition with unsaved edits: the preview renders from the
   * **server's** copy of the definition (legacy's `ExtScreenDefnPreview` re-reads `^MIDFD` too), so
   * the save has to land — and its reload settle — before the modal may open, or the user previews the
   * version they just changed away from.
   */
  private pendingPreviewAfterSave = false;
  /** This screen's own spinner overlay — see `FORM_DEFINITION_SPINNER` for why it is not `primary`. */
  public readonly spinnerName = FORM_DEFINITION_SPINNER;
  /**
   * True while the overlay raised for a definition **load** is being held open on the Fields tab's
   * behalf, i.e. between `getFormValue`'s `show()` and the tab's `fieldsLoaded`.
   *
   * This is what makes the load a single overlay cycle. `loadData` reveals the tab off the back of an
   * IndexedDB write, so the tab's hydration is a continuation of the same load the GET started — but it
   * lands in a later task, and the other `hide()` sites on this screen (`setFormFromSession`,
   * `finishLoading`, both restore paths) would otherwise fire in the gap and end the cycle early. They
   * defer to this flag; only `onFieldsLoaded` clears it.
   */
  private awaitingFieldsLoad = false;
  /**
   * The `BuildUserFormDefnCondDict` body last sent, as JSON (AB#1767922). The endpoint only (re)writes the
   * session's `FocusDefnConditions.<SessionID>.<WorkID>` dictionary from that body and echoes the WorkID,
   * so an identical body stages an identical dictionary and is not resent. `loadData` clears it, and its
   * `clearSupplementalFields` zeroes `condDictWorkId`, so a save or reload always re-stages.
   */
  private stagedCondDictKey: string | null = null;
  /** The staging request in flight, if any — a newer body supersedes it. */
  private condDictStaging: Subscription | undefined;
  /**
   * True when this mount is a **restore** of a pill that already existed, false on its first mount.
   *
   * `getOrInitializePill` returns exactly this: `Navigation` never pre-registers a pill, so the first
   * mount is what registers it (`false`) and every pill switch back onto it matches the existing entry
   * by route/componentKey (`true`). The open-items list lives in memory on the `OpenitemsService`
   * singleton and is purged when the pill closes, so it survives a pill switch and nothing else —
   * which is exactly the question the IndexedDB seed in `assignFormValue` has to answer.
   */
  private isPillRestore: boolean = false;
  entryCode: MidasFunctions;
  inquiryCode: MidasFunctions;
  public disableFocusDefnTypeList: boolean = true;
  public isFormCommentInlineError: boolean = false;
  public validateValue;
  public CriteriaInvalid;
  public tabvalid;
  public activeIndex = 'Fields';
  /** Tabs that own no row grid, so the "Add Row" button on the tab strip has nothing to act on.
   * Rules has always been excluded; Qualifying Criteria and Description are the same
   * single-textarea component (`cm-app-qualifying-criteria-tab`) and have no rows either. Form is a
   * plain settings panel (default prompt width, focus restriction, load-from-last-entry). */
  private static readonly TABS_WITHOUT_ROWS = ['Rules', 'Qualifying Criteria', 'Description', 'Form', 'Save Options'];
  private isSaved: boolean = false;
  /** Guards the Rules-tab condition-field seed so it runs only on the *first* Apply that has a valid
   * focus name and type — `initNewFocusDefnCondDict` stages a fresh work-copy and must not re-fire on
   * every subsequent Apply. */
  private newFocusDefnCondDictSeeded: boolean = false;
  /** 3.8 (CF-006): `FOCUSCRITERIADEFN.QUALIFYINGCRITERIA` (the RDE Description tab) is configured secure. */
  public secureDescription = false;
  /** 3.8 (CF-006): `FOCUSCRITERIADEFN.RDESAVETEXT` (Save Options, Save Message Text) is configured secure. */
  public secureSaveText = false;
  /** D-19 / S3: the required DB rows were pre-loaded for this new RDE definition. Kept in the pill state. */
  public rdeRequiredPreloaded = false;
  /** L-F13: owned here so it survives a pill restore; the Fields tab mutates it in place. */
  public rdeFieldIdByLfn: Record<string, number> = {};
  /** A WorkID that arrived before the Fields tab rendered; the pre-load runs once it has. */
  private pendingRdePreloadWorkId: number | null = null;
  /** The `Type` `UserFormDefnNew` returned for a new slot (legacy keeps it as-is for RDE, `UserFormDefinition.vb:6778`). */
  private newDefnType: FocusDefnType | undefined;
  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the service that provides toastr popup alerts
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the locking service - required for inheritance purposes only
   * @param cd is the change detector reference - required for inheritance purposes only
   * @param coreService is the Core Service
   * @param accesslogService is the accesslog service used for audit logs
   * @param spinner is the service that provides the ngx spinner used to indicate loading to the user
   * @param focusService is the service that provides focus related http calls and operations
   * @param helpService is the instance of Help Service.
   * @param rulesService is the instance of the rules service
   * @param fieldRulesService is the instance of FieldRulesService
   * @param utils is the common utility class
   */
  constructor(
    protected authenticationService: AuthenticationService,
    protected fb: FormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    public modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected rulesService: RulesService,
    protected fieldRulesService: FieldRulesService,
    public utils: Utilities,
    protected loaderService: LoaderService,
    public formDefinitionService: FormDefinitionService,
    private openService: OpenitemsService,
    private focusResInnerRef: BsModalRef,
    public rdeService: RdeService,
    public renderer: Renderer2,
    public focusService: FocusService,
    private coreFS: coreFocusService,
    private commonProperties: CommonPropertiesService,
    public cdRef: ChangeDetectorRef,
    public elementRef: ElementRef,
    public fieldTabService: FieldTabService,
    public rulesTabService: RulesTabService,
    protected toastService: ToastNotificationService,
    private indexDbService: IndexDbService,
    private location: Location,
    // `ModuleComponent`'s 2nd parameter. It used to be passed as `null` here, on the reasoning that the
    // Form Designer is an administrative screen with no patient banner — but the base class *uses* it on
    // paths this screen reaches (CF-030):
    //   - `cleanupPage()` calls `this.patientService?.clearPatient()`, which the optional chain turned into
    //     a silent no-op, so patient context carried in from a previously-visited patient form survived
    //     leaving this screen;
    //   - `handleCriticalError()` calls `this.patientService.clearPatient()` with **no** optional chain,
    //     which threw a TypeError on null from inside the error handler — masking the original error.
    // Having no patient banner is why the service must be *cleared*, not a reason to withhold it.
    public patientService: PatientService,
    protected helpService: HelpService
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
      null,
      spinner,
      null,
      null,
      toastService
    );
    this.isTabDevice = isIOSDevice();
    this.cmFunctions = new CareManagementFunctions();
    this.formDefinitionService.enableEditInfo = false;
    if (parseInt(this.route?.snapshot?.paramMap?.get('FormOID')) !== 0) {
      this.formDefinitionService.enableEditInfo = false;
    }
  }

  ngAfterViewChecked(): void {
    this.cd?.detectChanges();
  }

  /** Whether the tab strip's "Add Row" button (RDE: "Add formatting", plus "Add Database fields")
   * applies to the active tab. Both add to the Fields grid, so they show on the Fields tab only. */
  get showAddRow(): boolean {
    return !FormDefinitionComponent.TABS_WITHOUT_ROWS.includes(this.activeIndex);
  }

  /** The Fields tab's label: `Criteria` for Medical Records Definition (U7), `Fields` everywhere else. */
  public get fieldsTabLabel(): string {
    return this.isMrs ? FormDefinitionComponent.MRS_FIELDS_TAB_LABEL : 'Fields';
  }

  /** `MRS`'s label for the Fields tab. The tab *key* stays `Fields` — see `tabKeyForName`. */
  private static readonly MRS_FIELDS_TAB_LABEL = 'Criteria';

  /** A `sympl-tab` name → the tab key `activeIndex` holds (only the MRS `Criteria` label differs). */
  private tabKeyForName(name: string): string {
    return this.isMrs && name === FormDefinitionComponent.MRS_FIELDS_TAB_LABEL ? 'Fields' : name;
  }

  tabSelect(event) {
    if (event?.detail) {
      // `sympl-tab` has no label separate from its `name`, so the MRS Fields tab is *named* `Criteria`;
      // map it back onto the `Fields` key that pill restore, `showAddRow` and every `activeIndex` test read.
      this.activeIndex = this.tabKeyForName(event?.detail?.name);
      // The Rules tab's DevExtreme grid measures 0px while its panel is hidden and caches that, so its
      // body/empty-state renders blank until a resize. Now that the panel is the active (visible) one,
      // tell the tab to remeasure. See `RulesTabComponent.repaintGrid`.
      if (this.activeIndex === 'Rules') {
        this.rulesTab?.repaintGrid();
        this.rulesTab?.refreshFieldDomain();
        this.stageRulesConditionFields();
        // R-4(b): RDE rebuilds the condition dictionary from the live Fields grid on entering Rules.
        this.rebuildRdeCondDict();
      } else if (this.activeIndex === 'Fields') {
        // Same for Fields when the pill was restored onto another tab (AB#1767922).
        this.fieldsTabComponent?.repaintGrid();
      }
    }
  }

   ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    // Purge any patient context carried over from a previously-visited patient-keyed form (CF-030). This
    // screen renders no `<app-patheader>`, so stale context here has nothing to correct it and would show
    // a patient banner on an administrative definition screen. Cleared up front, before the service calls
    // below, rather than relying on `cleanupPage()` — which only runs on the way *out*.
    this.patientService?.clearPatient();
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.isDataLoaded = false;
    this.fieldTabService.formType = '';
    // Shared module-level function, not an inline arrow: the root Router would otherwise keep this component (and
    // its fields tab's DevExtreme grid) alive after close (AB#1804700).
    this.router.routeReuseStrategy.shouldReuseRoute = neverReuseRoute;
    this.rulesService.setValidationDisplayStatus(false);
    this.formDefinitionService?.resetFormDefinitiontype();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      FormOID: this.route.snapshot.paramMap.get('FormOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    // Must follow `initializePageTracking` — it is what assigns `footerItemIndex`, and the stored flag is
    // keyed on it (`OpenItems|<index>`). Still far ahead of `setInquiryMode`, which runs off the data load.
    this.restoreReadOnlyMode();

    this.formOID = parseInt(this.route?.snapshot?.paramMap?.get('FormOID'));
    this.restoreNewPageStatus();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    if (this.openItemsService?.newPageStatus && this.isNewFormSlot) {
      // The `Study details` modal takes over from the old inline editor here, but it is opened from
      // `ngAfterViewInit` — `applyChange()` (its Save handler) reaches into the Fields tab, which
      // does not exist yet at this point.
      this.getDataToStore();
      this.setBreadCrumbValues();
      this.setDefaultFormsTabValues();
    }
    if (this.isNewFormSlot && this.route?.snapshot?.paramMap?.get('FunctionCode') === MidasFunctions.ESD) {
      this.assignUDFName();
      // A User Fields screen with no definition yet opens straight onto the blank definition — there is
      // no Study details step (the name is the extended screen's and cannot be changed), so the
      // `newPageStatus` branch above never runs for it. Seed the Form tab the same way: prompt width 120
      // (legacy `UserFormDefinition.vb:6402`).
      this.setDefaultFormsTabValues();
    }
    this.screenMode = this.isTabDevice ? 'iPadDefault' : 'default';
    if (this.isMrs) {
      // CF-006: the Qualifying Criteria tab is `FOCUSCRITERIADEFN.QUALIFYINGCRITERIA` — the same securable
      // field id the RDE Description tab resolves — so the MRS tab binds `[secure]`/`[override]` too.
      this.getSecureComments();
    }
    if (this.isRDE) {
      this.isEdit = true;
      this.getSecureComments();
      // A new slot from the combined listing runs under `RDED` until the create modal picks the type;
      // the type, its required fields and the code are applied then (`applyRdeEntryCode`).
      if (this.functionCode !== MidasFunctions.RDED) {
        this.applyRdeType();
      }
    }
    this.setFormNameReference();
    this.formDefinitionService.disableAddabove = true;
    this.getMenuList();
    this.subSink.sink = this.fieldTabService?.CriteriaInvalid?.subscribe((data) => {
      this.CriteriaInvalid = data;
    });
    this.subSink.sink = this.fieldTabService?.tabvalid?.subscribe((data) => {
      this.tabvalid = data;
    });
  }

  /**
   * Restores read-only mode, which for a definition pill is **not** in the route.
   *
   * A form with an inquiry function code carries read-only in `:FunctionCode`, so it comes back for free
   * on every pill switch. Focus Definition has no such code (`FDI` is *Import*), so the flag has to be
   * persisted and re-read: `Navigation` supplies it once as `navParams.readOnly` on the router state, and
   * from then on the pill's own session record is the only carrier — a pill switch replays the stored
   * route with no state at all.
   *
   * Ordered first in `ngOnInit` because `setInquiryMode` runs off the back of the data load and must see
   * a decision that was already made, not make one from a function code.
   */
  private restoreReadOnlyMode(): void {
    const fromNavigation = (history?.state?.navParams as { readOnly?: boolean })?.readOnly;
    this.isInquiryMode = fromNavigation ?? this.getStoredData()?.readOnly ?? false;
  }

  /**
   * Re-seats the "not yet named" state from **this** pill's own session record on a pill switch.
   *
   * `openItemsService.newPageStatus` is a single app-wide flag: every `Create Focus Study` sets it,
   * and only an `Apply` clears it. A second Create that is cancelled closes its pill with the flag
   * still `true`, so switching back to an earlier, already-applied unsaved pill read that stale value
   * and re-opened the `Study details` prompt over it. The IndexedDB restore re-seats the flag from
   * `newFormStatus` too, but asynchronously — after `ngAfterViewInit` has already prompted. The
   * session record is synchronous, so read it here, ahead of every `newPageStatus` check.
   *
   * No record defaults to `false`: a restored pill has already been through its first-mount prompt
   * (a Cancel there closes the pill), so it is never a fresh Create, and the global flag can only be stale.
   */
  private restoreNewPageStatus(): void {
    if (!this.isPillRestore || !this.isNewFormSlot) {
      return;
    }
    const stored = this.getStoredData();
    this.openItemsService.newPageStatus = stored ? !!stored.newFormStatus : false;
  }

  assignUDFName() {
    this.name = this.openService?.userSelectedValue ? this.openService?.userSelectedValue : this.name;
    this.theForm?.get('name')?.setValue(this.name);
    this.deftype = this.formDefinitionService?.getFormDefinitionType(this.functionCode);
    this.theForm.get('focusDefnType').setValue(this.deftype);
    this.setBreadCrumbValues();
  }

  /**
   * Seeds the Rules-tab condition-field picker for a **new** Focus Definition.
   *
   * An existing definition gets its work-copy handle from the GET, staged on entering Rules via
   * `buildUserFormDefnCondDict` and published to `RulesTabService.condDictWorkId`. A new definition
   * skips `loadData` entirely, so that signal stays 0 and the picker's `SessionID.WorkID` lookup never
   * fires. Legacy opens a new definition with `Server.UserFormDefnNew`, which creates the session
   * work-copy and returns its `WorkID` (UserFormDefinition.vb:6756); the same call is exposed as the
   * `GetUserFormDefnNew` endpoint. Mirror that here: fetch a fresh definition and publish its `WorkID`.
   *
   * `Focus` origin / no standard file number is the FD case — `saveFocusDefinition` maps every Focus
   * Definition type to `Origin = 'Focus'`, and only ESD (ExtendedScreen) carries a standard file number.
   *
   * Called from `applyChange()` — i.e. only once the user has entered a focus name and picked a focus
   * type and clicked Apply, so the name passed to `UserFormDefnNew` is the real one.
   */
  private initNewFocusDefnCondDict(origin: FocusDefnCriteriaOrigin = FocusDefnCriteriaOrigin.Focus): void {
    // R-7: a new definition starts with clean Rules state; S4: then seat this type's hooks.
    this.rulesTabService.resetState();
    this.seatRdeRulesState();
    // RDE (Task 11.11, R-4(a)): legacy `InitNewDefn` calls the same `UserFormDefnNew` with the type's origin
    // and file number 0 (`UserFormDefinition.vb:6756`); the WorkID it returns also keys the DB-fields lookup.
    this.subSink.sink = this.focusService
      .getUserFormDefnNew(this.name ?? '', origin, 0)
      .subscribe(
        (response: FocusCriteriaDefn) => {
          // The same WorkID drives the Fields-tab pickers (`FieldTabService.workId`) and the Rules-tab
          // condition-field picker (`condDictWorkId`), matching what `loadData` seats for an existing form.
          this.fieldTabService.workId = response?.WorkID;
          this.rulesTabService.setCondDictWorkId(response?.WorkID);
          // `UserFormDefnNew` only creates the work-copy; the condition dictionary (and with it the
          // type's Database Appvar fields, e.g. `ENCOUNTER:Accommodation Type`) still has to be staged.
          this.stageRulesConditionFields();
          this.subSink.sink = this.formDefinitionService
            .getUserFormDefnActionAppVars({ Name: this.name } as FocusCriteriaDefn)
            .subscribe(
              (appVars) => this.rulesTabService.setActionAppVarFields(appVars),
              () => {
                /* No action app-vars degrades to the criteria-only action picker. */
              }
            );
          this.newDefnType = response?.Type;
          if (origin !== FocusDefnCriteriaOrigin.Focus) {
            this.preloadRequiredDbRows(response?.WorkID);
            // A new slot skips `loadData`, so fetch the condition comparison DB fields here (origin-aware).
            this.subSink.sink = this.formDefinitionService
              .getUserFormDefnCondDBFields({ ...response, Name: this.name ?? '', Origin: origin })
              .subscribe(
                (dbFields) => this.rulesTabService.setCondComparisonFields(dbFields),
                () => undefined
              );
            this.rebuildRdeCondDict();
          }
        },
        () => {
          /* Staging failure degrades to an empty condition-field picker; do not block the new form. */
        }
      );
  }

  /**
   * A new Medical Records Definition's work-copy (engg-task 11.12 flow: Create → Details →
   * `GetUserFormDefnNew` with origin `MedicalRecordsQM`). Legacy opens a new definition the same way
   * (`FocusDefnNew(name, origin)`); the WorkID it returns is the one the Fields-tab pickers key on, exactly
   * as `initNewFocusDefnCondDict` seats it for FD. Nothing Rules-related is staged — `MRS` has no Rules tab.
   */
  private initNewMrsDefinition(): void {
    this.rulesTabService.resetState();
    this.subSink.sink = this.focusService
      .getUserFormDefnNew(this.name ?? '', FocusDefnCriteriaOrigin.MedicalRecordsQM, 0)
      .subscribe(
        (response: FocusCriteriaDefn) => {
          this.fieldTabService.workId = response?.WorkID;
          this.newDefnType = response?.Type;
        },
        () => {
          /* No work-copy degrades only the work-copy-keyed pickers; do not block the new definition. */
        }
      );
  }

  /**
   * (Re)stages the Rules-tab condition-field domain from the definition **as it is now** — legacy
   * `CreateConditionObj` → `Server.UserFormDefnBuildCondDict`, which runs on every Criteria→Rules tab
   * switch. It is staged only here, never on page load (AB#1767922): only the Rules tab's `Field name`
   * picker reads it, and a load-time staging of a large definition (KPGA, 465 fields) put ~861 KB on the
   * upload, stalled every request queued behind it and left the screen blank. Staging from the live form
   * also picks up fields added since the last save (e.g. `Copy fields from`), and without it a new
   * definition's picker lacks its type's Database Appvar fields (`ENCOUNTER:…`, `PROCESS:…`, `PATIENT:…`).
   * RDE stages through `rebuildRdeCondDict` instead, which every caller runs alongside this — two
   * stagings of the same WorkID would race, and the RDE one carries the file-number override.
   * No-op until the work-copy's WorkID is known.
   */
  private stageRulesConditionFields(): void {
    const workId = this.fieldTabService?.workId;
    if (!workId || !this.theForm) {
      return;
    }
    const definition: FocusCriteriaDefn = {
      ...this.formDefinitionService.saveFocusDefinition(this.theData, this.theForm, [], false, this.functionCode),
      WorkID: workId,
    };
    if (!this.rdeCondDictOrigin()) {
      this.stageCondDict(definition);
    }
    this.subSink.sink = this.formDefinitionService.getUserFormDefnCondDBFields(definition).subscribe(
      (dbFields) => this.rulesTabService.setCondComparisonFields(dbFields),
      () => {
        /* No comparison fields degrades to the criteria-only picker. */
      }
    );
  }

  /**
   * Stages the `FocusDefnConditions` dictionary and publishes the WorkID it was staged under, unless the
   * same body is already staged (or on its way) for that WorkID — see {@link stagedCondDictKey}.
   */
  private stageCondDict(definition: FocusCriteriaDefn): void {
    const workId = Number(definition?.WorkID) || 0;
    if (!workId) {
      return;
    }
    const body = this.condDictBody(definition);
    const key = JSON.stringify(body);
    const inFlight = !!this.condDictStaging && !this.condDictStaging.closed;
    if (key === this.stagedCondDictKey && (inFlight || this.rulesTabService.condDictWorkId() === workId)) {
      return;
    }
    this.condDictStaging?.unsubscribe();
    this.stagedCondDictKey = key;
    this.condDictStaging = this.formDefinitionService
      .buildUserFormDefnCondDict(body)
      .pipe(retry(POST_SAVE_CACHE_RETRY))
      .subscribe(
        (staged) => this.rulesTabService.setCondDictWorkId(staged || workId),
        () => {
          // Nothing was staged, so the next Rules visit must try again. A failure keeps the previous
          // condition-field domain; do not block the tab.
          this.stagedCondDictKey = null;
        }
      );
    this.subSink.sink = this.condDictStaging;
  }

  /**
   * The only parts of a definition `BuildUserFormDefnCondDict` reads (`FocusController.BuildConditionDict`).
   * Same `FocusCriteriaDefn` contract, but a few KB instead of the whole definition. Absent values are
   * omitted rather than sent as `undefined`, exactly as they were in the full body.
   */
  private condDictBody(definition: FocusCriteriaDefn): FocusCriteriaDefn {
    const defined = <T extends object>(value: T): T =>
      Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
    // The condition Field-name lookup reads this staged dictionary, not the local picker list, so a field
    // the Fields tab still flags as invalid (duplicate name, no Response Type, …) is left out here too —
    // it appears once fixed. The body doubles as the restage key, so a validity change restages (AB#1794506).
    const invalidFieldIds = this.rulesTabService.invalidFieldIdsIn(this.theForm?.get('fieldsTab'));
    return defined({
      WorkID: definition?.WorkID,
      Origin: definition?.Origin,
      Type: definition?.Type,
      Name: definition?.Name,
      StandardFileNumber: definition?.StandardFileNumber,
      Criteria: (definition?.Criteria ?? [])
        .filter((crit) => !invalidFieldIds.has(Number(crit?.FieldID)))
        .map((crit) =>
          defined({
            FieldID: crit?.FieldID,
            Criteria: crit?.Criteria,
            ResponseValidation: crit?.ResponseValidation
              ? defined({ OID: crit.ResponseValidation.OID, Name: crit.ResponseValidation.Name })
              : undefined,
            MemberOf: crit?.MemberOf ? defined({ OID: crit.MemberOf.OID }) : undefined,
            DictionaryNumber: crit?.DictionaryNumber,
            MidicDictionary: crit?.MidicDictionary ? defined({ OID: crit.MidicDictionary.OID }) : undefined,
          })
        ),
    } as FocusCriteriaDefn);
  }

  /** The RDE origin `rebuildRdeCondDict` stages under, or `undefined` when this is not an RDE definition. */
  private rdeCondDictOrigin(): FocusDefnCriteriaOrigin | undefined {
    return this.isRDE ? this.rdeOriginForCode(this.functionCode) : undefined;
  }

  /**
   * Stages the condition dictionary when the Rules tab is already the active one, for the paths that land
   * there without a `tabSelect` — a pill restored onto Rules, a Save & continue made on Rules.
   */
  private stageCondDictIfOnRules(): void {
    if (this.activeIndex === 'Rules') {
      this.stageRulesConditionFields();
      this.rebuildRdeCondDict();
    }
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    this.checkPendingCancel();
    this.assignFormValue();
    this.subSink.sink = this.router.events.subscribe((event) => {
      this.getFormDetails(event);
    });
    if (this.functionCode === MidasFunctions.FD) {
      this.isFD = true;
    } else if (this.functionCode === MidasFunctions.ESD) {
      this.isEsd = true;
      this.maxcount = 41;
    }
    // Medical Records Definition rides the same full-width Focus Study shell (no side preview panel, U8).
    this.usesFocusShell = this.isFD || this.isEsd || this.isMrs;
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      this.isFormCommentInlineError = data;
      this.cdRef.detectChanges();
    });
    this.promptForNewDefinitionDetails();
  }

  /**
   * A new definition asks for its name and type before it shows anything else.
   *
   * The pill opens, this modal opens on top of it, and the two outcomes are: `Cancel` closes the
   * pill entirely (the user never wanted the definition), `Save` reveals the empty definition page.
   * This replaces the old inline `Name` + `Type` + `Apply` strip.
   */
  private promptForNewDefinitionDetails(): void {
    // User Fields: the name is the extended screen's (read-only, legacy `:9109`) and there is no type,
    // so there is nothing for the Study details prompt to ask.
    if (this.studyDetailsPrompted || this.isInquiryMode || this.isEsd) {
      return;
    }
    if (!(this.openItemsService?.newPageStatus && this.isNewFormSlot)) {
      return;
    }
    this.studyDetailsPrompted = true;
    this.openStudyDetails();
  }

  /** Setting default values for forms tab  */
  setDefaultFormsTabValues() {
    this.formsTabData = {
      PromptColumnWidth: 120,
      AllowLoadFromLastEntry: false,
      FocusRestriction: {
        Code: '',
        Name: '',
        OID: '',
      },
    };
  }

  /** Setting Bread Crumb Values  */
  setBreadCrumbValues() {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode');
    const initialCrumb = {
      text: defTypeArray[functionCode],
      key: '',
    };

    this.breadCrumbValues =
      this.openItemsService?.newPageStatus && this.isNewFormSlot
        ? [initialCrumb]
        : [initialCrumb, { text: this.name, key: '' }];
  }
  /** for saving form details */
  /** Changing Status value to differentiate b/w Save&close and save&continue
   * @param status - true or false
   * @param previewAfterSave - open the Preview modal once this save has completed and reloaded.
   *   Assigned (rather than only set by the caller) so that **any** save started from anywhere else
   *   cancels a Preview left queued by a save the user abandoned in one of the validation dialogs
   *   below — the modal must only ever follow the save it was queued against.
   */
  public saveForm(status: boolean = false, previewAfterSave: boolean = false): void {
    this.saveAnCancelStatus = status;
    this.pendingPreviewAfterSave = previewAfterSave;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.invalidTabAndFields?.clear();

    /**
     * Rules tab gate, ahead of everything else that reads `theForm.valid`.
     *
     * The Rules tab's save rules are only partly expressible as Angular validators: legacy's row-change
     * checks (at least one condition, mandatory condition/action values, group conditions with children)
     * are business logic, so a half-authored rule leaves `theForm` valid and the definition used to save
     * with it. And even the validator-backed failures (Rule Name required / duplicate) reached only
     * `processInvalidSave`'s generic "One or more problems found" toast, which never turns the offending
     * row's inline messages on. Delegating to the tab gives Save and Save & close the same treatment the
     * Add-rule / Copy-row paths already have.
     */
    if (!this.validateRulesTab()) {
      return;
    }

    /**
     * Re-run the cross-row field-name check before anything reads `theForm.valid`.
     *
     * The Fields tab flags a duplicate on the row's own `Criteria` control, which is what makes the
     * FormArray — and therefore `theForm` — invalid. But that flag is applied with `setErrors` rather
     * than by a validator, so it is dropped whenever the control is revalidated for any other reason,
     * and a name that was typed but never blurred was never checked at all. Either way the form could
     * read as valid with two identical names in it, and the first thing to object was the server
     * ("… is a duplicate Field Name. Any changes made to the data on this form were not saved.").
     * Recomputing here closes both holes: the invalid path below takes over from this point.
     */
    const duplicateFieldNames = this.fieldsTabComponent?.refreshDuplicateNames() ?? [];

    if (this.theForm?.valid && !this.isLoading) {
      /** Check if no fields have been added to the form */
      const fieldsTab = this.theForm?.get('fieldsTab') as FormArray;
      if (!fieldsTab || fieldsTab.length === 0) {
        // Nothing was saved, so a queued Preview must not open (it would show the server's older copy).
        this.pendingPreviewAfterSave = false;
        this.subSink.sink = this.formDefinitionService
          ?.userResponseModal(validationMessage?.No_Fields_Added_Error, false)
          .subscribe(() => {});
        return;
      }

      /** Build data for save method */
      if (this.isDuplicateName) {
        this.pendingPreviewAfterSave = false;
        return;
      }
      // An elapsed row with no start/end range no longer blocks the save. The requirement is stated on the
      // elapsed customization tabs themselves (`ELAPSED_RANGE_REQUIRED_MESSAGE`), so an incomplete range is
      // an accepted, saveable state: the field simply never calculates.
      //
      // The save is going ahead from here, so an open Customizations panel closes with it: it is an editing
      // surface, not part of the definition, and its `isCustomize` flag is persisted — left set, the reload
      // that follows the save would hydrate the definition with the panel expanded again. Placed after the
      // guards above, all of which abandon the save and so must leave the panel where the user had it.
      this.fieldsTabComponent?.closeOpenConfigPanel?.();
      // AB#1791231: a saved row's panel reopens on its first sub-tab, not the one last used.
      this.fieldsTabComponent?.resetSubTabs?.();
      if (this.formDefinitionService?.enableEditInfo) {
        this.applyChange();
      }
      if (this.functionCode === MidasFunctions.ESD && this.theData?.Draft && !this.draft) {
        this.subSink.sink = this.formDefinitionService
          ?.userResponseModal(validationMessage?.UserField_UncheckDraft, true)
          .subscribe((response) => {
            if (response) {
              this.validateAnyActiveStatusChange();
            }
          });
      } else if (this.isRDE) {
        this.validateMandatoryFields();
      } else {
        this.validateAnyActiveStatusChange();
      }
    } else {
      // Invalid (or a save already in flight): this call saves nothing, so drop any queued Preview —
      // the modal must never render a definition the server has not accepted.
      this.pendingPreviewAfterSave = false;
      if (this.theForm?.get('name')?.invalid) {
        const InputField = this.elementRef?.nativeElement?.querySelector(`#formname input`);
        if (InputField !== null) this.renderer?.selectRootElement(InputField)?.focus();
      } else {
        /**
         * A duplicate field name gets its own message, naming the field, rather than the generic
         * "One or more problems found" — the user has to know *which* name to change, which is the whole
         * point of the legacy alert.
         *
         * `userResponseModal`, not a toast: every validation message in this module is a
         * MessageComponent modal (see `Active_Checkbox_Warning`, `UserField_UncheckDraft`, the RDE
         * mandatory-field list below), and `toastService` here is reserved for load/open failures. Which
         * is also why `processInvalidSave` is asked not to display its own message — it still runs,
         * because it is what marks the Fields tab invalid and moves the user to it, but a validation
         * failure must not raise a toaster alongside the modal.
         */
        if (duplicateFieldNames.length) {
          this.subSink.sink = this.formDefinitionService
            ?.userResponseModal(
              fieldsTabComponentText.getModalOptionsMessage1 +
                duplicateFieldNames.join(', ') +
                fieldsTabComponentText.getModalOptionsMessage2,
              false,
            )
            .subscribe(() => {});
        }
        this.fieldsTabComponent?.markInvalidRowsAsTouched();
        this.processInvalidSave(this.setFormDefinitionForm(), !duplicateFieldNames.length);
        this.formDefinitionService?.triggercustomization();
      }
    }
  }

  /**
   * Runs the Rules tab's own save gate (`RulesTabComponent.validateForSave`), marking the tab invalid and
   * moving the user onto it when a rule blocks the save.
   *
   * @returns `true` when the tab raises no objection — including when it was never instantiated (nothing on
   * it can have been broken) or the screen is read-only.
   */
  private validateRulesTab(): boolean {
    if (!this.rulesTab || this.isInquiryMode) {
      return true;
    }
    if (this.rulesTab.validateForSave() && !this.showRdeOrphanedRuleBlock()) {
      return true;
    }
    this.addInvalidTab('rulesTab');
    // Switch to Rules so the popup's post-dismiss select/scroll/focus lands on a visible grid. The grid's
    // 0px-while-hidden remeasure is not triggered from here: `selectTab` clicks the Alloy tab button, which
    // makes `sympl-tabs` emit `selectedTabWithInfo` -> `tabSelect`, and that handler calls `repaintGrid()`
    // once the panel is actually the visible one. Repainting here as well would measure ahead of that
    // switch and re-cache the same 0px the repaint exists to correct (see `RulesTabComponent.repaintGrid`).
    const rulesTabIndex = this.getTabReferences()?.ByField?.rulesTab;
    if (rulesTabIndex >= 0 && this.activeIndex !== 'Rules') {
      this.activeIndex = 'Rules';
      this.selectTab(rulesTabIndex);
    }
    // The save was abandoned, not completed, so re-enable the Save button (mirrors `processInvalidSave`).
    this.saveClicked = false;
    return false;
  }

  /**
   * This method will validate if all mandatory fields are added in RDE related form
   */
  private validateMandatoryFields() {
    if (this.isRDE) {
      const mandatoryFields = this.rdeService.getRDEFormTypeMandatoryFields(this.functionCode);
      const getMissingMandatoryList = this.formDefinitionService?.isMandatoryFieldsMissing(
        this.theForm?.getRawValue().fieldsTab,
        mandatoryFields
      );
      if (getMissingMandatoryList.length) {
        this.subSink.sink = this.formDefinitionService
          ?.userResponseModal(this.formDefinitionService?.setValidationMessage(getMissingMandatoryList), false)
          .subscribe(() => {});
      } else {
        this.validateAnyActiveStatusChange();
      }
    }
  }
  /**
   * If user check or unchecked any active checkbox
   */
  private validateAnyActiveStatusChange() {
    if (this.formDefinitionService?.fieldActiveStatusChanged) {
      this.subSink.sink = this.formDefinitionService
        ?.userResponseModal(
          this.isMrs ? validationMessage?.Active_Checkbox_Warning_MRS : validationMessage?.Active_Checkbox_Warning,
          false
        )
        .subscribe(() => {
          this.validateFormRename();
        });
    } else {
      this.validateFormRename();
    }
  }
  /**
   * This method used to check whether any change in the form name
   */
  private validateFormRename() {
    this.isSaved = true;
    /**!this.isEditBInfo - Remove this condition if we are not checking user trying to save form while editing a name without apply */
    if (this.formDefinitionService?.validateFormRename(this.theForm?.getRawValue())) {
      this.subSink.sink = this.formDefinitionService
        ?.userResponseModal(this.formDefinitionService?.errorMessage, true)
        .pipe(
          switchMap((response) => {
            if (!response) {
              let ResponseWarning =
                this.formDefinitionService?.formNameRef?.includes('@') &&
                !this.theForm?.getRawValue()?.name?.includes('@')
                  ? validationMessage?.Or_Activated
                  : !this.formDefinitionService?.formNameRef?.includes('@') &&
                    this.theForm?.getRawValue()?.name?.includes('@')
                  ? validationMessage?.Or_Deactivated
                  : '.';

              this.theForm?.get('name').setValue(this.formDefinitionService?.formNameRef);
              this.name = this.formDefinitionService?.formNameRef;
              return this.formDefinitionService?.userResponseModal(
                validationMessage?.Definition_not_Save_Warning + ResponseWarning,
                false
              );
            } else {
              return of(true);
            }
          }),
          tap(() => this.validateGrid())
        )
        .subscribe((response) => {
          if (!response) {
            this.theForm?.get('name').setValue(this.formDefinitionService?.formNameRef);
          }
        });
    } else {
      this.validateGrid();
    }
  }
  /**
   * This method is used to check any empty grid added to the form
   */
  private validateGrid() {
    if (!this.draft) {
      if (this.formDefinitionService?.validateGrid(this.theForm?.getRawValue())) {
        this.subSink.sink = this.formDefinitionService
          ?.userResponseModal(this.formDefinitionService?.errorMessage, false, true)
          .pipe(
            switchMap(() => this.formDefinitionService?.userResponseModal(validationMessage?.RDE_Change_Msg, false))
          )
          .subscribe(() => {});
      } else {
        this.validateComputed();
      }
    } else {
      this.validateComputed();
    }
  }
  /**
   * This method is used to check any computed filed added in the form
   */
  private validateComputed() {
    if (this.formDefinitionService?.validateComputed(this.theForm?.getRawValue())) {
      this.subSink.sink = this.formDefinitionService
        ?.userResponseModal(this.formDefinitionService?.errorMessage, true)
        .subscribe(() => {
          this.validateSubtab();
        });
    } else {
      this.validateSubtab();
    }
  }
  private explorerLookupLimitThree() {
    if (this.formDefinitionService?.validateExplorerLookUp(this.theForm?.getRawValue()?.fieldsTab)) {
      if (this.theForm?.value?.focusDefnType === 'Patient' || this.theForm?.value?.focusDefnType === 'Encounter') {
        this.validateExplorerLookup('Explorer');
      } else if (this.theForm?.value?.focusDefnType === 'Process') {
        this.validateExplorerLookup('Lookup');
      }
    } else {
      this.saveDefinition();
    }
  }

  private validateExplorerLookup(tabType) {
    this.fieldTabService?.getExplorerLookupPopupWarning(
      this.theForm?.get('fieldsTab'),
      this.theForm?.value?.focusDefnType,
      tabType
    );

    // `explorerLookUpStatus` is a BehaviorSubject on a root service, so `subscribe()` replays its current
    // value synchronously. With no warning modal that value is already the decision (`true`); with the modal
    // it is the stale `false` and the decision arrives when the user answers. An `unsubscribe()` from inside
    // the callback ran before the subscription was assigned, so the synchronous case never unsubscribed:
    // every save left the screen subscribed to the root service for the session (retaining the whole
    // component) and re-ran `saveDefinition()` on it whenever another screen emitted `true`.
    // Finish after a decisive value — the synchronous `true`, or whatever comes after the modal — and bound
    // the subscription to this component's lifetime through `subSink`.
    // Declared before `subscribe()` (not `const x = …subscribe()`): the synchronous replay runs the callback
    // before the assignment, and touching a `const` there throws a TDZ ReferenceError.
    let sync = true;
    let finished = false;
    let explorerLookUpStatus: Subscription | undefined;
    explorerLookUpStatus = this.fieldTabService?.explorerLookUpStatus?.subscribe((data) => {
      if (data) {
        this.saveDefinition();
      }
      if (data || !sync) {
        finished = true;
        explorerLookUpStatus?.unsubscribe();
      }
    });
    sync = false;
    if (finished) {
      explorerLookUpStatus?.unsubscribe();
    } else if (explorerLookUpStatus) {
      this.subSink.sink = explorerLookUpStatus;
    }
  }
  /**
   * This method is for saving for-definition after Elaps waring
   */
  private validateElaps() {
    if (
      this.openItemsService.getIndexOfDirty() === this.footerItemIndex &&
      !this.draft &&
      !this.isRDE &&
      this.fieldTabService?.elapsStatus
    ) {
      if (this.fieldTabService.checkElaps(this.theForm?.getRawValue()?.fieldsTab)) {
        let msg = warningMessages.elapsWaringSave;
        this.subSink.sink = this.formDefinitionService?.userResponseModal(msg, true).subscribe((response) => {
          if (response) {
            this.fieldTabService.elapsStatus = false;
            this.theForm.get('ProcessCalcFields').setValue(true);
          }
          if (this.isFD) {
            this.explorerLookupLimitThree();
          } else {
            this.saveDefinition();
          }
        });
      }
    } else {
      if (this.isFD) {
        this.explorerLookupLimitThree();
      } else {
        this.saveDefinition();
      }
    }
  }
  /**
   * This method is for saving for-definition after all SUB-TAB validations
   */
  private validateSubtab() {
    this.formDefinitionService?.triggercustomization();
    if (this.isSaved) {
      // One-shot read of the current value. `selectMultiple` is a BehaviorSubject on a root service, so it
      // emits synchronously inside `subscribe()` — an `unsubscribe()` from within the callback ran before the
      // subscription was assigned and was a no-op, leaving every saved Form Definition screen subscribed to
      // the root service for the rest of the session (its whole `theForm` retained, ~90 MB on a large
      // definition) and re-running `validateElaps()` on dead components on every later emission.
      this.fieldTabService.selectMultiple.pipe(take(1)).subscribe((data) => {
        if (!data) {
          this.validateElaps();
        }
      });
    }
  }
  /**
   * D-12 — reinstates the Rules tab from a restored pill. `rulesTabData` is the tab's `theModel` input, so
   * assigning it is what re-hydrates the FormArray (via the tab's `ngOnChanges`); the selected row is then
   * pushed back so the user returns to the rule they were reading rather than to row 0.
   *
   * The selection is applied a frame later because the tab is created by an `@if (isDataLoaded)` branch —
   * the `@ViewChild` is still undefined at the moment the stored data lands.
   */
  private restoreRulesFromStorage(storedData): void {
    // Every restore path skips `loadData`, the only place `systemFocus` is read from the server (AB#1793203).
    this.systemFocus = !!storedData?.systemFocus;
    // RDE (S3 / L-F13): every restore path passes through here, so the RDE pill state is re-seated too.
    this.rdeRequiredPreloaded = !!storedData?.rdeRequiredPreloaded;
    this.rdeFieldIdByLfn = storedData?.rdeFieldIdByLfn ?? {};
    this.seatRdeRulesState();
    this.rulesTabData = storedData?.Rules ?? [];
    const index = storedData?.selectedRuleIndex ?? -1;
    const mode = storedData?.ruleBuilderMode;
    setTimeout(() => {
      this.rulesTab?.restoreSelection(index, mode);
      this.cdRef.detectChanges();
    }, 0);
  }

  /**
   * The rules to persist, read out of the Rules tab's own FormArray rather than the `rulesTabData` array
   * the GET populated. Reading the load-time array would silently discard every rule edit made in the
   * session — a save that "succeeds" while dropping the user's work (CF-018/CF-027).
   *
   * Falls back to `rulesTabData` only when the tab was never instantiated (the FormArray is then empty and
   * indistinguishable from "the user deleted all the rules", so the loaded set is the safe answer).
   */
  private getRulesPayload(): UserFormDefnRule[] {
    const rulesArray = this.theForm?.get('rulesTab') as FormArray;
    if (!rulesArray) {
      return this.rulesTabData ?? [];
    }
    return this.rulesTabService.toRulesPayload(rulesArray);
  }

  /**
   * This method is for saving for-definition after all validations
   */
  public saveDefinition() {
    // The RDE re-save reminder is a blocking popup shown before the save (legacy `MessageBox`); OK
    // continues the save and the success toast stays the plain one.
    if (this.rdeReminderApplies(this.isNewFormSlot)) {
      this.subSink.sink = this.openMessage(
        'Re-save RDE Definitions',
        `Re-save all RDE Definitions referencing ${this.displayName.trim()} modified here`,
        MessageIcon.info,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }]
      )
        .pipe(take(1))
        .subscribe(() => {
          if (this.messageRef?.content?.value === 'OK') {
            this.performSave();
          }
        });
      return;
    }
    this.performSave();
  }

  private performSave() {
    this.cleanUpSecureCommentBeforeSave();
    this.theForm.addControl('SaveValidation', new FormControl(this.theData?.SaveValidation || ''));
    let saveData: FocusCriteriaDefn;
    try {
      // The fourth argument is legacy's `mbPreview`: this save is a `Save and Preview` when a Preview is
      // queued behind it (`Focus/UserFormDefinition.vb:6979`).
      // The function code is what lets an `MRS` save carry origin `MedicalRecordsQM` / type `Encounter`
      // (engg-task 11.12); every other code builds the payload exactly as before.
      saveData = this.formDefinitionService.saveFocusDefinition(
        this.theData,
        this.theForm,
        this.getRulesPayload(),
        this.pendingPreviewAfterSave,
        this.functionCode
      );
      // Rows sharing a criteria code overwrite each other's HTML / literal data on the server, so give way first.
      this.formDefinitionService.releaseDuplicateCriteriaCodes(saveData, this.isRDE);
      // A blank or repeated option id stops the save here, as legacy `FinalDataCheck` does — it is not repaired.
      this.formDefinitionService.finalDataCheck(saveData);
    } catch (error) {
      // Nothing has been sent; `theData` keeps the last loaded copy.
      this.pendingPreviewAfterSave = false;
      this.reportSaveError(error);
      return;
    }
    this.theData = saveData;
    this.showSpinner();
    if (this.saveAnCancelStatus === true) {
      this.subSink.sink = this.formDefinitionService?.GetSaveddata(this.theData).subscribe(
        (response: FocusCriteriaDefn) => {
          if ((!this.isNewFormSlot && response.OID === this.formOID) || this.isNewFormSlot) {
            this.formDefinitionService.fieldActiveStatusChanged = false;
            // Only a save that actually landed suppresses the Cancel entry - see the note at the end of
            // this method.
            this.AccessLogSaved = true;
            this.saveAndContinueMessage(response);
          } else {
            // Nothing was persisted: a queued Preview would render the server's pre-save copy.
            this.pendingPreviewAfterSave = false;
            this.handleError('Save Failed!', 'Unable to save the form');
          }
          this.hideSpinner();
        },
        (err) => {
          this.pendingPreviewAfterSave = false;
          this.handleError(err, 'Unable to save the form');
          this.hideSpinner();
        }
      );
    } else {
      // Save & Close posts its audit entry HERE, before the save request is issued, rather than
      // from `saveAndContinueMessage` like Save & Continue does. This branch ends in
      // `afterSuccessfulSave` -> `router.navigate()`, which destroys the component synchronously and so
      // fires `ngOnDestroy` -> `subSink.unsubscribe()`; an audit POST started inside the response handler
      // is only a few statements old at that point and the browser cancels it mid-flight. Posting it up
      // front buys it the whole save round-trip as a head start, which is the same remedy the base class
      // documents on `logAccessOnSave` (modulecomponent.ts:1314, AB#1731676/AB#1733989).
      //
      // `logSaveAccess` posts an audit row of this save's OWN (plus the exit that closes it) rather than
      // an exit log closing the page's load-time Access row - see its note. The matrix requires one row
      // per save (`target-repo-standards.md` §3: "Save -> Save -> Save & Close" = Access, Modify, Modify,
      // Modify).
      //
      // This is the only post on this path, for both a new and an existing definition. It used to be
      // followed by a second, hand-built Create post in the response handler carrying the real OID; that
      // was removed because (a) it made a new definition log two rows where the matrix wants one, and
      // (b) it set `EntryLog=false` with `OID` = the DEFINITION's OID, which Cache takes as an `^MPLOG`
      // subscript and uses to rewrite piece 15 of an unrelated audit row. Nothing is lost by dropping it:
      // `AccessLog.OID` is only the associated-log back-pointer and is inert on an entry row
      // (`mmAccessLog.MAC:118-119`), so a Focus Definition row is identified by `FocusName`, not by OID.
      this.logSaveAccess();
      this.subSink.sink = this.formDefinitionService?.setRdeUserFormData(this.theData).subscribe(
        (response: number) => {
          if ((!this.isNewFormSlot && response === this.formOID) || this.isNewFormSlot) {
            this.formDefinitionService.fieldActiveStatusChanged = false;
            this.AccessLogSaved = true;
            this.saveAndContinueMessage(response);
          } else {
            this.pendingPreviewAfterSave = false;
            this.handleError('Save Failed!', 'Unable to save the form');
          }
          this.hideSpinner();
        },
        (err) => {
          this.pendingPreviewAfterSave = false;
          this.handleError(err, 'Unable to save the form');
          this.hideSpinner();
        }
      );
    }
    // `AccessLogSaved` is deliberately NOT set here. It used to be, which meant a save that errored out or
    // failed the OID check still marked the page as "saved" - `closeAccessLog` fires on `!AccessLogSaved`,
    // so the Cancel entry that should record "the user left without persisting anything" was suppressed and
    // the failed attempt left no closing audit row at all. Both success handlers above set it instead, which
    // is the same success-side-only rule `afterAccessLoggedSave` documents (modulecomponent.ts:1337-1349).
  }

  /**
   * Legacy `MidasErrors.ProcessError` for a client-side failure while preparing the save (the `Catch` in
   * `FinalDataCheck`, `Focus/UserFormDefinition.vb:9916`): shows the blocking "An error has occurred" message
   * and writes the error to the server `ErrorLog`. The global `ErrorHandler` shows nothing for a non-HTTP
   * error, so it is handled here and not rethrown.
   *
   * The message opens straight away rather than after the log call, and the log call is deliberately NOT
   * added to `subSink`: a destroy before the response would otherwise cancel the request and the message
   * with it, leaving the user no feedback and no `ErrorLog` entry. It is a single HTTP request that
   * completes on its own, so there is nothing to clean up. The Error Log # is added to the open message
   * when it arrives; a failed log call leaves the message without one.
   *
   * A `FinalDataCheckError` is something the user can fix, so it opens with the field to correct or delete
   * instead of "Contact your Midas system manager". The option id it names is hidden in the editor, and with
   * no auto-repair before the check, that guidance is the user's only way to get the form saved.
   */
  private reportSaveError(error: unknown): void {
    const errorText = error instanceof Error ? error.message : String(error);
    const userAction = error instanceof FinalDataCheckError ? error.userAction : '';
    const buildMessage = (errorLogNo?: number): string => {
      const details = [
        `Function: ${escapeHtml(this.displayName.trim())} (${escapeHtml(this.functionCode ?? '')})`,
        errorLogNo ? `Error Log #: ${errorLogNo}` : '',
        `Error: ${escapeHtml(errorText)}`,
      ]
        .filter(Boolean)
        .join('<br>');
      const lead = userAction ? escapeHtml(userAction) : 'Contact your Midas system manager.';
      return `${lead}<br><br>${details}`;
    };
    this.openMessage(userAction ? 'Unable to save the form.' : 'An error has occurred.', buildMessage(), MessageIcon.error, [
      { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]);
    // Held locally: `messageRef` is reassigned by the next `openMessage`, which must not receive this number.
    const modal = this.messageRef;
    this.formDefinitionService.logSaveError(error, this.functionCode).subscribe({
      next: (errorLogNo) => {
        if (errorLogNo && modal?.content) {
          modal.content.message = buildMessage(errorLogNo);
        }
      },
      error: (logError) => console.error(logError),
    });
  }

  /**
   * Applies a `GetUserFormDefinition` response to the screen.
   *
   * Returns a promise that settles once the Criteria have been written to this pill's IndexedDB
   * store **and** the Fields tab has been revealed — callers that need to read the store back (or
   * drive the tab) must wait on it rather than assume the write landed first.
   */
  private loadData(response): Promise<void> {
    this.deftype =
      this.functionCode === MidasFunctions.FD && !response.Type
        ? response?.Type
        : this.formDefinitionService?.getFormDefinitionType(this.functionCode, response);
    this.theForm.get('focusDefnType').setValue(this.deftype);
    this.type = response.Type;
    this.fieldTabService.formType = this.type;
    this.fieldTabService.workId = response?.WorkID;
    // The condition dictionary is NOT staged here (AB#1767922) — that happens on entering the Rules tab
    // (`stageRulesConditionFields`). A save or reload may hand back a new work-copy, so forget the last
    // staging; `clearSupplementalFields` below also zeroes `condDictWorkId`. A Save & continue made on
    // Rules stays on Rules with no `tabSelect`, so it re-stages straight away (after the clear, below).
    this.stagedCondDictKey = null;
    // The definition's function code (FD / ESD / RDE…) — the Rules-tab condition field lookup passes it as
    // `FunctionCode` so the server returns the type-appropriate `FocusDefnConditions` field list (legacy).
    this.fieldTabService.functionCode = this.functionCode;

    // Supplemental Rules-tab field domains (legacy `UserFormDefnCondDBFieldsGet` / `UserFormDefnActionAppVarsGet`).
    // Clear first so a previously-opened definition's fields never leak, then (re)fetch: the `^MIDIC(2044)`
    // Database Appvar condition fields (e.g. `ENCOUNTER:Accommodation Type`) and the Rule-Action app-vars.
    // Without these a condition on a Database Appvar field could be authored (the picker is a live server
    // lookup) but rendered — and round-tripped — blank on reopen/after save, since its name/value can only be
    // resolved against this domain. Re-fetching here (loadData runs on initial open AND after Save & continue)
    // is what keeps such a condition's field name and value on screen through a save.
    this.rulesTabService.clearSupplementalFields();
    // Medical Records Definition has no Rules tab (U7), so neither Rules-tab domain is fetched for it —
    // both endpoints serve only that tab, and neither is in the `MRS` permission set (engg-task 11.12).
    if (!this.isMrs) {
      this.subSink.sink = this.formDefinitionService.getUserFormDefnCondDBFields(response).subscribe(
        (dbFields) => this.rulesTabService.setCondComparisonFields(dbFields),
        () => {
          /* No comparison fields degrades to the criteria-only picker; do not block loading the definition. */
        }
      );
    }
    // R-1 (Task 11.11, legacy L-R1 `:11740-11767`): the Focus app vars are never loaded for RDE.
    // `clearSupplementalFields` above already emptied them. FD / ESD are unchanged.
    if (!this.isRDE && !this.isMrs) {
      this.subSink.sink = this.formDefinitionService.getUserFormDefnActionAppVars(response).subscribe(
        (appVars) => this.rulesTabService.setActionAppVarFields(appVars),
        () => {
          /* No action app-vars degrades to the criteria-only action picker; do not block loading. */
        }
      );
    }
    this.seatRdeRulesState();
    // Save & continue made on Rules: the picker needs the dictionary again now, not on the next tab switch.
    this.stageCondDictIfOnRules();

    this.rulesTabData = response?.Rules;
    // System-owned definitions are read-only wholesale; the Rules tab needs the flag to lock every rule
    // (D-3(a)). It is not carried on `theData`, which `buildTheData` deliberately trims.
    this.systemFocus = !!response?.SystemFocus;
    this.theForm?.get('OID')?.setValue(response?.OID);
    this.theForm.get('name')?.setValue(response?.Name);
    this.NotDuplicateFormName = response?.Name;
    this.name = response?.Name;
    // The pill is created in `initializePageTracking`, before this fetch, so its second line can
    // only be filled once the definition has actually arrived.
    this.syncPillDescription();
    this.fieldsTabData = response?.Criteria;
    this.theData = this.buildTheData(response);
    this.qualifyingCriteria = response?.QualifyingCriteria?.trimEnd();
    this.rdesaveOptionsData = {
      RDESaveLinkUrl: response?.RDESaveLinkUrl,
      RDESaveLinkLabel: response?.RDESaveLinkLabel,
      RDESaveButtonDisplay: response?.RDESaveButtonDisplay,
      RDESaveText: response?.RDESaveText?.trimEnd(),
      RDESaveLinkPtName: response?.RDESaveLinkPtName,
    };
    /**Form Tab Related Data */
    this.formsTabData = {
      FocusRestriction: response.FocusRestriction,
      // 3.6: the saved width on reopen; the legacy default 120 only when none was saved.
      PromptColumnWidth:
        response?.PromptColumnWidth === null ||
        response?.PromptColumnWidth === undefined ||
        String(response?.PromptColumnWidth).trim() === ''
          ? 120
          : response.PromptColumnWidth,
      AllowLoadFromLastEntry: response.AllowLoadFromLastEntry,
    };
    this.displayDeactivatedItems = response?.DisplayDeactivatedItems;
    this.theForm.get('displayDeactivatedItems').setValue(this.displayDeactivatedItems);
    this.draft = response.Draft;
    this.theForm.get('draft').setValue(response.Draft);
    this.authentication = response.AuthenticationRequired;
    this.theForm.get('authentication').setValue(response.AuthenticationRequired);
    if (this.isMrs) {
      // The Form tab is not rendered for MRS (U7), so nothing else would seat its group: hydrate it from
      // the response, so a save sends back what the definition already stores rather than the defaults.
      this.theForm.get('formTab')?.patchValue(this.formsTabData ?? {}, { emitEvent: false });
      this.enforceMrsDefinitionFlags();
    }
    /*
     * `preview` ("Display rules in preview") is deliberately NOT read back from the response.
     *
     * Legacy's equivalent is `chkBlockRules` on the definition window — a transient per-session view
     * option that `^MIDFD` never stores, so `GetUserFormDefinition` has no value to return and
     * `response.Preview` is always undefined. Writing it here reset the user's toggle to `false` on
     * every Save & continue. The toggle's own state survives through the sessionStorage round-trip
     * (`getDataToStore` / `getStoredData`), same as the other unpersisted screen state.
     */
    const persisted = this.saveAnCancelStatus
      ? this.indexDbService.updateStore(this.storeName, { Criteria: response.Criteria })
      : this.indexDbService.addDataIntoStore(this.storeName, response);
    if (this.isEdit) {
      this.assignFields(false);
    }
    if (this.route?.snapshot?.paramMap?.get('FunctionCode') === MidasFunctions.ESD && !this.draft) {
      this.theForm?.get('draft')?.disable();
    }
    this.setBreadCrumbValues();
    // The Fields tab sits behind `@if (isDataLoaded)` and loads itself in `ngOnInit`, so flipping
    // this flag *is* the read — which is why it waits for the write above to commit. The tab used
    // to be told to load a second time from here as well; that push is gone, because rendering the
    // tab already triggers exactly one load, on this and on every other path that reveals it.
    return persisted
      .catch(() => undefined) // a cache-write failure still has to reveal the tab (empty) and drop the spinner
      .then(() => this.revealLoadedForm());
  }

  /**
   * Flips the render gate the Fields tab sits behind, once the cache write has committed.
   *
   * Guarded on the view still being alive: the write is asynchronous, so the pill can be closed
   * while it is in flight, and this callback would then touch a change detector belonging to a
   * destroyed view.
   */
  private revealLoadedForm(): void {
    if ((this.cdRef as ViewRef).destroyed) {
      return;
    }
    this.isDataLoaded = true;
    this.cdRef.detectChanges();
  }


  /*
   * * Save and continue/Close Logic
   */
  private saveAndContinueMessage(response) {
    // A successful save re-stages this session's lookup dictionaries on the server (same request body,
    // new contents), so cached user-field dropdown options from before the save would be stale.
    DictionaryService.clearLookupCache();
    const listingFileNumber = this.listingStandardFileNumber();
    // `theData.OID` is refreshed first since a first-time save's `theData` still carries the pre-save
    // (0/undefined) OID and accessLogAdd's EncounterOID/GenericID fallbacks (modulecomponent.ts:1220
    // `theData?.EncounterOID || theData?.OID`) read straight off it.
    if (this.theData) {
      this.theData.OID = this.saveAnCancelStatus ? response?.OID : Number(response);
    }
    if (this.saveAnCancelStatus) {
      // Save & Continue only. One audit row per save, appended rather than closing the loop on the
      // page's load-time Access row - see `logSaveAccess` and the note on the same call in
      // `saveDefinition`. This branch keeps the component alive, so unlike
      // Save & Close there is no navigation for the POST to race and it is posted here, after the save
      // is known to have succeeded.
      //
      // Read before `rewriteURL` (below) promotes the pill off its negative slot, so a first save logs
      // Create and every later save on the same pill logs Modify - the matrix's "New + Update episode:
      // Save -> Save & Close = Create and Modify".
      //
      // Replaces a hand-built post that set `EntryLog=false` with `OID` = the definition's OID. That
      // reached Cache as an `^MPLOG` subscript and rewrote piece 15 of an unrelated audit row
      // (`src/mac/mmAccessLog.MAC:139-140`).
      this.logSaveAccess();
      // AB#1795551: re-baseline the rename check on the name that was just saved — the form control,
      // not `this.name`. Activate/Deactivate (`toggleActivation`) flips the `@` on the control only and
      // `this.name` is not refreshed until `loadData` below, so seeding from it left `formNameRef` on the
      // pre-save name and the next Save & close raised the Form Rename Caution a second time.
      const savedName = this.theForm?.getRawValue()?.name ?? this.name;
      this.formDefinitionService.formNameRef = savedName;
      this.NotDuplicateFormName = savedName;
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      // Hold `saveDefinition`'s overlay open across the reload below instead of letting it drop the
      // moment the response lands: the re-read is part of the same save as far as the user is concerned,
      // and dropping it early is what made Save & continue flash a second loader too. `getFieldsData`
      // always reports back, so the cycle always closes (`onFieldsLoaded`).
      this.awaitingFieldsLoad = true;
      // The tab is already rendered on this path, so revealing it re-loads nothing — this is the
      // save's only read of the store, and it has to follow `loadData`'s write.
      this.loadData(response).then(() => {
        this.fieldsTabComponent?.getFieldsData(true);
        /*
         * A Preview queued by `onPreview()` opens here and nowhere else — after the save committed AND
         * after `loadData` settled, so the modal reads the reloaded definition. `rewriteURL` below runs
         * synchronously before this callback, so `serverFormOID` is already the real, server-assigned
         * OID even for a definition that was a negative pill slot a moment ago (`CF-024`).
         *
         * `revealPreview` re-reads the component's own state rather than receiving anything from
         * `response`/`theData`: the modal must not hold a reference into the response object that the
         * next save replaces (B-14). It also covers the case where the preview is *already* open — a
         * second Preview click after further edits saves first and then re-points the open modal, so
         * the refresh can never show the server's pre-edit copy.
         */
        if (this.pendingPreviewAfterSave) {
          this.pendingPreviewAfterSave = false;
          this.revealPreview();
        }
      });
      if (this.isNewFormSlot) {
        // Frees the negative slot too: rewriteURL overwrites whatever sat in the FormOID position.
        this.rewriteURL(response.OID);
      }
      this.toastService.successToast();

      // Notify listing component that definition has been updated
      this.formDefinitionService.notifyDefinitionUpdated({
        oid: response.OID,
        name: response.Name || this.name,
        draft: response.Draft,
        type: response.Type,
        ...(listingFileNumber !== undefined ? { standardFileNumber: listingFileNumber } : {}),
      });
    } else {
      this.formDefinitionService.formNameRef = '';

      // Notify listing component that definition has been updated.
      //
      // `response` IS the saved OID in this branch — it is fed by `setRdeUserFormData`
      // (`Observable<number>`), not by `GetSaveddata`, so there is no `.OID` to read. Publishing
      // `this.formOID` instead would leak the synthetic negative pill slot for a new definition
      // (`isNewFormSlot`), which is a client-side discriminator and never a server OID. For an
      // existing definition the two are identical — `saveDefinition` has already proved
      // `response === this.formOID` before calling here.
      this.formDefinitionService.notifyDefinitionUpdated({
        oid: Number(response),
        name: this.name,
        draft: this.draft,
        type: this.type,
        ...(listingFileNumber !== undefined ? { standardFileNumber: listingFileNumber } : {}),
      });

      // Save & close: `afterSuccessfulSave` releases the definition's lock and navigates away, so the
      // preview has to come down first — a modal lives outside this component's view and would
      // otherwise hang over wherever the user lands (`CF-005`).
      this.closePreviewModal();
      // `noAccessLog: true` - the Modify entry for this save was already posted in `saveDefinition`,
      // before the save request went out. Letting the base class call `accessLogAdd` here as well would
      // fire a *second* POST on the line immediately preceding its own `router.navigate()`, which
      // `ngOnDestroy` -> `subSink.unsubscribe()` then cancels as the component is torn down
      // (AB#1731676/AB#1733989) - that is the "accesslog call getting cancelled on Save & close" symptom.
      // `documentGenerateSelected: null` (fourth argument) is what releases the success toaster:
      // `afterSuccessfulSave` gates it on `documentGenerateSelected === null` (modulecomponent.ts:1960),
      // so leaving the argument off left it `undefined` and Save & close completed silently. This module
      // has no document-generation step to defer the toast to, so `null` — "nothing was generated,
      // announce the save" — is the correct value, matching every other module's call.
      this.afterSuccessfulSave(true, false, false, null);
    }
  }

  onFormNameChange() {
    this.isDuplicateName = false;
    this.DuplicateErrorMessage = '';
    this.isExistingFormName = true;
    if (this.theForm?.value?.name?.includes('@')) {
      this.maxcount = 36;
    } else {
      this.maxcount = 35;
    }
  }

  ValidateFormName(event?) {
    this.theForm?.get('name')?.setValue(this.theForm?.get('name')?.value?.toUpperCase());
    if (this.theForm?.value?.name !== '' && this.NotDuplicateFormName !== this.theForm.value?.name) {
      this.subSink.sink = this.formDefinitionService
        ?.isRdeFormExist(this.theForm?.value?.name)
        .subscribe((response) => {
          if (response?.IsDuplicate && this.isExistingFormName) {
            this.isDuplicateName = true;
            this.enableEditBInfo();
            const InputField = this.elementRef?.nativeElement?.querySelector(`#formname input`);
            if (InputField !== null) this.renderer?.selectRootElement(InputField)?.focus();
            this.DuplicateErrorMessage = FormDefinitionService.duplicateNameMessage(this.theForm?.value?.name, response);
          } else {
            this.isDuplicateName = false;
            // The message is per-response (owner origin, system flag), so a stale one must not outlive its verdict.
            this.DuplicateErrorMessage = '';
            if (event?.relatedTarget?.innerText) this.updateParentEvent(event?.relatedTarget?.innerText);
          }
        });
    }
  }

  /**
   * This method will triger the user clicked nethod after name validation
   * @param identifier clicked buttun name/label
   */
  private updateParentEvent(identifier): void {
    if (identifier === 'Save & close') {
      this.saveForm(false);
    } else if (identifier === 'Save') {
      this.saveForm(true);
    } else if (identifier === 'Apply') {
      this.applyChange();
    }
  }
  /** get form value from backend  */
  public getFormValue(FormOID): void {
    // One overlay for the whole load: raised here, dropped by `onFieldsLoaded` once the Fields tab has
    // hydrated off the store `loadData` writes. Nothing in between may end it — that is the double
    // loader this replaced, where `assignFields`' hide cut this cycle short and the tab started a second.
    this.awaitingFieldsLoad = true;
    this.showSpinner();

    this.subSink.sink = this.formDefinitionService.getRdeUserFormData(FormOID).subscribe(
      (response: FocusCriteriaDefn) => {
        if (!response) {
          // Nothing to reveal the tab with, so nothing will ever report back — release the overlay here.
          // Everything below reads `response`, so there is nothing further to do on this path either.
          this.onFieldsLoaded();
          return;
        }
        // R-7: opening a definition starts with clean Rules state. Only here, not inside `loadData`,
        // because `loadData` also runs after Save & continue, which must keep the selected rule.
        this.rulesTabService.resetState();
        this.loadData(response);
        this.NotDuplicateFormName = response.Name;
        this.formDefinitionService.fieldActiveStatusChanged = false;
        this.formDefinitionService.formNameRef = response.Name;
      },
      (err) => {
        this.awaitingFieldsLoad = false;
        this.hideSpinner();
        this.handleError(err, 'Something went wrong, please try after sometime.');
      }
    );
  }

  private setFormFromSession() {
    if (this.isEdit) {
      // `true` = "this data came from storage", which is what suppresses the Access entry log in
      // `onAssignedField`. This method is only ever reached from `assignFormValue` when stored data
      // EXISTS, i.e. it is by definition the pill-restore path - so `false` here posted a fresh Access
      // row on every switch back onto the pill. Those rows were also orphaned: `Access` sets
      // `EntryLog=true` so Cache wrote a new entry row, while `accessLogAdd`'s `if (!this.AccessLogID)`
      // guard (modulecomponent.ts:1304) discarded its id because `AccessLogID` was already restored from
      // storage (:2062) - nothing would ever close them. The base class and this component's other
      // restore path both pass the truthy value (modulecomponent.ts:2020, `getDataFromStorage` below).
      this.assignFields(true);
    }
    this.subSink.sink = of({})
      .pipe(
        delay(10) // Adjust the delay time as needed (in milliseconds)
      )
      .subscribe(() => {
        this.hideSpinner();
      });
    this.cdRef.detectChanges();
  }

  public applyChange(): void {
    if (this.theForm?.get('fieldsTab').status === 'VALID') {
      this.fieldsTabData = this.theForm?.getRawValue()?.fieldsTab;
    }

    // Optional: a brand-new definition applies its name from the modal before the Fields tab has
    // rendered anything, so the view child is not guaranteed to exist at this point.
    this.fieldsTabComponent?.updateApply();
    this.name = this.theForm?.getRawValue()?.name;
    this.openService.userSelectedValue = this.theForm?.getRawValue()?.name;
    this.openItemsService.setItemFormName(this.footerItemIndex, this.theForm?.getRawValue()?.name);
    // `formName` is not what the pill renders — the second line reads `description`. A rename
    // through Study details lands here, so the pill is re-labelled from the same place.
    this.syncPillDescription();
    /**Reset edit status when user click Apply Button */
    this.fieldsTabData?.forEach((data) => {
      data.Edited = false;
    });
    this.setHeaderSectionConfig();
    this.formDefinitionService.enableEditInfo = false; // when user enable edit info section and to use in child component
    /**Bellow properties are used for new form  */
    if (this.isNewFormSlot) this.openItemsService.newPageStatus = false;

    // Seed the Rules-tab condition-field picker for a brand-new Focus Definition — only now that the user
    // has entered a focus name and picked a focus type and clicked Apply (see `initNewFocusDefnCondDict`).
    const rdeOrigin = this.rdeOriginForCode(this.functionCode);
    if (
      !this.newFocusDefnCondDictSeeded &&
      this.isNewFormSlot &&
      (this.functionCode === MidasFunctions.FD || rdeOrigin !== undefined) &&
      this.theForm?.getRawValue()?.name &&
      this.theForm?.getRawValue()?.focusDefnType
    ) {
      this.newFocusDefnCondDictSeeded = true;
      this.initNewFocusDefnCondDict(rdeOrigin ?? FocusDefnCriteriaOrigin.Focus);
    } else if (
      !this.newFocusDefnCondDictSeeded &&
      this.isNewFormSlot &&
      this.isMrs &&
      this.theForm?.getRawValue()?.name
    ) {
      this.newFocusDefnCondDictSeeded = true;
      this.initNewMrsDefinition();
    }

    this.setBreadCrumbValues();
    this.ValidateFormName();
  }
  /**
   * Opens `Study details`.
   *
   * Kept under its original name because it is what every "the header needs editing" path already
   * calls — the header tools bar, and `ValidateFormName` when the server refuses a duplicate name.
   * It no longer flips `formDefinitionService.enableEditInfo`: there is no inline panel left to
   * reveal, and the flag is still read by the tabs' height classes, which must not shrink.
   */
  public enableEditBInfo(): void {
    this.getDataToStore();
    this.openStudyDetails();
  }

  /** The tools-bar label. Only Focus Definition is a *study*; the same shell also serves RDE/ESD. */
  public get detailsToolLabel(): string {
    return this.isFD ? 'Focus study details' : this.isRDE ? 'RDE details' : 'Details';
  }

  /**
   * RDE previews in the FD preview modal (Q7, D-14), so neither shows the inline side-preview panel, its
   * tab-device toggle, or the split-width tab panel. Kept apart from `isFD`, which also drives the
   * Qualifying Criteria tab, `[formDesignerType]` and the preview-header fields. ESD keeps the panel.
   */
  public get usesPreviewModal(): boolean {
    return this.isFD || this.isRDE;
  }

  /**
   * A definition is deactivated when its stored name carries a trailing `@` — the legacy Active
   * flag, encoded in the name rather than as a boolean. The listing reads the same marker
   * (`focus-study-definition-list.component.ts` → `isDeactivated`).
   *
   * Reads the `name` control directly, never `theForm.getRawValue()` (AB#1797485): this getter backs
   * `activationLabel` / `activationIcon`, which the template evaluates on every change-detection pass,
   * and `getRawValue()` copies the whole form — every Fields and Rules row — just to read one string.
   * `control.value` is the same value `getRawValue()` reports for it, enabled or disabled.
   */
  public get isDeactivated(): boolean {
    return !!this.nameControlValue?.includes('@');
  }

  /** The display name, `@` stripped — what the user is allowed to see and edit. */
  public get displayName(): string {
    return (this.nameControlValue ?? '').replaceAll('@', '');
  }

  /** The live `name` control value, narrowed here rather than returned as `any`. See `isDeactivated`. */
  private get nameControlValue(): string | undefined {
    return this.theForm?.get('name')?.value as string | undefined;
  }

  /**
   * Second line of the pill: which definition this is — `<name> - <type>`.
   *
   * The pill follows the app-wide two-line standard — line 1 is the screen (`Focus Definition`,
   * from `getDefinitionName`), line 2 is the record. The name is the **stored** name, trailing `@`
   * deactivation marker included — the same text the page header shows (AB#1796516). The type is
   * appended into the same string rather than into the pill's `descriptionType` slot, which renders
   * bold blue (`footer.component.scss` `.descType`) and is the encounter-type emphasis.
   *
   * The pill follows the page title live (PO-directed, AB#1796516): load, Activate/Deactivate and a
   * rename through Study details all re-sync it, without waiting for Save.
   *
   * `updateMyFooter` is deliberately not used — it guards `if (parameters.description)`
   * (`opencomponent.ts:172`), so it can never blank the line again once a name has been set.
   */
  private syncPillDescription(): void {
    // Medical Records Definition: line 2 is `<name>` alone (round 4) — every MRS definition is `Encounter`,
    // which the screen never shows, so appending it would only echo a type the user cannot change.
    const type = this.isMrs ? '' : ((this.theForm?.getRawValue()?.focusDefnType as string) || this.deftype || '').trim();
    const pillName = ((this.theForm?.getRawValue()?.name as string | undefined) ?? '').trim();
    const description = [pillName, type].filter(Boolean).join(' - ');
    this.openItemsService?.setItemDescription(this.footerItemIndex, description);
  }

  /**
   * The `Status options` entry in the `Settings` popover. The design says `Activate study`; the same
   * shell also serves RDE and User Field definitions, where there is no study to speak of.
   */
  public get activationLabel(): string {
    // User Fields: the one-way Draft -> Active action (U-3). There is no Deactivate for UF (legacy
    // hides `btnAddActDeact`, `UserFormDefinition.vb:9112`).
    if (this.isEsd) {
      return 'Activate';
    }
    const verb = this.isDeactivated ? 'Activate' : 'Deactivate';
    return this.isFD ? `${verb} study` : verb;
  }

  /**
   * Icon for the `Status options` activation entry — the same pairing as the listing's row menu
   * (`focus-study-definition-list.component.ts`): `si-power-off` for Deactivate, `si-power` for
   * Activate (AB#1796516). Keyed off the same conditions as `activationLabel` so the two never disagree.
   */
  public get activationIcon(): string {
    return this.isEsd || this.isDeactivated ? 'si-power' : 'si-power-off';
  }

  /**
   * Focus: Activate/Deactivate an existing definition. ESD: the one-way `Activate` while Draft (new or
   * after a delete) — `draft` is the live control value, so the entry disappears the moment it is
   * clicked and reappears if the user cancels without saving.
   */
  public get canToggleActivation(): boolean {
    return this.isEsd ? !!this.draft : !this.isNewFormSlot;
  }

  /** Same gate the header quick menu used: an existing definition that has at least one field. */
  public get canDelete(): boolean {
    return !this.isNewFormSlot && this.fieldsTabData?.length > 0;
  }

  /**
   * The User Fields listing row key to flag stale after a save/delete (`undefined` for FD/RDE).
   *
   * A definition created on an undefined screen is still OID 0 on its listing row, so the OID alone
   * cannot find it. While the pill sits on its slot the slot *is* `-StandardFileNumber` (the row's full
   * number — `theData` only holds the two-digit seed); once saved, `theData` carries the server's.
   * Read it before `rewriteURL` moves the pill off the slot.
   */
  private listingStandardFileNumber(): number | string | undefined {
    if (!this.isEsd) {
      return undefined;
    }
    return this.formOID < 0 ? Math.abs(this.formOID) : this.theData?.StandardFileNumber;
  }

  /** True when the saved User Fields definition is one an RDE definition can reference (U-10). */
  private isRdeLinkedDefinition(): boolean {
    return RDE_LINKED_UF_DEFINITIONS.includes(this.displayName.trim().toUpperCase());
  }

  /**
   * The RDE re-save reminder rides only on a save of an **existing** RDE-linked UF definition — legacy's
   * `If Not mbAddNew` (`UserFormDefinition.vb:6997`): a first save has nothing an RDE definition could
   * reference yet.
   */
  private rdeReminderApplies(wasNewForm: boolean): boolean {
    return this.isEsd && !wasNewForm && this.isRdeLinkedDefinition();
  }


  /**
   * User Fields: Cancel / Save & Close / pill X return to the `ESD|` listing pill (U-7), opening it again
   * if the user closed it — the listing registers its own pill on load. Every other definition keeps the
   * base behaviour (the traversal or last-accessed pill).
   */
  public override getReturnRoute(): string {
    if (this.functionCode !== MidasFunctions.ESD) {
      return super.getReturnRoute();
    }
    const listing = this.openItemsService?.getItemByProp('componentKey', MidasFunctions.ESD + '|');
    return (listing?.route as string) || '/formdefinition/' + MidasFunctions.ESD;
  }

  /**
   * Opens the name/type modal. Save commits through `applyChange()` — the same handler the old
   * `Apply` button used — so nothing about how a definition is persisted changes here.
   */
  public openStudyDetails(): void {
    if (this.isInquiryMode || this.studyDetailsRef?.content) {
      return;
    }
    const isNew = this.isNewFormSlot && !!this.openItemsService?.newPageStatus;
    // The type list is lazy in this screen; the dropdown needs it populated before it is shown.
    this.getFocusDefinitionType();
    const modalOptions = Utilities.getModalOptions<StudyDetailsModalComponent>(
      {
        studyName: this.displayName,
        studyType: this.theForm?.getRawValue()?.focusDefnType || this.deftype || '',
        isNewDefinition: isNew,
        isFocusDefinition: this.isFD,
        isRDE: this.isRDE,
        isRDEListing: isNew && this.isRdeListingCreate,
        // `fdList` is declared `Array<[]>` but holds `{ FocusDefnType, type }` (see
        // `getFocusDefinitionType`), so the cast goes through `unknown`.
        typeOptions:
          isNew && this.isRdeListingCreate
            ? this.grantedRdeTypeOptions()
            : ((this.fdList ?? []) as unknown as Array<{ type: string }>),
        nameMaxLength: this.isEsd ? 41 : 35,
        // Medical Records Definition (D-14): name only — every MRS definition is Encounter — with its own
        // title (AB#1788195). The duplicate-name wording follows the existing definition's origin like every
        // other code (AB#1794480). Absent for every other code, which keeps the modal as before.
        ...(this.isMrs
          ? {
              showType: false,
              headerTitle: 'Medical Record Definition details',
            }
          : {}),
      },
      'study-details-modal modal-dialog-centered'
    );
    // This is an edit form with a required, validated name, so it is always dismissed deliberately
    // — through `Cancel` or the `X`. A stray backdrop click used to throw the edit away silently
    // (and, for a new definition, leave a pill that had never been named).
    modalOptions.ignoreBackdropClick = true;
    this.studyDetailsRef = this.modalService.show(StudyDetailsModalComponent, modalOptions);
    const content = this.studyDetailsRef?.content as StudyDetailsModalComponent;
    this.subSink.sink = content?.confirmed?.subscribe((result: StudyDetailsResult) =>
      this.onStudyDetailsSaved(result)
    );
    this.subSink.sink = content?.cancelled?.subscribe(() => this.onStudyDetailsCancelled(isNew));
    // Escape (and any other dismissal ngx-bootstrap performs itself) hides the modal without going
    // through the component's `cancel()`, so neither output fires. Without this the ref would stay
    // set with a live `content` and the guard above would refuse every later open — the tools-bar
    // entry looked dead once the modal had been dismissed rather than cancelled.
    this.subSink.sink = this.studyDetailsRef?.onHidden?.subscribe(() => {
      if (!this.studyDetailsRef) {
        return; // Save/Cancel already handled it; they clear the ref before the hide animation ends.
      }
      this.onStudyDetailsCancelled(isNew);
    });
  }

  /**
   * Save: write the name and type back, then run the existing `applyChange()`.
   *
   * The `@` deactivation marker is re-applied here because the modal deliberately never showed it —
   * dropping it would silently reactivate a deactivated definition on a rename.
   */
  private onStudyDetailsSaved(result: StudyDetailsResult): void {
    this.studyDetailsRef = null;
    const wasDeactivated = this.isDeactivated;
    this.maxcount = wasDeactivated ? 36 : 35;
    this.theForm?.patchValue({
      name: wasDeactivated ? `${result?.name}@` : result?.name,
      ...(result?.type ? { focusDefnType: result.type } : {}),
    });
    if (result?.type) {
      this.fieldTabService.formType = result.type;
    }
    const rdeCode = this.isRdeListingCreate && result?.type ? RDEEntryCodeByType[result.type] : undefined;
    if (rdeCode) {
      this.applyRdeEntryCode(rdeCode);
    }
    this.theForm?.get('name')?.markAsDirty();
    // AB#1796732: flag the pill here, as `activateUserFields` does — `ngDoCheck` sets it too late for
    // the footer to draw the unsaved-changes icon on the first rename.
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
    this.isExistingFormName = true;
    this.applyChange();
    this.logNewDefinitionAccess();
    this.cdRef.detectChanges();
  }

  /**
   * The **Access** row for a brand-new definition.
   *
   * An existing definition logs Access when its data lands (`onAssignedField`, reached from
   * `assignFields(false)`), but a new one loads nothing — so the page opened with no Access row at all
   * and its first audit entry was the `Create` the first save posts. Directed (2026-09-28): a
   * successful `Apply` of the name and type is the moment the definition page is genuinely open, so it
   * posts the same row an existing record's load posts — same call, same shape, nothing new invented.
   *
   * Guarded on `!AccessLogID`, which is what makes it once-only in both directions: an existing
   * definition already holds the id from its load-time row, and a later rename through `Study details`
   * re-enters here with the id set. `isNewFormSlot` is checked as well so a rename can never post one
   * even if that load-time POST failed. `accessLogAdd` stores the returned id
   * (`modulecomponent.ts:1304`), so this becomes the page's entry log — the row a Cancel exit or
   * `closeAccessLog` closes, exactly as for an existing record.
   *
   * `theData` goes in with the live name spliced over it: it was seeded before the modal opened, when
   * the name was still empty (`:1890-1893`), and `accessLogAdd` takes `FocusName` from `theData.Name`
   * (`modulecomponent.ts:1229`) — without this the row would name no definition. A copy rather than a
   * mutation, because the save path rebuilds `theData` from the form itself (`:934`).
   */
  private logNewDefinitionAccess(): void {
    if (this.AccessLogID || this.accessLogRequested || !this.isNewFormSlot) {
      return;
    }
    this.accessLogRequested = true;
    this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, {
      ...this.theData,
      Name: this.name,
    });
  }

  /** Cancel: a definition that was never named has no page to go back to, so the pill closes. */
  private onStudyDetailsCancelled(wasNew: boolean): void {
    this.studyDetailsRef = null;
    if (wasNew) {
      // The flag is app-wide; left `true` it would mark the next definition pill mounted as unnamed.
      this.openItemsService.newPageStatus = false;
      this.openItemsService?.closePill(this.footerItemIndex);
      return;
    }
    this.cdRef.detectChanges();
  }

  /** Loads Help documentation. Empty key, matching the Focus Study Definition listing. */
  public loadHelpDocument(): void {
    // 3.9 (Q9): RDE opens its type's topic (resolved from `CareMgmt.h` by `HelpController.GetTopicMapID`).
    // Employee Health has no topic; FD / ESD keep ''.
    const rdeOrigin = this.isRDE ? this.rdeOriginForCode(this.functionCode) : undefined;
    this.helpService?.loadHelpDocument(rdeOrigin ? RDE_HELP_TOPIC[rdeOrigin] ?? '' : '');
  }

  /**
   * `Preview` in the tools bar: renders the definition as the end user will see it.
   *
   * Legacy (`Focus/UserFormDefinition.vb` → `ExtScreenDefnPreview`) saves the definition first and
   * then opens its preview window against the **server's** copy — the preview is a `UserForm_Get` on
   * `FocusOID`, not a render of the in-memory designer state. So:
   *
   * - clean (or already-saved) definition → open immediately;
   * - dirty **and valid** → save, and open only once the save *and its reload* have settled
   *   (`saveAndContinueMessage`), because the modal needs the post-save OID and field list;
   * - dirty **with validation errors** → `saveForm` surfaces the errors and the modal never opens.
   *   Opening it anyway would preview a definition the server never accepted.
   *
   * A new, never-saved definition therefore previews only after its first successful save, which is
   * also legacy's behaviour (its preview needs a `FocusOID`; `CF-024` — never act on a non-positive OID).
   */
  public onPreview(): void {
    // Gate 1, ahead of every arm below: an open Customizations panel holding unresolved errors has not
    // committed its row to the FormArray, so previewing would render the definition without it — and on
    // the clean arm nothing else would ever ask (`CF-021`). The tab reveals the panel's own errors; this
    // adds the error toast, because the Preview click itself gets no other explanation. Deferred a tick so
    // the revealed errors have rendered before they are counted for the toast's wording.
    if (this.fieldsTabComponent?.hasBlockingOpenPanel?.()) {
      setTimeout(() => showProblemsFoundToast(this.toastService, countInlineErrors(this.elementRef.nativeElement)));
      return;
    }
    // Read-only definition: nothing to save, so open straight away. The preview body and its trial
    // `Save` stay enabled - neither persists anything.
    if (this.isInquiryMode) {
      this.revealPreview();
      return;
    }
    // `saveForm` is the single gate for everything that needs one: it revalidates (including cross-row
    // duplicate field names) and takes over entirely on failure. The flag is consumed only on the
    // success path, and cleared on every early exit and error arm, so a failed save can never open a
    // stale preview. `true` = Save & continue: the designer must stay open behind the preview.
    //
    // Legacy saves first only when there is something to save (`btnPreview_Click`:
    // `If Not Me.IsReadOnly AndAlso btnSave.Enabled Then If FormDataSave() ...`); a clean definition
    // previews as stored, even one an Angular-only rule now flags (Bug 1765555: definition 11014's
    // CATEGORICAL rows without a source field). So `theForm.invalid` is not a reason to save. Unsaved
    // rows are: `addRow()` deliberately does not dirty the form, so an added-but-unnamed row is caught by
    // `hasUnsavedRows()` instead and still goes through the save gate.
    //
    // The pill's `isDirty` is asked as well because `theForm.dirty` does not survive a pill switch: the
    // restore path (`setFormFromSession` / `getDataFromStorage`) rebuilds the form with `setValue`, which
    // leaves it pristine, and this component's `ngAfterViewInit` never reaches the base `setFormStatus`
    // that would re-mark it. The pill flag is what draws the footer's unsaved-changes icon and is
    // cleared only by a successful save (`saveAndContinueMessage`), so without it an edited definition
    // switched away and back opened the preview against the server's pre-edit copy, unsaved.
    const pillDirty = !!this.openItemsService?.getItemProp(this.footerItemIndex, 'isDirty');
    const unsavedRows = !!this.fieldsTabComponent?.hasUnsavedRows?.();
    if (this.theForm?.dirty || pillDirty || unsavedRows || this.isNewFormSlot) {
      this.saveForm(true, true);
      return;
    }
    this.revealPreview();
  }

  /**
   * Brings the preview to the front: re-points it if it is already open, otherwise opens it.
   *
   * A second click *refreshes* the one preview (legacy reuses its single `WebFocusEntry` window) rather
   * than stacking a second — two live previews would also race `RulesService`'s single mutable
   * `context`, which `cm-tab-user-fields` claims on init.
   *
   * Scope of that guard, precisely: `previewRef` is a **per-instance** field, so it prevents a second
   * preview from *this* pill only, not app-wide. Two Form Definition pills each holding a preview is
   * nonetheless unreachable through the UI — the modal fills the viewport (100vw × 100dvh,
   * `cm-core/styles/modal.scss`), which covers the footer pill bar, so the preview must be closed
   * before another pill can be activated. If that modal ever stops covering the pill bar, this guard
   * needs to move to shared state (B-11).
   *
   * Every caller reaches this **after** the gates in `onPreview` (and, on the dirty arm, after the save
   * has committed and reloaded), which is what keeps the refresh from re-pointing an open modal at the
   * server's pre-edit copy.
   */
  private revealPreview(): void {
    const open = this.previewRef?.content as FormPreviewModalComponent;
    if (open) {
      open.refresh(this.serverFormOID, this.displayName, this.previewBlockRules, !this.isInquiryMode);
      return;
    }
    this.openPreviewModal();
  }

  /**
   * Opens the preview modal over the designer.
   *
   * `blockRules` is the inverse of this screen's `Display rules in preview` toggle: legacy's flag is
   * worded the other way round (`chkBlockRules` → `PreviewBlockRules`), and it is a *preview* setting
   * only — nothing about it is persisted with the definition.
   *
   * `allowTrialSave` is passed through for information only: the trial `Save` persists nothing
   * (legacy's `FormDataSave()` always returns `False`), so it stays enabled even in inquiry mode.
   */
  private openPreviewModal(): void {
    // `CF-024` — a negative pill slot is a client-side discriminator; the preview's `UserForm_Init`
    // would take a lock against a study that does not exist.
    if (this.previewRef?.content || !(this.serverFormOID > 0)) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<FormPreviewModalComponent>(
      {
        formOID: this.serverFormOID,
        studyName: this.displayName,
        blockRules: this.previewBlockRules,
        allowTrialSave: !this.isInquiryMode,
        isRDE: this.isRDE,
        isUserFields: this.functionCode === MidasFunctions.ESD,
      },
      'form-preview-modal'
    );
    // Nothing in the preview is persisted, so a backdrop dismiss loses nothing — unlike Study details,
    // which guards an edit that has not been applied yet.
    modalOptions.ignoreBackdropClick = false;
    this.previewRef = this.modalService.show(FormPreviewModalComponent, modalOptions);
    const content = this.previewRef?.content as FormPreviewModalComponent;
    // All three arms converge on one guarded teardown. They are not mutually exclusive: a load failure
    // emits `loadFailed` and *then* closes, so it also raises `cancelled`, and both precede `onHidden`.
    // Without the guard inside `settlePreview()` the same teardown ran up to three times per close.
    // Held in `previewSubscriptions`, not `subSink`: these belong to one preview, and `subSink` lives as
    // long as the pill, so every Preview opened added three more it would never let go of.
    this.previewSubscriptions.add(content?.cancelled?.subscribe(() => this.settlePreview()));
    this.previewSubscriptions.add(
      content?.loadFailed?.subscribe((failure: PreviewLoadFailure) => {
        this.settlePreview();
        this.toastService.genericToast(failure?.message, failure?.detail, 'error');
      })
    );
    // Escape (and any other dismissal ngx-bootstrap performs itself) hides the modal without going
    // through the component's `cancel()`, so `cancelled` never fires and the ref would stay set with a
    // live `content` — making the tools-bar entry look dead (same fix as `openStudyDetails`).
    this.previewSubscriptions.add(this.previewRef?.onHidden?.subscribe(() => this.settlePreview()));
  }

  /** The open preview's `cancelled` / `loadFailed` / `onHidden` subscriptions — see `openPreview`. */
  private previewSubscriptions = new Subscription();

  /** Drops the closed preview's subscriptions, leaving a fresh holder for the next one. */
  private releasePreviewSubscriptions(): void {
    this.previewSubscriptions.unsubscribe();
    this.previewSubscriptions = new Subscription();
  }

  /**
   * Drops the preview reference and undoes its global rule-service state, once per close however the
   * close arrived. Idempotent — the earliest arm to fire wins and the rest no-op.
   */
  private settlePreview(): void {
    if (!this.previewRef) {
      return;
    }
    this.previewRef = null;
    this.releasePreviewSubscriptions();
    this.resetSharedRulesState();
  }

  /**
   * `PreviewBlockRules` for the launch — the **inverse** of the `Display rules in preview` toggle.
   *
   * Legacy's control is worded the other way round (`chkBlockRules`, "Disable Rules in Preview",
   * `Focus/UserFormDefinition.vb:5331`) and its value goes to `PreviewBlockRules` verbatim
   * (`:17220`). This screen's toggle was re-worded to the positive by design, so the value has to be
   * inverted on the way out or the flag does the opposite of what the user was shown (**B-1**).
   *
   * Read off this component's own control, never a service singleton (**B-11**).
   */
  private get previewBlockRules(): boolean {
    return !(this.theForm?.getRawValue()?.preview ?? this.preview);
  }

  /**
   * Undoes the global rule-service state the preview's trial save sets.
   *
   * `RulesService` is `providedIn: 'root'` with a single mutable context, and the trial save flips
   * `setValidationDisplayStatus(true)` / `setclikedsaveformStatus(true)` **app-wide** — so a preview
   * left those flags on for every other open pill, which then started showing validation errors the
   * user never triggered. Same reset this screen already performs on its own init (`:381`).
   *
   * The `context` release matters just as much. `cm-tab-user-fields` claims the singleton on init
   * (`user-fields.component.ts:392`) but only re-claims it when
   * `formRawData?.Name !== context?.formRawData?.Name` (`:167`, `:298`, `:415`, `:461`, `:664`). Left
   * pointing at the preview's destroyed component, any background surface whose form shares the
   * previewed definition's **name** compares equal, declines to re-claim, and then drives its rules
   * through a dead context. Dropping the reference makes that comparison always differ, so the next
   * surface to render re-claims unconditionally.
   */
  private resetSharedRulesState(): void {
    this.rulesService?.setValidationDisplayStatus(false);
    this.rulesService?.setclikedsaveformStatus(false);
    if (this.rulesService) {
      this.rulesService.context = null;
    }
  }

  /**
   * Tears the preview modal down. Called when the pill closes and on destroy — a modal is rendered
   * outside this component's view, so nothing else would remove it (`CF-005`).
   */
  private closePreviewModal(): void {
    if (!this.previewRef) {
      return;
    }
    const ref = this.previewRef;
    this.previewRef = null; // before `hide()`, so the `onHidden` arm above no-ops
    this.releasePreviewSubscriptions();
    ref.hide();
    this.resetSharedRulesState();
  }

  /**
   * On logout or session expiry, takes down every modal this screen or its tabs opened (Study / RDE
   * details, dictionary lookup, messages, …) — see `OpenComponent.closeModalsOnLogout` (AB#1780054).
   * `studyDetailsRef` is nulled first so its `onHidden` arm doesn't treat the teardown as a Cancel and
   * close the pill.
   */
  private closeOpenModals(): void {
    const loggedIn = this.authenticationService?.isUserLoggedIn();
    if (!loggedIn) {
      this.studyDetailsRef = null;
    }
    this.closeModalsOnLogout(loggedIn);
  }

  /**
   * The footer's `Close`. Takes the preview down before `cancelForm` runs, for two reasons: the modal
   * lives outside this component's view, so the lock release and navigation `cancelForm` performs would
   * leave it hanging over the next screen (`CF-005`); and `cancelForm` only raises its unsaved-changes
   * prompt while `modalService.getModalsCount() === 0`, so an open preview would suppress the prompt
   * entirely and discard the user's edits silently. `BsModalService.hide` decrements that count
   * synchronously, so by the time `cancelForm` asks, the preview is no longer counted.
   */
  public onFormClose(): void {
    this.closePreviewModal();
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /** Closes the preview modal and any other open modal with the pill, then runs the base teardown. */
  public override ngOnDestroy(): void {
    if (this.authenticationService?.isUserLoggedIn()) {
      this.closePreviewModal();
    }
    this.closeOpenModals();
    // `NgxSpinnerService` publishes through a `BehaviorSubject`, so the last state pushed for a spinner
    // name is replayed to the next component that mounts under it. Closing the pill mid-load would
    // otherwise leave `show: true` standing for `FORM_DEFINITION_SPINNER`, and the next definition
    // opened would come up behind an overlay nobody is waiting on. The base class does exactly this for
    // `primary` (`modulecomponent.ts:881`), which no longer covers this screen's own named spinner.
    this.awaitingFieldsLoad = false;
    this.hideSpinner();
    // `closePreviewModal` above only runs while logged in; release these either way.
    this.previewSubscriptions.unsubscribe();
    this.dxClickCache.releaseIfDetached();
    super.ngOnDestroy();
    // The lazy route's `BsModalService` outlives this pill and caches the button that opened its last modal
    // (the toolbar's `Preview form`); that detached button kept this whole destroyed screen alive.
    Utilities.releaseModalFocusElement(this.modalService);
    // Alloy keeps its newest `sympl-tab` (and others) reachable after removal; unlinked, it no longer
    // holds this screen's whole DOM.
    Utilities.dismantleWhenDetached(this.elementRef?.nativeElement);
  }

  /**
   * Closes the page's Access entry row so the Access Log Report shows its Date/Time Out. Cache stamps
   * Date/Time Out only on an exit row (`EntryLog` false, `OID` = the entry row's `^MPLOG` id) and links it
   * from the entry row (`src/mac/mmAccessLog.MAC:112-117, 139-140`); the report lists entry rows only and
   * reads Date/Time Out, Data Saved and Action off that linked exit (`MPR63P1.MAC:114-138`). Legacy posts
   * this exit from `ModuleBaseForm`'s FormClose (`FormFunctions/ModuleBaseForm.vb:2205-2216`). The base
   * class's close goes through `Cancel`, which `setAccessLogAction` turns into a null Action that
   * `accessLogAdd` then drops, so on its own nothing closed the row.
   *
   * Posted on every real close - Close, closing the pill, Save & Close and Delete all reach `cleanupPage`
   * first - whatever was saved in between: each save logs and closes a row of its own (`logSaveAccess`),
   * so `AccessLogSaved` is no reason to skip it. Once only, and not on a pill switch (`pageCleanup`
   * false): the pill comes back with `AccessLogID` restored and closes later, and a second exit against
   * the same entry row would re-point it and leave the first exit listed in the report as a stray row.
   *
   * Posted straight to `addAuditLog` rather than on `subSink`: this runs inside `ngOnDestroy`, which calls
   * `subSink.unsubscribe()` immediately afterwards and would cancel it (AB#1731676/AB#1733989). Action
   * Access and Data Saved No, because the report reads both off this row; `FocusName` is the live name, as
   * on legacy's exit log.
   */
  public override closeAccessLog(fromCloseEvent?: boolean): void {
    super.closeAccessLog(fromCloseEvent);
    if (
      !this.pageCleanup ||
      this.accessExitPosted ||
      // AB#1778958: the base class's cleanupPage already closed the entry row
      this.accessLogEntryClosed ||
      !this.AccessLogID ||
      !this.authenticationService?.isUserLoggedIn()
    ) {
      return;
    }
    this.accessExitPosted = true;
    this.accesslogService
      .addAuditLog({
        ...this.accessLog,
        Action: AccessLogAction.Access,
        DataSaved: false,
        EntryLog: false,
        OID: this.AccessLogID,
        FunctionCode: this.functionCode,
        FocusName: this.name || this.theData?.Name,
        Application: AccessLogApplication.Web,
      })
      .subscribe({ error: (err) => console.error('Error adding audit log', err) });
  }

  /**
   * The Create/Modify audit row for one save, and the exit log that closes it. Without the exit the report
   * shows the row with a blank Date/Time Out (see `closeAccessLog` for how the report pairs them).
   *
   * Its own entry row (`EntryLog` true), not an exit closing the page's Access row: an exit against
   * `AccessLogID` re-points that entry row each time, so a second save overwrote the first and only the
   * last one stayed visible in the report (`src/mac/mmAccessLog.MAC:139-140`). The exit needs the new
   * row's `^MPLOG` id, which `accessLogAdd` does not hand back, so both are posted here; the fields are
   * the ones `accessLogAdd` sets for this form. Data Saved Yes on both, so the report shows Create or
   * Modify (`MPR63P1.MAC:137-138`).
   *
   * Posted straight to `addAuditLog` rather than on `subSink`: Save & Close navigates away as soon as the
   * save returns, and `ngOnDestroy`'s `subSink.unsubscribe()` would cancel either post mid-flight
   * (AB#1731676/AB#1733989). `AccessLog.OID` is inert on an entry row (`mmAccessLog.MAC:118-119`) and
   * carries the definition's OID only for reference; on the exit it is the entry row's id. `EncounterOID`
   * takes the definition's OID, as `accessLogAdd`'s fallback does for a record with no encounter.
   */
  private logSaveAccess(): void {
    if (!this.authenticationService?.isUserLoggedIn()) {
      return;
    }
    const entryLog: AccessLog = {
      ...this.accessLog,
      Action: this.isNewFormSlot ? AccessLogAction.Create : AccessLogAction.Modify,
      EntryLog: true,
      DataSaved: true,
      OID: this.theData?.OID ?? null,
      EncounterOID: this.theData?.OID,
      FunctionCode: this.functionCode,
      FocusName: this.theData?.Name,
      Application: AccessLogApplication.Web,
    };
    // AB#1778958: the page's own row, open until the page closes and then closed with its other rows (sharing the
    // close time as Date/Time Out)
    this.postSaveAccessRow(entryLog).subscribe({ error: () => undefined });
  }

  /** Shows/hides the `Settings` popover through the web component's own API. */
  public toggleSettingsPopup(): void {
    const panel = this.settingsPanel;
    if (!panel) {
      return;
    }
    if (panel.visible) {
      panel.hide();
    } else {
      panel.show();
    }
  }

  /**
   * The `Status options` actions dismiss the popover before they run.
   *
   * A display option leaves it open — the user is expected to set several — but these two either
   * change the definition's status or raise a confirmation dialog, and a popover left hanging over
   * that dialog is what made them read as tools-bar buttons in the first place.
   */
  public onActivationFromSettings(): void {
    this.settingsPanel?.hide();
    if (this.isEsd) {
      this.activateUserFields();
      return;
    }
    this.toggleActivation();
  }

  /**
   * User Fields `Activate` (U-3): a **local** state change only — nothing is persisted here.
   *
   * Writes the `draft` **control** (the save payload reads `theForm.getRawValue().draft`,
   * `FormDefinitionService.saveFocusDefinition`), not only the display field, so Save / Save & close /
   * Preview's save-first path send `Draft: false`. The zero-field gate and the one-way
   * `UserField_UncheckDraft` confirmation in `saveForm` then apply exactly as they did to the old
   * Draft checkbox. Cancel discards it like any other unsaved edit.
   */
  public activateUserFields(): void {
    if (this.isInquiryMode || !this.isEsd || !this.draft) {
      return;
    }
    this.theForm?.get('draft')?.setValue(false);
    this.draft = false;
    this.theForm?.markAsDirty();
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
    this.setHeaderSectionConfig();
    this.cdRef.detectChanges();
  }

  public onDeleteFromSettings(): void {
    this.settingsPanel?.hide();
    this.deleteForm();
  }

  /** `sympl-overlay-panel`'s imperative API. Typed here rather than at each call site. */
  private get settingsPanel(): { visible: boolean; show(): void; hide(): void } | null {
    return (
      (this.settingsOverlay?.nativeElement as unknown as {
        visible: boolean;
        show(): void;
        hide(): void;
      }) ?? null
    );
  }

  /**
   * A display option changed. The four flags are ordinary form controls, so the change is already
   * on the form — this only refreshes the header chips (and the Fields tab's
   * `displayDeactivatedItems` input) that used to be refreshed by `Apply`.
   */
  public onSettingChanged(): void {
    this.setHeaderSectionConfig();
    this.theForm?.markAsDirty();
    this.cdRef.detectChanges();
  }

  /**
   * `sympl-toggle` emits its new value on `symplvalue`; it is not a reactive-form control.
   *
   * All four display options go through here. `draft` and `authentication` were checkboxes bound with
   * `formControlName` until the design showed every row as a toggle — they are still the same form
   * controls, only written imperatively now, so `Save` sees exactly what it saw before.
   *
   * **This handler is authoritative over the element.** `sympl-toggle.value` is a `mutable` Stencil
   * prop and `toggle()` flips it unconditionally, so the switch changes itself before we are asked
   * whether the change is allowed. The template drives it with a one-way `[attr.value]` binding (see
   * the comment there for why it is an *attribute* binding), and Angular only writes when the *bound
   * expression* changes — so on any path that rejects the event, nothing in Angular changes and the
   * element is left showing a state the form never took, with nothing to ever correct it. Every
   * rejection therefore writes the form's value back onto the element itself; see `syncToggleElement`.
   */
  public onSettingToggle(
    control: 'draft' | 'authentication' | 'displayDeactivatedItems' | 'preview',
    event: Event
  ): void {
    const value = !!(event as CustomEvent<boolean>)?.detail;
    if (this.isMrs && control === 'displayDeactivatedItems') {
      // Medical Records Definition (Q3, D-9): a UI-only grid filter. The form control, the dirty flag and
      // the save payload are untouched — and, being a view option, it stays live in read-only mode too.
      if (value !== this.showInactiveItems) {
        this.showInactiveItems = value;
        this.cdRef.detectChanges();
      } else {
        this.syncToggleElement(event.target, this.showInactiveItems);
      }
      return;
    }
    // Compare against the field the template renders (`[attr.value]="draft"`), not `getRawValue()`. The
    // two are written in lockstep — `setHeaderSectionConfig` copies control to field — but the guard
    // has to be judging the state the *user* was shown, or a rejection reverts to something else.
    const current = !!this[control];
    // `preview` is exempt from the inquiry lock: it is a view option, never persisted, so changing it
    // edits nothing on a read-only definition.
    if ((this.isInquiryMode && control !== 'preview') || value === current) {
      this.syncToggleElement(event.target, current);
      return;
    }
    this.theForm?.get(control)?.setValue(value);
    /*
     * `preview` is the one display option that is never persisted (see `loadData`), so it must not
     * make the definition dirty: marking it so would put an unsaved-changes prompt on the pill, and
     * make `Preview` itself trigger a save, for a view option the server has no field for.
     */
    if (control === 'preview') {
      this.setHeaderSectionConfig();
      this.cdRef.detectChanges();
      return;
    }
    this.onSettingChanged();
  }

  /**
   * Forces a `sympl-toggle` back onto `value`, undoing the self-flip `toggle()` performed.
   *
   * Writing the prop re-fires the component's own `@Watch('value')`, which re-emits `symplvalue` and
   * so re-enters `onSettingToggle`. That recursion terminates immediately: Stencil stores the new
   * value before running watchers, so the re-entrant call finds the element already in agreement and
   * the guard below skips the write.
   */
  private syncToggleElement(target: EventTarget | null, value: boolean): void {
    const toggle = target as (HTMLElement & { value?: boolean }) | null;
    if (toggle && !!toggle.value !== value) {
      toggle.value = value;
    }
  }

  /**
   * Activate / Deactivate, moved out of the header quick menu onto the tools bar.
   *
   * **Behaviour is unchanged — this is a relocation.** It flips the `@` marker on the name and
   * leaves the form dirty; the status is persisted by Save / Save & close, not by this click. No
   * server call and no toast here (the listing's row action is the immediate-write path).
   */
  public toggleActivation(): void {
    // AB#1793203: a system focus cannot be deactivated (legacy `UserFormDefinition.vb:8237-8240`).
    if (this.isInquiryMode || !this.canToggleActivation || this.systemFocus) {
      return;
    }
    this.nameFieldValue(this.isDeactivated ? 'Activate form' : 'Deactivate form');
    this.theForm?.get('name')?.markAsDirty();
    // The `@` toggle changes the page title, so the pill's second line follows it (AB#1796516).
    this.syncPillDescription();
    this.cdRef.detectChanges();
  }

  /** getFormDetails will check the url changes and call data */
  public getFormDetails(event?): void {
    if (event instanceof NavigationEnd) {
      this.assignFormValue();
    }
  }

  /** assignFormValue assign form value based on save and edit  */
  public assignFormValue(): void {
    this.formOID = parseInt(this.route.snapshot.paramMap.get('FormOID'));
    if (!this.isNewFormSlot) {
      this.isEdit = true;
      const storedData = this.getStoredData();
      if (!storedData) {
        this.getFormValue(this.formOID);
      } else {
        // Restore-from-cache skips `loadData`, so re-seat the shared service state the Rules-tab
        // `FocusDefnConditions` lookup depends on: the work-copy handle (persisted on the entity) and the
        // function code (route-derived, so read from the component). Without these the lookup's `LookupID`
        // loses its `.WorkID` and the server returns an empty list (500).
        this.fieldTabService.workId = storedData?.workId;
        this.fieldTabService.functionCode = this.functionCode;
        // The condition dictionary is staged on entering Rules, so this pill may never have staged one:
        // hold the picker until it is (`stageCondDictIfOnRules` / `tabSelect`), never a dangling WorkID.
        this.rulesTabService.setCondDictWorkId(0);
        this.showInactiveItems = !!storedData?.showInactiveItems;
        this.fieldsTabData = storedData?.Criteria ?? [];
        // Re-seat the Rules tab: this restore path skips `loadData`, so without this the tab's `theModel`
        // (`rulesTabData`) stays undefined and it reopens empty even though the Fields tab repopulates.
        this.restoreRulesFromStorage(storedData);
        this.setFormFromSession();
        this.cdRef.detectChanges();
      }
    } else {
      this.isEdit = this.isRDE ? true : false;
      /** theData may required to be changed for the new form once the save functionality is implemented. */
      this.theData = {
        // Never the negative slot — a slot is a pill discriminator, not an OID (CF-024).
        OID: this.serverFormOID,
        Name: this.theForm.value.name,
        Draft: this.draft,
        LockID: -1,
        LockMessage: '',
        StandardFileNumber: this.newDefinitionStandardFileNumber(),
      };
      // Same handshake as `loadData`: the seed has to be committed before the Fields tab is revealed,
      // because revealing it is what makes the tab read this store.
      //
      // On a restore the seed must be **non-destructive**. This branch runs on every mount of the pill,
      // and `addDataIntoStore` clears before it adds — so it wiped the full record `ngOnDestroy` had
      // just cached back to `{ Criteria: [] }`, before the Fields tab read it. That is why an unsaved
      // definition lost everything on a pill switch away and back.
      //
      // On a first mount it must stay **destructive**: `footerItemIndex` — and so `storeName` — is
      // reused within a session, and `deleteDataFromStorage`'s `deleteDatabase` is not awaited, so a
      // closed pill's record can still be there. Seeding around it would restore the *previous*
      // definition into this one.
      const seeded: Promise<unknown> = this.isPillRestore
        ? this.indexDbService.seedIfAbsent(this.storeName, { Criteria: [] })
        : this.indexDbService.addDataIntoStore(this.storeName, { Criteria: [] });
      seeded.catch(() => undefined).then(() => this.revealLoadedForm());
    }
    this.cdRef.detectChanges();
  }

  /** getDefaultRDEForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      name: new FormControl('', {
        /**
         * **No `noInvalidFormNameCharacters()` here, deliberately.** The rule lives on the two surfaces
         * where a name is typed — `study-details-modal` and `duplicate-focus-study-modal` — which refuse
         * `\ / : * ? < > | "` before they ever patch back.
         *
         * As a form-level backstop it only ever fired on names that were *already stored*: stored names
         * are not migrated, and `loadData` patches the server's `Name` straight into this control. A
         * legacy definition whose name holds one of those characters then made `theForm` invalid on load,
         * and `saveForm`'s `theForm.valid` gate turned every Save and Save & close into a silent no-op —
         * the name is no longer an inline field on this page, so its invalid branch has nothing to focus
         * and shows no message. The definition became un-editable with no stated reason.
         *
         * It caught nothing in exchange: every path that writes `name` directly is an internal
         * restore or revert (pill restore from session storage, the revert to `formNameRef` when a save
         * is declined, the `@` activation re-marking) and can only put back a name that was already
         * stored. User entry goes through the modals.
         *
         * Opening the details modal on a legacy definition still surfaces the bad name and requires a
         * rename before Apply, and Export refuses it outright
         * (`EXPORT_BLOCKED_NAME_CHARACTERS` in `focus-study-definition-list.component.ts`) — so the
         * characters are still driven out, at points the user can see and act on.
         */
        validators: [Validators.required],
      }),
      focusDefnType: new FormControl('', {
        validators: [Validators.required],
      }),
      OID: new FormControl(0),
      draft: new FormControl(true),
      authentication: new FormControl(false),
      displayDeactivatedItems: new FormControl(false),
      preview: new FormControl(false),
      completed: new FormControl(false),
      ProcessCalcFields: new FormControl(false),
      previewScreen: this.fb.group({
        reviewDate: ['', [this.customValidators.dateSyntaxValidator()]],
      }),
      fieldsTab: new FormArray([]),
      // The Rules tab's editable copy of `Rules`. It lives on `theForm` (rather than only on the tab
      // component) so the tab can be destroyed and recreated by the tabset without losing edits, and so
      // `saveDefinition()` can read the rules out of the same place it reads every other tab.
      rulesTab: new FormArray([]),
      rdeSaveOptions: new FormGroup({}),
      qualifyingTab: this.fb.group({
        qualifyingCriteria: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)]],
      }),
      formTab: this.fb.group({
        PromptColumnWidth: new FormControl(120, [
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.positiveNumeric(1, 999),
          Validators.required,
          Validators.min(1), // Only positive numbers allowed
          Validators.max(999), // Max length of 3 digits
        ]),
        AllowLoadFromLastEntry: new FormControl(false),
        FocusRestriction: new FormGroup({
          Code: new FormControl(''),
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
      }),
    });
  }

  get previewScreen() {
    return this.theForm.get('previewScreen') as FormGroup;
  }
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters - JSON object of parameters from URL.
   */
  public initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.FormOID +
      '|' +
      Number(this.episodeOID);

    const route = '/formdefinition/entry/' + componentKey.split('|').join('/');
    const pillParams = {
      Name: this.getDefinitionName(this.route?.snapshot?.paramMap?.get('FunctionCode')),

      Description: '',

      Route: route,

      componentKey,
    };
    this.isPillRestore = this.getOrInitializePill(pillParams);
    this.functionCode = parameters.FunctionCode;
    this.encounterOID = Number(parameters.EncounterOID);
    this.patientOID = Number(parameters.PatientOID);
    this.formOID = Number(parameters.FormOID);
    this.episodeOID = Number(parameters.EpisodeOID);

    this.getDataFromStorage(parameters);

    this.updateMyFooter({
      componentKey:
        this.functionCode +
        '|' +
        this.patientOID +
        '|' +
        this.encounterOID +
        '|' +
        this.formOID +
        '|' +
        this.episodeOID,
    });
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        // A modal lives outside this component's view, so closing the pill would otherwise leave the
        // preview hanging over whatever the user navigates to next (`CF-005`).
        this.closePreviewModal();
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }
  /**
   * This method is used to get the session data form indexDB
   */

  getDataFromStorage(parameters) {
    // Read this pill's own store, not the function code's shared one — see `storeName`.
    const storeName = parameters?.FunctionCode + '|' + this.footerItemIndex;
    this.subSink.sink = this.indexDbService?.isStoreExist(storeName).subscribe((isExist) => {
      if (isExist) {
        const request = window?.indexedDB?.open(storeName);
        request.onsuccess = (event) => {
          let database = (event.target as IDBOpenDBRequest)?.result;
          if (database?.objectStoreNames?.contains(storeName)) {
            let transaction = database?.transaction(storeName, 'readonly');
            const objectStore = transaction?.objectStore(storeName);
            const dataRequest = objectStore?.getAll();
            dataRequest.onsuccess = () => {
              const storedData = dataRequest?.result[0];
              // `??` on every identity field, not plain assignment: this store holds one record, but not
              // always the same *shape* — `loadData` seeds it with the raw API response and the
              // `saveAnCancelStatus` path writes `{ Criteria }` alone, neither of which carries these
              // keys. Overwriting from a record that never had them is what turned `functionCode` into
              // `undefined` and minted a second `undefined|<slot>` database.
              this.functionCode = storedData?.functionCode ?? this.functionCode;
              this.isInquiryMode = storedData?.readOnly ?? this.isInquiryMode;
              this.encounterOID = storedData?.encounterOID ?? this.encounterOID;
              this.patientOID = storedData?.patientOID ?? this.patientOID;
              this.episodeOID = storedData?.episodeOID ?? this.episodeOID;
              this.AccessLogID = storedData?.accessLogID;
              this.accessExitPosted = !!storedData?.accessExitPosted;
              this.formOID = storedData?.formOID ?? this.formOID;
              this.isDirty = storedData?.isDirty;
              this.isDataLoaded = true;
              this.rdesaveOptionsData = storedData?.rdeSaveOptions;
              this.qualifyingCriteria = storedData?.qualifyingCriteria;
              this.formsTabData = storedData?.forms;
              this.invalidTabAndFields = storedData?.invalidTabAndFields;
              this.displayDeactivatedItems = storedData?.displayDeactivatedItems;
              this.theForm?.get('displayDeactivatedItems')?.setValue(this.displayDeactivatedItems);
              this.theData = this.buildTheData(storedData?.theData);
              this.preview = storedData?.preview;
              this.theForm?.get('preview')?.setValue(this.preview);

              this.authentication = storedData?.authentication;
              this.theForm?.get('authentication')?.setValue(this.authentication);

              this.draft = storedData?.draft;
              this.theForm?.get('draft')?.setValue(this.draft);
              this.showInactiveItems = !!storedData?.showInactiveItems;

              this.name = storedData?.formName;
              this.theForm.get('name').setValue(this.name);
              this.formDefinitionService.enableEditInfo = storedData.enableEditInfo;
              this.screenMode = storedData.screenMode;

              this.theForm?.get('previewScreen.reviewDate')?.setValue(storedData?.previewScreenDate);
              this.getFocusDefinitionType();
              this.deftype = storedData?.defType;
              this.fieldTabService.formType = this.deftype;
              this.theForm.get('focusDefnType').setValue(this.deftype);
              // MRS: the restore just copied the stored flags back onto the form; re-assert the MR defaults.
              this.enforceMrsDefinitionFlags();
              // After both name and type are restored — the pill's line 2 carries the two together.
              // Its own description also survives in session, so this is a re-assert, not a fix.
              this.syncPillDescription();
              this.theForm?.get('OID')?.setValue(this.serverFormOID);
              this.activeIndex = storedData?.activeIndex;

              this.formDefinitionService.formNameRef = storedData?.existingName;
              this.openItemsService.newPageStatus = storedData?.newFormStatus;
              this.formDefinitionService.fieldActiveStatusChanged = storedData?.fieldActiveStatusChanged;
              // Staged on entering Rules, not restored (see `assignFormValue`).
              this.rulesTabService.setCondDictWorkId(0);
              this.fieldsTabData = storedData?.Criteria ?? [];
              this.restoreRulesFromStorage(storedData);
              if (this.theData) {
                this.finishLoading();
                this.assignFields(storedData);
                this.cdRef.detectChanges();
              }
              this.setBreadCrumbValues();
            };
          }
        };
      }
    });
  }
  /**
   * This method is used to delete Index DB reference when user close the tab
   */
  public deleteDataFromStorage() {
    this.sessionStorage?.removeItem('OpenItems|' + this.footerItemIndex);
    this.indexDbService?.deleteDatabase(this.storeName);
    this.formDefinitionService.formNameRef = '';
    this.openService.userSelectedValue = '';
    this.fieldTabService?.tabvalid?.next(false);
    this.fieldTabService?.CriteriaInvalid.next(false);
  }

  /**
   * This method is used to update existing index Db data with new Data
   */
  public updateIndexDBData() {
    const updateObj = this.getSessionData();
    this.indexDbService?.updateStore(this.storeName, updateObj);
    this.formDefinitionService.formNameRef = '';
    this.openService.userSelectedValue = '';
  }

  private updateFromStorage(fromStorage) {
    const storedData = this.getStoredData();
    if (storedData) {
      this.functionCode = storedData?.functionCode;
      // Re-seat the Rules-tab lookup's shared state — this path also skips `loadData` (see `assignFormValue`).
      this.fieldTabService.workId = storedData?.workId;
      this.fieldTabService.functionCode = storedData?.functionCode;
      // Staged on entering Rules, not restored (see `assignFormValue`).
      this.rulesTabService.setCondDictWorkId(0);
      this.encounterOID = storedData?.encounterOID;
      this.patientOID = storedData?.patientOID;
      this.episodeOID = storedData?.episodeOID;
      this.AccessLogID = storedData?.accessLogID;
      this.accessExitPosted = !!storedData?.accessExitPosted;
      this.formOID = storedData?.formOID;
      this.isDirty = storedData?.isDirty;
      this.isDataLoaded = true;
      this.rdesaveOptionsData = storedData?.rdeSaveOptions;
      this.qualifyingCriteria = storedData?.qualifyingCriteria;
      this.formsTabData = storedData?.forms;
      this.invalidTabAndFields = storedData?.invalidTabAndFields;
      this.displayDeactivatedItems = storedData?.displayDeactivatedItems;
      this.theForm?.get('displayDeactivatedItems')?.setValue(this.displayDeactivatedItems);
      this.theData = this.buildTheData(storedData?.theData);
      this.preview = storedData?.preview;
      this.theForm?.get('preview')?.setValue(this.preview);

      this.authentication = storedData?.authentication;
      this.theForm?.get('authentication')?.setValue(this.authentication);

      this.draft = storedData?.draft;
      this.theForm?.get('draft')?.setValue(this.draft);

      this.name = storedData?.formName;
      this.theForm.get('name').setValue(this.name);

      this.getFocusDefinitionType();
      this.deftype = storedData?.defType;
      this.theForm.get('focusDefnType').setValue(this.deftype);
      this.theForm?.get('OID')?.setValue(this.serverFormOID);
      this.showInactiveItems = !!storedData?.showInactiveItems;
      // MRS: the restore just copied the stored flags back onto the form; re-assert the MR defaults.
      this.enforceMrsDefinitionFlags();

      this.formDefinitionService.formNameRef = storedData?.existingName;
      this.openItemsService.newPageStatus = storedData?.newFormStatus;
      this.formDefinitionService.fieldActiveStatusChanged = storedData?.fieldActiveStatusChanged;
      this.fieldsTabData = storedData?.Criteria ?? [];
      this.restoreRulesFromStorage(storedData);
      if (this.theData) {
        this.finishLoading();
        this.assignFields(fromStorage);
      }
      this.setBreadCrumbValues();
    }
  }

  /** The type, form type and required-field list of the RDE code this editor runs under. */
  private applyRdeType(): void {
    this.deftype = this.formDefinitionService?.getFormDefinitionType(this.functionCode);
    this.theForm.get('focusDefnType').setValue(this.deftype);
    this.fieldTabService.formType = this.deftype;
    this.getUserFormRDEMandatoryFields();
    this.seatRdeRulesState();
  }

  /** A new definition launched from the combined RDE listing: the create modal is where its type is chosen. */
  private get isRdeListingCreate(): boolean {
    return this.functionCode === MidasFunctions.RDED;
  }

  /** The RDE types the user may create, as the create modal's options (per-type grants only, never `RDED`). */
  private grantedRdeTypeOptions(): Array<{ type: string }> {
    return Object.entries(RDEEntryCodeByType)
      .filter(([, code]) => this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(code, true, false, false))
      .map(([type]) => ({ type }));
  }

  /**
   * Swaps a combined-listing create (`RDED`) to the chosen type's entry code (Task 11.11, 3.3): the code
   * drives the origin the save sends (`focusDefnType` → `Origin` in `FormDefinitionService`), the required
   * fields, the title, and the pill. The route's `FunctionCode` segment and the pill key are rewritten in
   * place, the same way `rewriteURL` rewrites the OID after the first save, so a later restore or save
   * runs under the type's code. The negative slot is kept; the listing allocates it unused under all four
   * codes, so the rekeyed pill cannot collide with another.
   */
  private applyRdeEntryCode(code: MidasFunctions): void {
    this.functionCode = code;
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    const title = this.getDefinitionName(code);
    this.applyRdeType();
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    // `entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID`
    if (segments?.length >= 6) {
      segments[segments.length - 5].path = code;
    }
    const componentKey =
      code + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.formOID + '|' + this.episodeOID;
    this.updateMyFooter({ name: title, componentKey });
    const newUrl = this.router.serializeUrl(currentUrlTree);
    const openItem = this.openItemsService?.cmItemList?.OpenItems?.[this.footerItemIndex];
    if (openItem) {
      openItem.route = newUrl;
      openItem.componentKey = componentKey;
    }
    this.location.go(newUrl);
    this.setBreadCrumbValues();
    // The Fields tab resolved its response types and RDE context under `RDED`; re-resolve them.
    this.fieldTabService.functionCode = code;
    this.fieldsTabComponent?.applyRdeFunctionCode(code);
  }

  /**
   * 3.8 (CF-006, `secure-comments-pattern.md` §3): the RDE definition's two comment fields are securable
   * as `<ServerClasses class>.<field>`. Legacy loads both through the same secure-comment loader. FD / ESD
   * are not fetched here (recorded as out of scope).
   */
  private getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM' as MidasFunctions,
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService.getSecureComment('FOCUSCRITERIADEFN.QUALIFYINGCRITERIA').subscribe(
      (response) => {
        this.secureDescription = !!response?.Secured;
        this.cdRef.markForCheck();
      },
      () => undefined
    );
    this.subSink.sink = this.coreService.getSecureComment('FOCUSCRITERIADEFN.RDESAVETEXT').subscribe(
      (response) => {
        this.secureSaveText = !!response?.Secured;
        this.cdRef.markForCheck();
      },
      () => undefined
    );
  }

  /** 3.8 save side: strip the `$C(4)` secure-comment marker from both RDE comments before the payload is built. */
  private cleanUpSecureCommentBeforeSave(): void {
    // MRS: its Qualifying Criteria tab is the same securable `FOCUSCRITERIADEFN.QUALIFYINGCRITERIA` (CF-006).
    if (!this.isRDE && !this.isMrs) {
      return;
    }
    const qualifying = this.theForm?.get('qualifyingTab')?.get('qualifyingCriteria');
    if (qualifying) {
      qualifying.setValue(this.prepCommentForSave(qualifying.value), { emitEvent: false });
    }
    const saveText = this.theForm?.get('rdeSaveOptions')?.get('rdeSaveOptions')?.get('RDESaveText');
    if (saveText) {
      saveText.setValue(this.prepCommentForSave(saveText.value), { emitEvent: false });
    }
  }

  /** The RDE origin for a per-type entry code (`RDEDR` / `RDEDP` / `RDEEHE`); `undefined` otherwise. */
  private rdeOriginForCode(code: MidasFunctions): FocusDefnCriteriaOrigin | undefined {
    const match = Object.entries(RDE_ORIGIN_TO_CODE).find(([, entryCode]) => entryCode === code);
    return match ? (match[0] as FocusDefnCriteriaOrigin) : undefined;
  }

  /**
   * D-19: hand the new definition's WorkID to the Fields tab's required-DB-field pre-load. A WorkID that
   * arrives before the tab has rendered is held until `onFieldsLoaded`.
   */
  private preloadRequiredDbRows(workId: number): void {
    if (!this.isRDE || this.rdeRequiredPreloaded || !workId) {
      return;
    }
    if (!this.fieldsTabComponent) {
      this.pendingRdePreloadWorkId = workId;
      return;
    }
    this.pendingRdePreloadWorkId = null;
    this.fieldsTabComponent.preloadRequiredDbRows(workId);
  }

  /** The Fields tab pushed DB rows; a pre-load is recorded so a restore never repeats it (S3). */
  public onDatabaseRowsAdded(event: { preloaded: boolean }): void {
    if (event?.preloaded) {
      this.rdeRequiredPreloaded = true;
    }
    this.theForm?.markAsDirty();
    this.getDataToStore();
    // R-4(b): a DB-fields Select / the create pre-load changes the condition domain; rebuild it.
    this.rebuildRdeCondDict();
  }

  /**
   * R-5 / R-9 (Task 11.11, RDE only): block the save when a rule uses a deleted or deactivated field, with
   * the legacy `FinalRuleDelDeacCheck` message under the per-origin title. FD / ESD are unchanged.
   * @returns `true` when the block was shown.
   */
  private showRdeOrphanedRuleBlock(): boolean {
    const titles = this.isRDE ? this.rulesTabService.getIntegrityTitles(this.rdeOriginForCode(this.functionCode)) : null;
    const rulesArray = this.theForm?.get('rulesTab') as FormArray;
    if (!titles || !rulesArray?.length) {
      return false;
    }
    const message = this.rulesTabService.getOrphanedRuleMessage(
      this.rulesTabService.toRulesPayload(rulesArray),
      this.theForm?.get('fieldsTab')?.getRawValue() ?? [],
      titles,
      this.theForm?.getRawValue()?.name || this.name || '',
      true
    );
    if (!message) {
      return false;
    }
    const modalOptions = this.formDefinitionService.modalWindowConfig(message, false);
    modalOptions.initialState = { ...modalOptions.initialState, title: titles.title };
    modalOptions.ignoreBackdropClick = true;
    this.modalService?.show(MessageComponent, modalOptions);
    return true;
  }

  /**
   * S4 (Task 11.11): seat the type-specific Rules-tab hooks on every activation. RDE publishes the R-2 / R-3
   * DB-mandatory keys (from the cached `UserFormDefnRDEMandGet` list, no second fetch) and the R-8 caption.
   * FD / ESD publish empty exclusions and the default caption, so an RDE pill never leaves them behind.
   */
  private seatRdeRulesState(): void {
    const fileNo = this.isRDE ? RDEFormTypeWithMandatory[this.functionCode] : undefined;
    this.rulesTabService.setActionFieldLabel(this.isRDE ? 'Field' : 'Focus field');
    if (!fileNo) {
      this.rulesTabService.setRdeActionExclusions([]);
      return;
    }
    this.subSink.sink = this.rdeService.getRDEFOrmMandatoryFields(fileNo).pipe(retry(POST_SAVE_CACHE_RETRY)).subscribe(
      (mandatory) =>
        this.rulesTabService.setRdeActionExclusions(
          (mandatory?.Fields ?? []).map((f) => f?.LocatationToStore ?? '').filter((loc) => !!loc)
        ),
      () => this.rulesTabService.setRdeActionExclusions([])
    );
  }

  /**
   * R-4(b) (legacy `CreateConditionObj` `:12599`, `:12762-12770`): RDE rebuilds the `FocusDefnConditions`
   * dictionary against the session WorkID from the live Fields grid, on entering Rules and after a DB-fields
   * change. The WebAPI applies the 11 / 36 / 40 file-number override. FD / ESD are unchanged.
   */
  private rebuildRdeCondDict(): void {
    const origin = this.rdeCondDictOrigin();
    const workId = Number(this.fieldTabService?.workId) || 0;
    if (!origin || !workId) {
      return;
    }
    // `deftype` is the RDE display label ('Employee Health' / 'Risk' / 'Patient Relations'), not a
    // `FocusDefnType` member, so it must never reach the server - the enum binder rejects it with a 400.
    // Legacy sends the definition's own Type untouched; with none known, omit it (server default Encounter).
    const type = [this.type, this.newDefnType].find((t) =>
      (Object.values(FocusDefnType) as string[]).includes(t as string)
    ) as FocusDefnType | undefined;
    const body: FocusCriteriaDefn = {
      WorkID: workId,
      Name: this.theForm?.getRawValue()?.name || this.name || '',
      Origin: origin,
      ...(type ? { Type: type } : {}),
      Criteria: this.theForm?.get('fieldsTab')?.getRawValue() ?? [],
    };
    this.stageCondDict(body);
  }

  /**
   * `Database fields` (Task 11.11, 3.4; reworked per the user 2026-10-01): open the shared `app-dictlookup`
   * modal over the RDE type's database fields (`GetUserFormDefnRDEFields`), supplied as local rows with
   * the columns Description and Module. Begins With / Contains / Search By filter client-side, and the
   * modal pages the rows (`localPageSize`).
   * - Rows already on the Fields grid are dropped, matched on the L-F14 key (`rdeDbFieldKey`); the server
   *   already drops fields saved on the definition.
   * - A required DB field the definition is missing opens pre-selected and locked (`preselectedKeys` plus
   *   `ignoreList`, so `rowDisabled` stops it being unselected).
   * - Done pushes the selected rows into the Fields tab's `fieldsTab` list, so the Rules tab sees them at once.
   */
  public openDatabaseFields(): void {
    if (!this.isRDE || this.isInquiryMode || this.isRdeListingCreate || !this.fieldsTabComponent) {
      return;
    }
    const workID = Number(this.fieldTabService?.workId) || 0;
    if (!workID) {
      this.toastService.genericToast('Database fields are not available yet. Please try again.', '', 'warning');
      return;
    }
    const filemanNo = Number(RDEFormTypeWithMandatory[this.functionCode] ?? 0);
    const existing = new Set(this.fieldsTabComponent.existingDbKeys());
    this.subSink.sink = forkJoin([
      this.rdeService.getDatabaseFields(filemanNo, workID),
      this.rdeService.getRDEFOrmMandatoryFields(filemanNo),
    ])
      .pipe(take(1))
      .subscribe({
        next: ([result, mandatory]) => {
          const requiredLocs = new Set(
            (mandatory?.Fields ?? []).map((f) => String(f?.LocatationToStore ?? '').trim()).filter((loc) => !!loc)
          );
          const byOid = new Map<string, FocusCriteriaDefnCriteria>();
          const rows: DictTerm[] = [];
          const preselected: string[] = [];
          const seen = new Set<string>();
          (result?.Criteria ?? []).forEach((data) => {
            const key = this.fieldTabService.rdeDbFieldKey(data, this.functionCode);
            if (!key || existing.has(key) || seen.has(key)) {
              return;
            }
            seen.add(key);
            const oid = String(rows.length + 1);
            byOid.set(oid, data);
            rows.push({ OID: Number(oid), Name: String(data?.Criteria ?? ''), Module: String(data?.Module ?? '') } as DictTerm);
            if (requiredLocs.has(String(data?.LocationToStore ?? '').trim())) {
              preselected.push(oid);
            }
          });
          this.showDatabaseFieldsLookup(rows, preselected, byOid);
        },
        error: () => this.toastService.genericToast('Database fields could not be loaded.', '', 'error'),
      });
  }

  /** Shows the `app-dictlookup` modal for {@link openDatabaseFields} and applies the Done selection. */
  private showDatabaseFieldsLookup(
    rows: DictTerm[],
    preselected: string[],
    byOid: Map<string, FocusCriteriaDefnCriteria>
  ): void {
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        fieldLabelText: 'Add Database fields',
        lookuptitle: 'Database Fields',
        hideSubtitle: true,
        selectionMode: 'multiple',
        searchSelectors: ['Description', 'Module'],
        dictSearchBy: 'Description',
        localDataSearch: true,
        localPageSize: 10,
        data: {
          Title: 'Database Fields',
          ColumnHeaders: ['Description', 'Module'],
          Results: rows,
        } as unknown as DictLookupResults,
        preselectedKeys: preselected,
        ignoreList: preselected.map((oid) => Number(oid)),
      },
      'dictionary-lookup-modal',
      false
    );
    const ref = this.modalService.show(DictLookupComponent, modalOptions);
    this.subSink.sink = ref.onHide.pipe(take(1)).subscribe(() => {
      const selected = (ref.content?.selectedData ?? [])
        .map((term) => byOid.get(String(term?.OID)))
        .filter((data): data is FocusCriteriaDefnCriteria => !!data);
      if (selected.length) {
        this.fieldsTabComponent?.addDatabaseRows(selected);
      }
    });
  }

  private getUserFormRDEMandatoryFields() {
    this.rdeService.getRDEFOrmMandatoryFields(RDEFormTypeWithMandatory[this.functionCode]).subscribe();
  }

  /*
   * This method is used to return midas function code
   * @param functionCode : MidasFunctioncode
   * @returns Definition name based on midas function code
   */

  public getDefinitionName(functionCode: string): string {
    let definitionName = '';
    switch (functionCode) {
      // A new definition from the combined listing, until the create modal picks its type.
      case MidasFunctions.RDED: {
        this.isRDE = true;
        definitionName = constantRDE.RDEDefinition;
        this.formTitle = constantRDE.RDEDefinition;
        this.setEntryInquiryCodes(MidasFunctions.RDED, null);
        break;
      }
      // RDE has no inquiry access (Q3): read-only rides the lock path only, as FD's does.
      case MidasFunctions.RDEDR:
      case 'RDEDRI': {
        this.isRDE = true;
        definitionName = constantRDE.riskRDEPill;
        this.formTitle = constantRDE.riskRDE;
        this.setEntryInquiryCodes(MidasFunctions.RDEDR, null);
        break;
      }
      case MidasFunctions.RDEEHE:
      case 'RDEEHEI': {
        this.isRDE = true;
        definitionName = constantRDE.employeeHealthRDEPill;
        this.formTitle = constantRDE.employeeHealthRDE;
        this.setEntryInquiryCodes(MidasFunctions.RDEEHE, null);
        break;
      }
      case MidasFunctions.RDEDP:
      case 'RDEDPI': {
        this.isRDE = true;
        definitionName = constantRDE.patrelRDEPill;
        this.formTitle = constantRDE.patrelRDE;
        this.setEntryInquiryCodes(MidasFunctions.RDEDP, null);
        break;
      }
      // No `ESDI` case: User Fields Definition has no inquiry code (it was a phantom, absent from
      // `MidasFunctions`); read-only rides `isInquiryMode`/`readOnly`, as for `FD` below.
      case MidasFunctions.ESD: {
        definitionName = constantRDE.UserFieldDefinition;
        this.formTitle = constantRDE.UserFieldDefinition;
        this.setEntryInquiryCodes(MidasFunctions.ESD, null);
        break;
      }
      // No `FDI` case: `FDI` is Focus Definition *Import*, not an inquiry code, and Focus Definition
      // has none — read-only rides `isInquiryMode`/`readOnly`, so `FD` is the only code that routes here.
      case MidasFunctions.FD: {
        definitionName = constantRDE.FocusDefinition;
        this.formTitle = constantRDE.FocusDefinition;
        this.setEntryInquiryCodes(MidasFunctions.FD, null);
        break;
      }
      // Medical Records Definition (engg-task 11.12). No inquiry code (legacy has none): read-only rides
      // `isInquiryMode`/`readOnly`, as for `FD`. Pill line 1 is the screen name for an unsaved and a saved
      // definition alike (round 4) — never Figma's `New Definition`.
      case MidasFunctions.MRS: {
        this.isMrs = true;
        definitionName = constantMedicalRecordsDefinition.title;
        this.formTitle = constantMedicalRecordsDefinition.title;
        this.setEntryInquiryCodes(MidasFunctions.MRS, null);
        this.enforceMrsDefinitionFlags();
        break;
      }
      default: {
        definitionName = '';
      }
    }
    return definitionName;
  }

  /**
   * Medical Records Definition (engg-task 11.12, D-5, CF-018): legacy MR has no Draft, Authentication or
   * Preview, and its type is always `Encounter` (`FocusDefinition.vb:2390-2391`). Forces the controls
   * **and** the template-bound fields, so the Draft-gated save steps (`validateGrid`, `validateElaps`), the
   * header chips and the payload all agree. Re-applied after every load/restore, because those paths copy
   * the stored flags back onto the form.
   *
   * Also heals a hidden Form-tab value a legacy-saved record could carry outside the 1-999 range: the Form
   * tab is not rendered for MRS, so an invalid `PromptColumnWidth` would block Save on a field the user
   * cannot reach (CF-027, reverse direction). 120 is the legacy default the FD editor already seeds.
   */
  private enforceMrsDefinitionFlags(): void {
    if (!this.isMrs || !this.theForm) {
      return;
    }
    this.draft = false;
    this.authentication = false;
    this.preview = false;
    this.deftype = 'Encounter';
    this.theForm.get('draft')?.setValue(false, { emitEvent: false });
    this.theForm.get('authentication')?.setValue(false, { emitEvent: false });
    this.theForm.get('preview')?.setValue(false, { emitEvent: false });
    this.theForm.get('focusDefnType')?.setValue('Encounter', { emitEvent: false });
    const promptWidth = this.theForm.get('formTab')?.get('PromptColumnWidth');
    if (promptWidth?.invalid) {
      promptWidth.setValue(120, { emitEvent: false });
    }
  }

  /** Raises this screen's overlay. */
  private showSpinner(): void {
    this.spinner?.show(this.spinnerName, { color: 'var(--alloy-alias-color-graphic-brand)' });
  }

  /**
   * Drops this screen's overlay, unless a load is still holding it open for the Fields tab.
   *
   * The guard is the whole point of `awaitingFieldsLoad`: `getDataFromStorage` reads IndexedDB
   * asynchronously from `ngOnInit`, so its `finishLoading()` can land *after* `ngAfterViewInit` has
   * already started a fresh GET, and would then hide the overlay with no fields on screen yet.
   */
  private hideSpinner(): void {
    if (this.awaitingFieldsLoad) {
      return;
    }
    this.spinner?.hide(this.spinnerName);
  }

  /**
   * The Fields tab has finished hydrating — the end of a load's single overlay cycle.
   *
   * Only closes a cycle this component opened (`awaitingFieldsLoad`). The tab also re-hydrates after a
   * save and on its own account, and those runs must not reach in and hide an overlay somebody else is
   * responsible for.
   */
  public onFieldsLoaded(): void {
    if (this.pendingRdePreloadWorkId) {
      this.preloadRequiredDbRows(this.pendingRdePreloadWorkId);
    }
    // A pill restored onto Rules never passes through `tabSelect`; the fields it stages are on the form now.
    this.stageCondDictIfOnRules();
    if (!this.awaitingFieldsLoad) {
      return;
    }
    this.awaitingFieldsLoad = false;
    this.spinner?.hide(this.spinnerName);
  }

  /** finishLoading wires up the child's dirty status and closes the spinner. */
  public finishLoading(): void {
    if (this.child) {
      this.subSink.sink = this.child.loaded.subscribe((loaded) => {
        // If the child is loaded, set the appropriate dirty status
        if (loaded) {
          // Set the dirty status of child form
          if (this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean) {
            this.child.theForm.markAsDirty();
          } else {
            this.child.theForm.markAsPristine();
          }
        }
      });
    }
    this.hideSpinner();
  }

  protected getDataToStore(): FormDefinitionStorageEntity {
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      formOID: this.formOID,
      formName: this.name,
      accessLogID: this.AccessLogID,
      accessExitPosted: this.accessExitPosted,
      isDirty: this.theForm.dirty,
      rdeSaveOptions: this.theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions,
      qualifyingCriteria: this.theForm?.getRawValue()?.qualifyingTab?.qualifyingCriteria,
      invalidTabAndFields: this.invalidTabAndFields,
      forms: this.theForm?.getRawValue()?.formTab,
      displayDeactivatedItems: this.displayDeactivatedItems,
      draft: this.draft,
      authentication: this.authentication,
      preview: this.preview,
      theData: this.buildTheData(this.theData),
      // Carry the work-copy handle so a restore path (which skips `loadData`) can re-seat
      // `FieldTabService.workId` for the Rules-tab `FocusDefnConditions` lookup.
      workId: this.fieldTabService?.workId,
      // Persist the Rules tab alongside the sessionStorage entity so the `assignFormValue` restore path
      // (`setFormFromSession`, which skips `loadData`) can repopulate it. Without this the Rules tab reopened
      // empty while the Fields tab survived — Fields read `Criteria` back from IndexedDB independently, but
      // the Rules tab's only source is `rulesTabData`, which this path never set. `getRawValue()` (not
      // `value`) so a disabled/read-only system rule isn't dropped, matching `getSessionData()`.
      Rules: (this.theForm?.get('rulesTab') as FormArray)?.getRawValue(),
      selectedRuleIndex: this.rulesTab?.selectedIndex ?? -1,
      ruleBuilderMode: this.rulesTab?.builderMode,
      defType: this.deftype,
      existingName: this.formDefinitionService?.formNameRef,
      fieldActiveStatusChanged: this.formDefinitionService?.fieldActiveStatusChanged,
      newFormStatus:
        this.name !== '' && !this.formDefinitionService?.enableEditInfo ? false : this.openItemsService?.newPageStatus,
      readOnly: this.isInquiryMode,
      systemFocus: this.systemFocus,
      rdeRequiredPreloaded: this.rdeRequiredPreloaded,
      rdeFieldIdByLfn: this.rdeFieldIdByLfn,
      showInactiveItems: this.showInactiveItems,
    };
  }

  protected getTabReferences(): { ByField; ByTab? } {
    let tabsRef =
      this.functionCode === MidasFunctions.FD
        ? GetFocusFormDefinition().ByField
        : this.functionCode === MidasFunctions.ESD
        ? GetUFFormDefinition().ByField
        : this.isRDE
        ? GetRDEFormDefinition().ByField
        : this.isMrs
        ? GetMRSFormDefinition().ByField
        : null;
    return { ByField: tabsRef };
  }

  protected cleanUpForm(): void {}

  /**
   *
   * @param mode : accept screen mode value
   */
  public togglePanel(mode: string = 'default'): void {
    this.screenMode = mode;
  }

  public toggleMinMax(mode: string = 'default'): void {
    switch (mode) {
      case 'Preview':
        this.isTabPanelMaximize = true;
        this.isViewPanelMaximize = false;
        break;
      case 'Feild':
        this.isTabPanelMaximize = false;
        this.isViewPanelMaximize = true;
        break;
      default:
        // Default case when mode is not 'Preview' or 'Feild'
        this.isTabPanelMaximize = false;
        this.isViewPanelMaximize = false;
        break;
    }
  }

  public tabView(e, mode: string = 'iPadDefault') {
    e.stopPropagation();
    this.togglePanel(mode);
  }

  onbuttonMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'AddTop':
        this.formDefinitionService.triggerAddtopRow();
        return;
      case 'AddBottom':
        this.formDefinitionService.triggerAddbottomRow();
        return;
      case 'AddSelected':
        this.formDefinitionService.triggerAddaboveselectedRow();
        return;
      case 'AddBelow':
        this.formDefinitionService.triggerAddbelowselectedRow();
        return;
    }
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField(fromStorage?: boolean): void {
    // RDE keeps its short per-type pill name (`Risk RDE`) in read-only mode rather than the long form title.
    const readOnlyFooterName = this.isRDE
      ? this.getDefinitionName(this.functionCode) + ' - Read only'
      : this.formTitle + '- Read-Only';
    this.setInquiryMode(this.theData, this.inquiryCode, this.entryCode, this.theForm, readOnlyFooterName);
    // Access records opening the page, so it is posted once per open — `AccessLogID` is set by that post.
    // Without the guard the post-save re-read through `loadData` logged a second Access row per save.
    if (!fromStorage && !this.AccessLogID && !this.accessLogRequested) {
      this.accessLogRequested = true;
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }
  }

  /**
   * Overrides `ModuleComponent.showRecordLockedOnLoadMessage` rather than touching the shared base
   * class: reaching this route in read-only mode already means `Navigation.routeToPage()`'s own lock
   * modal showed "Record is Locked"/"Form is Locked" and the user chose Open as Read-Only, which is
   * what set `readOnly` in the first place. `setInquiryMode` would otherwise show the same message a
   * second time on load, which reads as a duplicate popup rather than a new discovery.
   *
   * Keyed on `isInquiryMode` (restored in `restoreReadOnlyMode`) rather than a function-code compare,
   * because this screen has no inquiry code to compare against.
   */
  protected showRecordLockedOnLoadMessage(formdata: FocusCriteriaDefn): void {
    if (this.isInquiryMode) {
      return;
    }
    super.showRecordLockedOnLoadMessage(formdata);
  }

  private setEntryInquiryCodes(EC: MidasFunctions, IC: MidasFunctions): void {
    this.entryCode = EC;
    this.inquiryCode = IC;
  }

  setHeaderItems() {
    let endsWithAt: boolean = false;
    if (this.theForm?.value?.name?.includes('@')) {
      endsWithAt = true;
    }
    this.headerContextMenu = this.formDefinitionService?.setHeaderItems(
      endsWithAt,
      this.serverFormOID,
      this.functionCode,
      this.fieldsTabData?.length
    );
  }

  onHeaderMenu(menuItemKey): void {
    switch (menuItemKey.detail) {
      case 'View qualifying criteria':
        //open model pop up
        this.openQCModal();
        break;
      case 'Activate form':
      case 'Deactivate form':
        this.enableEditBInfo();
        this.nameFieldValue(menuItemKey.detail);
        break;
      case 'Delete':
        this.deleteForm();
        break;
    }
    return;
  }

  openQCModal() {
    const modalOptions = Utilities.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: quickMenu.qcDisplay + this.name,
        FocusID: this.serverFormOID,
      },
      'qualifying-criteria-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    this.focusResInnerRef = this.modalService.show(QualifyingCreteriaModalComponent, modalOptions);
  }

  nameFieldValue(selectedValue: string) {
    let fieldValue = this.theForm?.getRawValue()?.name;
    if (selectedValue === 'Deactivate form') {
      this.maxcount = 36;
      this.theForm?.patchValue({
        name: fieldValue + '@',
      });
    } else {
      this.maxcount = 35;
      this.theForm?.patchValue({
        name: fieldValue?.replaceAll('@', ''),
      });
    }
  }

  private setFormDefinitionForm() {
    let SelectedForm: { [key: number]: string };
    const code = this.isRDE ? 'RDE' : this.functionCode;
    switch (code) {
      case 'RDE':
        SelectedForm = RDEFormDefinitionTabs;
        break;
      case MidasFunctions.ESD:
        SelectedForm = UFFormDefinitionTabs;
        break;
      case MidasFunctions.FD:
        SelectedForm = FocusFormDefinitionTabs;
        break;
      case MidasFunctions.MRS:
        SelectedForm = MRSFormDefinitionTabs;
        break;
      default:
        SelectedForm = null;
    }
    return SelectedForm;
  }
  public getFocusDefinitionType() {
    if (this.functionCode === MidasFunctions.FD) {
      let FDOptions = new Array();
      FDOptions.push({ FocusDefnType: FocusDefnType?.Patient, type: FocusDefnType?.Patient });
      FDOptions.push({ FocusDefnType: FocusDefnType?.Encounter, type: FocusDefnType?.Encounter });
      FDOptions.push({ FocusDefnType: FocusDefnType?.Process, type: FocusDefnType?.Process });
      this.fdList = [...FDOptions];
    }
  }

  /**
   * The "Add Row" menu: top, bottom, and below the selected row — the same three positions as the
   * Rules tab's `Add rule` menu (`RulesTabService.getAddRuleMenuItems`), icons included.
   *
   * `Add below selected` is disabled while the Fields grid has no selection, so the menu never offers
   * an insert point it can't resolve. Rebuilt on the Add Row click (and `menuOpen`), so it reads the
   * selection as it is when the menu opens.
   *
   * "Add above selected" is no longer offered; `onbuttonMenuClick` still handles its `AddSelected`
   * key and the service still exposes `triggerAddaboveselectedRow()` / `disableAddabove`, because
   * both fields tabs subscribe to that trigger.
   */
  protected getMenuList() {
    const hasSelection = (this.fieldsTabComponent?.selectedIndex ?? -1) >= 0;
    this.items = [
      { text: 'Add to top', icon: 'pi si-arrow-up', key: 'AddTop', disabled: false },
      { text: 'Add to bottom', icon: 'pi si-arrow-down', key: 'AddBottom', disabled: false },
      { text: 'Add below selected', icon: 'pi si-arrow-down-right', key: 'AddBelow', disabled: !hasSelection },
    ];
  }

  private setHeaderSectionConfig() {
    this.draft = this.theForm?.getRawValue()?.draft;
    this.theForm.get('draft').setValue(this.draft);

    this.authentication = this.theForm?.getRawValue()?.authentication;
    this.theForm.get('authentication').setValue(this.authentication);

    if (!this.isEdit) {
      this.deftype = this.theForm.get('focusDefnType').value;
      this.theForm.get('focusDefnType').setValue(this.deftype);
    }
    this.displayDeactivatedItems = this.theForm?.getRawValue()?.displayDeactivatedItems;
    this.theForm.get('displayDeactivatedItems').setValue(this.displayDeactivatedItems);
    this.preview = this.theForm?.getRawValue()?.preview;
    this.theForm.get('preview').setValue(this.preview);
  }
  /**This method is used to store initial formname */
  private setFormNameReference() {
    if (this.formDefinitionService?.formNameRef === '' || this.formDefinitionService?.formNameRef === undefined) {
      this.formDefinitionService.formNameRef = this.openService?.userSelectedValue
        ? this.openService?.userSelectedValue
        : this.name;
    }
  }

  public updatefocusDefn(event): void {
    this.fieldTabService.formType = event?.value;
  }

  public deleteForm(): void {
    // AB#1793203: a system focus cannot be deleted (legacy `UserFormDefinition.vb:8237-8240`).
    if (this.systemFocus) {
      return;
    }
    if (
      this.theData?.StandardFileNumber === '' ||
      this.theData?.StandardFileNumber === null ||
      this.theData?.StandardFileNumber === 'NaN'
    ) {
      this.theData.StandardFileNumber = '0';
    }
    this.subSink.sink = this.coreFS
      ?.getIndicatorMsg(this.formOID, parseInt(this.theData?.StandardFileNumber), this.functionCode)
      .pipe(
        mergeMap((indicators) => {
          if (indicators?.Message?.length > 1) {
            this.handleMultipleMessages(indicators?.Message);
            return EMPTY;
          } else {
            if (this.functionCode === MidasFunctions.ESD) {
              return this.focusService.getUserFormDefnNoOfExtScreenEntries(parseInt(this.theData?.StandardFileNumber));
            } else {
              return this.focusService.getUserFormDefinitionNumberOfEntries(this.formOID);
            }
          }
        })
      )
      .subscribe((caseCount) => this.handleCaseCount(caseCount));
  }

  public handleMultipleMessages(messages: string): void {
    const indMsg = this.setMessage(messages);
    const modalOptions = this.formDefinitionService?.modalWindowConfig(indMsg, false, true);
    // The blocking-indicator list is unbounded (one line per indicator), so cap the dialog to the
    // viewport and scroll only the message — icon/title and the OK button stay in view.
    if (modalOptions) {
      modalOptions.class += ' message-dialog-scroll';
    }
    this.modalService?.show(MessageComponent, modalOptions);
  }

  private setMessage(message) {
    let msAllGridMsg: string = '';
    message?.split('\r\n').forEach((data) => {
      msAllGridMsg += data + '<br/>';
    });
    return msAllGridMsg;
  }

  public handleCaseCount(caseCount: number): void {
    let message = '';
    let modalOptions = null;
    if (this.isEsd && caseCount > 0) {
      // User Fields: one dialog carrying the record count (legacy asks twice, `:8813-8837`; D-11).
      // Plural for every n > 0, as legacy words it.
      message = this.displayName.trim() + deleteFMsg.ufDataMidMsg + caseCount + deleteFMsg.ufDataEndMsg;
      if (['90', '91'].includes(String(Number(this.theData?.StandardFileNumber)))) {
        message += '<br/><br/>' + deleteFMsg.ufTemplateMsg;
      }
    } else if (this.isMrs) {
      // Medical Records Definition (Q6, D-17): legacy's two prompts (`FocusDefinition.vb:2832-2845`) as one
      // OK/Cancel dialog — "<name> will be deleted.", plus the case count when the definition holds entry data.
      const name = this.displayName.trim();
      message =
        caseCount > 0
          ? name +
            constantMedicalRecordsDefinition.deleteCasesMid +
            caseCount +
            constantMedicalRecordsDefinition.deleteCasesEnd
          : name + constantMedicalRecordsDefinition.deleteConfirmEnd;
    } else if (caseCount === 1) {
      message =
        deleteFMsg?.caseStMsg + caseCount + ' case ' + deleteFMsg?.caseMidMsg + this.name + deleteFMsg?.caseEMsg;
    } else if (caseCount > 1) {
      message =
        deleteFMsg?.caseStMsg + caseCount + ' cases ' + deleteFMsg?.caseMidMsg + this.name + deleteFMsg?.caseEMsg;
    } else {
      message = deleteFMsg?.messageDel + this.name + deleteFMsg?.messageDelEnd;
    }
    modalOptions = this.formDefinitionService?.modalWindowConfig(message, true, true);
    this.validateValue = this.modalService?.show(MessageComponent, modalOptions);
    this.subSink.sink = this.modalService?.onHide?.subscribe(() => {
      if (this.validateValue?.content?.value === 'OK') {
        this.DeletingFormIfOk();
      }
    });
  }

  public DeletingFormIfOk() {
    // Posted BEFORE the delete request goes out, not from its response handler — the same shape
    // `saveDefinition` uses for Save & Close, and for the same reason. Delete closes the pill
    // immediately on success: `closePill` navigates, `ngOnDestroy` runs `subSink.unsubscribe()`, and an
    // audit POST issued a few statements earlier is still in flight and gets cancelled
    // (AB#1731676/AB#1733989, and `ModuleComponent.logAccessOnSave`'s own note). Issuing it here gives
    // it the whole round-trip of the delete call as a head start.
    //
    // Accepted trade-off, identical to the save path's: the row is posted before the delete is known to
    // have succeeded, so a failed delete leaves a delete row behind. That is why this call mutates no
    // component state — `AccessLogSaved` is set in the success handler below, exactly as
    // `saveDefinition` sets it at `:993` rather than up front.
    this.logDeleteAccess();
    this.subSink.sink = this.focusService
      ?.proceduceDeleteForm(this.formOID, parseInt(this.theData?.StandardFileNumber), this.theData?.LockID)
      .subscribe(() => {
        // Legacy's `LogAccessExitGenerically = False` (`UserFormDefinition.vb:8875`): `closePill` runs
        // `cancelForm` -> `leavePage`, and without this the delete row would be chased by a Cancel entry.
        this.AccessLogSaved = true;
        if (this.isEsd) {
          this.afterUserFieldsDeleted();
          return;
        }
        // The listing pill was destroyed when this editor opened, so it cannot observe an event —
        // record the OID on the singleton service *before* `closePill` navigates, because that
        // navigation is what rebuilds the listing and makes it read the set.
        this.formDefinitionService.markDefinitionStale(this.formOID);
        // Raised BEFORE `closePill` for the same reason the audit row is issued early: this component is
        // destroyed by the navigation. The toast host is `<cm-app-toast>` in the app shell
        // (`app.component.html:12`), so the notification outlives this pill — but the `next()` that feeds
        // it has to happen while we are still alive. `this.name` is the same source the confirm modal
        // (`handleCaseCount`) and the delete audit row (`logDeleteAccess`) read (AB#1765616).
        //
        // Scoped to `FD`: this editor is shared with the User Field (`ESD`) and RDE definition screens,
        // and "Focus study" is not what those records are called. No wording has been directed for them,
        // so they keep their existing (silent) behaviour rather than inherit a wrong noun.
        if (this.functionCode === MidasFunctions.FD) {
          this.toastService?.genericToast(`Focus study ${this.name} deleted`, '', 'success');
        } else if (this.isMrs) {
          // D-17 noun; the display name, so the `@` deactivation marker is not shown as text.
          this.toastService?.genericToast(
            constantMedicalRecordsDefinition.deletedToast(this.displayName.trim()),
            '',
            'success'
          );
        } else if (this.isRDE) {
          // D-26: "<Type> RDE <name> deleted." — Type is the listing's `Type` column label (D-13).
          const origin = this.rdeOriginForCode(this.functionCode);
          const typeLabel = origin ? RDE_TYPE_LABEL[origin] : undefined;
          const prefix = typeLabel ? `${typeLabel} RDE ` : '';
          this.toastService?.genericToast(`${prefix}${this.name} deleted.`, '', 'success');
        }
        // `closeDirty`: the record no longer exists, so an edited-but-unsaved form must close the same way
        // a saved one does — without `cancelForm`'s "Unsaved Changes / Save Changes?" prompt, which would
        // otherwise start a save of the definition that was just deleted.
        this.openItemsService?.closePill(this.footerItemIndex, true);
        this.deleteDataFromStorage();
      });
  }

  /**
   * The delete audit row. Legacy's field values, from `Focus/UserFormDefinition.vb:8863-8875`: no
   * `Action` (the audit report shows an empty `Action:` column), `DataSaved` true, and the focus name
   * suffixed ` ** Deleted **`. The suffix belongs on `FocusName` and nowhere else — that is the field
   * Cache stores for a Focus Definition and the one the report renders (`src/mac/mmAccessLog.MAC:121`).
   *
   * `EntryLog: true` is a **deliberate divergence** from legacy, which posts this as an exit log against
   * `AccessLogID`. A new standalone row is required instead: an exit log rewrites the entry row's
   * associated-log pointer (`mmAccessLog.MAC:139-140`), which is the same mechanism that made repeat
   * saves invisible in the audit report. The load-time Access row is still closed, separately, by
   * `closeAccessLog` when `closePill` tears the page down.
   *
   * `OID` is inert on an entry row (Cache writes piece 15 empty and skips the pointer update,
   * `mmAccessLog.MAC:118-119`); it carries the deleted definition's OID only for symmetry with
   * `postAsNewEntry` (modulecomponent.ts:1215).
   *
   * Posted through `addNoActionAuditLog` because `accessLogAdd` drops a null-`Action` row
   * (modulecomponent.ts:1298).
   *
   * Called from `DeletingFormIfOk` **before** the delete request, not from its response handler — see the
   * note there. Deliberately mutates no component state for that reason, mirroring
   * `ModuleComponent.logAccessOnSave`.
   */
  private logDeleteAccess(): void {
    this.accessLog.Action = null;
    this.accessLog.DataSaved = true;
    this.accessLog.EntryLog = true;
    this.accessLog.OID = this.serverFormOID;
    this.accessLog.FunctionCode = this.functionCode;
    // `this.name` is the live name, including any trailing `@` deactivation marker — the same thing
    // legacy's `mobjFocDefn.Name` carries at this point.
    this.accessLog.FocusName = `${this.name} ** Deleted **`;
    this.accessLog.Application = AccessLogApplication.Web;
    // AB#1778958: not on subSink - the delete closes the pill, whose teardown cancelled the post (and its exit)
    this.accesslogService.addNoActionAuditLog(this.accessLog).subscribe({
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /**
   * User Fields delete result (U-6 / D-11): **stay on the same pill** as a blank Draft — deliberately not
   * the Focus flow, which closes the pill. The Delete audit row was already posted and `AccessLogSaved`
   * set by `DeletingFormIfOk`; the server released the lock (`ProceduceDeleteForm` → `LockRelease`), so
   * it is not released again here.
   */
  private afterUserFieldsDeleted(): void {
    const name = this.displayName.trim();
    const wasRdeLinked = this.isRdeLinkedDefinition();
    // Keyed on the OID *and* the file number, so the listing refetches this row when the user returns.
    this.formDefinitionService.markDefinitionStale(this.formOID, this.theData?.StandardFileNumber);
    this.resetToBlankUserFieldsDraft();
    this.toastService?.genericToast(
      deleteFMsg.ufDeletedMsg,
      name,
      'success',
      wasRdeLinked ? `Update all RDE Definitions referencing ${name} — its User Fields were deleted` : undefined
    );
  }

  /**
   * Resets this pill to the screen's new-definition state after a delete, through the same path a
   * brand-new definition takes: the pill moves to the screen's fixed slot `-StandardFileNumber` (D-12 —
   * the slot the listing opens an undefined screen on, so a later listing click activates this pill),
   * the Fields and Rules tabs are torn down, the store is re-seeded empty and the tabs are revealed again.
   */
  private resetToBlankUserFieldsDraft(): void {
    const fileNumber = this.theData?.StandardFileNumber;
    // Before `isDataLoaded` drops: `rewriteURL` writes through to the (still rendered) Fields tab.
    this.rewriteURL(-Math.abs(Number(fileNumber)));
    this.isEdit = false;
    this.isDataLoaded = false;
    this.cdRef.detectChanges();

    this.theData = {
      OID: 0,
      Name: this.theForm?.getRawValue()?.name,
      Draft: true,
      LockID: -1,
      LockMessage: '',
      StandardFileNumber: fileNumber,
    };
    this.openItemsService?.setItemLockId(this.footerItemIndex, 0);
    this.theForm?.get('OID')?.setValue(0);
    // `loadData` disables `draft` once a UF definition is Active; a fresh Draft can be activated again.
    this.theForm?.get('draft')?.enable({ emitEvent: false });
    this.theForm?.get('draft')?.setValue(true);
    this.draft = true;
    this.displayDeactivatedItems = false;
    this.theForm?.get('displayDeactivatedItems')?.setValue(false);
    (this.theForm?.get('fieldsTab') as FormArray)?.clear();
    (this.theForm?.get('rulesTab') as FormArray)?.clear();
    this.fieldsTabData = [];
    this.rulesTabData = [];
    this.setDefaultFormsTabValues();
    this.formDefinitionService.fieldActiveStatusChanged = false;
    // A-12: the pill is a *new* definition now, so the new-definition audit rules apply from here on.
    this.AccessLogID = 0;
    this.AccessLogSaved = false;
    this.theForm?.markAsUntouched();
    this.theForm?.markAsPristine();
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.setHeaderSectionConfig();

    this.indexDbService
      .addDataIntoStore(this.storeName, { Criteria: [] })
      .catch(() => undefined)
      .then(() => this.revealLoadedForm());
  }

  private buildTheData(data) {
    if (data) {
      const theData: theDataInterface = {
        OID: data.OID,
        Name: data?.Name,
        Draft: data?.Draft,
        LockID: data?.LockID,
        LockMessage: data?.LockMessage,
        StandardFileNumber: data?.StandardFileNumber,
      };
      return theData;
    } else {
      return {
        OID: 0,
        Name: this.theForm?.value?.name,
        Draft: this.draft,
        LockID: -1,
        LockMessage: '',
        StandardFileNumber: this.newDefinitionStandardFileNumber(),
      };
    }
  }

  /**
   * The standard file number a **new** User Fields definition is saved against; `''` for every other
   * case (FD/RDE carry none, and an existing definition reads its own from the server).
   *
   * The listing seeds `openItemsService.standardFileNumber` (already the last two digits, exactly as the
   * retired selector modal seeded it) just before it navigates, so it is read at mount. When there is no
   * seed, the slot `-StandardFileNumber` the listing opened the pill on is the fallback, sliced the same
   * way. A post-delete reset builds its `theData` itself and does not come through here.
   */
  private newDefinitionStandardFileNumber(): string {
    if (this.functionCode !== MidasFunctions.ESD || !this.isNewFormSlot) {
      return '';
    }
    const seeded = this.openItemsService?.standardFileNumber;
    if (seeded) {
      return String(seeded);
    }
    return this.formOID < 0 ? String(Math.abs(this.formOID)).slice(-2) : '';
  }

  getSessionData() {
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      formOID: this.formOID,
      formName: this.theForm?.getRawValue()?.name ? this.theForm?.getRawValue()?.name : this.name,
      accessLogID: this.AccessLogID,
      accessExitPosted: this.accessExitPosted,
      isDirty: this.theForm.dirty,
      rdeSaveOptions: this.theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions,
      qualifyingCriteria: this.theForm?.getRawValue()?.qualifyingTab?.qualifyingCriteria,
      invalidTabAndFields: this.invalidTabAndFields,
      forms: this.theForm?.getRawValue()?.formTab,
      displayDeactivatedItems: this.theForm?.getRawValue()?.displayDeactivatedItems
        ? this.theForm?.getRawValue()?.displayDeactivatedItems
        : this.displayDeactivatedItems,
      draft: this.theForm?.getRawValue()?.draft,
      authentication: this.theForm?.getRawValue()?.authentication
        ? this.theForm?.getRawValue()?.authentication
        : this.authentication,
      preview: this.theForm?.getRawValue()?.preview ? this.theForm?.getRawValue()?.preview : this.preview,
      previewScreenDate: this.theForm.getRawValue()?.previewScreen?.reviewDate,
      // Carry the work-copy handle so a restore path (which skips `loadData`) can re-seat
      // `FieldTabService.workId` for the Rules-tab `FocusDefnConditions` lookup.
      workId: this.fieldTabService?.workId,
      theData: this.buildTheData(this.theData),
      Criteria: this.theForm?.getRawValue()?.fieldsTab,
      // The Fields-tab row the user was editing. Without it the row came back rendered as *labels* —
      // the grid's read-only cell template — because `isRowActive` is keyed off the selected row, so an
      // unfinished row reappeared as a blank line under two red `Required` messages with no editor to fix
      // them in. Alongside `selectedRuleIndex`/`ruleBuilderMode`, which restore the Rules tab the same way.
      selectedFieldIndex: this.fieldsTabComponent?.selectedIndex ?? -1,
      // D-12 — `getRawValue()`, not `value`: a disabled control (a read-only system rule) is omitted from
      // `value`, so restoring from it would drop those rows entirely.
      Rules: (this.theForm?.get('rulesTab') as FormArray)?.getRawValue(),
      selectedRuleIndex: this.rulesTab?.selectedIndex ?? -1,
      ruleBuilderMode: this.rulesTab?.builderMode,
      defType: this.theForm?.getRawValue()?.focusDefnType ? this.theForm?.getRawValue()?.focusDefnType : this.deftype,
      existingName: this.formDefinitionService?.formNameRef,
      fieldActiveStatusChanged: this.formDefinitionService?.fieldActiveStatusChanged,
      newFormStatus:
        this.name !== '' && !this.formDefinitionService?.enableEditInfo ? false : this.openItemsService?.newPageStatus,
      activeIndex: this.activeIndex,
      enableEditInfo: this.formDefinitionService?.enableEditInfo,
      screenMode: this.screenMode,
      readOnly: this.isInquiryMode,
      systemFocus: this.systemFocus,
      rdeRequiredPreloaded: this.rdeRequiredPreloaded,
      rdeFieldIdByLfn: this.rdeFieldIdByLfn,
      showInactiveItems: this.showInactiveItems,
    };
  }

  private rewriteURL(OID) {
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    this.fieldsTabComponent.formOID = OID;
    this.formOID = OID;
    this.isEdit = true;
    // `entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID`. The function code is rewritten
    // too, not just the OID: a combined-listing create (`RDED`) was rekeyed to its type's code by
    // `applyRdeEntryCode` through `location.go`, which the router never sees — so `router.url` still
    // carries `RDED`, and keeping its segment saved the pill under `RDED/…/<OID>` while its fields were
    // cached under `<type>|<index>`. Restoring that pill then read the empty `RDED|<index>` store.
    segments[segments.length - 5].path = this.functionCode;
    segments[segments.length - 2].path = OID;
    let componentKey =
      this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + OID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }
}
