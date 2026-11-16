import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DoCheck,
  effect,
  EffectRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  MidasFunctions,
  MultipleDictLookupResults,
  QualityManagementSiteParameter,
  UIUXLockStatus,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { forkJoin, Observable, of, Subscription, EMPTY } from 'rxjs';
import { catchError, filter, map, switchMap, take, tap } from 'rxjs/operators';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CMComponent,
  GetQMEventTabReference,
  OpenButtonDetails,
  QMEvent,
  QMEventStorageEntity,
  QMEventTabs,
  QualityReview,
  TabHeaders,
} from 'src/cm-model/public-api';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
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
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ScriptLoaderService } from 'src/cm-services/core/script-loader.service';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';
import { INTERQUAL_COMMENTS_SECURE_FIELD, interQualFormControls } from './interqual/interqual-form';
import { QualityManagementTestIds } from './quality-management.testids';

@Component({
  standalone: false,
  selector: 'cm-quality-management',
  templateUrl: './quality-management.component.html',
  styleUrls: ['./quality-management.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QualityManagementComponent
  extends ModuleComponent<QMEvent, QMEventStorageEntity>
  implements OnInit, AfterViewInit, DoCheck, OnDestroy, AfterViewChecked
{
  readonly testIds: Readonly<Record<string, string>> = QualityManagementTestIds;


  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** True when the InterQual Comments field is secured for this user - see
   * INTERQUAL_COMMENTS_SECURE_FIELD for the legacy field id and how it is derived. Paired with the
   * existing `secureOverride` ESCM flag, which is computed in the same place.
   */
  public secureInterQualComments: boolean = false;
  /** Drives the Retrospective review split-pane's `.visible`/`.with-sidebar` classes off
   * SidebarCommentsService - the same show/hide wiring the crosstab/schedule sidebars use -
   * instead of polling InterqualReviewComponent's `visible` getter every change-detection pass. */
  public interQualSidebarOpen = toSignal(this.sidebarCommentService.getInterQualSidebarStatus(), {
    initialValue: false,
  });
  /** The row the InterQual panel is currently showing (or was showing when the pill was stored),
   * so a restore from session storage can reopen the panel against the right physician group. */
  public interQualOpenDetails: OpenButtonDetails = null;
  /** True when the stored pill had the InterQual panel open - consumed once in afterUserFieldsLoaded,
   * after the Events form array has been rebuilt from qmEvent, so interQualClicked has a real group to open. */
  private restoreInterQualSidebarOpen = false;
  /** Snapshot of interQualSidebarOpen() taken in ngOnDestroy before that same method forces the
   * service flag to false - see getDataToStore(), which mirrors lastCommentStatus's reason. */
  private lastInterQualSidebarOpen = false;
  public storageKey: string;
  public isInvalidDocSidebar: boolean;
  public isDocumentSidebarOpen: boolean = false;
  public commentSidebarEnabled: boolean = false;
  public documentSidebarEnabled: boolean = false;
  countEffect: EffectRef;
  functionCodeDocumentList: MidasFunctions;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private qmFormRestore: any = null;
  /** Used to hide/display the tabset component to reset the tab children */
  public displayTabs = false;
  /** Quality Management Form */
  public qualityManagementForm = this.getDefaultQMForm();
  /** Updated Episode OID */
  public updatedEpisodeOID = null as number;
  /** QM Event */
  public qmEvent: QMEvent;
  /** QM No */
  public qmNo = '';
  /** Original QMNo - Populated when initially pulling focus from database. Used during No Duplicate Check  */
  public originalQMNo: string;
  /** Date Of Reference */
  public dateOfReference: string;
  /** Used to disable User Fields form by user permissions. */
  public disableUserFieldsForm = false;
  /** Events array */
  public qmeventsData: DictLookupAndLookupResults;
  /** Outcomes array */
  public qmoutcomes: DictLookupAndLookupResults;
  /** Significances array */
  public significances: DictLookupAndLookupResults;
  /** Physiciantype array */
  public qmphysiciantype: DictLookupAndLookupResults;
  /** Services array */
  public serviceCommitte: DictLookupAndLookupResults;
  /** Disposition array */
  public qmdisposition: DictLookupAndLookupResults;
  /** QM Reviewer array */
  public qmReviewer: DictLookupAndLookupResults;
  /** QM Reviewer array */
  public qmReviewTemplate: DictLookupAndLookupResults;
  /** Flag that indicates whether Abstracts are secure */
  public secureAbstract = false;
  /** Used to disable General form by user permissions. */
  public disableGeneralForm = false;
  /** Patient Parameter from router request */
  public QM_EVENT_TAB_LENGTH = 4;
  /** Traversing from Risk Management flag */
  public traverseFromRisk: boolean = false;
  /** Parameters to pass though navigation */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  navParams: any = {};
  /** QMNoSubscription Validation Subscription */
  public qmNoSubscription: Subscription;
  /** Qm Event Modal Subscription */
  public qmEventSubscription: Subscription;
  /** duplicate duplicateQMNo is true if the current duplicateQMNo is a duplicate. */
  public duplicateQMNo = false;
  /** QMNo Cached is set to be able to invalidate false value changes on the QMNo. */
  public qmNoCached = '';
  /** It tells is the QMNo duplicate or not */
  public isQMAllowTOEdit = false;
  /** Event Grid Data Object */
  public eventsObj = {};
  /** it checks save button clicked or not */
  public isSaveBtnClicked: boolean;
  /** Check is QM Review Exists or not */
  public isQMReviewExists = false;
  /** Subscription for lockID */
  public lockIdSubscription: Subscription;
  /** Subscription for QR Lock */
  public qrLockSubscription: Subscription;
  /** Check whether the form is valid */
  public isFormValid = false;
  //**to check weather user click on save or saveAndClose */
  public saveOnly: number;
  /** isNavigateToQR checks whether navigate or not */
  public isNavigateToQR = false;
  /** Stores QRRoute */
  public qrRoute: string;
  /** Getting opentiems list from footer */
  public openitems: Array<CMComponent>;
  /** object containing modal panel */
  public bsModalRef: BsModalRef;
  /** Index of the opened QR Pills */
  public qrPillIndex: number;
  /** isIOSDevice being imported from utilities and used as a local function in the html */
  public isIOSDevice = isIOSDevice;
  private hasOldComments: boolean = false;
  public lastCommentStatus: boolean = false;
  public documentLength: number = 0;
  public documentList: UntypedFormGroup = this.fb.group({});
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public valueData: ReporTrackDocumentListQuery;

  public qmEventCreatedFromRisk: boolean = false;

  public cptCopyright$ = this.commonPropertiesService.getModuleCPTCopyrightNotice();
  moduleInfo: ModuleInfo;
  documentGenerateSelected: string = null;

  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;

  public renderedUF: boolean = false;
  public hasMandatory: boolean;
  public isInvalidUF: boolean = false;
  public hasMandatoryUserFields: boolean;

  public afterUserFieldLoadedfncalled = 0;
  /** Constructor for current instance
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the toaster service
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the Locking service
   * @param coreService is the Core service
   * @param accesslogService is the Access Log service
   * @param spinner is the Spinner service
   * @param helpService is the instance of Help service
   * @param fieldRulesService is the instance of FieldRulesService
   * @param loaderService is the instance of the Loader Service to track whether or not something is loading.
   * @param copyrightService is the instance of CopyrightService
   * @param qmEventService is the QM event service
   * @param riskEventService is the Risk Event service
   * @param rulesService is the Rules service
   * @param utils is the Utilities service
   * @param cdRef is the Change Detector service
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
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected qmEventService: QMService,
    protected riskEventService: RiskEventService,
    protected rulesService: RulesService,
    public utils: Utilities,
    protected toastService: ToastNotificationService,
    private locationcur: Location,
    private cdRef: ChangeDetectorRef,
    public commonPropertiesService: CommonPropertiesService,
    protected uiControlComponentService: UIControlComponentService,
    private ngZone: NgZone,
    private scriptLoader: ScriptLoaderService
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
      cdRef,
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

  ngAfterViewChecked() {
    // this.cdRef.detectChanges();
  }

  /** Initialize current instance */
  ngOnInit() {
    // The InterQual review panel now renders inside the shared app-sidebar rather than as a child
    // of this component, so its completed-review notification comes back through the service
    // instead of a template (reviewSaved) binding on a @ViewChild.
    this.subSink.sink = this.sidebarCommentService.interQualReviewSaved$.subscribe(() =>
      this.onInterQualReviewSaved()
    );
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.displayTabs = true;
    this.qualityManagementForm = this.getDefaultQMForm();
    this.theForm = this.qualityManagementForm;
    this.uiControlComponentService.GenericUF.next(true);
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.loadLocalDictionaries();
    this.loadParameters();
    if (!this.encounterOID) {
      this.initializePageTracking({
        FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
        EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
        PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
        EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      });
    }
    this.moduleInfo = {
      functionCode: this?.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this?.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this?.route?.snapshot?.paramMap?.get('UserOID')),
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

    if (!this.qmEvent) {
      this.getQMEventFromDB();
    }

    this.setSecureComments();
    this.disableDeleteEntryBtn();

    this.lockIdSubscription = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.isDisableCopyQMBtn();
        this.cancelForm(this.qualityManagementForm, this.qmEvent, this.accessLog, event.closeDirtyForm);
      }
    });

    this.subSink.sink = this.riskEventService.getQmEventFromRiskCreated().subscribe((response) => {
      this.qmEventCreatedFromRisk = response;
    });

    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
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
      this.countOfList(this.valueData);
      this.registerForSidebarDocument();
      window.addEventListener('storage', this.storageListener);
      if (!this.qualityManagementForm.get('documentList')) {
        this.qualityManagementForm.addControl('documentList', this.fb.array([]));
      }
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

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  getDocumentCount() {
    this.countOfList(this.valueData);
    this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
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
      Document: this.fb.control(data.Document),
    });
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
      (this.commentSidebarEnabled && !this.qualityManagementForm?.get('_Abstract')?.valid) ||
      (this.documentSidebarEnabled && !this.qualityManagementForm?.get('documentList')?.valid)
    )
      return;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setInterQualSidebarStatus(false);
    const docListSidebarState = !this.documentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(docListSidebarState);
    if (docListSidebarState) {
      this.isDocumentSidebarOpen = true;
    } else {
      this.isDocumentSidebarOpen = false;
    }
  }

  toggleCommentSidebar() {
    if (this.documentSidebarEnabled && !this.qualityManagementForm?.get('documentList')?.valid) return;
    // Same rule as InterqualReviewComponent.close() and header.component.ts's
    // sidebarTogglerChange(): an invalid InterQual comment must not be hideable by switching to a
    // different sidebar section either, or the error (and the Save block it causes) becomes
    // invisible to the user.
    if (this.sidebarCommentService.isInterQualCommentInvalid()) return;
    this.isDocumentSidebarOpen = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setInterQualSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(!this.commentSidebarEnabled);
  }

  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.qualityManagementForm.get('documentList'),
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

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    super.ngAfterViewInit(this.qualityManagementForm, this.qmEvent);
    setTimeout(() => {
      if (this.commentSidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.qualityManagementForm?.get('_Abstract')?.setValue(this.qmEvent?._Abstract);
      }
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
    }, 100);
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument();
      }, 400);
    }
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.qualityManagementForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.qualityManagementForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.lockIdSubscription.unsubscribe();
    if (this.qrLockSubscription) {
      this.qrLockSubscription.unsubscribe();
    }
    this.lastCommentStatus = this.commentSidebarEnabled;
    // Snapshot before resetting the service - super.ngOnDestroy() below calls
    // saveDataToSessionStorage()/getDataToStore(), which needs the panel's open state as it was
    // when the user navigated away, not the closed state we are about to force it to.
    this.lastInterQualSidebarOpen = this.interQualSidebarOpen();
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setInterQualSidebarStatus(false);
    this.commentSidebarEnabled = false;
    this.documentSidebarEnabled = false;
    super.ngOnDestroy();
    this.coreService.countOfDocument?.set(false);
    window.removeEventListener('storage', this.storageListener);
    this.countEffect.destroy();
    this.cdRef.detach();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  /** get URL Query and QMNo site parameter values */
  private loadParameters(): void {
    // Get all other QMNo parameters if ENABLE QMNo is true.
    // The InterQual column is gated on BOTH the QM-level IsInterQualEnabled flag and the
    // system-wide INTERQUALMRS? site parameter, so both are resolved together before the General
    // tab decides whether to render the column at all.
    this.subSink.sink = forkJoin([
      this.qmEventService.getSiteParameter().pipe(
        catchError((err) => {
          console.error('Failed to load the QM site parameter.', err);
          return of({} as QualityManagementSiteParameter);
        })
      ),
      this.coreService.getSiteParameter('INTERQUALMRS?').pipe(
        catchError((err) => {
          console.error('Failed to load the INTERQUALMRS? site parameter.', err);
          return of('N');
        })
      ),
    ]).subscribe(([parameter, interQualMRS]: [QualityManagementSiteParameter, string]) => {
      if (parameter.CanUserEditQMNumber) {
        this.isQMAllowTOEdit = true;
      }
      this.qmEventService.surgeFlagStatus = parameter.SurgicalProcedureDictionary;
      this.qmEventService.IsDefaultPhysServiceAllowed = parameter.IsDefaultPhysServiceAllowed;
      this.qmEventService.isInterQualEnabled = !!parameter.IsInterQualEnabled && interQualMRS === 'Y';
      if (this.qmEventService.isInterQualEnabled) {
        // Only pay for the CERMe client bundle on sites that actually have InterQual licensed.
        this.scriptLoader
          .loadScript('./assets/scripts/interqual-api.js', false, true)
          .catch((err) => console.error('Failed to load the InterQual client script.', err));
      }
      this.cd.detectChanges();
    });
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
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);
          this.qmeventsData = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMEvents)
            .first() as DictLookupAndLookupResults;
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
          this.qmdisposition = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMDisposition)
            .first() as DictLookupAndLookupResults;
          this.qmReviewer = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QualityMgmtReviews)
            .first() as DictLookupAndLookupResults;
          this.qmReviewTemplate = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.QMReviewTemplates)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  public registerForSidebarComments() {
    if (this.qualityManagementForm?.get('_Abstract').value) this.hasOldComments = true;
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.commentSidebarEnabled = status;
          if (this.commentSidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureAbstract,
              commentsData: this.qualityManagementForm?.get('_Abstract').value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
            });
          }
        })
      )
      .subscribe();
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.qualityManagementForm?.get('_Abstract')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.qualityManagementForm?.get('_Abstract')?.markAsDirty();
      });
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetQMEventTabReference();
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

    const route = '/qualitymanagement/qualitymanagement/' + componentKey?.split('|').join('/');
    const pillParams = { Name: 'Quality Management - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID ? storedData.encounterOID : parameters.EncounterOID;
        this.patientOID = storedData.patientOID ? storedData.patientOID : parameters.PatientOID;
        this.episodeOID = storedData.episodeOID ? storedData.episodeOID : parameters.EpisodeOID;
        this.qmEvent = storedData.qmEvent;
        this.qmNo = storedData.qmNo;
        this.theData = this.qmEvent;
        this.originalQMNo = storedData.originalQMNo;
        this.dateOfReference = storedData.dateOfReference;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        this.extScreenData = storedData.extScreenData;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.secureAbstract = storedData.secureAbstract;
        this.secureInterQualComments = storedData.secureInterQualComments;
        this.patient = storedData.patient;
        this.updatedEpisodeOID = storedData.updatedEpisodeOID;
        this.duplicateQMNo = storedData.duplicateQMNo;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.isNavigateToQR = storedData.isNavigateToQR;
        this.qrRoute = storedData.qrRoute;
        this.commentSidebarEnabled = storedData?.commentSidebarState ?? false;
        this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.restoreInterQualSidebarOpen = storedData?.interQualSidebarOpen ?? false;
        this.interQualOpenDetails = storedData?.interQualOpenDetails ?? null;
        this.qmEventCreatedFromRisk = storedData.qmEventCreatedFromRisk;
        this.isDocumentSidebarOpen = storedData.isDocumentSidebarOpen ?? false;
        this.documentLength = storedData.documentLength;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
        this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
        if (this.isInvalidDocSidebar || this.isDocumentSidebarOpen) {
          this.toggleDocumentSidebar();
        }
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        let desc = '';
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient?.Info?.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        this.assignFields(fromStorage);
        this.qualityManagementForm?.get('_Abstract')?.patchValue(this.qmEvent?._Abstract);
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
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  public getPatientFromDB(): Subscription {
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
          encStartDate = this.patient.Info.EncStartDate ? this.patient.Info.EncStartDate : '';
          encType = this.patient.Info.EncType ? this.patient.Info.EncType : '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get Quality Management from Database */
  public getQMEventFromDB(): void {
    this.subSink.sink = this.qmEventService
      .getQMEvent(this.encounterOID, this.episodeOID, this.functionCode === 'QAI')
      .subscribe(
        (response) => {
          this.qmEvent = response.Data;
          this.theData = this.qmEvent;
          this.qmNo = response.Data.QMNo;
          this.qmEvent.ExtScreen = response.ExtScreenData;
          this.extScreenData = response.ExtScreenData;
          if (this.theData?._Abstract) this.hasOldComments = true;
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
    this.subSink.sink = this.coreService.getSecureComment('QUALITYMANAGEMENT.ABSTRACT').subscribe((response) => {
      this.secureAbstract = response.Secured;
    });
    this.subSink.sink = this.coreService.getSecureComment(INTERQUAL_COMMENTS_SECURE_FIELD).subscribe((response) => {
      this.secureInterQualComments = response.Secured;
      this.cd.detectChanges();
    });
  }

  /** Opens the InterQual Criteria Review for the clicked provider-attribution row.
   * If no review exists, launches the InterQual modal first. After successful completion,
   * or if a review already exists, opens the sidebar panel to display the results.
   * @param details identifies the Events row and the Physicians row within it
   */
  public interQualClicked(details: OpenButtonDetails): void {
    // Same cross-sidebar guard toggleDocumentSidebar() applies against Comments: an invalid
    // Comments (_Abstract) field must not be hideable by switching to the InterQual panel either,
    // or the error (and the Save block it causes) becomes invisible to the user.
    if (this.commentSidebarEnabled && !this.qualityManagementForm?.get('_Abstract')?.valid) return;
    // Re-selecting "Open Retrospective Review" on the row that is already open closes the panel,
    // the same toggle behaviour toggleCommentSidebar() gives Comments - blocked by the same invalid-
    // InterQualComments rule close()/toggleCommentSidebar() already apply, so an error can't be
    // hidden by toggling the panel shut.
    if (
      this.interQualSidebarOpen() &&
      this.interQualOpenDetails?.eventIndex === details.eventIndex &&
      this.interQualOpenDetails?.physicianIndex === details.physicianIndex &&
      !this.sidebarCommentService.isInterQualCommentInvalid()
    ) {
      this.sidebarCommentService.setInterQualSidebarStatus(false);
      this.interQualOpenDetails = null;
      return;
    }
    const events = this.qualityManagementForm.get('Events') as UntypedFormArray;
    const eventGroup = events?.controls[details.eventIndex] as UntypedFormGroup;
    const physicians = eventGroup?.get('Physicians') as UntypedFormArray;
    const physicianGroup = physicians?.controls[details.physicianIndex] as UntypedFormGroup;
    if (!physicianGroup) {
      return;
    }
    // Recorded so getDataToStore()/afterUserFieldsLoaded() can round-trip which row was open
    // across a pill save/restore (e.g. navigating to Home and back) - restoreInterQualSidebarOpen
    // alone isn't enough to reopen the panel without knowing which row to reopen it against.
    this.interQualOpenDetails = details;
    this.sidebarCommentService.setInterQualDetails({
      id: 'sidebarInterQual',
      encounterOID: this.encounterOID,
      patient: this.patient,
      isInquiry: this.isInquiryMode || this.disableGeneralForm,
      secureComments: this.secureInterQualComments,
      secureOverride: this.secureOverride ?? false,
      physicianGroup,
    });
  }

  /** getDefaultQMForm - Returns the default form, so it can be moved out of the variable declarations above */
  public getDefaultQMForm(): UntypedFormGroup {
    return this.fb.group(
      {
        Location: [''],
        Description: ['', [this.customValidators.noInvalidCacheCharacters()]],
        SurgicalProcedure: [''],
        InfoSource: [''],
        DateOfReference: ['', [this.customValidators.dateSyntaxValidator(), Validators.required]],
        QMNo: [
          '',
          {
            validators: [
              Validators.required,
              Validators.maxLength(30),
              this.customValidators.noInvalidCacheCharacters(),
              this.customValidators.conditionallyRequired(),
              this.qmNoDuplicate(),
            ],
            // this onblur doesn't seem to be working correctly, it is always firing on change.
            updateOn: 'blur',
          },
        ],
        UpdateBy: [''],
        _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
        Events: this.fb.array([
          this.fb.group({
            DateOfEvent: [
              '',
              [this.customValidators.dateSyntaxValidator(), this.customValidators.qmConditionallyRequired()],
            ],
            Event: ['', [this.customValidators.qmConditionallyRequired()]],
            Outcome: [''],
            QMReviewer: [''],
            Significance: [''],
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
            OriginalIndexValue: [''],
            Physicians: this.fb.array([
              this.fb.group({
                ActionDate: [''],
                Physician: [''],
                PhysType: [''],
                ServiceCommittee: ['', [this.customValidators.qmConditionallyRequired()]],
                QMDisposition: [''],
                ExpectedDate: ['', [this.customValidators.dateSyntaxValidator()]],
                Template: [''],
                OriginalIndexValue: [''],
                ReviewsOID: [''],
                FinalDisposition: [''],
                MajorIssue: [''],
                StdOfCare: [''],
                ...interQualFormControls(this.customValidators),
              }),
            ]),
          }),
        ]),
      },
      { validator: this.validateTab() }
    );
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildQMData();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
  }

  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      // Get current user field data from child component
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.qualityManagementForm
      );
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  /** Navigate to user fields tab when mandatory fields are detected */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === TabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(QMEventTabs.UserFields.toString(), new Set(['UserFields']));
        // Force user fields to load when navigating to the tab
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  /** Save Quality Management Event */
  saveForm(qualityReview?: QualityReview) {
    // Set save state immediately
    this.isSaveBtnClicked = qualityReview?.savedStatus;
    this.closeEvent = this.isSaveBtnClicked ? 'Save' : 'SaveClose';
    this.saveOnly = this.isSaveBtnClicked ? 1 : null;
    this.saveClicked = true;

    // Clear invalid tabs and fields prior to save attempt
    if (this.invalidTabAndFields?.clear) {
      this.invalidTabAndFields?.clear();
    }

    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    // Defer heavy operations to next tick to prevent UI blocking
    this.ngZone.runOutsideAngular(() => {
      // eslint-disable-next-line @typescript-eslint/require-await
      setTimeout(async () => {
        this.ngZone.run(async () => {
          await this.performSaveValidation(qualityReview);
        });
      }, 0);
    });
  }

  private async performSaveValidation(qualityReview?: QualityReview) {
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (
      this.qualityManagementForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave();
      return;
    }
    this.isInvalidUF = false;

    // Validate forms
    this.qualityManagementForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    // NOTE There are not currently tab specific permissions on Encounters. When there are, need to implement code like risk/patient relations.
    this.child?.theForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    // If User Fields are disabled for any reason, do not validate them as part of a save.
    let userFieldsValid = true;
    if (!this.disableUserFieldsForm) {
      const userFieldRulesPassed = await this.child?.processOnSaveRules();
      if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
        userFieldsValid = false;
        this.documentGenerateSelected = null; // reset document generation selection to null
      }
    }
    // Process setValue rules before validation - works even if user fields tab not visited
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.qualityManagementForm);
    }

    if (this.qualityManagementForm.valid && userFieldsValid) {
      // Build QM data only when actually saving
      this.buildQMData();

      if (this.qmEvent?._Abstract.charCodeAt(0) === 4) {
        this.qmEvent._Abstract = this.qmEvent._Abstract.substr(1);
      }

      // Save document list data directly

      const episodeOID = this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID;

      this.subSink.sink = this.qmEventService
        .validateQualityManagementNumber(+episodeOID, this.qualityManagementForm.get('QMNo').value)
        .subscribe((res) => {
          this.duplicateQMNo = res === 'Invalid format' || res === '' ? false : true;
          this.qualityManagementForm.get('QMNo').updateValueAndValidity();
          if (!this.duplicateQMNo) {
            this.finishSave(qualityReview, this.isSaveBtnClicked);
          } else {
            this.documentGenerateSelected = null; // reset document generation selection to null
            this.processInvalidSave();
          }
        });
    } else {
      if (this.qualityManagementForm?.get('_Abstract')?.invalid) {
        this.addInvalidTab('Comments');
      }
      this.processInvalidSave();
      this.documentGenerateSelected = null; // reset document generation selection to null
      return EMPTY;
    }
  }

  /** Direct navigation to Quality Review where no save to Quality Management is needed
   * @param qualityReview contains navigation properties of the review being launched
   */
  private navigateToQR(qualityReview: QualityReview): void {
    if (qualityReview?.eventIndex >= 0 && qualityReview?.physicianIndex >= 0) {
      const episodeOID = this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID;
      this.subSink.sink = this.qmEventService
        .getQMEvent(this.encounterOID, episodeOID, this.functionCode === 'QAI')
        .subscribe((qmResponse) => {
          const reviewOID =
            qmResponse.Data.Events[qualityReview.eventIndex].Physicians[qualityReview.physicianIndex].ReviewsOID;
          this.openItemsService.pillStatus.next({
            lockIdArray: [qmResponse?.Data?.LockID],
            route: `/qualitymanagement/qualitymanagement/${this.functionCode}/${this.patientOID}/${this.encounterOID}/${this.episodeOID}`,
          });
          if (qualityReview?.inquiryMode) {
            this.router.navigate([
              `qualitymanagement/qualityreview/QARI/${this.patientOID}/${this.encounterOID}/${reviewOID}`,
            ]);
          } else {
            this.openQR(reviewOID);
          }
        });
    }
  }

  /** Open QR Episode
   * @param reviewOID is the review OID of the QR Episode
   */
  private openQR(reviewOID: number): void {
    this.qrRoute = `qualitymanagement/qualityreview/QAR/${this.patientOID}/${this.encounterOID}/${reviewOID}`;
    // Check lock on QR Episode
    this.subSink.sink = this.lockingService.lockCheck('MIDQR', reviewOID, null, 0).subscribe((lockStatus) => {
      if (lockStatus.Result === 'Not Locked') {
        this.routeToQR();
      } else {
        this.showRecordIsLockedMessage(lockStatus);
      }
    });
  }

  /** showRecordIsLockedMessage - opens up a modal with a 'Open read-only' or 'Cancel' option
   * @param lockStatus is the lock status of the resource
   */
  showRecordIsLockedMessage(lockStatus: UIUXLockStatus): void {
    this.qrLockSubscription = this.openMessage(
      'Record is Locked',
      'The record is open in entry mode by ' + lockStatus.UserName + ' and cannot be edited.',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        {
          text: 'Open as Read-Only',
          value: 'oaro',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        },
      ]
    ).subscribe(() => {
      if (this.qrLockSubscription) {
        this.qrLockSubscription.unsubscribe();
      }
      if (this.messageRef.content.value === 'oaro') {
        this.routeToQR();
      }
    });
  }

  /** Perform all steps necessary to route user to QR Episode */
  private routeToQR(): void {
    // special handling for QM open item
    this.isNavigateToQR = true;
    this.setInquiryMode();
    // open QR
    this.router.navigate([this.qrRoute]);
  }

  /** This function will be executed when the open button is clicked
   * @param qualityReviewDetails contains information about selected physician
   */
  public openButtonClicked(qualityReviewDetails: OpenButtonDetails): void {
    let qualityReviewPageStatus = this.helpService.qualityInquiry();
    if (!qualityReviewPageStatus) {
      this.reveiwPopup();
    } else {
      this.isFormValid = qualityReviewDetails.isOpenFlagExists;
      if (this.isInquiryMode) {
        let qualityReview = {
          savedStatus: false,
          eventIndex: qualityReviewDetails.eventIndex,
          physicianIndex: qualityReviewDetails.physicianIndex,
          inquiryMode: true,
        };
        this.navigateToQR(qualityReview);
      } else {
        if (this.qualityManagementForm.dirty || (this.child?.theForm?.dirty && this.child?.theForm?.touched)) {
          // QM form is dirty
          this.openUnsavedChangesModal(
            qualityReviewDetails.physicianIndex,
            this.isFormValid,
            qualityReviewDetails.eventIndex
          );
        } else {
          // QM form is not dirty
          let qualityReview = {
            savedStatus: false,
            eventIndex: qualityReviewDetails.eventIndex,
            physicianIndex: qualityReviewDetails.physicianIndex,
            inquiryMode: false,
          };
          this.navigateToQR(qualityReview);
        }
      }
      this.qualityManagementForm.markAsPristine();
      this.child?.theForm?.markAsPristine();
    }
  }

  /** Method for opening unsaved changes modal
   * physicianIndex: number
   * @param physicianIndex is the current selected index of the physician grid
   * isFormValid: boolean
   * @paran isFormValid is the boolean value which informs about validity of the form
   */
  private openUnsavedChangesModal(physicianIndex: number, isFormValid: boolean, currentRow: number): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message:
          'Quality Management Entries must be saved before opening a <br> review. Would you like to save and continue now?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Continue', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (isFormValid && this.messageRef.content.value === 'Save') {
        if (this.qualityManagementForm.valid) {
          this.saveForm({ savedStatus: false, eventIndex: currentRow, physicianIndex });
        } else this.saveForm();
      }
    });
  }

  private reveiwPopup(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'No Security Entry',
        message: 'No Security for Quality Review Entry',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  /** Removes the $C(4) secure-comment marker from every InterQual Comments value on the payload. */
  private cleanUpInterQualCommentsBeforeSave(): void {
    for (const event of this.qmEvent?.Events ?? []) {
      for (const physician of event?.Physicians ?? []) {
        if (physician?.InterQualComments) {
          physician.InterQualComments = this.prepCommentForSave(physician.InterQualComments);
        }
      }
    }
  }

  /** after Event number is validated, continue the save process.  Otherwise bail. */
  private finishSave(qualityReview?: QualityReview, saveAndCloseStatus: boolean = true): void {
    // Check for orphaned physician data, then for cleared Physicians rows carrying InterQual data.
    this.qmEventSubscription = this.checkEvents()
      .pipe(switchMap((continueSaving) => (continueSaving ? this.checkPhysicians() : of(false))))
      .subscribe((continueSaving) => {
      // This particular subscription can be hit multiple times before the page closes, so we need to unsub on call.
      if (this.qmEventSubscription) {
        this.qmEventSubscription.unsubscribe();
      }
      if (continueSaving) {
        // Strip the leading $C(4) secure-comment marker before the payload leaves the client,
        // otherwise the marker is persisted as part of the comment text and the legacy WinForms
        // client renders it as a control character.
        this.cleanUpInterQualCommentsBeforeSave();
        // Here we substitute the old User Fields for the updated object.
        if (this.child) {
          this.extScreenData = this.child.userFieldsData();
          this.qmEvent.ExtScreen = this.extScreenData;
          this.coreService.cleanupSecureCommentsFrom(this.qmEvent.ExtScreen);
        }
        if (this.episodeOID !== 0) {
          this.qmEvent.OID = this.episodeOID;
        }
        let event = {
          Data: this.qmEvent,
          ExtScreenData: this.qmEvent.ExtScreen,
          SaveOnly: this.saveOnly,
        };
        this.sharedProcessSessionStorageData();
        this.sharedDocumentListSave();

        this.subSink.sink = this.qmEventService.setQualityManagement(event).subscribe(
          (response) => {
            if (response > 0) {
              this.updatedEpisodeOID = response;
              this.moduleInfo = {
                ...this.moduleInfo,
                EpisodeOID: this.updatedEpisodeOID.toString(),
              };
              this.cd.detectChanges(); //  added this for new form , episodeid should be updated instead of 0
              // audit logs
              if (this.qmEvent?.OID === 0) {
                this.episodeOID = response;
                this.qmEvent.OID = response; //Bug 1347099: Angular:REG: Getting error while creating a entry for Quality Review from Quality Event.
                this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.qmEvent);
                this.AccessLogSaved = true;
              } else {
                this.accessLogApi(AccessLogAction.Modify);
                this.AccessLogSaved = true;
              }
              this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
              if (qualityReview?.eventIndex >= 0 && qualityReview?.physicianIndex >= 0) {
                this.subSink.sink = this.qmEventService
                  .getQMEvent(this.encounterOID, response, this.functionCode === 'QAI')
                  .subscribe((qmResponse) => {
                    this.submittedInvalid = false;
                    // Refresh local QM Event based on most recent save to update ReviewsOID and OriginalIndexValue property values for future save events
                    //  and retain original Extended Screen ID
                    const originalExtScreenID = this.qmEvent.ExtScreenID;
                    this.qmEvent = qmResponse.Data;
                    this.qmEvent.ExtScreenID = originalExtScreenID;
                    // Update form value with new property values
                    this.qualityManagementForm.patchValue(this.qmEvent);
                    this.qualityManagementForm.markAsPristine();
                    this.qualityManagementForm.markAsUntouched();
                    // Open Quality Review
                    const reviewOID =
                      qmResponse.Data.Events[qualityReview.eventIndex].Physicians[qualityReview.physicianIndex]
                        .ReviewsOID;
                    this.openQR(reviewOID);
                  });
              } else {
                this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
                if (this.documentGenerateSelected === null) {
                  this.toastService.successToast();
                }
                this.episodeOID = response;
                if (!saveAndCloseStatus) {
                  this.cleanupPage(this.qmEvent?.LockID);
                  this.router.navigate([this.getReturnRoute()]);
                }
                this.loadTheData();
                this.rewriteURL();
                this.theForm?.markAsPristine();
                this.child?.theForm.markAsPristine();
              }
            }
            if (this.documentGenerateSelected !== null) {
              this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.qmEvent);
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
    });
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.episodeOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    const openItem = this.openItemsService.cmItemList?.OpenItems[this.footerItemIndex];
    if (openItem) {
      openItem.route = newUrl;
      openItem.componentKey = componentKey;
    }
    this.locationcur.go(newUrl);
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // AB#1778958: the save is its own finished row (AccessLogService closes it as it is written). It inherited
    // EntryLog/DataSaved from the page's last post, so it was an entry that never got a Date/Time Out, or an exit
    // against the record OID. Not on subSink, so a Save & Close teardown cannot cancel it.
    this.accessLog.EntryLog = true;
    this.accessLog.DataSaved = true;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  /** onInterQualReviewSaved posts a Modify audit-log entry for the InterQual review round trip.
   * SaveInterQualQMReview persists directly to Cache through its own endpoint, outside the QM
   * form's own save, so it needs its own audit entry - otherwise a generated/edited InterQual
   * review leaves no Access Log trace unless the user separately saves the QM form (CF-034).
   */
  public onInterQualReviewSaved(): void {
    this.accessLogApi(AccessLogAction.Modify, this.qmEvent?.OID ?? null);
  }

  /** checkEvents determines if any row within Events grid multiple has had all field data manually removed and still has dependent grid data associated.
   *  If so, prompt the user to warn they will lose the dependent data on save.
   * @return boolean value representing user continuing to save or representing no empty parent records.
   */
  public checkEvents(): Observable<boolean> {
    // Get form data
    const fa = this.qualityManagementForm.get('Events') as UntypedFormArray;

    // Assume event data looks good
    let confirmEventDelete = false;

    // Loop through all events
    for (let i = 0; i < fa.length; i++) {
      // If any row in events grid has had all data removed manually and dependent data is present, display modal to confirm delete
      if (
        fa.value[i]?.DateOfEvent === '' &&
        fa.value[i]?.Event?.OID === 0 &&
        fa.value[i]?.Outcome?.OID === 0 &&
        fa.value[i]?.Significance?.OID === 0 &&
        fa.value[i]?.QMReviewer?.OID === 0
      ) {
        // OriginalIndexValue is only set when data has been previously saved.
        if (fa.value[i].OriginalIndexValue !== '') {
          // Physicians grid has data.
          if (fa.value[i]?.Physicians?.length > 1) {
            confirmEventDelete = true;
          }
        }
      }
    }

    if (confirmEventDelete) {
      // There is at least one empty parent row in the Events grid with data in the dependent grid.
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'One or More Empty Rows With Associated Data',
          message: 'Data associated with the empty rows in the events grid will be deleted. Continue saving?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Continue', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);

      return this.modalService.onHide.asObservable().pipe(
        switchMap(() => {
          if (this.saveWarningRef.content.value === 'Save') {
            // User selected "Continue" in modal. Save code will remove child data.
            return of(true);
          } else {
            return of(false);
          }
        })
      );
    }
    return of(true);
  }

  /** checkPhysicians determines if any row within a Physicians (provider-attribution) grid has had
   * all its attribution fields manually removed - there is no delete-row control for Physicians rows,
   * so clearing every field is the only way a user has to remove one - while the row still carries a
   * linked InterQual review/comment. If so, prompt the user to confirm that saving will delete the row
   * and that linked InterQual data, rather than dropping it silently.
   * @return boolean value representing user continuing to save.
   */
  public checkPhysicians(): Observable<boolean> {
    const fa = this.qualityManagementForm.get('Events') as UntypedFormArray;
    let confirmPhysicianDelete = false;

    for (let i = 0; i < fa.length; i++) {
      for (const action of fa.value[i]?.Physicians ?? []) {
        // Deliberately not gated on OriginalIndexValue (previously-saved) - a row can pick up a real
        // InterQual review/comment in the same session, before it is ever persisted, and that data
        // would be lost just as silently if the attribution fields are cleared before the first save.
        if (
          action?.Physician?.OID === 0 &&
          action?.PhysType?.OID === 0 &&
          action?.ServiceCommittee?.OID === 0 &&
          action?.QMDisposition?.OID === 0 &&
          (action?.Template?.OID === 0 || Object.values(action?.Template ?? {}).join('').length === 0) &&
          (action?.InterQualReviewID || action?.InterQualComments)
        ) {
          confirmPhysicianDelete = true;
        }
      }
    }

    if (confirmPhysicianDelete) {
      // At least one Physicians row has been cleared of its attribution fields while still
      // carrying a linked InterQual review/comment.
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'One or More Empty Rows With Associated InterQual Data',
          message:
            'Data associated with the empty rows in the provider attributions grid, including any linked InterQual review, will be deleted. Continue saving?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Continue', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);

      return this.modalService.onHide.asObservable().pipe(
        switchMap(() => {
          if (this.saveWarningRef.content.value === 'Save') {
            // User selected "Continue" in modal. Save code will remove the row and its InterQual data.
            return of(true);
          } else {
            return of(false);
          }
        })
      );
    }
    return of(true);
  }

  // building QMData form
  public buildQMData(): void {
    this.qmEvent = { ...this.qmEvent, ...this.qualityManagementForm?.value };
    this.cleanUpForm();
  }

  /** processInvalidSave will handle invalid saves including the Event Number Async check. */
  public processInvalidSave(): void {
    super.processInvalidSave(QMEventTabs);

    if (this.qualityManagementForm.invalid && this.qualityManagementForm.touched) {
      this.qualityManagementForm.markAsDirty();
    }
    // OnPush: every caller runs outside a template event (deferred setTimeout in saveForm, or the async
    // QM No duplicate-check subscribe), so submittedInvalid is never painted without this (AB#1804703).
    this.cd.markForCheck();
  }

  /** resetFormArrays - Resets all arrays inside Quality Management event form when the page is refreshed. */
  public resetFormArrays(): void {}

  protected getDataToStore(): QMEventStorageEntity {
    this.buildQMData();
    //const currentFormValue = this.qualityManagementForm.value;

    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.qualityManagementForm.dirty });
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      qmEvent: this.qmEvent,
      isDirty: this.qualityManagementForm.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      extScreenData: this.extScreenData,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      secureInterQualComments: this.secureInterQualComments,
      isInquiryMode: this.isInquiryMode,
      qmNo: this.qmNo,
      originalQMNo: this.originalQMNo,
      dateOfReference: this.dateOfReference,
      updatedEpisodeOID: this.updatedEpisodeOID,
      duplicateQMNo: this.duplicateQMNo,
      invalidTabAndFields: this.invalidTabAndFields,
      isNavigateToQR: this.isNavigateToQR,
      qrRoute: this.qrRoute,
      qmEventCreatedFromRisk: this.qmEventCreatedFromRisk,
      commentSidebarState: this.lastCommentStatus,
      documentSidebarState: this.documentSidebarEnabled,
      isDocumentSidebarOpen: this.isDocumentSidebarOpen,
      documentLength: this.documentLength,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      interQualSidebarOpen: this.lastInterQualSidebarOpen,
      interQualOpenDetails: this.interQualOpenDetails,
    };
  }

  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
    this.clearEmpty(this.qmEvent.Events);
    this.clearEmptyEvents(true);
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField(): void {
    this.setQROpenedStatus();
    this.qualityManagementForm.get('QMNo').setValue(this.qmNo);
    this.qualityManagementForm.get('DateOfReference').setValue(this.dateOfReference);
    this.qualityManagementForm.markAsUntouched();
    this.qualityManagementForm.markAsPristine();
  }
  /** afterUserFieldsLoaded - perform acttion after userfield is loaded*/
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.afterUserFieldLoadedfncalled++;
    const ref = this.qualityManagementForm.get('Events') as UntypedFormArray;
    if (this.qmEvent.Events) {
      this.clearEmptyEvents(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.qmEvent.Events.length; i++) {
        ref.push(
          this.fb.group({
            DateOfEvent: [
              '',
              [this.customValidators.dateSyntaxValidator(), this.customValidators.qmConditionallyRequired()],
            ],
            Event: ['', [this.customValidators.qmConditionallyRequired()]],
            Outcome: [''],
            QMReviewer: [''],
            Significance: [''],
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
            OriginalIndexValue: [''],
            Physicians: this.fb.array([
              this.fb.group({
                ActionDate: [''],
                Physician: [''],
                PhysType: [''],
                ServiceCommittee: ['', [this.customValidators.qmConditionallyRequired()]],
                QMDisposition: [''],
                ExpectedDate: ['', [this.customValidators.dateSyntaxValidator()]],
                Template: [''],
                OriginalIndexValue: [''],
                ReviewsOID: [''],
                FinalDisposition: [''],
                MajorIssue: [''],
                StdOfCare: [''],
                ...interQualFormControls(this.customValidators),
              }),
            ]),
          })
        );
      }
      for (let i = 0; i < this.qmEvent.Events.length; i++) {
        const thePhyRef = ref.controls[i];
        const thePhysiciansGrid = thePhyRef.get('Physicians') as UntypedFormArray;
        for (let j = thePhysiciansGrid?.length; j < this.qmEvent.Events[i].Physicians?.length + 1; j++) {
          thePhysiciansGrid.push(
            this.fb.group({
              ActionDate: [''],
              Physician: [''],
              PhysType: [''],
              ServiceCommittee: ['', [this.customValidators.conditionallyRequired()]],
              QMDisposition: [''],
              ExpectedDate: ['', [this.customValidators.dateSyntaxValidator()]],
              Template: [''],
              OriginalIndexValue: [''],
              ReviewsOID: [''],
              FinalDisposition: [''],
              MajorIssue: [''],
              StdOfCare: [''],
              ...interQualFormControls(this.customValidators),
            })
          );
        }
      }

      for (let i = 0; i < this.qmEvent.Events.length; i++) {
        const theref = ref.controls[i];
        const thefiles = theref.get('Files') as UntypedFormArray;
        for (let i2 = 0; i2 < (this.qmEvent.Events[i].Files?.length || 0); i2++) {
          thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
        }
      }
    }

    this.qualityManagementForm.patchValue(this.qmEvent);
    if (this.qmEvent && this.patient?.Info.PatientOID) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }
    // Reopen the InterQual panel against the just-rebuilt Events form array - restoring the flag
    // alone (without a live physician group to open) is what left the panel showing blank on
    // return-from-navigation, so this only fires once the row it targets actually exists.
    if (this.restoreInterQualSidebarOpen && this.interQualOpenDetails) {
      this.interQualClicked(this.interQualOpenDetails);
    }
    this.restoreInterQualSidebarOpen = false;
    this.createQmReview();
    this.setFormStatus();

    // when the QM Number changes, call the async validation routine.
    this.qmNoSubscription = this.qualityManagementForm.get('QMNo').valueChanges.subscribe((val) => {
      if (this.qmNoCached !== val) {
        if (val === '') {
          this.duplicateQMNo = false;
          this.qualityManagementForm.get('QMNo').setErrors(null);
          this.qmNoCached = val;
        } else {
          this.qmNoCached = val;
          this.isQMNoDuplicated();
        }
      }
    });
    for (let x = 0; x < ref.length; x++) {
      const control = ref.at(x);
      if (!this.hasValue(control) && control?.value?.Event) {
        if (this.afterUserFieldLoadedfncalled === 2 && this.episodeOID !== 0) {
          ref.removeAt(x);
        }
      }
    }
    if (!fromStorage && this.qmEvent?.OID !== 0) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.qmEvent);
      if (this.hasMandatory || this.hasMandatoryUserFields) {
        this.rulesService.setValidationDisplayStatus(true);
        this.rulesService.setclikedsaveformStatus(true);
      }
    }
  }

  /** qmNoAutoAssign automatically generates a new QM No if the form does not have one. Called on blur of date. */
  public qmNoAutoAssign(): void {
    const referenceDate = this.qualityManagementForm.get('DateOfReference').value;
    if (!this.qualityManagementForm.controls.DateOfReference.invalid) {
      if (
        referenceDate &&
        (!this.qualityManagementForm.get('QMNo').value || this.qualityManagementForm.get('QMNo').value === '')
      ) {
        this.subSink.sink = this.qmEventService.getQMNumber(referenceDate).subscribe(
          (response) => {
            if (response) {
              this.qmNo = response;
              this.qualityManagementForm.get('QMNo').setValue(this.qmNo);
            }
            this.finishLoading();
          },
          () => {
            this.finishLoading();
          }
        );
      }
    }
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
      this.qualityManagementForm.markAsTouched();
      this.qualityManagementForm.markAsDirty();
    } else {
      this.qualityManagementForm.markAsUntouched();
      this.qualityManagementForm.markAsPristine();
    }
  }

  /** Event Grid Attach Files */
  public attachFiles(): void {
    const fileFun = new Filefunctions();
    fileFun.AttachFile(
      this.qualityManagementForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Quality Management',
      this.modalService
    );
  }
  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  public countFiles(): number {
    const fileFun = new Filefunctions();
    return this.qualityManagementForm ? fileFun.CountFiles(this.qualityManagementForm) : 0;
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  public unsubscribeHandler(): void {
    super.unsubscribeHandler();
    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (!this.AccessLogSaved) {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.qmEvent);
    }
    if (this.qmNoSubscription) {
      this.qmNoSubscription.unsubscribe();
    }
  }

  /** setInquiryMode - Used to enable/disable read only inquiry mode for quality management events and update pill properties accordingly */
  public setInquiryMode(): void {
    const thisComponentKey = this.openItemsService.getItem(this.footerItemIndex)?.componentKey;
    if (this.functionCode === 'QAI' || this.qmEvent.LockID === 0 || this.navParams?.fromRiskMgmt) {
      this.qualityManagementForm.enable();
      this.isInquiryMode = true;
      this.disableUserFieldsForm = true;
      // update the pill to text to show Read Only for the locked quality management event
      const updatedComponentKeyValue = thisComponentKey.replace('QAE', this.functionCode);
      this.updateMyFooter({ name: 'Quality Management - Read-Only', componentKey: updatedComponentKeyValue });
    } else if (this.functionCode === 'QAE' && this.isNavigateToQR) {
      this.isInquiryMode = true;
      this.disableUserFieldsForm = true;
      // update the pill text to show Read Only for the locked quality management event
      this.updateMyFooter({ name: 'Quality Management - Read-Only' });
      // block ability to close form from pill
      this.openItemsService.setItemBlockClose(this.footerItemIndex, true);
    } else {
      this.isInquiryMode = false;
      this.qualityManagementForm.enable();
      // update the pill text to show unlocked quality management event
      this.updateMyFooter({ name: 'Quality Management - Entry' });
      // enable ability to close form from pill
      this.openItemsService.setItemBlockClose(this.footerItemIndex, false);
    }
  }

  /** deletes the qm event entry */
  public deleteEntry(): void {
    this.subSink.sink = this.qmEventService
      .episodeHasReviews(this.episodeOID)
      .pipe(
        switchMap((response) => {
          //based on response of episodeHasReviews switching to showmessage observable
          if (!response) {
            return this.showMessageOnDeleteQM();
          } else {
            this.isQMReviewExists = true;
            return of('');
          }
        }),
        take(1)
      )
      .subscribe(
        () => {},
        (err: HttpErrorResponse) => this.showDeleteError(err.statusText)
      );
  }

  /** showMessageOnDeleteQM - shows the confirmation modal with action buttons*/
  private showMessageOnDeleteQM(): Observable<string> {
    return this.showMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this entry?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    ).pipe(
      take(1),
      switchMap(() => {
        //based on the saveWarningRef switiching to delete observable
        if (this.saveWarningRef.content.formsaved) {
          if (this.saveWarningRef.content.value === 'delete') {
            // Remove Lock
            this.lockingService.removeLock(this.qmEvent.LockID);
            // User selected "Delete" in modal
            return this.deletePatientQmEvent();
          }
        } else {
          // User selected "Cancel" in modal
          this.closeEvent = null;
        }
        return of('');
      })
    );
  }

  /** deletePatientQmEvent call the delete api and perform the side effect*/
  private deletePatientQmEvent(): Observable<string> {
    return this.qmEventService.deletePatientQmEvent(this.qmEvent).pipe(
      //sideeffect function of delete
      tap((deleteResp) => {
        if (deleteResp === '') {
          this.toastService.genericToast('QM Event Deleted', '', 'success');
          // audit logs
          this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.qmEvent);
          this.cleanupPage();
          this.router.navigate([this.getReturnRoute()]);
        } else {
          this.showDeleteError(deleteResp);
        }
      })
    );
  }

  /** Shows a message modal for error when deleting
   * @param deleteMessage string to show in the message box
   */
  private showDeleteError(deleteMessage: string) {
    this.showMessage(
      'Delete Failed',
      `Deleting this qm event entry failed. Result: ${deleteMessage}.` +
        ' Please try again. If this continues, please contact your System Administrator if this ',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** clear empty Events loops through the existing events in the qmEvent array and removes empty ones. */
  public clearEmptyEvents(copyFiles: boolean): void {
    const eventsGridArr = [];
    if (this.qmEvent.Events) {
      const ref = this.qualityManagementForm.get('Events') as UntypedFormArray;
      for (let i1 = 0; i1 < this.qmEvent?.Events.length; i1++) {
        if (!this.isEmpty(this.qmEvent?.Events[i1])) {
          const physiciansArray = [];
          if (this.qmEvent.Events[i1]?.Physicians) {
            for (const action of this.qmEvent.Events[i1].Physicians) {
              if (!this.isEmpty(action)) {
                // This is a special sceneario where user clears the Physician row/rows manually
                // (because we don't have delete row function for  Physician rows)
                // In this scenario, OriginalIndexValue has still value, so do not send this data to backend.
                // checkPhysicians() has already warned the user (before this point) that clearing a
                // row's attribution fields deletes it - and any InterQual review/comment on it - so a
                // row carrying InterQual data is dropped here too, not kept silently.
                if (
                  action?.Physician?.OID === 0 &&
                  action?.PhysType?.OID === 0 &&
                  action?.ServiceCommittee?.OID === 0 &&
                  action?.QMDisposition?.OID === 0 &&
                  (action?.Template?.OID === 0 || Object.values(action?.Template).join('').length === 0)
                ) {
                  // Don't Push this row to the back end
                }
                // Physician row has valid data
                else {
                  physiciansArray.push(action);
                }
              }
            }
            this.qmEvent.Events[i1].Physicians = physiciansArray;
          }
          // Rebuild the list of files for the current referral
          if (copyFiles) {
            const theRef = ref.controls[i1];
            if (theRef) {
              const newFiles = new Array();
              const theFiles = theRef.get('Files') as UntypedFormArray;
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
              this.qmEvent.Events[i1].Files = newFiles;
            }
          }
          eventsGridArr.push(this.qmEvent.Events[i1]);
        }
      }
      this.qmEvent.Events = eventsGridArr;
    }
  }

  /** isQMNoDuplicated is a sync call that will update the duplicateQMNo asynchronously.  */
  public isQMNoDuplicated(): void {
    if (this.qualityManagementForm.get('QMNo').value.length > 0) {
      const episodeOID = this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID;
      this.subSink.sink = this.qmEventService
        .validateQualityManagementNumber(+episodeOID, this.qualityManagementForm.get('QMNo').value)
        .subscribe((res) => {
          this.duplicateQMNo = res === 'Invalid format' || res === '' ? false : true;
          this.qualityManagementForm.get('QMNo').updateValueAndValidity();
        });
    }
  }

  /** QMNoDuplicated is a validator function that will check against the local status flag for the duplicate QMNo */
  public qmNoDuplicate(): object | null {
    return (): { [key: string]: string } | null => {
      return this.duplicateQMNo ? { duplicateQMNo: 'QM No. already in use' } : null;
    };
  }

  /** Create review for every qmDisposition control value  */
  private createQmReview(): void {
    // removed buildQMData from here since it is being called in loadUFOnSelect method, which is called before this method.
    let eventsArray = this.qualityManagementForm.get('Events')?.value;
    for (let i = 0; i < eventsArray?.length; i++) {
      let physiciansObj = {};
      let physicainsArray = eventsArray[i]?.Physicians;
      for (let j = 0; j < physicainsArray?.length; j++) {
        physiciansObj[j] = false;

        const qmDispositionOID = physicainsArray[j]?.QMDisposition?.OID;
        if (qmDispositionOID) {
          this.setReviewStatus(i, j, qmDispositionOID);
        }
      }
      this.eventsObj[i] = physiciansObj;
    }
  }

  /** Setting review status for every qmDisposition value */
  private setReviewStatus(eventGroupIndex: number, physiciansGroupIndex: number, qmDispositionOID: number): void {
    if (Object.keys(this.eventsObj).length) {
      this.subSink.sink = this.coreService
        .dictPropertyGet('QMDisposition_40', qmDispositionOID, 'Review', '""')
        .subscribe((response) => {
          this.eventsObj[eventGroupIndex][physiciansGroupIndex] = response === 'Y' ? true : false;
        });
    }
  }

  /** disables delete button if the QM Event has Reviews associated */
  public disableDeleteEntryBtn(): void {
    const episodeOID = this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID;
    this.subSink.sink = this.qmEventService.episodeHasReviews(episodeOID).subscribe((response) => {
      this.isQMReviewExists = !response ? false : true;
    });
  }

  /** Notify the Risk Event Component and disable the copyto QM button */
  public disableCopyQMBtn(): void {
    this.riskEventService.notifyQM(true);
  }

  /** checks to see if the user has permission to delete
   * @returns boolean true if user has permission to delete this qm event entry
   */
  public hasDeletePermission(): boolean {
    const permission = MidasFunctions.DELQM;
    return (
      this.qmEvent &&
      this.qmEvent.OID > 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(permission, true, false, true, false)
    );
  }

  /** validateTabs - Checks the controls on the active tab and makes sure the tab is valid.
   * @return a JSON object or null with the validation error.
   */
  private validateTab(): object | null {
    return (): { [key: string]: string } | null => {
      // Looping is very expensive, so minimize this as much as possible!
      // If there is a previous submission attempt, valid risk event form, and an active tab
      if (this.submittedInvalid && this.qualityManagementForm && this.activeTabHeading) {
        // If there are validation tabs for the active tab
        const validationFields = this.tabReference?.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields?.length; i++) {
            // Using ! valid because any async validator reports as pending until state is resolved.
            if (
              !this.qualityManagementForm?.controls[validationFields[i]]?.disabled &&
              !this.qualityManagementForm?.controls[validationFields[i]]?.valid
            ) {
              i = validationFields?.length;
              return { invalidTab: this.activeTabHeading };
            }
          }
          // The control check loop finished without finding an invalid control. Tab is valid.
          this.invalidTabAndFields.delete(QMEventTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }

  /** setQROpenedStatus tells whether QR Pill opened or not */
  private setQROpenedStatus(): void {
    let IsQRPillOpened = false;
    this.openitems = this.openItemsService.getItemList();
    const filterdItems = this.openitems.filter((element: CMComponent) => element && !element.isHidden);
    filterdItems.forEach((eachPill: CMComponent) => {
      if (eachPill.route?.substr(1) === this.qrRoute) {
        this.qrPillIndex = eachPill.id;
        IsQRPillOpened = true;
      }
    });

    if (!IsQRPillOpened) {
      this.saveClicked = false;
      this.qrRoute = '';
      this.isNavigateToQR = false;
      this.setInquiryMode();
    }
  }

  /** closeForm checks for open QM Reviews and calls cancelForm() when applicable */
  public closeForm(): void {
    if (this.isNavigateToQR) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'You have accessed QM Review.',
          message: 'Reviews must be closed before you can close Quality Management.</br> Close QM Review and continue?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.bsModalRef = this.modalService.show(MessageComponent, modalOptions);
      const closePillSubscription = this.modalService.onHidden.subscribe(() => {
        closePillSubscription.unsubscribe();
        if (this.bsModalRef.content.value === 'Yes') {
          this.commentSidebarEnabled = false;
          this.documentSidebarEnabled = false;
          this.sidebarCommentService.setDocumentSidebarStatus(false);
          this.sidebarCommentService.setCommentSidebarStatus(false);
          this.sidebarCommentService.setInterQualSidebarStatus(false);
          //this.openItemsService.pillCloseEvent.emit(this.qrPillIndex);
          this.openItemsService.closePill(this.qrPillIndex);
          this.isDisableCopyQMBtn();
          this.cancelForm(this.qualityManagementForm, this.qmEvent, this.accessLog);
        }
      });
    } else {
      this.isDisableCopyQMBtn();
      this.cancelForm(this.qualityManagementForm, this.qmEvent, this.accessLog);
    }
  }
  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('QualityManagement_QM');
  }
  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  private isDisableCopyQMBtn() {
    if (this.isInquiryMode && this.qmEventCreatedFromRisk) {
      this.riskEventService.setQmEventFromRiskCreated(false);
      this.disableCopyQMBtn();
    }
  }
}
