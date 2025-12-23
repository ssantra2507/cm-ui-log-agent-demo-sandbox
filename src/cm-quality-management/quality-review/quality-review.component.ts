import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  effect,
  EffectRef,
} from '@angular/core';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  MidasFunctions,
  MultipleDictLookupResults,
  QualityMgmtReviewEvent,
  QualityMgmtReviewEventAction,
  QualityMgmtReviewReview,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { tap, EMPTY } from 'rxjs';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { isIOSDevice, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CMComponent,
  GetQREventTabReference,
  MidasUser,
  QREvent,
  QREventStorageEntity,
  QREventTabs,
} from 'src/cm-model/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';

@Component({
  selector: 'cm-quality-review',
  templateUrl: './quality-review.component.html',
  styleUrls: ['./quality-review.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class QualityReviewComponent
  extends ModuleComponent<QREvent, QREventStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, DoCheck
{
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  public isInvalidDocSidebar: boolean;
  private documentSidebarEnable: boolean;
  public storageKey: string;
  documentGenerateSelected: string = null;
  moduleInfo: ModuleInfo;

  countEffect: EffectRef;
  functionCodeDocumentList: MidasFunctions;
  /** Used to hide/display the tabset component to reset the tab children */
  public displayTabs = false;
  /** Quality Review Form */
  public qualityReviewForm = this.getDefaultQRForm();
  /** QR Event */
  public qrEvent: QREvent;
  /** QM No */
  public qmNo = '';
  /** Original QMNo - Populated when initially pulling focus from database. Used during No Duplicate Check  */
  public originalQMNo: string;
  /** Service Committee */
  public serviceCommittee: string;
  /** Outcomes array */
  public qmoutcomes: DictLookupAndLookupResults;
  /** Significances array */
  public significances: DictLookupAndLookupResults;
  /** Physiciantype array */
  public qmphysiciantype: DictLookupAndLookupResults;
  /** Services array */
  public serviceCommitte: DictLookupAndLookupResults;
  /** Disposition array */
  public qmDisposition: DictLookupAndLookupResults;
  /** QM Reviewer array */
  public qmReviewer: DictLookupAndLookupResults;
  /** QM Review Template array */
  public qmReviewTemplate: DictLookupAndLookupResults;
  /** QM Standard of Care array */
  public qmStdOfCare: DictLookupAndLookupResults;
  /** QM Major Issue array */
  public qmMajorIssue: DictLookupAndLookupResults;
  /** Flag that indicates whether Abstracts are secure */
  public secureAbstract = false;
  //**to check weather user click on save or saveAndClose */
  public saveOnly: number;
  /** peerReviewer array */
  public peerReviewer: DictLookupAndLookupResults;
  /** Used to disable Process Comments form by user permissions. */
  public disableProcessCommentsForm = false;
  /** Patient Parameter from router request */
  public QR_EVENT_TAB_LENGTH = 3;
  /** Used to disable Summary Actions form by user permissions. */
  public disableSummaryActionsForm = false;
  /** Getting PatientOID from activated route  */
  public qrPatientOID: string;
  /** Getting EncounterOID from activated route */
  public qrEncounterOID: string;
  /** Getting Episode OID from activated route */
  public qrEpisodeOID: string;
  /** Getting opentiems list from footer */
  public openitems: Array<CMComponent>;
  /** Review series for quality review */
  public reviewSeries: Array<QualityMgmtReviewReview>;
  /** midasFunctions ENUM */
  public midasFunctions = MidasFunctions;
  /** Request parameters for retrieving document list from ReporTrack API */
  public valueData: ReporTrackDocumentListQuery;
  /** Number of documents retrieved from the API */
  public documentLength: number = 0;
  /** Reactive form group to hold document list form array for sidebar display */
  public documentList: UntypedFormGroup = this.fb.group({});
  /** Stores the document list data retrieved from the API */
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  /** Flag indicating whether the document sidebar is currently visible */
  public sidebarEnabled: boolean = false;
  /** isIOSDevice being imported from utilities and used as a local function in the html */
  public isIOSDevice = isIOSDevice;
  /** Constructor for current instance
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param qrEventService is the QM event service
   * @param router is the Router
   * @param route is the activated route
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Review Validators for reference by the Form Builder
   * @param helpService is the instance of Help Service.
   * @param FieldRulesService is the instance of FieldRulesService
   * @param loaderService is the instance of the Loader Service to track whether or not something is loading.
   * @param cdRef
   */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    private dictionaryService: DictionaryService,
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
    protected rulesService: RulesService,
    protected qrEventService: QMService,
    private cdRef: ChangeDetectorRef,
    protected riskEventService: RiskEventService,
    protected toastService: ToastNotificationService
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
      null,
      null,
      toastService
    );
    this.navStartEventSubscribe();
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
  }

  /** Initialize current instance */
  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.qualityReviewForm = this.getDefaultQRForm();
    this.displayTabs = true;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.loadLocalDictionaries();
    this.qrPatientOID = this.route.snapshot.paramMap.get('PatientOID');
    this.qrEncounterOID = this.route.snapshot.paramMap.get('EncounterOID');
    this.qrEpisodeOID = this.route.snapshot.paramMap.get('EpisodeOID');
    if (!this.encounterOID) {
      this.initializePageTracking({
        FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
        EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
        PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
        EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      });
    }
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    // Get event information
    // Patient should be gathered by intializePageTracking.
    if (!this.patient && this.patientOID !== 0) {
      // Make sure patient setting is valid by clearing existing patient.
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.qrEvent) {
      this.getQMReviewFromDB();
    }
    if (!this.qualityReviewForm.get('documentList')) {
      this.qualityReviewForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    if (this.patientOID !== undefined) {
      this.valueData = {
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: this.patientOID,
        FunctionCode: this.functionCodeDocumentList,
        EncounterOID: this.encounterOID,
        FocusOID: null,
      };
      this.getDocumentCount();
      this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
      window.addEventListener('storage', this.storageListener);

      this.setSecureComments();
    }
  }

  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cdRef.markForCheck();
      this.cdRef.detectChanges();
    });
  }

  documentListForm(data: ReporTrackDocumentListItem, index: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index || ''],
      DocumentOID: [data?.DocumentOID || 0],
      DocumentName: this.fb.control(data.Document?.Name || ''),
      DocumentComment: [data?.Comment || '', [this.customValidators.noInvalidCacheCharacters()]],
      SentDate: this.fb.control(data.SentDate),
      SentBy: this.fb.control(data.SentBy),
      Index: this.fb.control(index),
    });
  }

  get isOnlyInquiryAccess(): boolean {
    const accessRights = this.checkFunctionAccess(this.functionCode);
    if (accessRights.hasEntryAccess) {
      return false;
    }
    return true;
  }

  public checkFunctionAccess(funcCode: MidasFunctions): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
  } {
    if (!funcCode) {
      return { hasEntryAccess: false, hasInquiryAccess: false };
    }
    const cmFunctions = this.authenticationService.cmFunctions;

    // Determine entry and inquiry codes
    const isInquiryCode = funcCode.endsWith('I');
    let inquiryCode = isInquiryCode ? funcCode : cmFunctions.getViewFromEdit(funcCode);
    let entryCode = isInquiryCode ? (cmFunctions.getEditFromView(funcCode) as MidasFunctions) : funcCode;

    const midasUser = sessionStorage.getItem('MidasUser')
      ? (JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser)
      : null;

    const authFunctions = midasUser?.AuthFunctions ?? [];

    return {
      hasEntryAccess: authFunctions.some((f) => f?.FuncCode === entryCode),
      hasInquiryAccess: authFunctions.some((f) => f?.FuncCode === inquiryCode),
    };
  }

  documentListToast(): void {
    if (this.documentLength === 0) {
      this.toastService.genericToast(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    } else {
      this.toggleDocumentSidebar();
    }
  }

  toggleDocumentSidebar(): void {
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.qualityReviewForm?.get('documentList')?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarCommentService.setDocumentSidebarStatus(!this.sidebarEnabled);
    }
  }
  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.sidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.qualityReviewForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              episodeOID: this.episodeOID,
              formOID: null,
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

  onDocument() {
    window.open(this.generateRDEURL(), '_blank');
  }
  private generateRDEURL(): string {
    let baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    return baseHref + '#/qualitymanagement/document-viewer';
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    super.ngAfterViewInit(this.qualityReviewForm, this.qrEvent);
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
      this.registerForSidebarDocument();
      this.cd.detectChanges();
    }, 400);
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.qualityReviewForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.qualityReviewForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  ngOnDestroy() {
    this.documentSidebarEnable = this.sidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.coreService.countOfDocument?.set(false);
    this.countEffect.destroy();
    super.ngOnDestroy();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  /** gets all local dictionaries needed for this form. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.QMEvents,
        DictionaryEnum.QMOutcomes,
        DictionaryEnum.Significances,
        DictionaryEnum.QMPhysicianType,
        DictionaryEnum.Services,
        DictionaryEnum.QMDisposition,
        DictionaryEnum.QualityMgmtReviews,
        DictionaryEnum.QMReviewTemplates,
        DictionaryEnum.QMStdOfCare,
        DictionaryEnum.QMMajorIssue,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);
          this.qmoutcomes = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMOutcomes)
            .first() as DictLookupAndLookupResults;
          this.significances = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Significances)
            .first() as DictLookupAndLookupResults;
          this.qmphysiciantype = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMPhysicianType)
            .first() as DictLookupAndLookupResults;
          this.serviceCommitte = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Services)
            .first() as DictLookupAndLookupResults;
          this.qmDisposition = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMDisposition)
            .first() as DictLookupAndLookupResults;
          this.qmReviewer = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QualityMgmtReviews)
            .first() as DictLookupAndLookupResults;
          this.qmReviewTemplate = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMReviewTemplates)
            .first() as DictLookupAndLookupResults;
          this.qmStdOfCare = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMStdOfCare)
            .first() as DictLookupAndLookupResults;
          this.qmMajorIssue = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMMajorIssue)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetQREventTabReference();
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  public initializePageTracking(parameters): void {
    let componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.EpisodeOID;

    const route = '/qualitymanagement/qualityreview/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Quality Review - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID ? storedData.encounterOID : parameters.EncounterOID;
        this.patientOID = storedData.patientOID ? storedData.patientOID : parameters.PatientOID;
        this.episodeOID = storedData.episodeOID ? storedData.episodeOID : parameters.EpisodeOID;
        this.qrEvent = storedData.qrEvent;
        this.theData = this.qrEvent;
        this.qmNo = storedData.qmNo;
        this.originalQMNo = storedData.originalQMNo;
        this.serviceCommittee = storedData.serviceCommittee;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.secureAbstract = storedData.secureAbstract;
        this.patient = storedData.patient;
        this.reviewSeries = storedData.reviewSeries;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.documentLength = storedData.documentLength;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
        this.sidebarEnabled = storedData?.documentSidebarState ?? true;
        if (this.isInvalidDocSidebar || this.sidebarEnabled) {
          this.toggleDocumentSidebar();
        }
        let desc = '';
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient.Info && this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          this.assignFields(fromStorage);
        }, 10); // JT 20200313 allow isLoading to propagate down.
      } else {
        this.encounterOID = parameters.EncounterOID;
        this.patientOID = parameters.PatientOID;
        this.episodeOID = parameters.EpisodeOID;
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID);
      this.patientOID = parseInt(parameters.PatientOID);
      this.episodeOID = parseInt(parameters.EpisodeOID);
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.qualityReviewForm, this.qrEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  public getPatientFromDB() {
    return this.patientService.getPatDemo(this.patientOID, this.encounterOID).subscribe(
      (response) => {
        this.patient = response;
        this.patient.Info.EpisodeOID = this.episodeOID;
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          if (this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          encStartDate = this.patient?.Info?.EncStartDate ? this.patient?.Info?.EncStartDate : '';
          encType = this.patient?.Info?.EncType ? this.patient?.Info?.EncType : '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get Quality Review from Database */
  public getQMReviewFromDB(): void {
    this.subSink.sink = this.qrEventService.getQMReview(this.episodeOID, this.functionCode === 'QARI').subscribe(
      (response) => {
        this.qrEvent = response;
        this.theData = this.qrEvent;
        this.reviewSeries = response.ReviewSeries;
        this.episodeOID = response.OID;
        this.assignFields(false);
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** The various flags that indicate whether comments are secured */
  public setSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService.getSecureComment('QualityMgmtReview_Review.Comments').subscribe(
      (response) => {
        this.secureAbstract = response.Secured;
      },
      (err) => console.log(err)
    );
  }

  /** getDefaultQRForm - Returns the default form, so it can be moved out of the variable declarations above */
  public getDefaultQRForm(): UntypedFormGroup {
    return this.fb.group(
      {
        ServiceCommittee: [''],
        QMNo: [''],
        UpdateBy: [''],
        Events: this.fb.array([
          this.fb.group({
            Event: [''],
            Outcome: [''],
            Actions: this.fb.array([
              this.fb.group({
                Physician: [''],
                ActionDate: ['', [this.customValidators.dateSyntaxValidator()]],
                FinalDisposition: [''],
                StdOfCare: [''],
                MajorIssue: [''],
              }),
            ]),
          }),
        ]),
        ReviewSeries: this.fb.array([
          this.fb.group({
            Comments: ['', this.customValidators.noInvalidCacheCharacters()],
            DateOfReview: ['', [this.customValidators.dateSyntaxValidator()]],
            PeerReviewer: [''],
            ReviewType: [''],
            ServiceCommitteeReviewing: [''],
            RoutingDispositions: this.fb.array([
              this.fb.group({
                RoutingDate: ['', this.customValidators.dateSyntaxValidator()],
                RoutingDisposition: ['', this.customValidators.conditionallyRequired()],
                ServiceCommitteeReferral: ['', this.customValidators.conditionallyRequired()],
                Template: [''],
                ReviewExists: [''],
              }),
            ]),
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
            NewReview: [''],
          }),
        ]),
      },
      { validator: this.validateTab() }
    );
  }

  // building QMData form
  public buildQRData(): void {
    let reviewSeries = this.qualityReviewForm.get('ReviewSeries') as UntypedFormArray;
    let reviewArr: Array<QualityMgmtReviewReview> = [];
    reviewSeries.controls.forEach((reviewSeriesGroup, index) => {
      reviewArr.push(reviewSeries.controls[index].value);
    });
    let eventsData = this.qualityReviewForm.get('Events') as UntypedFormArray;
    let eventsArr: Array<QualityMgmtReviewEvent> = [];
    eventsData.controls.forEach((eventsDataGroup, index) => {
      eventsArr.push(eventsData.controls[index].value);
    });
    const qrEvent = this.qualityReviewForm.value;
    this.qrEvent = { ...this.qrEvent, ...qrEvent };
    this.qrEvent.ReviewSeries = reviewArr;
    this.qrEvent.Events = eventsArr;

    this.cleanUpForm();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractFiles(files: any[]): any[] {
    return files
      .map((file) => {
        const fileOID = file?.File?.File?.OID || file?.File?.OID || file?.OID;
        if (fileOID > 0) {
          return {
            File: {
              Name: file?.File?.File?.Name || file?.File?.Name || file?.Name,
              OID: fileOID,
            },
          };
        }
        return null;
      })
      .filter(Boolean); // Removes null values
  }

  private processSessionStorageData() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Object.entries(documentData)
          .filter(([docOID]) => docOID !== 'expandedDocumentOID')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .forEach(([docOID, data]: [string, any]) => {
            const currentFiles = data.Files && Array.isArray(data.Files) ? this.extractFiles(data.Files) : [];
            const item = {
              DocumentOID: docOID,
              Comment: data.DocumentComment ?? '',
              OID: docOID,
              Files: currentFiles,
            } as unknown as ReporTrackDocumentListItem;
            this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
          });
      }
    }
  }

  private documentListSave() {
    const documentListArray = this.theForm.get('documentList') as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const documentData: ReporTrackDocumentListItem[] = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.extractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
              : [];
          return {
            DocumentOID: documentOID,
            Comment: comment,
            OID: documentOID,
            Files: currentFiles,
          };
        })
        .filter((item, index) => {
          if (!item) return false;
          const control = documentListArray.at(index);
          const commentControl = control.get('DocumentComment');
          const fileControl = control.get('Files');
          return (commentControl?.dirty || fileControl?.touched) ?? false;
        });

      if (documentData.length > 0) {
        documentData.forEach((item) => {
          this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
        });
      }
    }
  }

  /** Save Quality Review */
  saveForm(saveAndCloseStatus: boolean = false) {
    this.closeEvent = saveAndCloseStatus ? 'SaveClose' : 'Save';
    this.saveOnly = !saveAndCloseStatus ? 1 : null;
    this.saveClicked = true;
    this.buildQRData();

    updateFormValidity(this.qualityReviewForm);
    this.invalidTabAndFields.clear();

    if (this.qualityReviewForm.valid) {
      for (let i = 0; i < this.qrEvent?.ReviewSeries.length; i++) {
        if (this.qrEvent?.ReviewSeries[i].Comments.charCodeAt(0) === 4) {
          this.qrEvent.ReviewSeries[i].Comments = this.qrEvent?.ReviewSeries[i].Comments.substr(1);
        }
      }
      // Save document list data directly
      this.processSessionStorageData();
      this.documentListSave();
      this.openitems = this.openItemsService.getItemList();
      const filterdItems = this.openitems.filter((element: CMComponent) => element && !element.isHidden);
      filterdItems.forEach((item) => {
        if (item.name === 'Quality Management - Entry') {
          const componentKey = item.componentKey.split('|');
          if (
            this.qrPatientOID === componentKey[1] &&
            this.qrEncounterOID === componentKey[2] &&
            this.qrEpisodeOID === componentKey[3]
          ) {
            this.router.navigate([
              '/qualitymanagement/qualitymanagement/QAE/' +
                this.qrPatientOID +
                '/' +
                this.qrEncounterOID +
                '/' +
                this.qrEpisodeOID,
            ]);
          }
        }
      });
      this.finishSave(saveAndCloseStatus);
    } else {
      this.processInvalidSave(QREventTabs);
      this.documentGenerateSelected = null; // reset document generation selection to null
      return EMPTY;
    }
  }

  private finishSave(saveAndCloseStatus: boolean = false): void {
    this.coreService.cleanupSecureCommentsFrom(this.qrEvent);
    this.subSink.sink = this.qrEventService.setQMReview(this.qrEvent, this.saveOnly).subscribe(
      (response) => {
        if (response) {
          if (this.documentGenerateSelected === null) {
            this.toastService.successToast();
          }

          if (saveAndCloseStatus) {
            this.cleanupPage(this.qrEvent?.LockID);
            // audit logs
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.qrEvent);
            this.AccessLogSaved = true;
            this.router.navigate([this.getReturnRoute()]);
          }
          // audit logs
          this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.qrEvent);
          this.AccessLogSaved = true;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.child?.theForm.markAsPristine();
        }
        if (this.documentGenerateSelected !== null) {
          this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.qrEvent);
          this.AccessLogSaved = true;

          if (this.documentGenerateSelected === 'singleDocument') {
            this.generateDocumentsComponent.loadSingleDocument();
          } else if (this.documentGenerateSelected === 'groupDocument') {
            this.generateDocumentsComponent.loadGroupDocument();
          }
          this.documentGenerateSelected = null; // reset document generation selection to null
          return;
        }
      },
      () => this.toastService.ErrorToast()
    );
  }

  /** resetFormArrays - Resets all arrays inside Quality Review event form when the page is refreshed. */
  public resetFormArrays(): void {}

  protected getDataToStore(): QREventStorageEntity {
    this.buildQRData();
    this.updateMyFooter({ isDirty: this.qualityReviewForm.dirty });
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      episodeOID: this.episodeOID,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      qrEvent: this.qrEvent,
      isInquiryMode: this.isInquiryMode,
      qmNo: this.qmNo,
      originalQMNo: this.originalQMNo,
      serviceCommittee: this.serviceCommittee,
      isDirty: this.qualityReviewForm.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      reviewSeries: this.reviewSeries,
      invalidTabAndFields: this.invalidTabAndFields,
      documentLength: this.documentLength,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentSidebarState: this.documentSidebarEnable,
    };
  }

  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
    this.clearEmpty(this.qrEvent.Events);
    this.clearEmpty(this.qrEvent.ReviewSeries);
    this.clearEmptyReviewSeries(true);
    this.clearEmptyEvents();
  }

  /** onAssignedField sets the form field values from the data. */
  public onAssignedField(fromStorage?: boolean): void {
    this.setInquiryMode();
    this.qualityReviewForm.get('QMNo').setValue(this.qrEvent?.QMNo);
    this.qualityReviewForm.get('ServiceCommittee').setValue(this.qrEvent?.ServiceCommittee?.Name);
    this.qualityReviewForm.markAsUntouched();
    this.qualityReviewForm.markAsPristine();

    const ref = this.qualityReviewForm.get('ReviewSeries') as UntypedFormArray;
    const eventsRef = this.qualityReviewForm.get('Events') as UntypedFormArray;
    if (this.qrEvent?.ReviewSeries) {
      this.clearEmptyReviewSeries(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.qrEvent.ReviewSeries.length; i++) {
        ref.push(
          this.fb.group({
            Comments: ['', [this.customValidators.noInvalidCacheCharacters()]],
            DateOfReview: ['', [this.customValidators.dateSyntaxValidator()]],
            PeerReviewer: [''],
            ReviewType: [''],
            ServiceCommitteeReviewing: [''],
            RoutingDispositions: this.fb.array([
              this.fb.group({
                RoutingDate: ['', this.customValidators.dateSyntaxValidator()],
                RoutingDisposition: ['', this.customValidators.conditionallyRequired()],
                ServiceCommitteeReferral: ['', this.customValidators.conditionallyRequired()],
                Template: [''],
                ReviewExists: [''],
              }),
            ]),
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
            NewReview: [''],
          })
        );
      }
      /** Need to make sure that the array for files on each ReviewSeries contains the right number of entries.  We will not add an extra blank entry for this. */
      for (let i = 0; i < this.qrEvent.ReviewSeries.length; i++) {
        const theref = ref.controls[i];
        const thefiles = theref.get('Files') as UntypedFormArray;
        for (let i2 = thefiles?.length; i2 < this.qrEvent.ReviewSeries[i].Files?.length; i2++) {
          thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
        }
      }
      for (let i = 0; i < this.qrEvent.ReviewSeries.length; i++) {
        const theref = ref.controls[i];
        const theRoutingDispositions = theref.get('RoutingDispositions') as UntypedFormArray;
        for (
          let i2 = theRoutingDispositions?.length;
          i2 < this.qrEvent.ReviewSeries[i].RoutingDispositions?.length + 1;
          i2++
        ) {
          theRoutingDispositions.push(
            this.fb.group({
              RoutingDate: ['', this.customValidators.dateSyntaxValidator()],
              RoutingDisposition: ['', this.customValidators.conditionallyRequired()],
              ServiceCommitteeReferral: ['', this.customValidators.conditionallyRequired()],
              Template: [''],
              ReviewExists: [''],
            })
          );
        }
      }
    }

    if (this.qrEvent?.Events) {
      this.clearEmptyEvents();
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.qrEvent.Events.length; i++) {
        eventsRef.push(
          this.fb.group({
            Event: [''],
            Outcome: [''],
            Actions: this.fb.array([
              this.fb.group({
                Physician: [''],
                ActionDate: ['', [this.customValidators.dateSyntaxValidator()]],
                FinalDisposition: [''],
                StdOfCare: [''],
                MajorIssue: [''],
              }),
            ]),
          })
        );
      }

      for (let i = 0; i < this.qrEvent.Events.length; i++) {
        const theref = eventsRef.controls[i];
        const eventsAction = theref.get('Actions') as UntypedFormArray;
        for (let i2 = eventsAction?.length; i2 < this.qrEvent.Events[i].Actions?.length; i2++) {
          eventsAction.push(
            this.fb.group({
              Physician: [''],
              ActionDate: ['', [this.customValidators.dateSyntaxValidator()]],
              FinalDisposition: [''],
              StdOfCare: [''],
              MajorIssue: [''],
            })
          );
        }
      }
    }

    this.qualityReviewForm.patchValue(this.qrEvent);
    this.setFormStatus();
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.qrEvent);
    }

    this.spinner.hide();
  }

  /** finishLoading closes the spinner and sets the loading boolean to false. */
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
    // Hide the spinner`
    this.spinner.hide();
  }

  /** setFormStatus - Used to set form clean or dirty programmatically */
  public setFormStatus(): void {
    if (this.isDirty) {
      this.qualityReviewForm.markAsTouched();
      this.qualityReviewForm.markAsDirty();
    } else {
      this.qualityReviewForm.markAsUntouched();
      this.qualityReviewForm.markAsPristine();
    }
  }

  /** Event Grid Attach Files */
  public attachFiles(): void {
    const fileFun = new Filefunctions();
    fileFun.AttachFile(
      this.qualityReviewForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Quality Review',
      this.modalService
    );
  }
  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  public countFiles(): number {
    const fileFun = new Filefunctions();
    return this.qualityReviewForm ? fileFun.CountFiles(this.qualityReviewForm) : 0;
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  public unsubscribeHandler(): void {
    super.unsubscribeHandler();
    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (!this.AccessLogSaved) {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.qrEvent);
    }
  }

  /** clear empty Events loops through the existing events in the qrEvent array and removes empty ones. */
  public clearEmptyReviewSeries(copyFiles: boolean): void {
    const reviewSeriesGridArr: Array<QualityMgmtReviewReview> = [];
    if (this.qrEvent.ReviewSeries) {
      const reviewSeriesArr = this.qualityReviewForm.get('ReviewSeries') as UntypedFormArray;
      for (let i1 = 0; i1 < this.qrEvent.ReviewSeries.length; i1++) {
        if (!this.isEmpty(this.qrEvent.ReviewSeries[i1])) {
          const routingDispositionsArray = [];
          if (this.qrEvent.ReviewSeries[i1].RoutingDispositions) {
            for (const action of this.qrEvent.ReviewSeries[i1].RoutingDispositions) {
              if (!this.isEmpty(action)) {
                routingDispositionsArray.push(action);
              }
            }
            this.qrEvent.ReviewSeries[i1].RoutingDispositions = routingDispositionsArray;
          }
          // Rebuild the list of files for the current referral
          if (copyFiles) {
            const reviewSeriesFormGroup = reviewSeriesArr.controls[i1];
            if (reviewSeriesFormGroup) {
              const newFiles = new Array();
              const theFiles = reviewSeriesFormGroup.get('Files') as UntypedFormArray;
              if (theFiles?.controls) {
                for (const control of theFiles.controls) {
                  if (control.value?.File) {
                    newFiles.push({
                      File: {
                        Name: control.value.File.Name,
                        OID: control.value.File.OID,
                        Code: '',
                      },
                    });
                  }
                }
              }
              this.qrEvent.ReviewSeries[i1].Files = newFiles;
            }
          }
          reviewSeriesGridArr.push(this.qrEvent.ReviewSeries[i1]);
        }
      }
      this.qrEvent.ReviewSeries = reviewSeriesGridArr;
    }
  }

  /** clear empty Events loops through the existing events in the qrEvent array and removes empty ones. */
  public clearEmptyEvents(): void {
    const eventsGridArr: Array<QualityMgmtReviewEvent> = [];
    if (this.qrEvent.Events) {
      for (const event of this.qrEvent.Events) {
        if (!this.isEmpty(event)) {
          const actionsArray: Array<QualityMgmtReviewEventAction> = [];
          if (event.Actions) {
            for (const action of event.Actions) {
              if (!this.isEmpty(action)) {
                actionsArray.push(action);
              }
            }
            event.Actions = actionsArray;
          }
          eventsGridArr.push(event);
        }
      }
      this.qrEvent.Events = eventsGridArr;
    }
  }

  /** setInquiryMode - Used to enable the read only inquiry mode for quality Review events */
  public setInquiryMode(): void {
    if (this.functionCode === 'QARI' || this.qrEvent?.LockID === 0) {
      this.isInquiryMode = true;
      this.disableSummaryActionsForm = true;
      // update the pill to text to show Read Only for the locked quality Review
      const thisComponentKey = this.openItemsService.getItem(this.footerItemIndex).componentKey;
      const updatedComponentKeyValue = thisComponentKey.replace('QAR', this.functionCode);
      this.updateMyFooter({ name: 'Quality Management Review- Read-Only', componentKey: updatedComponentKeyValue });
    } else {
      this.isInquiryMode = false;
      this.qualityReviewForm.enable();
    }
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  private validateTab(): object | null {
    return (): { [key: string]: string } | null => {
      if (this.qualityReviewForm && this.activeTabHeading) {
        let invalidTabName = '';
        if (this.activeTabHeading === 'Process/Comments') invalidTabName = 'Process';
        else if (this.activeTabHeading === 'Summary/Actions') invalidTabName = 'Summary';
        const validationFields = this.tabReference.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields.length; i++) {
            if (
              !this.qualityReviewForm.controls[validationFields[i]].disabled &&
              !this.qualityReviewForm.controls[validationFields[i]].valid
            ) {
              i = validationFields.length;
              return { invalidTab: invalidTabName };
            }
          }
          this.invalidTabAndFields.delete(QREventTabs[invalidTabName]);
        }
      }
      return null;
    };
  }

  getDocumentCount() {
    this.countOfList(this.valueData);
    this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
    });
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('QMReview_QMReview');
  }
  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }
}
