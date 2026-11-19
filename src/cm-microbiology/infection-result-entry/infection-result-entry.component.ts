import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DoCheck,
  EffectRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import {
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  MidasFunctions,
  MicrobiologyResults,
  MicrobiologyResultsExtendedScreenTuple,
  MicroResultsList,
  PatLUResultsEncounter,
  PatLUResultsPatient,
  ReporTrackDocumentListQuery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { Navigation } from 'src/cm-core/classes/navigation';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  DUPLICATE_RESULT_ID_MESSAGE,
  InfectionEpisodeFromMicrobiologyNavParams,
  MicrobiologyStorageEntity,
  MicrobiologyTabHeaders,
  MicrobiologyTabs,
} from 'src/cm-model/microbiology';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { MicrobiologyService } from 'src/cm-services/microbiology/microbiology.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { firstValueFrom, forkJoin, Observable, of, Subscription } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, filter, finalize, map, switchMap } from 'rxjs/operators';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { InfectionAttachedDialogComponent } from '../infection-attached-dialog/infection-attached-dialog.component';
import { ResponsesTabComponent } from './responses-tab/responses-tab.component';
import { InterfaceTabComponent } from './interface-tab/interface-tab.component';
import { OrganismsTabComponent } from './organisms-tab/organisms-tab.component';
import { GeneralTabComponent } from './general-tab/general-tab.component';
import { InfectionResultEntryTestIds } from './infection-result-entry.testids';

/**
 * Name of the microbiology comment field as registered in the ^MIDIC(2077,"B") Cache global — this is
 * what the "Secure Comments" site setting is keyed on, and what GetSecureCommentInfo looks up. The name
 * must match the Cache entry exactly: an unknown name simply comes back unsecured, which makes a secured
 * field silently behave as a plain comment. Sibling modules use the same `<CLASS>.<FIELD>` shape
 * (INFECTIONCONTROL.COMMENTS, DRUGTHERAPY.COMMENTS, ENCOUNTER.ENCOUNTERCOMMENTS).
 */
const MICRO_COMMENTS_SECURE_FIELD = 'MICROBIOLOGYRESULTS.COMMENTS';

@Component({
  standalone: true,
  selector: 'cm-app-infection-result-entry',
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    GenerateDocumentsComponent,
    GeneralTabComponent,
    OrganismsTabComponent,
    InterfaceTabComponent,
    ResponsesTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './infection-result-entry.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./infection-result-entry.component.scss'],
})
export class InfectionResultEntryComponent
  extends ModuleComponent<MicrobiologyResults, MicrobiologyStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, DoCheck
{
  /** Test IDs for e2e testing */
  public readonly testIds = InfectionResultEntryTestIds;

  override documentLength: number = 0;
  public documentSidebarEnabled: boolean = false;
  public storageKey: string;
  public valueData: ReporTrackDocumentListQuery;
  countEffect: EffectRef;
  moduleInitialized = signal(false);
  showDetailView = signal(false);
  resultsList = signal<MicrobiologyResults[]>([]);
  selectedResult = signal<MicrobiologyResults | null>(null);
  isInterfaced = signal(false);
  /** True when opened via Infection Control's Microbiology Results "More…" grid — legacy is read-only
   *  except Result Review Status/Comments on EVERY such launch, regardless of `InterfaceTransaction`
   *  (`InfectionResult.vb:582-590`). Carried as a `?host=` query param (F8 / D-14). */
  hostLaunched = signal(false);
  /** The combined "read-only except Result Review Status + Comments" decision (F8), independent of
   *  full inquiry mode (which disables the whole form, Review Status included, elsewhere). */
  readOnlyExceptReviewStatus = computed(() => this.hostLaunched() || this.isInterfaced());
  showInterfaceTab = signal(false);
  showResponsesTab = signal(false);
  canCreateInfection = signal(false);
  canViewAttached = signal(false);
  /** True once the Organisms/Antibiotics tab has been selected at least once — gates its @defer block. */
  hasSelectedOrganismsTab = signal(false);
  /** Selected organism row handed DOWN to the Organisms tab. Written only while restoring the pill, i.e.
   *  before that tab mounts, and deliberately kept separate from `currentOrganismIndex`: this one is a
   *  template binding, so letting the child's own `(selectedOrganismIndexChanged)` update it would change
   *  an already-checked binding from inside change detection (NG0100). */
  restoredOrganismIndex: number = -1;
  /** Live selected organism row reported by the Organisms tab — the value `getDataToStore()` persists. */
  private currentOrganismIndex: number = -1;
  MicrobiologyTabs = MicrobiologyTabs;
  /** Drives <sympl-tabs active-index>. Set whenever the detail view (re)mounts — from a restored pill
   *  (resolveInitialActiveTabIndex()) or a fresh/new result (always General) — so the tab strip mounts
   *  directly on the right tab instead of flashing General first and then jumping. */
  initialActiveTabIndex = signal(0);
  /** Tab heading text keyed the same way invalidTabAndFields/isTabValid() key it (see the template's
   *  sympl-tab name= attributes) — used to resolve a tab key to/from the persisted heading string. */
  private static readonly TAB_HEADINGS: Record<string, string> = {
    General: 'General',
    Organisms: 'Organisms / Antibiotics',
    Interface: 'Interface transaction',
    Responses: 'Responses',
    UserFields: 'User Fields',
  };
  loadedUserFields = signal(false);
  /** True when the form has been fully loaded and populated */
  isFormLoaded = signal(false);
  /** Local signal mirror of the inherited (plain-field) extScreenData, so the template can react to it. */
  extScreenDataSig = signal<UserFormForm | null>(null);
  /** Name of the currently active sympl-tab, updated from (selectedTabWithInfo) */
  activeTabName: string;
  microResultForm: UntypedFormGroup;
  moduleInfo: ModuleInfo;
  documentGenerateSelected: string = null;
  /** Entry function code (MICE) even in Inquiry mode — documents are registered under MICE, not MICI */
  functionCodeDocumentList: MidasFunctions;
  /** Track sidebar states for persistence across pill navigation (similar to discharge planning pattern) */
  public lastCommentStatus: boolean = false;
  public lastDocumentStatus: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  /** Track whether old comments exist for proper sidebar initialization */
  private hasOldComments: boolean = false;
  /** Guards registerForSidebarComments() against subscribing twice: a second subscription replays the
   *  current sidebar status/value and re-dirties Comments right after a save marks the form pristine. */
  private commentsSidebarRegistered: boolean = false;
  /** SaveOnly configuration value: 1 = Save only (don't close), null = Save & Close */
  public saveOnly: number | null;
  /** Flag to indicate infection episode should be created after successful save */
  private createInfectionAfterSave: boolean = false;
  /** Flag to indicate attached episodes dialog should be shown after successful save */
  private viewAttachedAfterSave: boolean = false;
  /** Parameters to pass to viewAttachedEpisodes after save */
  private viewAttachedParams: { closeForm: boolean; readonly: boolean } = { closeForm: false, readonly: true };
  /** Guards the saveOrTabDeferGeneric trigger below — mirrors renderedUF in Infection Control so
   * the deferred cm-tab-user-fields build fires exactly once, on first selection of the tab. */
  private renderedUF: boolean = false;
  /** Restored from pill storage — whether the User Fields tab had already been visited before navigating away. */
  private storedRenderedUf: boolean;
  /** True when the entered Result ID is already assigned to another microbiology result. */
  duplicateResultID = signal(false);
  /** Last Result ID sent to the uniqueness check — keeps the loaded value from triggering a lookup. */
  private resultIDChecked = '';
  /** Debounce on the Result ID uniqueness check so it is not called on every keystroke. */
  private static readonly RESULT_ID_CHECK_DEBOUNCE_MS = 300;

  generateDocumentsComponent = viewChild(GenerateDocumentsComponent);

  private readonly location = inject(Location);

  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private microbiologyService: MicrobiologyService,
    public documentService: DocumentService,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected encounterService: EncounterService,
    protected rulesService: RulesService,
    protected toastService: ToastNotificationService,
    protected uiControlComponentService: UIControlComponentService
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
      CMFunctionsTree.MicroResult,
      helpService,
      toastService,
      undefined,
      uiControlComponentService
    );
    this.microResultForm = this.theForm;

    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount && this.valueData) {
        this.countOfList(this.valueData);
      }
    });
  }

  protected getReactiveForm(): UntypedFormGroup {
    return this.createForm();
  }

  /**
   * beforeOnInit() (ModuleComponent) calls loadTheData() then unconditionally calls
   * assignFields(false) in the same synchronous tick — but loadTheData() here only KICKS OFF an
   * async fetch (fetchResultWithExtScreen/getNextMicroResultID), so this.theData is still
   * undefined at that point. Left unguarded, the base onAssignedField(false) would fire
   * accessLogAdd() with an undefined theData, posting a blank (no patient/facility) Access
   * entry once per page load — the "Reporting/Other Functions" entries with no data.
   * Certification and Support Services Entry guard the same base-class call for the same reason.
   * The real Access entries are logged once data actually arrives: onResultLoaded() (existing
   * results) or the later assignFields(false) call from loadExtScreenDataForNewResult() (new
   * results, where this.theData is already populated).
   */
  protected onAssignedField(fromStorage?: boolean): void {
    if (this.theData || fromStorage) {
      super.onAssignedField(fromStorage);
    }
  }

  async ngOnInit(): Promise<void> {
    this.isInquiryMode = this.route.snapshot.paramMap.get('FunctionCode') === MidasFunctions.MICI;
    this.hostLaunched.set(!!this.route.snapshot.queryParamMap.get('host'));
    this.canCreateInfection.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('IE', true, false, true, false)
    );
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    // beforeOnInit() resolves the secure-comment flags (setSecureCommentsSettings) before it loads the
    // result, so they are already right by the time the comments side panel is registered.
    await this.beforeOnInit();
    this.watchResultIDChanges();
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }

    // beforeOnInit() can restore the component from pill session storage. Build the
    // document-list context only after that restore so patient/encounter/episode
    // and the function code used by the document list are the restored values.
    this.initDocumentList();

    window.addEventListener('storage', this.storageListener);
  }

  ngDoCheck(): void {
    if (this.microResultForm?.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();

    // Reopen the comments side panel the pill was left on. Registration itself happens from the load
    // paths (initializeDetailView/initNewResult) — i.e. AFTER the comment value is on the form — so
    // `hasOldComments` is right; a restored pill has already been populated by assignDataFromStorage,
    // so register it here instead, and only after the status has been raised: `showCommentSidebar` is a
    // BehaviorSubject, so the subscription then replays this `true` rather than the outgoing module's
    // `false`.
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.microResultForm?.get('CommentsTab.Comments')?.setValue(this.selectedResult()?.Comments ?? '');
      }
      this.registerForSidebarComments();
    }, 100);

    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }

    this.registerForSidebarDocument();

    // super.ngAfterViewInit() above unconditionally clicks tab 0 (selectTab(0)). Undo that
    // synchronously — not via setTimeout — so the DOM settles on initialActiveTabIndex() before the
    // browser's next paint instead of visibly flashing General first and then jumping.
    const index = this.initialActiveTabIndex();
    if (index > 0) {
      this.selectTab(index);
    }
  }

  ngOnDestroy(): void {
    // Save sidebar states before closing (for persistence when switching pills)
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;

    // Close the comment sidebar when the form is closed
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }
    // Close the document sidebar when the form is closed
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }
    this.coreService.countOfDocument?.set(false);
    this.countEffect?.destroy();
    window.removeEventListener('storage', this.storageListener);

    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }

    this.closeModalsOnLogout(this.authenticationService.isUserLoggedIn());
    super.ngOnDestroy();
  }

  /** Required abstract implementation: save the form */
  public saveForm(): void {
    this.saveResult();
  }

  /** Required abstract implementation: clean up form on close */
  protected cleanUpForm(): void {
    this.showDetailView.set(false);
    this.selectedResult.set(null);
    this.resultsList.set([]);
  }

  /** Required abstract implementation: get data for session storage */
  protected getDataToStore(): MicrobiologyStorageEntity | string {
    if (this.selectedResult()) {
      this.buildData();
    }
    return {
      theData: this.selectedResult(),
      extScreenData: this.extScreenDataSig(),
      patient: this.patient,
      isInquiryMode: this.isInquiryMode,
      hostLaunched: this.hostLaunched(),
      commentSidebarState: this.lastCommentStatus,
      documentSidebarState: this.lastDocumentStatus,
      isInvalidDocSidebar: this.isInvalidDocSidebar,
      isDirty: this.microResultForm?.dirty,
      selectedTab: this.selectedTab,
      loadedUserFields: this.loadedUserFields(),
      userfieldsClicked: this.renderedUF,
      selectedOrganismIndex: this.currentOrganismIndex,
    } as MicrobiologyStorageEntity;
  }

  /** Tracks the Organisms tab's selected row for `getDataToStore()`. */
  onOrganismSelectionChanged(index: number): void {
    this.currentOrganismIndex = index;
  }

  /** Merges the current (possibly unsaved) form values into selectedResult() so navigating away and back retains in-progress edits. */
  private buildData(): void {
    const current = this.selectedResult();

    // Defensive check: if no current result exists, skip building data
    if (!current) {
      return;
    }

    const general = this.microResultForm.get('GeneralTab').getRawValue();
    const comments = this.microResultForm.get('CommentsTab').value;
    const organisms = this.microResultForm.get('OrganismsTab.Organisms').value;

    this.selectedResult.set({
      ...current,
      ResultID: general.ResultID,
      CollectDate: general.CollectDate,
      CollectTime: general.CollectTime,
      CollectLocation: general.CollectLocation,
      CollectRoom: general.CollectRoom,
      CultureSite: general.CultureSite,
      CultureSource: general.CultureSource,
      DiagnosticTest: general.DiagnosticTest,
      OrderingProvider: general.OrderingProvider,
      OrderNumber: general.OrderNumber,
      ReceivedDate: general.ReceivedDate,
      ReceivedTime: general.ReceivedTime,
      ResultReviewStatus: general.ResultReviewStatus,
      ResultStatus: general.ResultStatus,
      ResultStatusDate: general.StatusDate,
      ResultStatusTime: general.StatusTime,
      Comments: comments.Comments,
      Organisms: organisms,
      OID: current.OID,
      LockID: current.LockID,
      LockMessage: current.LockMessage,
    });
    this.theData = this.selectedResult();

    // Keep the User Fields snapshot in sync with the live form so an in-progress
    // edit (e.g. clearing a mandatory date) survives a full pill destroy/recreate
    // on home navigation, not just an in-page tab switch.
    if (this.child) {
      this.extScreenDataSig.set(this.child.userFieldsData());
    }
  }

  /** Restore component state from pill session storage */
  protected assignDataFromStorage(storedData: MicrobiologyStorageEntity): void {
    if (!storedData) return;
    this.moduleInitialized.set(true);
    this.patient = storedData.patient;
    this.patientService?.setPatient(this.patient);
    this.selectedResult.set(storedData.theData);
    this.theData = this.selectedResult();
    if (this.selectedResult()?.OID) {
      this.episodeOID = this.selectedResult().OID;
    }

    // Restore inquiry mode state — but only if function code is actually inquiry mode
    const isEntryFunction = this.route.snapshot.paramMap.get('FunctionCode') === MidasFunctions.MICE;
    if (storedData.isInquiryMode !== undefined && !isEntryFunction) {
      this.isInquiryMode = storedData.isInquiryMode;
    }

    // Restore the host-launch marker on a pill switch-back (no fresh `?host=` on the restore URL);
    // a genuine fresh "More…" deep link already set it in ngOnInit and takes priority.
    if (storedData.hostLaunched !== undefined && !this.route.snapshot.queryParamMap.get('host')) {
      this.hostLaunched.set(storedData.hostLaunched);
    }

    // Restore sidebar states (similar to discharge planning pattern)
    this.sidebarEnabled = storedData?.commentSidebarState ?? false;
    this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
    this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar ?? false;

    // Restore the document-list open state strictly from the saved sidebar state.
    // isInvalidDocSidebar only represents the invalid/validation state and must
    // not cause the document sidebar to open.
    // Seed BOTH: the tab may never be opened on this visit, and `getDataToStore()` must then still write
    // the selection back rather than clearing it.
    this.restoredOrganismIndex = storedData.selectedOrganismIndex ?? -1;
    this.currentOrganismIndex = this.restoredOrganismIndex;

    this.storedRenderedUf = storedData.userfieldsClicked;
    if (storedData.extScreenData) {
      this.extScreenDataSig.set(storedData.extScreenData);
      this.extScreenData = storedData.extScreenData;
      this.loadedUserFields.set(true);
    } else if (storedData.loadedUserFields) {
      this.loadedUserFields.set(true);
    }

    const result = this.selectedResult();
    if (result) {
      this.isInterfaced.set(!!result.InterfaceTransaction);
      this.showInterfaceTab.set(this.isInterfaced());
      this.showResponsesTab.set(!!(result.Response && result.Response.length > 0));
      this.canViewAttached.set(this.canCreateInfection() && !!result.AttachImportFlag);

      // Re-apply inquiry mode to form only when actually in inquiry mode (similar to risk module pattern)
      if (this.isInquiryMode) {
        super.setInquiryMode(
          result,
          MidasFunctions.MICI,
          MidasFunctions.MICE,
          this.microResultForm,
          'Microbiology Result Entry - Read-Only'
        );
      }

      this.populateForm();
      this.initDocumentList(); // Initialize document list before marking pristine
      // populateForm() re-writes every control, which otherwise always leaves the form dirty on
      // restore — only re-mark it dirty when the user actually had unsaved edits before navigating
      // away (buildData() carried those into storedData.theData; getDataToStore() flagged isDirty).
      if (storedData.isDirty) {
        this.microResultForm.markAsDirty();
        this.isDirty = true;
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
      } else {
        this.microResultForm.markAsPristine();
        this.isDirty = false;
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      }

      // Resolve the tab to reopen on now that showInterfaceTab/showResponsesTab are known — before
      // showDetailView flips true and <sympl-tabs> mounts, so it renders directly on the right tab.
      const visibleKeys = this.getVisibleTabKeys();
      const targetIndex = this.resolveInitialActiveTabIndex(storedData.selectedTab);
      this.initialActiveTabIndex.set(targetIndex);
      if (visibleKeys[targetIndex] === 'Organisms') {
        // Mirrors selectedTabWithInfo(): the @defer block gating the Organisms tab's content only
        // triggers from that click handler, which the restored tab may mount without firing.
        this.hasSelectedOrganismsTab.set(true);
      }

      this.showDetailView.set(true);
      this.isFormLoaded.set(true); // Enable generate document button
    }
    this.isLoading = false;
    this.spinner.hide();
  }

  /** Override: load data after patient lookup — shows episode selection popup */
  protected loadTheData(): void {
    const episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID')) || 0;

    if (episodeOID > 0) {
      this.loadResultByOID(episodeOID);
    } else {
      // No episode selected — create new result (episode selection is handled by patient lookup)
      this.addNewResult();
    }
  }

  /** Get tab references for validation mapping */
  getTabReferences(): { ByField: {}; ByTab?: {} } {
    return {
      // Values must be the numeric tab index — processInvalidSave() maps them back through
      // MicrobiologyTabs to get the tab heading used by isTabValid().
      ByField: {
        ResultID: MicrobiologyTabs.General,
        CollectDate: MicrobiologyTabs.General,
        CollectTime: MicrobiologyTabs.General,
        CollectRoom: MicrobiologyTabs.General,
        CultureSite: MicrobiologyTabs.General,
        OrderNumber: MicrobiologyTabs.General,
        ReceivedDate: MicrobiologyTabs.General,
        ReceivedTime: MicrobiologyTabs.General,
        ResultStatus: MicrobiologyTabs.General,
        StatusDate: MicrobiologyTabs.General,
        StatusTime: MicrobiologyTabs.General,
        // The Organisms FormArray's own invalidity already bubbles up from an invalid row —
        // mapping its control name here is enough for getFirstInvalidField() to flag the tab,
        // the same way a bad GeneralTab leaf field flags General above.
        Organisms: MicrobiologyTabs.Organisms,
      },
    };
  }

  /**
   * The base processInvalidSave() (ModuleComponent) resolves the tab to jump to from the static
   * numeric MicrobiologyTabs index (UserFields = 4) and clicks the button at that DOM position.
   * "Interface transaction"/"Responses" are conditional tabs (@if showInterfaceTab()/
   * showResponsesTab()), so the User Fields tab's actual DOM position shifts and rarely matches
   * that fixed index — the base method's selectTab() call then silently no-ops, leaving the user
   * stuck on their current tab with no visible navigation to the invalid User Fields tab. Infection
   * Control never hits this because all of its tabs are unconditional, so its enum index always
   * matches the DOM position. Re-resolve and click the tab here by its rendered name instead —
   * scoped to this form only, since it's the only one with this tab-shape mismatch.
   */
  public override processInvalidSave(
    tabsEnum: { [key: number]: string },
    displayMessage: boolean = true,
    customForm = null,
    checkForFormArrays = false
  ): void {
    super.processInvalidSave(tabsEnum, displayMessage, customForm, checkForFormArrays);

    // Only step in when User Fields is invalid AND the base method left firstInvalidTab pointing
    // at it (i.e. the General tab — the only tab mapped in getTabReferences().ByField — is valid).
    // Otherwise the base navigation already landed on the correct, unconditionally-positioned tab.
    if (!this.invalidTabAndFields?.has('UserFields') || this.microResultForm.get('GeneralTab')?.invalid) {
      return;
    }

    const tabButtons: HTMLElement[] = Array.from(this.cmAlloyTabs?.nativeElement?.querySelectorAll('li button') ?? []);
    const userFieldsTab = tabButtons.find((button) => button.innerText === MicrobiologyTabHeaders.UserFields);
    userFieldsTab?.click();
  }

  private createForm(): UntypedFormGroup {
    return this.fb.group({
      GeneralTab: this.fb.group({
        ResultID: ['', [this.duplicateResultIDValidator()]],
        CollectDate: [
          '',
          [
            this.customValidators?.dateSyntaxValidator('Collection date'),
            this.customValidators?.notAfterOtherDateValidator('ReceivedDate', 'received date', 'Collection date'),
          ],
        ],
        CollectTime: [
          '',
          [
            this.customValidators?.validateTime(),
            this.customValidators?.notBeforeTimeValidater(
              'CollectDate',
              'ReceivedTime',
              'ReceivedDate',
              'Collection time cannot be after received time'
            ),
          ],
        ],
        CollectLocation: [null],
        CollectRoom: ['', [this.customValidators?.noInvalidCacheCharacters()]],
        CultureSite: ['', [this.customValidators?.noInvalidCacheCharacters()]],
        CultureSource: [null],
        DiagnosticTest: [null],
        OrderingProvider: [null],
        OrderNumber: ['', [this.customValidators?.noInvalidCacheCharacters()]],
        ReceivedDate: [
          '',
          [
            this.customValidators?.dateSyntaxValidator('Received date'),
            this.customValidators?.notBeforeOtherDateValidator('CollectDate', 'collection date', 'Received date'),
          ],
        ],
        ReceivedTime: [
          '',
          [
            this.customValidators?.validateTime(),
            this.customValidators?.notAfterTimeValidater(
              'CollectDate',
              'CollectTime',
              'ReceivedDate',
              'Received time cannot be before collection time'
            ),
          ],
        ],
        ResultReviewStatus: [null],
        ResultStatus: ['', [this.customValidators?.noInvalidCacheCharacters()]],
        StatusDate: ['', [this.customValidators?.dateSyntaxValidator('Status date')]],
        StatusTime: ['', [this.customValidators?.validateTime()]],
      }),
      OrganismsTab: this.fb.group({
        Organisms: this.fb.array([]),
      }),
      CommentsTab: this.fb.group({
        // The comment is edited in the shared side panel, whose cm-comment control rejects the
        // characters Cache cannot store (^ ~ \) — see comment.component.ts:149. That error is only
        // visible inside the panel, so the module-side control has to carry the SAME validator for
        // the toolbar guards to see it: toggleDocumentSidebar() / toggleCommentSidebar() decide
        // whether the Document list may be opened from `CommentsTab.Comments`.invalid, exactly like
        // Quality Management reads `_Abstract` (quality-management.component.ts:790 defines the
        // validator, :433 guards on it). Without it that control could never be invalid, the guard
        // was dead code, and clicking Document list opened the panel on top of an invalid comment.
        // Risk Event, Patient Relations, Drug Therapy and Blood Bank all validate their sidebar
        // comment the same way.
        Comments: ['', [this.customValidators?.noInvalidCacheCharacters()]],
      }),
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** The Result ID currently entered on the General tab. */
  private get currentResultID(): string {
    const resultID = this.microResultForm.get('GeneralTab.ResultID')?.value as string;
    return (resultID ?? '').trim();
  }

  /**
   * watchResultIDChanges checks the Result ID for duplicates while the user types, so an ID that
   * already belongs to another result on the selection popup is flagged before the save is attempted.
   */
  private watchResultIDChanges(): void {
    const resultIDControl = this.microResultForm.get('GeneralTab.ResultID');
    if (!resultIDControl) {
      return;
    }

    this.subSink.sink = resultIDControl.valueChanges
      .pipe(
        map((value: string) => (value ?? '').trim()),
        debounceTime(InfectionResultEntryComponent.RESULT_ID_CHECK_DEBOUNCE_MS),
        distinctUntilChanged(),
        // Skip the value that was just loaded into the form — it is the result being edited.
        filter((resultID) => resultID !== this.resultIDChecked),
        switchMap((resultID) => {
          this.resultIDChecked = resultID;
          return this.isResultIDUnique(resultID);
        })
      )
      .subscribe((isUnique) => this.setDuplicateResultID(!isUnique));
  }

  /** isResultIDUnique asks the server whether the Result ID is free. A blank or read-only ID is never a duplicate. */
  private isResultIDUnique(resultID: string): Observable<boolean> {
    if (!resultID || this.microResultForm.get('GeneralTab.ResultID')?.disabled) {
      return of(true);
    }

    return this.microbiologyService.getMicroResultByID(resultID).pipe(
      map((existing) => !this.isAnotherResult(existing, resultID)),
      // A lookup failure must not block the user — the save itself is still validated server side.
      catchError(() => of(true))
    );
  }

  /** isAnotherResult is true when the looked-up result exists and is not the one being edited. */
  private isAnotherResult(existing: MicrobiologyResults, resultID: string): boolean {
    const existingOID = existing?.OID ?? 0;
    if (!existingOID || existingOID === (this.selectedResult()?.OID ?? 0)) {
      return false;
    }
    return (existing.ResultID ?? '').trim().toUpperCase() === resultID.toUpperCase();
  }

  /** setDuplicateResultID mirrors the duplicate state onto the ResultID control so the General tab shows the error. */
  private setDuplicateResultID(isDuplicate: boolean): void {
    if (this.duplicateResultID() === isDuplicate) {
      return;
    }
    this.duplicateResultID.set(isDuplicate);
    this.microResultForm.get('GeneralTab.ResultID')?.updateValueAndValidity({ emitEvent: false });
  }

  /** duplicateResultIDValidator projects the duplicate flag onto the control — the lookup itself is asynchronous.
   * The optional call is required: the base class builds the form from its own constructor, so this runs once
   * before the duplicateResultID field initializer has executed.
   */
  private duplicateResultIDValidator(): ValidatorFn {
    return (): ValidationErrors | null =>
      this.duplicateResultID?.() ? { message: DUPLICATE_RESULT_ID_MESSAGE } : null;
  }

  /**
   * resolveSavedResultOID reports which stored result the save that just succeeded actually wrote.
   *
   * The OID carried in selectedResult() cannot be trusted once a save has come back:
   *  - a brand-new result was posted with OID 0 and Cache assigned the real one;
   *  - an existing result whose Result ID was changed is re-keyed under the NEW Result ID, so the
   *    pre-save OID can still be pointing at the record as it was before the rename.
   * Either way the Result ID is the identity the server agrees on, so it is what the lookup uses —
   * the same thing legacy does after every save (InfectionResult.vb FormDataSave →
   * InfectionResultsGetByID(txtID.Text)). Falls back to the OID already held when the Result ID is
   * blank or the lookup fails, so a failed lookup can never make the record look unsaved.
   */
  private resolveSavedResultOID(): Observable<number> {
    const currentOID = this.selectedResult()?.OID ?? 0;
    const resultID = (this.selectedResult()?.ResultID ?? '').trim();
    if (!resultID) {
      return of(currentOID);
    }

    return this.microbiologyService.getMicroResultByID(resultID).pipe(
      map((saved) => (this.isThisEncounter(saved) ? saved?.OID || currentOID : currentOID)),
      catchError(() => of(currentOID))
    );
  }

  /**
   * isThisEncounter keeps the post-save lookup from adopting a result that belongs to another encounter.
   *
   * getMicroResultByID searches by Result ID across the whole system, so if another user claimed the
   * same Result ID between the uniqueness check and the save, the lookup would answer with THEIR
   * record — and applySavedResultOID would re-point this pill, its document list and the episode
   * context at another patient's result. Legacy guards the same way (InfectionResult.vb
   * txtID_Validated compares objRes.EncounterOID with the form's encounter).
   *
   * A record that reports no encounter is accepted: the result DTO does not always carry the OIDs
   * (see onResultLoaded), and rejecting it would fall back to a stale OID for no reason.
   */
  private isThisEncounter(result: MicrobiologyResults): boolean {
    const resultEncounterOID = result?.EncounterOID ?? 0;
    return !resultEncounterOID || !this.encounterOID || resultEncounterOID === this.encounterOID;
  }

  /**
   * applySavedResultOID re-points everything keyed on the record's identity at the row the save
   * actually wrote: the in-memory result, the pill's episode OID, the document-list storage key and
   * the document-generation context.
   *
   * Without this a result saved from "Generate single document" keeps OID 0 (that branch of
   * persistResult() returns before the reload that would otherwise pick the OID up), so the next
   * save's uniqueness check finds the record it has just written, sees an OID that does not match
   * its own, and reports the Result ID as already assigned. It also left the generated document
   * registered against episode 0 instead of the new result.
   */
  private applySavedResultOID(oid: number): void {
    if (!oid) {
      return;
    }

    const current = this.selectedResult();
    if (current && current.OID !== oid) {
      this.selectedResult.set({ ...current, OID: oid });
      this.theData = this.selectedResult();
    }

    this.episodeOID = oid;
    this.setDocumentStorageKey();
    if (this.moduleInfo) {
      this.moduleInfo.EpisodeOID = oid.toString();
    }

    // Whatever record holds this Result ID now is this record — keep the next uniqueness check
    // (field-level or on Save) from flagging the value that was just saved.
    this.resultIDChecked = (this.selectedResult()?.ResultID ?? '').trim();
    this.setDuplicateResultID(false);
  }

  /**
   * saveIfResultIDUnique re-checks the Result ID before handing over to the save.
   * The field-level check is debounced, so a quick Save click can outrun it.
   */
  private saveIfResultIDUnique(save: () => void): void {
    this.isLoading = true;
    this.subSink.sink = this.isResultIDUnique(this.currentResultID).subscribe((isUnique) => {
      this.setDuplicateResultID(!isUnique);
      if (!isUnique) {
        this.isLoading = false;
        this.documentGenerateSelected = null;
        this.createInfectionAfterSave = false;
        this.viewAttachedAfterSave = false;
        this.processInvalidSave(MicrobiologyTabs);
        return;
      }
      save();
    });
  }

  /**
   * Reports an invalid comment on Save.
   *
   * processInvalidSave() can only warn about fields that map to a tab through getTabReferences(), and
   * the comment is edited in the shared side panel rather than on a tab — so `CommentsTab.Comments`
   * adds nothing to invalidTabAndFields and the standard toast stays silent. Quality Management gets
   * away with addInvalidTab('Comments') because it has a Comments tab; Microbiology does not, so the
   * toast is raised here instead, and only when nothing else already reported a problem.
   */
  private reportInvalidComment(): void {
    const commentsCtrl = this.microResultForm?.get('CommentsTab.Comments');
    if (commentsCtrl?.enabled && commentsCtrl?.invalid && !this.invalidTabAndFields?.size) {
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
    }
  }

  loadSelectionGrid(): void {
    this.isLoading = true;
    this.showDetailView.set(false);
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

    if (!encounterOID || encounterOID <= 0) {
      this.isLoading = false;
      if (!this.isInquiryMode) {
        this.addNewResult();
      }
      return;
    }

    this.subSink.sink = this.microbiologyService.getMicroResults(encounterOID).subscribe({
      next: (response) => {
        this.resultsList.set(response?.Results || []);
        if (this.resultsList().length > 0) {
          this.openEpisodeSelection(this.buildEpisodeLUResults());
        } else {
          this.isLoading = false;
          if (!this.isInquiryMode) {
            this.addNewResult();
          }
        }
      },
      error: () => {
        this.isLoading = false;
        if (!this.isInquiryMode) {
          this.addNewResult();
        }
      },
    });
  }

  private buildEpisodeLUResults(): EpisodeLUResults {
    return {
      FunctionCode: this.functionCode,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      Caption: 'Microbiology results',
      ColumnHeaders: [
        'Collect date/time',
        'Test',
        'Culture source',
        'Organism',
        'Status',
        'Last update',
        'Review status',
        'Attach/Import',
      ],
      Episodes: this.resultsList().map(
        (r) =>
          ({
            OID: r.OID,
            Fields: [
              r.CollectDate ? `${r.CollectDate} ${r.CollectTime || ''}`.trim() : '',
              r.DiagnosticTest?.Name || '',
              r.CultureSource?.Name || '',
              r.Organisms?.map((o) => o.Organism?.Name)
                .filter(Boolean)
                .join(', ') || '',
              r.ResultStatus || '',
              r.LastUpdateDate ? `${r.LastUpdateDate} ${r.LastUpdateTime || ''}`.trim() : '',
              r.ResultReviewStatus?.Name || '',
              r.AttachImportFlag || '',
            ],
            IsSecured: false,
          } as EpisodeLUResultsEpisode)
      ),
    };
  }

  /** Opens the standard episode selection popup */
  private openEpisodeSelection(episodeResults: EpisodeLUResults): void {
    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResults,
        encounter: this.patient?.Info
          ? ({
              OID: this.patient.Info.EncounterOID,
              StartDate: this.patient.Info.EncStartDate,
            } as PatLUResultsEncounter)
          : null,
        patient: this.patient?.Info
          ? ({ Name: this.patient.Info.Name, OID: this.patient.Info.PatientOID } as PatLUResultsPatient)
          : null,
        nonpatient: null,
        toggleformsflag: false,
        isSearchyByQMNo: false,
      },
      'episode-search-form'
    );

    this.isLoading = false;
    this.spinner.hide();
    const episodeModal = this.modalService.show(EpisodeselectComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (episodeModal.content.formResult) {
        const patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
        const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

        const nv = new Navigation(
          this.toastr,
          this.toastService,
          this.router,
          this.authenticationService,
          this.modalService,
          this.openItemsService,
          this.lockingService,
          this.encounterService
        );

        const episodeOID =
          episodeModal.content.formResult === 'NEW'
            ? 0
            : (episodeModal.content.formResult as EpisodeLUResultsEpisode)?.OID || 0;

        nv.navigate(this.functionCode, patientOID, encounterOID, episodeOID, '', null, episodeModal, {}, 0);
      } else {
        this.spinner.hide();
        this.cancelForm(this.theForm, this.theData);
      }
    });
  }

  loadResultByOID(oid: number): void {
    this.fetchResultWithExtScreen(oid, this.isInquiryMode);
  }

  onResultSelected(result: MicrobiologyResults): void {
    if (!result?.OID) return;
    this.fetchResultWithExtScreen(result.OID, this.isInquiryMode);
  }

  private _fetchInProgress = false;

  /**
   * Fetches both ExtScreen (structural info) and full result data in parallel,
   * then merges them for the detail view.
   */
  /** @param logAccess false only from refreshCurrentResult()'s post-save re-fetch, where the
   *  Create/Modify entry for that same Save was already logged by persistResult()/persistResultAndClose()
   *  — an Access entry here on top of it would be a spurious duplicate for the same "opened this record"
   *  event, matching AB#1706588's Medical History fix. */
  private fetchResultWithExtScreen(oid: number, inquiryMode: boolean, logAccess: boolean = true): void {
    if (this._fetchInProgress) {
      return;
    }

    this._fetchInProgress = true;
    this.isLoading = true;
    this.isFormLoaded.set(false);
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));

    this.subSink.sink = forkJoin({
      extScreen: this.microbiologyService.getMicroResult(encounterOID, oid, inquiryMode),
      resultsList: this.microbiologyService.getMicroResults(encounterOID),
    })
      .pipe(finalize(() => (this._fetchInProgress = false)))
      .subscribe({
        next: ({ extScreen, resultsList }) => {
          this.onResultLoaded(extScreen, resultsList, oid, logAccess);
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
          this.spinner.hide();
        },
      });
  }

  private onResultLoaded(
    response: MicrobiologyResultsExtendedScreenTuple,
    resultsList?: MicroResultsList,
    oid?: number,
    logAccess: boolean = true
  ): void {
    let result = response?.Data;

    // Merge: use full field data from MicroResultsGet, preserve lock/ExtScreen info from ExtScreen response
    if (resultsList?.Results?.length && oid) {
      const fullData = resultsList.Results.find((r) => r.OID === oid);
      if (fullData) {
        result = {
          ...fullData,
          // The list row wins for the display fields, but never at the cost of losing the comment: fall
          // back to the single-result response so a just-saved comment survives the post-save refresh
          // even if the list projection does not carry Comments.
          Comments: fullData.Comments || response?.Data?.Comments || '',
          // Override with ExtScreen-specific fields
          LockID: response?.Data?.LockID || this.theData?.LockID, // Preserve existing lock if API doesn't return one
          LockMessage: response?.Data?.LockMessage,
          ExtScreenID: response?.Data?.ExtScreenID,
        };
      }
    } else if (result && !result.LockID && this.theData?.LockID) {
      // If no merge happened and API didn't return a lock, preserve the existing lock
      result = {
        ...result,
        LockID: this.theData.LockID,
      };
    }

    // API returns OIDs as 0/unset on the result DTO; accessLogAdd() reads PatientOID/EncounterOID off
    // theData, so without this an Access Log entry for an existing (Modify) result would post with
    // blank patient identity and land under Reporting/Other Functions instead of the patient's log.
    if (result) {
      if (this.patientOID && !result.PatientOID) result.PatientOID = this.patientOID;
      if (this.encounterOID && !result.EncounterOID) result.EncounterOID = this.encounterOID;
    }

    this.selectedResult.set(result);
    this.theData = result;

    // Match Medical History: establish the save state from the record that was loaded. AB#1778958: before the Access
    // log, so a new result writes no row and an existing one opened after Add New still does.
    this.formState = result?.OID ? 'Modify' : 'New';

    if (result && logAccess) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, result);
    }

    if (!result) {
      this.isLoading = false;
      return;
    }

    this.initializeDetailView(response);
  }

  private initializeDetailView(response: MicrobiologyResultsExtendedScreenTuple): void {
    const result = this.selectedResult();
    this.moduleInitialized.set(true);
    this.isInterfaced.set(!!result.InterfaceTransaction);
    this.showInterfaceTab.set(this.isInterfaced());
    this.showResponsesTab.set(!!(result.Response && result.Response.length > 0));
    this.canViewAttached.set(this.canCreateInfection() && !!result.AttachImportFlag);
    // A freshly loaded/selected result has no last-viewed tab to restore — always reopen on General.
    this.initialActiveTabIndex.set(0);

    this.episodeOID = result.OID || this.episodeOID;
    this.setDocumentStorageKey();
    this.showDetailView.set(true);
    this.cd.detectChanges();

    // A user reaching this screen via Infection Control's "More…" redirect on an already-attached
    // result may have Infection Control (IE/II) access only, no Microbiology (MICE/MICI) access —
    // FeatureAccessGuard's IE/II fallback lets them through in that case (stakeholder decision
    // 2026-08-21). The server won't grant a lock without real Microbiology access, so LockID === 0
    // on an existing result is the same read-only signal QualityManagementComponent and
    // InfectionCtrlComponent already use for their own cross-module read-only fallbacks.
    if (this.isInquiryMode || (result?.OID > 0 && !result?.LockID)) {
      this.isInquiryMode = true;
      super.setInquiryMode(
        result,
        MidasFunctions.MICI,
        MidasFunctions.MICE,
        this.microResultForm,
        'Microbiology Result Entry - Read-Only'
      );
    }

    this.populateForm();
    this.initDocumentList(); // Initialize document list before marking pristine
    this.microResultForm.markAsPristine();
    this.isDirty = false;
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.isFormLoaded.set(true); // Enable generate document button
    this.cd.detectChanges();
    this.spinner.hide();
    // Register the side panel here (not in ngAfterViewInit): the Comments control has just been patched,
    // which is what hasOldComments is read from. Re-entry is a no-op (commentsSidebarRegistered).
    this.registerForSidebarComments();

    if (response?.ExtScreenData) {
      this.extScreenDataSig.set({ ...response.ExtScreenData });
      this.extScreenData = response.ExtScreenData;
      this.loadedUserFields.set(true);

      // Always fromStorage=true: onResultLoaded() above already logs the Access entry for this same
      // "opened an existing record" event whenever one is needed (skipped only on the post-save
      // refresh, where it's covered by the Modify entry from persistResult() instead). Without this,
      // onAssignedField() logs a second, independent Access entry here — populateForm() above and this
      // method's own markAsPristine() below already cover onAssignedField()'s other fromStorage-gated
      // side effects (markAsUntouched/markAsPristine), so nothing else depends on passing false.
      this.assignFields(true);
    }
  }

  private populateForm(): void {
    const result = this.selectedResult();
    if (!result) return;

    // The Result ID about to be patched in belongs to this result, so it is not a duplicate of itself.
    this.resultIDChecked = (result.ResultID ?? '').trim();
    this.setDuplicateResultID(false);

    const generalTab = this.microResultForm.get('GeneralTab');
    generalTab.patchValue({
      ResultID: result.ResultID || '',
      CollectDate: result.CollectDate || '',
      CollectTime: result.CollectTime || '',
      CollectLocation: result.CollectLocation || null,
      CollectRoom: result.CollectRoom || '',
      CultureSite: result.CultureSite || '',
      CultureSource: result.CultureSource || null,
      DiagnosticTest: result.DiagnosticTest || null,
      OrderingProvider: result.OrderingProvider || null,
      OrderNumber: result.OrderNumber || '',
      ReceivedDate: result.ReceivedDate || '',
      ReceivedTime: result.ReceivedTime || '',
      ResultReviewStatus: result.ResultReviewStatus || null,
      ResultStatus: result.ResultStatus || '',
      StatusDate: result.ResultStatusDate || '',
      StatusTime: result.ResultStatusTime || '',
    });

    const commentsTab = this.microResultForm.get('CommentsTab');
    commentsTab.patchValue({
      Comments: result.Comments || '',
    });

    // Make enough placeholders for the Files array, then patch the values.
    const files = this.microResultForm.get('Files') as UntypedFormArray;
    files.clear();
    if (result.Files?.length) {
      for (const file of result.Files) {
        files.push(this.fb.control({ File: file.File || { OID: 0, Code: '', Name: '' } }));
      }
    } else {
      files.push(this.fb.control({ File: { OID: 0, Code: '', Name: '' } }));
    }

    if (this.isInquiryMode) {
      this.microResultForm.disable();
    } else if (this.readOnlyExceptReviewStatus()) {
      generalTab.disable();
      generalTab.get('ResultReviewStatus').enable();
      commentsTab.enable();
    } else {
      generalTab.enable();
      commentsTab.enable();
    }

    if (!this.readOnlyExceptReviewStatus() && !this.isInquiryMode) {
      generalTab.get('ResultID').setValidators([Validators.required, this.duplicateResultIDValidator()]);
    } else {
      generalTab.get('ResultID').clearValidators();
    }
    generalTab.get('ResultID').updateValueAndValidity();
  }

  addNewResult(): void {
    this.isLoading = true;
    this.isFormLoaded.set(false); // Disable generate document button while loading
    this.subSink.sink = this.microbiologyService.getNextMicroResultID().subscribe({
      next: (nextId) => {
        this.initNewResult(nextId || '');
      },
      error: () => {
        // API may not be deployed yet — still show the form with empty ID
        this.initNewResult('');
      },
    });
  }

  private initNewResult(resultId: string): void {
    const newResult: MicrobiologyResults = {
      OID: 0,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      ResultID: resultId,
      Organisms: [],
      Response: [],
      AttachedEpisodes: [],
      ImportedEpisodes: [],
    };
    this.selectedResult.set(newResult);
    this.episodeOID = 0;

    // Each new result must re-evaluate Create-vs-Modify for the access log independently —
    // formState must not carry over from a previously saved result in the same session.
    this.formState = 'New';

    this.theData = newResult;
    this.moduleInitialized.set(true);
    this.isInterfaced.set(false);
    this.showInterfaceTab.set(false);
    this.showResponsesTab.set(false);
    this.canViewAttached.set(false);
    // A brand-new result has no last-viewed tab to restore — always open on General.
    this.initialActiveTabIndex.set(0);

    // Update moduleInfo with the current episode OID (0 for new results)
    if (this.moduleInfo) {
      this.moduleInfo.EpisodeOID = '0';
    }

    this.populateForm();
    this.initDocumentList(); // Initialize document list before marking pristine
    this.microResultForm.markAsPristine();
    this.isDirty = false;
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.setDocumentStorageKey();
    this.showDetailView.set(true);
    this.isFormLoaded.set(true); // Enable generate document button
    this.registerForSidebarComments();
    this.isLoading = false;
    this.spinner.hide(); // Hide spinner to show the form
    this.loadExtScreenDataForNewResult();
  }

  /** New results have no OID yet, but GetMicroResult(oid=0) still returns the User Fields structure (ExtScreenID/RootField) */
  private loadExtScreenDataForNewResult(): void {
    const encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.subSink.sink = this.microbiologyService.getMicroResult(encounterOID, 0, this.isInquiryMode).subscribe({
      next: (response) => {
        if (response?.ExtScreenData) {
          this.extScreenDataSig.set({ ...response.ExtScreenData });
          this.extScreenData = response.ExtScreenData;
          this.loadedUserFields.set(true);

          // GetMicroResult(oid=0) hands back a temp, session-scoped ExtScreenID (the "dummy"
          // MicrobiologyResults DTO in response.Data) that the User Fields values just got saved
          // under (see buildSavePayload()). Unlike onResultLoaded() for an existing record, nothing
          // else stamps it onto selectedResult()/theData — so it must happen here, or the save
          // payload posts the new record with ExtScreenID blank, the server never persists a
          // permanent key for it, and every future GetMicroResult(oid=<newOID>) mints a fresh,
          // unrelated temp ExtScreenID that finds none of the just-saved User Fields data.
          const current = this.selectedResult();
          const newExtScreenID = response.Data?.ExtScreenID;
          if (current && newExtScreenID) {
            this.selectedResult.set({ ...current, ExtScreenID: newExtScreenID });
            this.theData = this.selectedResult();
          }

          // Same re-run as initializeDetailView() above — a new result's ExtScreenID only arrives
          // here, asynchronously, after beforeOnInit()'s premature assignFields(false) call already
          // ran against undefined data.
          this.assignFields(false);
        }
      },
    });
  }

  /**
   * Initializes everything required by the shared document-list sidebar.
   *
   * This deliberately follows the Infection Control implementation: the method
   * is called after pill/session restoration, so the restored patient/encounter/
   * episode context is used for the document query and storage key.
   */
  private initDocumentList(): void {
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }

    // The shared document sidebar writes its rows into this FormArray.
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }

    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      FunctionCode: this.functionCodeDocumentList,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FocusOID: null,
    } as ReporTrackDocumentListQuery;

    this.setDocumentStorageKey();
    this.countOfList();
  }

  /** Keep the document-list storage key aligned with the pill/document-list identity. */
  private setDocumentStorageKey(): void {
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
  }

  public countOfList(valueOfData?: ReporTrackDocumentListQuery): void {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);

      this.cd.markForCheck();

      this.cd.detectChanges();
    });
  }

  public storageListener = (event: StorageEvent): void => {
    if (event.key === 'doc-updated') {
      this.setDocumentStorageKey();
      this.countOfList(this.valueData);
      this.coreService.listOfDocument.set(true);
    }
  };

  saveResult(): void {
    this.signalFormSavedToComments();

    // Clear invalid tabs and fields prior to save attempt, then re-run group validators.
    // The collect/received date and time validators compare against sibling controls, so Angular
    // only re-runs them for the control that changed — the whole form needs revalidating here.
    this.invalidTabAndFields.clear();
    // Mirrors ModuleComponent.beforeSave(): required fields (e.g. the User Fields date control)
    // only render their invalid/red-border state once validationDisplayStatus$ is true, so it
    // must be flipped on save — otherwise an empty required field never shows as invalid.
    this.rulesService.setValidationDisplayStatus(true);
    this.updateFormValidity(this.microResultForm);

    if (this.microResultForm.invalid) {
      this.processInvalidSave(MicrobiologyTabs);
      this.reportInvalidComment();
      this.documentGenerateSelected = null; // Reset on validation failure
      this.createInfectionAfterSave = false; // Reset on validation failure
      this.viewAttachedAfterSave = false; // Reset on validation failure
      return;
    }

    // Validate user fields form
    if (this.child && (!this.child.canSave || this.child.theForm?.invalid)) {
      this.processInvalidSave(MicrobiologyTabs);
      this.documentGenerateSelected = null; // Reset on validation failure
      this.createInfectionAfterSave = false; // Reset on validation failure
      this.viewAttachedAfterSave = false; // Reset on validation failure
      return;
    }

    this.saveIfResultIDUnique(() => this.persistResult());
  }

  /**
   * Tells the shared cm-comment control the form was saved, as Infection Control does at the top of
   * saveForm(). The control clears the `Old_<id>_<function>_<patient>_<encounter>_<episode>_<n>` session
   * entries holding each old secure comment's IsEditMode flag; without this, a comment the user opened
   * with the pencil stays flagged as "being edited" in session storage and comes back unlocked instead
   * of locked.
   *
   * Raised before validation so it also applies to a save that is about to be rejected.
   */
  private signalFormSavedToComments(): void {
    this.rulesService.setclikedsaveformStatus(true);
  }

  /**
   * Writes the Create/Modify audit only after the Microbiology save has succeeded.
   * This follows Medical History: the action is based on the pre-save form state,
   * DataSaved is true, and the saved record OID is attached to the audit entry.
   */
  private logSaveModify(): Observable<number> {
    this.accessLog.Action = this.formState === 'New' ? AccessLogAction.Create : AccessLogAction.Modify;
    this.accessLog.DataSaved = true;
    this.accessLog.OID = this.theData?.OID ?? null;
    this.formState = 'Modify';
    // AB#1778958: its own entry row, open until the page closes (closed with the page's other rows)
    return this.postSaveAccessRow(this.accessLog);
  }

  /**
   * Resolves the OID actually written by Cache before the successful-save audit is posted.
   * @param afterAudit receives the resolved OID so a caller that needs to reload the record (e.g.
   *  refreshCurrentResult) does not have to call resolveSavedResultOID()/applySavedResultOID() a
   *  second time for the same save.
   */
  private auditSuccessfulSave(afterAudit: (oid: number) => void): void {
    this.subSink.sink = this.resolveSavedResultOID().subscribe((oid) => {
      this.applySavedResultOID(oid);

      if (!this.theData?.PatientOID && this.patientOID) {
        this.theData.PatientOID = this.patientOID;
      }
      if (!this.theData?.EncounterOID && this.encounterOID) {
        this.theData.EncounterOID = this.encounterOID;
      }

      this.logSaveModify().subscribe({
        next: () => afterAudit(oid),
        // The data save already succeeded. An audit failure must not make the UI behave as if the save failed.
        error: () => afterAudit(oid),
      });
    });
  }

  /** persistResult sends the validated result to the API and handles the post-save flow. */
  private persistResult(): void {
    this.submittedInvalid = false;
    this.isLoading = true;
    this.saveOnly = 1; // Save only (don't close after save)
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    const formData = this.buildSavePayload();

    this.subSink.sink = this.microbiologyService.setMicroResult(formData).subscribe({
      next: (success) => {
        if (success) {
          this.auditSuccessfulSave((savedOID) => {
            this.isDirty = false;

            // Handle document generation (similar to registration module pattern)
          if (this.documentGenerateSelected !== null) {
            const documentType = this.documentGenerateSelected;
            this.documentGenerateSelected = null; // Reset before triggering

            // Resolve the OID Cache stored the result under BEFORE generating: this branch returns
            // without the reload that normally refreshes it, so it is the only chance to pick it up.
            // The document is registered against moduleInfo.EpisodeOID, and the next save's
            // uniqueness check compares against selectedResult().OID — both need the real OID.
            this.subSink.sink = this.resolveSavedResultOID().subscribe((oid) => {
              this.applySavedResultOID(oid);

              // Trigger the appropriate document generation
              if (documentType === 'singleDocument') {
                this.generateDocumentsComponent()?.loadSingleDocument();
              } else if (documentType === 'groupDocument') {
                this.generateDocumentsComponent()?.loadGroupDocument();
              }

              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.microResultForm.markAsPristine();
              this.child?.theForm?.markAsPristine();
              this.isLoading = false;
            });
            return; // Don't reload the grid when generating documents
          }

          // Handle create infection episode after save
          if (this.createInfectionAfterSave) {
            this.createInfectionAfterSave = false; // Reset flag
            this.toastService.successToast();
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.microResultForm.markAsPristine();
            this.child?.theForm?.markAsPristine();
            // Same reason as the document branch: this path skips the reload, so the new/renamed
            // result's OID has to be picked up here or the episode is created against a stale one.
            this.subSink.sink = this.resolveSavedResultOID().subscribe((oid) => {
              this.applySavedResultOID(oid);
              this.isLoading = false;
              // Proceed to infection episode creation
              this.proceedToCreateInfection();
            });
            return;
          }

          // Handle view attached episodes after save
          if (this.viewAttachedAfterSave) {
            this.viewAttachedAfterSave = false; // Reset flag
            this.toastService.successToast();
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.microResultForm.markAsPristine();
            this.child?.theForm?.markAsPristine();
            this.subSink.sink = this.resolveSavedResultOID().subscribe((oid) => {
              this.applySavedResultOID(oid);
              this.isLoading = false;
              // Show attached episodes dialog with stored parameters
              this.viewAttachedEpisodes(this.viewAttachedParams.closeForm, this.viewAttachedParams.readonly);
            });
            return;
          }

          // Normal save flow (no document generation or infection episode creation)
          this.toastService.successToast();
          // Close the document sidebar on save
          if (this.documentSidebarEnabled) {
            this.sidebarCommentService.setDocumentSidebarStatus(false);
          }
          // Keep comment sidebar open after save (user may want to continue editing comments)
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.microResultForm.markAsPristine();
          this.child?.theForm?.markAsPristine();
            // Per product decision (AB#1746690 comment thread — same behaviour required for
            // Infection Control): reopening a record already open in THIS browser must redirect back
            // to that open pill; "Locked" is reserved for a genuinely different user/session. Re-key
            // the pill/URL to the real, just-saved OID (applySavedResultOID already updated
            // this.episodeOID) BEFORE refreshing, mirroring infection-ctrl.component.ts's rewriteURL().
            this.rewriteURL();
            this.refreshCurrentResult(savedOID);
            return;
          });
          return;
        }
        // success === false: the server refused the save. Nothing on screen changes on this path, so
        // without a message the click looks like it worked and the unchanged values read as "my edit
        // was not saved" with no explanation — legacy warns instead ("There was a problem with the
        // save. Data was not saved.", InfectionResult.vb FormDataSave).
        this.reportFailedSave();
      },
      error: () => {
        this.documentGenerateSelected = null; // Reset on error
        this.createInfectionAfterSave = false; // Reset on error
        this.viewAttachedAfterSave = false; // Reset on error
        this.isLoading = false;
      },
    });
  }

  /** rewriteURL re-keys the pill and address bar to the record's real, server-assigned OID once a
   *  brand-new result has been saved for the first time — mirrors infection-ctrl.component.ts's
   *  identical helper (itself mirroring encounter.component.ts / support-services-entry.component.ts).
   *  Without this the pill stays registered under the componentKey the base class built from the
   *  pre-save route params (EpisodeOID 0), so Navigation.renavigate()'s open-pill lookup — keyed on
   *  the REAL OID a later launch resolves — can never match it, and the browser URL is left pointing
   *  at `/0`. Call AFTER applySavedResultOID() has updated `this.episodeOID` to the real OID. */
  private rewriteURL(): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = this.episodeOID?.toString();
    const componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  /**
   * Re-fetches the saved result in place after Save, without re-showing the
   * episode-selection popup (which loadSelectionGrid triggers whenever the
   * encounter has more than one result) or closing the pill.
   *
   * Takes the OID auditSuccessfulSave() already resolved via resolveSavedResultOID() (from the
   * SAVED Result ID rather than the OID the form was loaded with — reloading the pre-save OID after
   * the Result ID had been changed re-read the record as it was before the rename, so the General tab
   * silently reverted to the old Result ID) instead of resolving it again here, which would cost a
   * second, redundant getMicroResultByID round trip for the exact same lookup on every normal save.
   */
  private refreshCurrentResult(oid: number): void {
    if (!oid) {
      this.isLoading = false;
      return;
    }
    this.fetchResultWithExtScreen(oid, this.isInquiryMode, false);
  }

  saveAndClose(): void {
    // Don't trigger document generation when using save and close
    this.documentGenerateSelected = null;
    this.saveOnly = null; // Save & Close (close after save)

    this.signalFormSavedToComments();

    // Clear invalid tabs and fields prior to save attempt, then re-run group validators.
    this.invalidTabAndFields.clear();
    this.updateFormValidity(this.microResultForm);

    if (this.microResultForm.invalid) {
      this.processInvalidSave(MicrobiologyTabs);
      this.reportInvalidComment();
      return;
    }

    // Validate user fields form
    if (this.child && (!this.child.canSave || this.child.theForm?.invalid)) {
      this.processInvalidSave(MicrobiologyTabs);
      return;
    }

    this.saveIfResultIDUnique(() => this.persistResultAndClose());
  }

  /** persistResultAndClose sends the validated result to the API and closes the pill on success. */
  private persistResultAndClose(): void {
    this.submittedInvalid = false;
    this.isLoading = true;
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    const formData = this.buildSavePayload();

    this.subSink.sink = this.microbiologyService.setMicroResult(formData).subscribe({
      next: (success) => {
        if (success) {
          this.auditSuccessfulSave(() => {
            this.isDirty = false;
            this.toastService.successToast();
          // Close the comment sidebar on save & close
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentSidebarStatus(false);
          }
          // Close the document sidebar on save & close
          if (this.documentSidebarEnabled) {
            this.sidebarCommentService.setDocumentSidebarStatus(false);
          }
          this.microResultForm.markAsPristine();
          this.child?.theForm?.markAsPristine();
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.cancelForm(this.theForm, this.theData);
            this.isLoading = false;
            return;
          });
          return;
        }
        // The pill stays open on a refused save — say so rather than leaving the unchanged form up.
        this.reportFailedSave();
      },
      error: () => {
        this.isLoading = false;
      },
    });
  }

  /** reportFailedSave surfaces a save the server accepted the request for but declined to store. */
  private reportFailedSave(): void {
    this.documentGenerateSelected = null;
    this.createInfectionAfterSave = false;
    this.viewAttachedAfterSave = false;
    this.isLoading = false;
    this.toastService.ErrorToast('Unable to save the form', 'There was a problem with the save. Data was not saved.');
  }

  validateForm(event: string): void {
    // Store which document type was selected (similar to registration module)
    this.documentGenerateSelected = event;
    // Save the form - document generation will happen after successful save
    this.saveResult();
  }

  private buildSavePayload(): MicrobiologyResultsExtendedScreenTuple {
    const files = (this.microResultForm.get('Files') as UntypedFormArray).value
      .filter((f) => f?.File?.OID > 0)
      .map((f) => ({ File: { OID: f.File.OID, Name: f.File.Name, Code: f.File.Code || '' } }));

    this.buildData();
    const data: MicrobiologyResults = {
      ...this.selectedResult(),
      Files: files,
    };

    // While a secure comment is being edited, cm-comment prefixes the value with a $C(4) marker so an
    // unsaved new comment can be told apart from the stored ones. Cache never allows that character in
    // stored data, so it has to come off before posting (same as Infection Control / Risk Event).
    if (this.secureComments) {
      data.Comments = this.prepCommentForSave(data.Comments);
    }

    // Collect user fields data from the child component
    let extScreen: UserFormForm = null;
    if (this.child) {
      extScreen = this.child.userFieldsData();
      // Secured user-field comments carry the same marker.
      this.coreService.cleanupSecureCommentsFrom(extScreen);
    }

    return { Data: data, ExtScreenData: extScreen, SaveOnly: this.saveOnly };
  }

  /** Handle click on paperclip-button (Attach File) */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.microResultForm, this.attachModalRef, this.isInquiryMode, 'Microbiology', this.modalService);
  }

  /** Count the number of files attached to the current result */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.microResultForm ? f.CountFiles(this.microResultForm) : 0;
  }

  /**
   * Wrapper method for viewing attached episodes that saves the form first if dirty.
   * This is the method bound to the toolbar button.
   */
  viewAttachedEpisodesWithSave(): void {
    if (this.isInquiryMode || (!this.microResultForm.dirty && !this.isDirty)) {
      // Form is clean or read-only — open the dialog directly without saving
      this.viewAttachedEpisodes(false, true);
      return;
    }
    this.viewAttachedAfterSave = true;
    this.viewAttachedParams = { closeForm: false, readonly: true };
    this.saveResult();
  }

  /**
   * Shows attached episodes dialog and optionally closes the microbiology form after selection.
   * @param closeFormAfterSelection - If true, closes the microbiology form after user selects an episode
   * @param readonly - If true, opens in inquiry mode (II), otherwise in edit mode (IE). Defaults to true.
   */
  viewAttachedEpisodes(closeFormAfterSelection: boolean = false, readonly: boolean = true): void {
    const result = this.selectedResult();
    if (!result?.AttachedEpisodes?.length) {
      // Legacy InfectionAttached.vb LoadData() refuses to open and warns rather than doing nothing —
      // reachable when AttachImportFlag is non-empty (e.g. "I", imported-only) but AttachedEpisodes is
      // empty, which otherwise makes an enabled button a silent dead click (D-2).
      this.openMessage(
        'Midas',
        'Microbiology results are not attached to any Infection Control episodes.',
        MessageIcon.warning
      );
      return;
    }

    const name = this.patient?.Info?.Name ?? '';
    const encStartDate = this.patient?.Info?.EncStartDate ?? '';
    const initialState = {
      attachedEpisodes: result.AttachedEpisodes,
      importedEpisodes: result.ImportedEpisodes ?? [],
      // Legacy PatInfo = Name & " " & EncStartDate (InfectionResult.vb:1150) — D-3.
      patientInfo: encStartDate ? `${name} ${encStartDate}` : name,
    };

    const modalRef = this.modalService.show(InfectionAttachedDialogComponent, {
      initialState,
      class: 'infection-attached-modal modal-md modal-dialog-top',
    });

    // Prefer the per-modal onHidden over the service-level emitter (D-8) — createInfectionEpisode()
    // can invoke this method from inside ANOTHER modal's onHidden handler (the "Review" path), and a
    // second subscriber on the shared service-level Subject risks the traverse being silently dropped.
    // `let` (not `const`) — some Observables (e.g. a test double built on `of(...)`) emit synchronously
    // on subscribe, which would otherwise read `subscription` before its initializer finishes.
    let subscription: Subscription;
    subscription = modalRef.onHidden.subscribe(() => {
      subscription.unsubscribe();
      const episodeOID = modalRef.content?.selectedEpisodeOID;
      if (episodeOID > 0) {
        // Close the microbiology form and release lock before navigating if requested
        if (closeFormAfterSelection) {
          this.cleanupPage(this.theData?.LockID);
        }

        // Route through Navigation (D-7) rather than a raw router.navigate — restores already-open-pill
        // activation and markTraversal()/open-items registration.
        const functionCode = readonly ? MidasFunctions.II : MidasFunctions.IE;
        const nv = new Navigation(
          this.toastr,
          this.toastService,
          this.router,
          this.authenticationService,
          this.modalService,
          this.openItemsService,
          this.lockingService,
          this.encounterService
        );
        nv.navigate(
          functionCode,
          this.patient?.Info?.PatientOID || 0,
          this.patient?.Info?.EncounterOID || 0,
          episodeOID,
          '',
          null,
          null,
          null,
          null
        );
      }
    });
  }

  cancelResult(): void {
    // Deliberately does NOT close the side panels first — ngOnDestroy() does that once the page
    // actually leaves, exactly as Infection Control does (infection-ctrl.component.ts:358).
    // cancelForm() only raises `formcancelclickedStatus` after the user answers the unsaved-changes
    // dialog, and the shared cm-comment control is what listens for it to clear the
    // `Old_<id>_<function>_<patient>_<encounter>_<episode>_<n>` session entries holding each old
    // secure comment's IsEditMode flag. That control lives inside the shell sidebar's `@if
    // (showComments)` block, so closing the panel here destroyed it — and with it the subscription —
    // before Discard/Cancel was ever clicked, leaving a comment the user opened with the pencil
    // flagged as "being edited" and unlocked on the next visit instead of locked.
    // Staying open until ngOnDestroy also means picking "Cancel" in that dialog keeps the panel up.
    // Pass accessLog so leavePage() logs the Cancel access-log entry (mirrors every other
    // module's Cancel button — see Certification/Focus/Discharge Planning cancelForm calls).
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  createInfectionEpisode(): void {
    // Always validate and save before creating infection episode
    // Set flag to create infection episode after successful save
    this.createInfectionAfterSave = true;
    // Reuse existing save validation and persistence logic
    this.saveResult();
  }

  /**
   * Handles the infection episode creation flow after form is saved.
   * Closes the microbiology form and navigates to infection control.
   *
   * NOTE: This method is only called after a successful save (from the save success handler),
   * so the form is guaranteed to be valid and pristine. No validation is needed here.
   */
  private proceedToCreateInfection(): void {
    const result = this.selectedResult();
    const isNewForm = !result?.OID || result.OID === 0;
    const isReviewMode = this.isInquiryMode || this.hostLaunched();

    // Review mode: save form only (don't close), navigate to IC in readonly mode
    if (isReviewMode) {
      this.navigateToInfectionEpisode(true, false);
      return;
    }

    // New form: navigate to new IC episode
    if (isNewForm) {
      this.navigateToInfectionEpisode(false, true);
      return;
    }

    // Existing form: show confirmation modal if attached to episode
    if (result?.AttachImportFlag) {
      const message = 'The microbiology result is attached to an infection control episode.<br><br>Continue?';

      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Review', value: 'Review', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      const modalRef = this.modalService.show(MessageComponent, modalOptions);

      const subscription = this.modalService.onHidden.subscribe(() => {
        subscription.unsubscribe();
        const val = modalRef.content?.value;
        if (val === 'Yes') {
          // Legacy always creates a brand-new episode here, regardless of any existing attachment
          // (InfectionResult.vb:1137) — save and close the microbiology form, open the new IC episode
          // in edit mode, auto-populated from this result.
          this.navigateToInfectionEpisode(false, true);
        } else if (val === 'Review') {
          // Open attached episodes selection dialog, keep microbiology form open
          // Same behavior as "View attached & imported" button
          this.viewAttachedEpisodes(false);
        }
        // 'No' (or dismissed) — abort, stay on the microbiology form
      });
      return;
    }

    // Existing form without attachment: save and close form, navigate to IC in edit mode
    this.navigateToInfectionEpisode(false, true);
  }

  /**
   * Navigates to Infection Control entry screen (EpisodeOID 0) to create a new episode.
   * Optionally closes the microbiology form and releases lock before navigation.
   *
   * Always EpisodeOID 0 — legacy always creates a brand-new episode from this action, even when the
   * result is already attached to one or more existing episodes (`btnCreate_Click`,
   * `InfectionResult.vb:1137`: `.FormPatientInfo.EpisodeOID = 0` runs unconditionally before the
   * traverse). Carries the current result across via `navParams` (mirrors legacy's
   * `Traverse.MICEtoIE.Result`, `FormFunctions/Traverse.vb:137-139`) so the new episode can auto-attach
   * and import from it (`InfectionCtrlComponent.applyMicrobiologyPrefill()`, itself mirroring
   * `InfectionCtrl.vb`'s `FormDataLoad` `TraverseObject Is Traverse.MICEtoIE` branch, :3226-3249).
   * @param readonly - If true, opens in inquiry/readonly mode (II), otherwise in edit mode (IE)
   * @param closeForm - If true, closes the microbiology form and releases lock before navigating
   */
  private navigateToInfectionEpisode(readonly: boolean, closeForm: boolean): void {
    const functionCode = readonly ? MidasFunctions.II : MidasFunctions.IE;
    const microResult = this.selectedResult();

    // Close the microbiology form and release lock before navigating if requested
    if (closeForm) {
      this.cleanupPage(this.theData?.LockID);
    }

    // Use Navigation class to handle navigation and open items management
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );

    const navParams: InfectionEpisodeFromMicrobiologyNavParams | null = microResult?.OID
      ? { fromMicrobiology: true, microResult }
      : null;

    nv.navigate(
      functionCode,
      this.patient?.Info?.PatientOID || 0,
      this.patient?.Info?.EncounterOID || 0,
      0, // EpisodeOID 0 for new infection control episode
      '',
      null,
      null,
      navParams,
      null
    );
  }

  /** Opens the same Online Help page as the Help icon in the application header */
  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  /** getVisibleTabKeys lists the tab keys in DOM order for the CURRENT render — Interface/Responses are
   *  conditional (@if showInterfaceTab()/showResponsesTab()), so the index of every tab after them shifts
   *  depending on which are present. */
  private getVisibleTabKeys(): string[] {
    const keys = ['General', 'Organisms'];
    if (this.showInterfaceTab()) {
      keys.push('Interface');
    }
    if (this.showResponsesTab()) {
      keys.push('Responses');
    }
    keys.push('UserFields');
    return keys;
  }

  /** resolveInitialActiveTabIndex picks which tab <sympl-tabs active-index> should mount on when
   *  restoring a pill: a tab already marked errored (invalidTabAndFields, set by a prior Save click)
   *  takes priority over the plain last-viewed tab (lastViewedHeading) — same precedence
   *  processInvalidSave uses when jumping to the first invalid tab on Save itself. Falls back to
   *  General (0) when neither is present. */
  private resolveInitialActiveTabIndex(lastViewedHeading?: string): number {
    const visibleKeys = this.getVisibleTabKeys();
    const erroredKey = visibleKeys.find((key) => this.invalidTabAndFields?.has(key));
    if (erroredKey) {
      return visibleKeys.indexOf(erroredKey);
    }
    const lastViewedIndex = visibleKeys.findIndex(
      (key) => InfectionResultEntryComponent.TAB_HEADINGS[key] === lastViewedHeading
    );
    return lastViewedIndex >= 0 ? lastViewedIndex : 0;
  }

  selectedTabWithInfo(event: { detail?: { name: string } }): void {
    this.activeTabName = event?.detail?.name;

    // Close sidebars when switching between tabs
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }

    if (this.activeTabName === 'Organisms / Antibiotics') {
      this.hasSelectedOrganismsTab.set(true);
    }
    this.loadUFOnSelect(this.activeTabName === 'User Fields');
  }

  /** loadUFOnSelect defers rendering cm-tab-user-fields until the tab is actually clicked.
   *
   * Deliberately does NOT re-emit saveOrTabDeferGeneric on a restored pill (storedRenderedUf branch
   * removed): UserFieldsComponent's own ngOnInit() already runs an unconditional getFields()/finishInit()
   * pass using whatever formRawData is bound at creation time — which, on a restored pill, is already the
   * edited snapshot restored into extScreenDataSig by assignDataFromStorage(). Emitting `true` here as well
   * raced that natural init: UserFieldsComponent's combineLatest handler treats `tabUFLoadedForModule &&
   * !UFloadedReady` as "run finishInit(false) now" with NO check on whether GenericUF/UFLoadedForModule is
   * even engaged, so it fired a second, premature finishInit alongside the async one already in flight and
   * clobbered the just-restored edits back to stale values. Just consume the flag as bookkeeping so a
   * later navigate-away still reports the right userfieldsClicked state. */
  private loadUFOnSelect(e?: boolean): void {
    if (e && this.storedRenderedUf) {
      this.storedRenderedUf = false;
      this.renderedUF = true;
      return;
    }
    if (e && !this.renderedUF) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
  }
  toggleCommentSidebar(): void {
    // The load paths normally register the panel; do it here too (no-op when already registered) so the
    // button still works on the paths where the record never loaded — a failed fetch, or a restored pill
    // whose stored entity carried no data.
    this.registerForSidebarComments();
    const commentsCtrl = this.microResultForm?.get('CommentsTab.Comments');
    const docCtrl = this.microResultForm?.get('documentList');

    // Prevent toggling if EITHER sidebar has validation errors (comprehensive guard)
    if (
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      // Track invalid document sidebar state for persistence across pill switches
      if (this.documentSidebarEnabled && docCtrl?.invalid) {
        this.isInvalidDocSidebar = true;
      }
      return;
    }

    // Clear invalid flag when sidebar can be toggled successfully
    this.isInvalidDocSidebar = false;

    // Close document sidebar (mutual exclusion - only one panel visible at a time)
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }

    // Toggle comment sidebar state
    this.sidebarEnabled = !this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(this.sidebarEnabled);
  }

  /** registerForSidebarComments publishes the comment control into the shared side panel.
   *  Called from the load paths — i.e. only once the loaded (or session-restored) comment is on the
   *  form — because `hasOldComments` is what switches on the side panel's "don't overwrite an existing
   *  comment with an empty value" guard (sidebar.component.ts:601). */
  registerForSidebarComments(): void {
    if (this.commentsSidebarRegistered) {
      return;
    }
    this.commentsSidebarRegistered = true;

    if (this.microResultForm?.get('CommentsTab.Comments')?.value) {
      this.hasOldComments = true;
    }
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              // No showTemplateSelection/templateOrigin: comment templates are not applicable to
              // Infection Control / Microbiology, so the panel must not offer the template dropdown
              // (same payload shape as Risk Event). cm-comment reads showTemplateSelection as
              // `?? false`, so leaving it out also clears a dropdown left behind by another module.
              isSecure: this.secureComments,
              commentsData: this.microResultForm?.get('CommentsTab.Comments')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
              // The side panel lives in the app shell, so cm-comment cannot read this record's identity
              // off the route: without these its old-comment expand/collapse session keys are built from
              // blanks and collide with every other module's (comment.component.ts:530). Strings, to
              // match CommentTemplateOptions — the keys are built by concatenating these with the
              // route-derived fallbacks.
              encounterOID: String(this.encounterOID),
              functionCode: this.functionCode,
              patientOID: String(this.patientOID),
              episodeOID: String(this.episodeOID),
            });
          }
        })
      )
      .subscribe();
    // the sidebar echoes the edited comment back as a plain string (CommentsObj is the outbound shape)
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.microResultForm?.get('CommentsTab.Comments')?.patchValue(commentsData);
        this.microResultForm?.get('CommentsTab.Comments')?.markAsDirty();
      });
  }

  registerForSidebarDocument(): void {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID || null,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  /**
   * Resolves the flags that say whether the Comments field is secured, and whether this user may edit
   * comments entered by someone else.
   *
   * This overrides the ModuleComponent hook rather than being called from ngOnInit because beforeOnInit()
   * awaits it BEFORE loadTheData(), and loadTheData() is what ends up calling
   * registerForSidebarComments() — the side panel is published with `isSecure: this.secureComments`, so
   * resolving the flag after the load raced the panel and registered the field as non-secure.
   * On a pill restored from session storage beforeOnInit() skips this and takes both flags from the
   * stored PillEntity instead (getTheDataToStore() writes them).
   */
  protected override async setSecureCommentsSettings(): Promise<void> {
    // ESCM = Edit Secure Care Management — lets this user edit previously entered secure comments.
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    // Swallow a failed lookup: beforeOnInit() awaits this, so a rejection here would abort the whole
    // module load. An unavailable setting means "not secured", the same as before this call existed.
    const response = await firstValueFrom(
      this.coreService.getSecureComment(MICRO_COMMENTS_SECURE_FIELD).pipe(catchError(() => of(null)))
    );
    this.secureComments = !!response?.Secured;
  }

  /**
   * Opens/closes the document-list side panel. Reached from the "Document list" toolbar button through
   * the inherited documentListToast() (modulecomponent.ts:439), which only handles the empty-list toast
   * and then delegates here — the same route Quality Management takes
   * (quality-management.component.ts:419 → :430).
   *
   * The panel must NOT open while the comment currently in the shared side panel is invalid: it would
   * replace the panel that is showing the error, leaving the user with an unsaveable value they can no
   * longer see. Same guard as QM's toggleDocumentSidebar() (quality-management.component.ts:433), which
   * blocks on `_Abstract`; here it is `CommentsTab.Comments`, validated in createForm().
   */
  override toggleDocumentSidebar(): void {
    const commentsCtrl = this.microResultForm?.get('CommentsTab.Comments');
    const docCtrl = this.microResultForm?.get('documentList');

    // Prevent closing if there are validation errors (similar to risk module pattern)
    if (
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      // Track invalid document sidebar state for persistence
      if (this.documentSidebarEnabled && docCtrl?.invalid) {
        this.isInvalidDocSidebar = true;
      }
      return;
    }

    // Clear invalid flag when sidebar can be closed
    this.isInvalidDocSidebar = false;

    // Close comment sidebar (mutual exclusion)
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }

    // Toggle document sidebar state
    this.documentSidebarEnabled = !this.documentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(this.documentSidebarEnabled);
  }
}
