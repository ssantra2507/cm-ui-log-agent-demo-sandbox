import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  OnDestroy,
  OnInit,
  ViewChild,
  effect,
  EffectRef,
  ChangeDetectionStrategy
} from '@angular/core';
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
  QualityManagementEvent,
  RiskManagementAttributionPhysicians,
  RiskQMLink,
  BEERequestData,
  BEEIntegrationService,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { EMPTY, Observable, of, Subscription, timer } from 'rxjs';
import { delay, filter, map, mergeMap, switchMap, take, tap } from 'rxjs/operators';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { RisktoQM } from 'src/cm-model/classes/risktoqm';
import {
  GetRiskEventTabReference,
  MidasUser,
  QMEvent,
  RiskEvent,
  RiskEventStorageEntity,
  RiskEventTabs,
  RiskTabHeaders,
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
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
  RiskEventService,
} from 'src/cm-services/public-api';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { formatDate, Location } from '@angular/common';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { BreakpointObserver } from '@angular/cdk/layout';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';
import { RiskCopyModalComponent } from './risk-copy-modal/risk-copy-modal.component';
/** Component declarator for the risk event component. */
@Component({
  standalone: false,
  selector: 'app-risk-event',
  templateUrl: './risk-event.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./risk-event.component.scss'],
})

/** Export class for the risk event component */
export class RiskEventComponent
  extends ModuleComponent<RiskEvent, RiskEventStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, DoCheck
{
  public documentSidebarEnabled: boolean = false;
  public documentLength: number = 0;
  public documentList: UntypedFormGroup = this.fb.group({});
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public valueData: ReporTrackDocumentListQuery;
  functionCodeDocumentList: MidasFunctions;
  countEffect: EffectRef;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  /** Risk Event Model */
  riskEventModel: RiskEvent;
  /** Risk Event Form */
  riskEventForm = this.getDefaultRiskEventForm();
  /** Risk Event */
  riskEvent: RiskEvent;
  /** Interventions array */
  interventions: DictLookupAndLookupResults;
  /** Dispositions array */
  dispositions: DictLookupAndLookupResults;
  /** Departments array */
  departments: DictLookupAndLookupResults;
  /** Event Number Validation Subscription */
  eventNoSubscription;
  /** duplicateEventNo is true if the current EventNo is a duplicate. */
  duplicateEventNo = false;
  /** Flag that indicates whether Abstracts are secure */
  secureAbstract = false;
  /** Flag that indicates whether QM Abstracts are secure */
  secureQMAbstract = false;
  /** Flag that indicates whether Referral Reasons are secure */
  secureReason = false;
  /** Event Number Cached is set to be able to invalidate false value changes on the Event number. */
  eventNoCached = '';
  /** Used to disable General form by user permissions. */
  disableGeneralForm = false;
  /** Used to make Facility Field read only when not a new non-patient */
  disableFacilityField = true;
  /** Used to disable Witness form by user permissions. */
  disableWitnessesForm = false;
  isDataSentToComplaince = false;
  /** Used to disable Outcomes form by user permissions. */
  disableOutcomesForm = false;
  /** Used to disable Attribution form by user permissions. */
  disableAttributionForm = false;
  /** Used to disable Referrals form by user permissions. */
  disableReferralsForm = false;
  /** Used to disable NonPatient form by user permissions. */
  disableNonpatientForm = false;
  /** Used to disable Comments form by user permissions. */
  disableCommentsForm = false;
  /** Used to disable User Fields form by user permissions. */
  disableUserFieldsForm = false;
  /** Non Patient Parameter from router request */
  nonPatientNameParam = null as string;
  /** Non Patient Parameter from router request */
  RISK_EVENT_TAB_LENGTH = 8;
  /** View More Less Button Status for referrals tab */
  public referralsTabBtnClicked = false;
  /** view more less Button status model */
  public outcomesTabBtnClicked = false;
  /** Referrals tab expand/collapse toggle */
  public isReferralsDependentFieldExpanded = true;
  /** The below QM variables and Models are required to create QM Event from Risk Form */
  /** Risk to QM Event link object  */
  riskQMLink: RiskQMLink;
  /** qmrisk model to transfer the data between Risk and QM. This is not a generated model */
  risktoQM = {} as RisktoQM;
  /** Navigation Params */
  navParams: {} = null;

  hideNonPatientTab = false;

  afterViewInitPassed: boolean = false;
  /** Flag to check if the Copyto QM button is clicked */
  public btnCopytoQMClicked: boolean = false;
  /** Flag to Indicated if traversing from Risk Management */
  public traverseFromRisk: boolean = false;
  /** Quality Management Event Data */
  public qmEventData = {} as QualityManagementEvent;
  /** RiskQMLink Model */
  public riskQMlnk: RiskQMLink;
  /** RisktoQM Model. Not generated from midas-api */
  public riskQM: RisktoQM;
  /** Flag to determine if coming from Risk Management */
  public fromRiskMgmt: boolean = false;
  /* QM Event created from Risk*/
  public qmfromRiskEvent = {} as QMEvent;
  // Array of QM Events
  public qmEvents = [] as Array<QualityManagementEvent>;
  /** QM Event */
  public qmEvent = {} as QMEvent;
  /** Flag to determine if the QM Event Created successfully. Based on this flag, need to disable the copytoQM button when traversing from QM form back again on Close */
  public qmEventFromRiskCreated: boolean = false;
  public isEventDataLoaded: boolean = false;
  public riskEventValue: boolean = false;
  public hideSendtoCompliance: boolean;
  private hasOldComments: boolean = false;
  public lastCommentStatus: boolean = false;
  public sidebarEnabled: boolean = false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  BEEIntegrationDataResponse: any;
  public isCopyToComplianceEnabled: boolean = false;
  RiskCopyModal: BsModalRef;
  public dataSentToComplainceToastMessage: string;
  CopytoComplianceClicked: boolean;
  newRiskEvent: RiskEvent;
  hideSendToCompliance: boolean;
  /** Validate event No flag only on after save of save and send to compliance scenario  */
  byPassEventDuplicate: boolean;
  ConfirmPopModal: Subscription;
  respRequiredAfterSent: number;
  isNewForm: boolean;
  MidasUser: MidasUser;
  loadedUserFields: boolean = false;
  renderedUF: boolean = false;
  storedRenderedUf: boolean;
  public documentGenerateSelected: string = null;
  public moduleInfo: ModuleInfo;
  public isDeletePermission: boolean;
  hasMandatory: boolean;
  isInvalidUF: boolean = false;
  hasMandatoryUserFields: boolean;
  public lastDocumentStatus: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  public isDoclistOpen: boolean = false;
  //This property is used to identify whether copy to QM button is disabled or not - mainly for tab switch scenarios
  isCopyToQmDisabled: boolean = false;
  saveOnly: number;
  generateDocumentClicked: boolean = false;
  storageKey: string;
  handleInlineOnSave: boolean = false;

  /** Constructor for current instance
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param riskEventService is the risk event service
   * @param router is the Router
   * @param route is the activated route
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param helpService is the instance of Help Service.
   * @param FieldRulesService is the instance of FieldRulesService
   * @param loaderService is the instance of the Loader Service to track whether or not something is loading.
   */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private riskEventService: RiskEventService,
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
    protected encounterService: EncounterService,
    protected qmService: QMService,
    protected rulesService: RulesService,
    protected uiControlComponentService: UIControlComponentService,
    private apiBEEIntegrationService: BEEIntegrationService,
    protected toastService: ToastNotificationService,
    private locationurl: Location,
    private cdRef: ChangeDetectorRef,
    private breakpointObserver: BreakpointObserver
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
      helpService,
      toastService,
      null,
      uiControlComponentService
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
  ngOnInit() {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.uiControlComponentService.GenericUF.next(true);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.riskEventForm = this.getDefaultRiskEventForm();
    this.riskEventModel = {};
    this.loadLocalDictionaries();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      NonPatientNameParam: this.route.snapshot.paramMap.get('NonPatientName'),
    });
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }

    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }
    if (!this.riskEvent) {
      this.getRiskEventFromDB();
    }

    this.getSecureComments();

    // Initialize document list sidebar
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: this.functionCodeDocumentList,
      EncounterOID: this.encounterOID,
      NonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
      FocusOID: null,
    };
    this.countOfList(this.valueData);
    if (!this.riskEventForm.get('documentList')) {
      this.riskEventForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;

    // Tracked: notifyFromQM lives on a root service, so an untracked subscription pins every closed
    // Risk Event form (and its DOM) for the session (AB#1804621). Released by super.ngOnDestroy().
    this.subSink.sink = this.riskEventService.notifyFromQM
      .pipe(
        delay(1000),
        filter((val) => val)
      )
      .subscribe(() => {
        this.isCopyToQmDisabled = true;
        document.querySelector<HTMLElement>('#btnCopytoQM')?.setAttribute('disabled', 'disabled');
      });

    this.subSink.sink = this.coreService.getSiteParameter('SEND RISK DATA TO sCOMP').subscribe((response) => {
      this.isCopyToComplianceEnabled = response[0] === 'Y';
    });
    this.ConfirmPopModal = this.riskEventService.getCopyRiskToCompliance().subscribe((value) => {
      this.riskEventValue = value;
      if (this.riskEventValue) {
        this.isNewForm = this.riskEventForm?.value?.OID ? false : true;
        this.CopytoComplianceClicked = true;
        const isDirty = this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty');
        if (this.riskEventForm.dirty || isDirty || this.isNewForm) {
          this.saveForm();
        } else {
          this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
          this.sendData();
        }
      }
    });
    window.addEventListener('storage', this.storageListener);
    this.tabHeader = RiskTabHeaders;

    this.resetSubSink.sink = this.fieldRulesService?.userFieldLoaded$
      .pipe(
        tap(() => {
          if ((this.hasMandatory || this.hasMandatoryUserFields) && this.handleInlineOnSave) {
            this.rulesService.setValidationDisplayStatus(true);
            this.rulesService.setclikedsaveformStatus(true);
          }
        })
      )
      .subscribe();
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
    const abstractCtrl = this.riskEventForm?.get('_Abstract');
    const docCtrl = this.riskEventForm?.get('documentList');

    if (
      (this.sidebarEnabled && abstractCtrl?.enabled && abstractCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      return;
    }

    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.documentSidebarEnabled);
  }

  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      setTimeout(() => {
        if (this.isDoclistOpen) {
          this.sidebarCommentService?.setDocumentSidebarStatus(true);
        }
      });
    });
  }

  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.riskEventForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              episodeOID: this.episodeOID,
              formOID: null,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              nonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
  riskEventStatus() {
    this.subSink.sink = this.theForm?.valueChanges.subscribe(() => {
      this.subSink.sink = this.setupAppVarsWithPromise(this.riskEvent, this.theForm).subscribe();
    });
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
    });
    this.removeNonPatientTab();
    super.ngAfterViewInit(this.riskEventForm, this.riskEvent);
    this.afterViewInitPassed = true;
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.riskEventForm?.get('_Abstract')?.setValue(this.riskEvent?._Abstract);
      }
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
    }, 100);
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.riskEventForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.riskEventForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);

    if (this.btnCopytoQMClicked) {
      this.validateQMFields();
    }
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.documentSidebarEnabled = false;
    this.riskEventService.setCopyRiskToCompliance(false);
    this.countEffect.destroy();
    this.coreService.countOfDocument?.set(false);
    this.isDoclistOpen = false;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    this.formValueChangeSubscription.forEach((sub) => sub?.unsubscribe());
    this.formValueChangeSubscription = [];
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
    this.byPassEventDuplicate = false;
    this.ConfirmPopModal.unsubscribe();
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  public getPatientFromDB() {
    return this.patientService.getPatDemo(this.patientOID, this.encounterOID).subscribe(
      (response) => {
        this.patient = response;
        // asp.net todo - is below needed?
        this.patient.Info.EpisodeOID = this.episodeOID;
        this.patientService.setPatient(this.patient);
        this.hideNonPatientTab = true;
        this.removeNonPatientTab();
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hasMandatoryField(fields: any[]): boolean {
    if (!fields || !Array.isArray(fields)) return false;

    return fields.some((field) => {
      // Check if this field is mandatory and empty
      if (field.Mandatory === true) {
        if (field.Type === 'Grid') {
          // For mandatory Grids, check if the Grid has any rows with data
          // Grid data is stored with child field IDs, not the parent Grid ID
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs = field.Fields?.map((f) => f.FieldID) || [];

          if (childFieldIDs.length === 0) {
            // Grid has no child fields defined
            return true;
          }

          // Get all data entries for any of the child fields
          const gridData = this.extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));

          // If no grid data exists, the mandatory Grid is empty
          if (!gridData || gridData.length === 0) {
            return true;
          }

          // Check if any row has at least one field with a non-empty value
          const hasAnyData = gridData.some((rowData) => {
            const value = rowData.DisplayValue || rowData.LogicalValue;
            return value && value !== '' && value !== '0' &&
                   // eslint-disable-next-line @typescript-eslint/no-explicit-any
                   !(typeof value === 'object' && value && (value as any).OID === 0);
          });

          // If no data found, the mandatory Grid is empty
          if (!hasAnyData) {
            return true;
          }

          // Grid has data, now check if any mandatory fields inside are empty
          return this.hasMandatoryField(field.Fields);
        } else {
          // Check if field has a value in the user fields data
          const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
          if (!fieldData) return true; // No data means it's empty

          const value = fieldData.DisplayValue || fieldData.LogicalValue;
          const isEmpty =
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);

          if (isEmpty) return true; // Mandatory field is empty
        }
      }

      // Recursively check nested fields (for non-mandatory parent containers)
      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields)) {
        return true;
      }

      return false;
    });
  }

  /** Get Risk Event from Database */
  public getRiskEventFromDB(): void {
    this.riskEventService
      .getRiskEvent(this.encounterOID, this.episodeOID, this.functionCode, this.nonPatientNameParam || '0')
      .subscribe(
        (response) => {
          this.riskEvent = response.Data;
          this.theData = this.riskEvent;
          const ext = response.ExtScreenData;
          this.isDeletePermission = this.hasDocumentPermission();
          if (ext?.RootField) {
            // Force object reference change to trigger Angular detection
            this.extScreenData = { ...ext };
            this.loadedUserFields = true;
            this.cd.detectChanges();
          }
          this.riskEvent.ExtScreen = response.ExtScreenData;
          this.BEEIntegrationDataResponse = response;
          if (this.theData?.sCOMPFlag === 1) {
            this.isDataSentToComplaince = true;
            const utcDate = new Date(this.theData.sCOMPDateTime);
            const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const localDate = new Date(utcDate.toLocaleString('en-US', { timeZone: userTimeZone }));

            const formattedDateTime = formatDate(localDate, 'MM/dd/YYYY hh:mm a', 'en-US');
            this.dataSentToComplainceToastMessage = 'Record copied to symplr Compliance on ' + formattedDateTime;
          }

          this.assignFields(false);
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** setUserTabProfile determines what tabs are displayed based on the user's privacy profile settings */
  public setUserTabProfile(): void {
    if (!this.formTabs) {
      return;
    }
    const mUser = this.authenticationService.getUser();
    if (mUser && mUser.AuthFunctionsObj) {
      // General tab is always shown even if user has no access
      this.disableGeneralForm = this.isTabReadOnly(mUser, '', 'RETG', 'RITG');
      // Witnesses tab can be hidden depending on access
      this.disableWitnessesForm = this.isTabReadOnly(mUser, RiskTabHeaders.Witnesses, 'RETW', 'RITW');
      // Outcomes tab can be hidden depending on access
      this.disableOutcomesForm = this.isTabReadOnly(mUser, RiskTabHeaders.Outcomes, 'RETO', 'RITO');
      // Attribution tab can be hidden depending on access
      this.disableAttributionForm = this.isTabReadOnly(mUser, RiskTabHeaders.Attribution, 'RETA', 'RITA');
      // Referral tab can be hidden depending on access
      this.disableReferralsForm = this.isTabReadOnly(mUser, RiskTabHeaders.Referrals, 'RETR', 'RITR');
      // Non-Patient tab is always shown for Non-Patients even if user has no access
      this.disableNonpatientForm = this.isTabReadOnly(mUser, '', 'RETN', 'RITN');
      // Comments tab is shown in ENTRY mode even if user has no access
      this.disableCommentsForm = this.isTabReadOnly(mUser, '', 'REFC', 'RITC');
      // User Fields tab is shown in ENTRY mode even if user has no access
      this.disableUserFieldsForm = this.isTabReadOnly(mUser, '', 'REFU', 'RITU');

      if (
        this.disableGeneralForm &&
        this.disableAttributionForm &&
        this.disableReferralsForm &&
        this.disableOutcomesForm &&
        this.disableWitnessesForm &&
        this.disableNonpatientForm &&
        this.disableUserFieldsForm &&
        this.disableCommentsForm
      ) {
        this.functionCode = 'RI';
        // Not needed - called right aftrer this. this.setInquiryMode();
      }
    }
  }

  public setRiskEvent(): void {
    this.riskEventModel = this.riskEvent;
    this.riskEventModel.AttributionPhysicians =
      this.riskEventModel.AttributionPhysicians ?? new Array<RiskManagementAttributionPhysicians>();
    this.riskEventModel.Departments = this.riskEventModel.Departments ?? [];
    this.riskEventModel.Employees = this.riskEventModel.Employees ?? [];
    this.riskEventModel.EmployeeWitnesses = this.riskEventModel.EmployeeWitnesses ?? [];
    this.riskEventModel.Interventions = this.riskEventModel.Interventions ?? [];
    this.riskEventModel.OtherWitnesses =
      this.riskEvent?.OtherWitnesses?.length === 1 &&
      !Object.values(this.riskEvent?.OtherWitnesses[0] || {}).some((v) => !!v) //checking if otherwitnesses array contains any key as truthy value
        ? [{ OtherWitnesses: '' }]
        : this.riskEvent?.OtherWitnesses;

    this.riskEventModel.Outcomes = this.riskEventModel.Outcomes ?? [];
    this.riskEventModel.PhysicianWitnesses = this.riskEventModel.PhysicianWitnesses ?? [];
    this.riskEventModel.Referrals = this.riskEventModel.Referrals ?? [];
    this.riskEventModel.RiskParameters = this.riskEventModel.RiskParameters ?? [];
    this.riskEventModel.Files = this.riskEventModel.Files ?? [];
    this.riskEventModel.ExtScreen = this.riskEventModel.ExtScreen;

    for (let referral of this.riskEventModel.Referrals) {
      if (referral.Comments === undefined) {
        referral.Comments = null;
      }
      if (referral.DateReferred === undefined) {
        referral.DateReferred = null;
      }
      if (referral.DateResponseExpected === undefined) {
        referral.DateResponseExpected = null;
      }
      if (referral.DateResponseReceived === undefined) {
        referral.DateResponseReceived = null;
      }
      if (referral.Disposition === undefined) {
        referral.Disposition = { OID: 0, Name: '', Code: '' };
      }
      if (referral.Person === undefined) {
        referral.Person = null;
      }
      if (referral.Reason === undefined) {
        referral.Reason = null;
      }
      if (referral.RefToDepartment === undefined) {
        referral.RefToDepartment = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefFromDepartment === undefined) {
        referral.RefFromDepartment = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefFromEmployee === undefined) {
        referral.RefFromEmployee = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefToEmployee === undefined) {
        referral.RefToEmployee = { OID: 0, Name: '', Code: '' };
      }
      if (referral.Actions === undefined) {
        referral.Actions = [{ Action: { OID: 0, Name: '', Code: '' } }];
      }
      if (referral.Files === undefined) {
        referral.Files = [{ File: { OID: 0, Name: '', Code: '' } }];
      }
    }
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField() {
    this.setUserTabProfile();
    this.handleNonPatientFields();
    this.setInquiryMode();
  }

  /** afterUserFieldsLoaded - perform acttion after userfield is loaded*/
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.setRiskEvent();
    this.isEventDataLoaded = true;
    if (!this.riskEvent._Abstract) {
      this.riskEvent._Abstract = '';
    }

    // make enough placeholders for the Files!
    const files = this.riskEventForm.get('Files') as UntypedFormArray;
    if (this.riskEvent.Files) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.riskEvent.Files.length; i++) {
        files.push(
          this.fb.control({
            File: this.emptyDictEntry,
          })
        );
      }
    }

    const int = this.riskEventForm.get('Interventions') as UntypedFormArray;
    if (this.riskEvent.Interventions) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.riskEvent.Interventions.length; i++) {
        int.push(
          this.fb.group({
            Intervention: [this.emptyDictEntry, [this.customValidators.conditionallyRequired()]],
            InterventionDate: ['', [this.customValidators.dateSyntaxValidator()]],
          })
        );
      }
    }
    const ref = this.riskEventForm.get('Referrals') as UntypedFormArray;
    if (this.riskEvent.Referrals) {
      this.clearEmptyReferral(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.riskEvent.Referrals.length; i++) {
        ref.push(
          this.fb.group({
            Comments: ['', this.customValidators.noInvalidCacheCharacters()],
            DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
            Disposition: this.emptyDictEntry,
            Person: ['', this.customValidators.noInvalidCacheCharacters()],
            Reason: '',
            RefToDepartment: this.emptyDictEntry,
            RefFromDepartment: this.emptyDictEntry,
            RefFromEmployee: this.emptyDictEntry,
            RefToEmployee: this.emptyDictEntry,
            Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
            Files: this.fb.array([]),
          })
        );
      }

      /** Need to make sure that the array for files on each Referral contains the right number of entries.  We will not add an extra blank entry for this. */
      for (let i = 0; i < this.riskEvent.Referrals.length; i++) {
        const theref = ref.controls[i];
        const thefiles = theref.get('Files') as UntypedFormArray;
        for (let i2 = thefiles?.length; i2 < this.riskEvent.Referrals[i].Files?.length; i2++) {
          thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
        }
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { documentList, ...eventCopy } = this.riskEvent as RiskEvent & {
      documentList?: unknown;
    };
    this.riskEventForm.patchValue(eventCopy);
    this.riskEventForm.controls.potentialliability.setValue(this.riskEvent.Liability);
    this.riskEventForm.controls.physiciannotified.setValue(this.riskEvent.PhysNotified);

    if (this.riskEvent && this.riskEventForm.get('Facility')?.value === this.riskEvent.Facility) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }

    this.setFormStatus();

    // when the Event Number changes, call the async validation routine.
    this.eventNoSubscription = this.riskEventForm.get('EventNo').valueChanges.subscribe((val) => {
      if (this.eventNoCached !== val) {
        if (val === '') {
          this.duplicateEventNo = false;
          this.riskEventForm.get('EventNo').setErrors(null);
          this.eventNoCached = val;
        } else {
          this.eventNoCached = val;
          this.isEventNumberDuplicated();
        }
      }
    });

    if (!fromStorage && this.theData?.OID) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.riskEvent);
    }
  }

  /** handleNonPatientFields updates the riskEventForm for non-patient data  */
  public handleNonPatientFields(): void {
    this.disableFacilityField = !(this.patientOID === 0 && this.episodeOID === 0);
    if (this.patientOID !== 0) {
      this.riskEventForm.controls.NonPTName.disable();
      this.riskEventForm.controls.NonPTName.setValidators([]);
      this.riskEventForm.controls.NonPTID.disable();
      this.riskEventForm.controls.NonPTID.setValidators([]);

      // Had to wrap the "remove the nonpatient tab" becasue an error was thrown without it. JAV_Mar11
      this.hideNonPatientTab = true;
      if (this.afterViewInitPassed) this.removeNonPatientTab();
    } else {
      if (this.patientOID === 0) {
        this.riskEventForm.controls.PatientOID.setValue(0);
      }
      if (this.encounterOID === 0) {
        this.riskEventForm.controls.EncounterOID.setValue(0);
      }
      this.patientService.setNonPatient(this.riskEvent.NonPTName || this.nonPatientNameParam);
      this.updateMyFooter({
        description: this.riskEvent.NonPTName || this.nonPatientNameParam,
        descriptionMod: RiskTabHeaders.NonPatient,
      });
    }
  }

  /** setFormStatus - Used to set form clean or dirty programmatically */
  public setFormStatus(): void {
    if (this.isDirty) {
      this.riskEventForm.markAsTouched();
      this.riskEventForm.markAsDirty();
    } else {
      this.riskEventForm.markAsUntouched();
      this.riskEventForm.markAsPristine();
    }
  }

  /** setInquiryMode - Used to enable the read only inquiry mode for risk events */
  public setInquiryMode(): void {
    if (this.functionCode === 'RI' || this.riskEvent.LockID === 0) {
      this.isInquiryMode = true;
      this.riskEventForm.disable();
      this.riskEventForm.get('Referrals').enable();

      // update the pill to text to show Read Only for the locked risk event
      const thisComponentKey = this.openItemsService.getItem(this.footerItemIndex).componentKey;
      const updatedComponentKeyValue = thisComponentKey.replace('RE', this.functionCode);
      this.updateMyFooter({ name: 'Risk Event - Read-Only', componentKey: updatedComponentKeyValue });
    } else {
      this.isInquiryMode = false;
      this.riskEventForm.enable();
    }
  }

  /** Save Risk Event */
  async saveForm(saveAndClose: boolean = false, buttonName?: string) {
    this.handleInlineOnSave = true;
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (
      this.riskEventForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      // Check if mandatory fields will be visible after OnLoad rules
      const hasVisibleMandatory = this.hasVisibleMandatoryUserFields();
      if (hasVisibleMandatory) {
        await this.child?.processOnSaveRules();
        this.isInvalidUF = true;
        this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(RiskEventTabs);
        return;
      }
    }
    this.isInvalidUF = false;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    if (buttonName === 'SaveAndClose') {
      this.saveWarningRef = null;
    }
    if (buttonName === 'Save') {
      this.byPassEventDuplicate = false;
    }
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    // Clear invalid tabs and fields prior to save attempt
    this.invalidTabAndFields.clear();

    // Build the local risk event object.
    this.buildRiskEvent();
    // Terrible hack needed.
    // Must recurse through all entries in form to individually update validity
    // before saving to make sure the form is not valid if any control needs validity updated.
    updateFormValidity(this.riskEventForm);
    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;
    // If User Fields are disabled for any reason, do not validate them as part of a save.
    let userFieldsValid = true;
    if (!this.disableUserFieldsForm) {
      const userFieldRulesPassed = await this.child?.processOnSaveRules();
      if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
        userFieldsValid = false;
      }
    }

    // Process setValue rules before validation - works even if user fields tab not visited
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.riskEventForm);
    }

    /**
     * isLoading becomes true as some endpoints are in progress for first attempt causing not to save the form.
     * Watching over the value and then saving the data when isLoading becomes false.
     */
    this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        mergeMap(() => {
          // Only save if valid
          if (this.riskEventForm.valid && userFieldsValid && !hasDocumentCommentError) {
            if (this.CopytoComplianceClicked) {
              this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
            }
            // Check for Event Number again.  If it is not valid, then avoid saving.
            this.submittedInvalid = false;
            return this.riskEventService.isRiskManagementIncidentUnique(
              this.riskEventForm.get('OID').value,
              this.riskEventForm.get('EventNo').value
            );
          } else {
            this.CopytoComplianceClicked = false;
            this.processInvalidSave(RiskEventTabs);
            this.documentGenerateSelected = null; // reset document generation selection to null
            return EMPTY;
          }
        }),
        tap((res: boolean) => {
          this.duplicateEventNo = !res;
          this.riskEventForm.get('EventNo').updateValueAndValidity();
          if (!this.duplicateEventNo || this.byPassEventDuplicate) {
            // Suppress the generic save toast when the save was triggered by Generate document.
            // The document itself is opened from finishSave's success callback (AB#1795262).
            if (this.documentGenerateSelected !== null) {
              this.generateDocumentClicked = true;
            }
            this.finishSave(saveAndClose);
          } else {
            this.spinner.hide();
            this.CopytoComplianceClicked = false;
            this.processInvalidSave(RiskEventTabs);
            this.documentGenerateSelected = null; // reset document generation selection to null
          }
        })
      )
      .subscribe();
    setTimeout(() => (this.saveClicked = false), 3500);
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.nonPatientNameParam?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.locationurl.go(newUrl);
  }

  /** after Event number is validated, continue the save process.  Otherwise bail. */
  public finishSave(saveAndClose: boolean = false): void {
    this.saveOnly = !saveAndClose || this.CopytoComplianceClicked || this.documentGenerateSelected ? 1 : 0;
    if (this.respRequiredAfterSent === undefined || this.respRequiredAfterSent === null) {
      this.respRequiredAfterSent = this.riskEventForm.get('OID').value;
    }
    if (this.byPassEventDuplicate) {
      this.extScreenData.EpisodeOID = this.respRequiredAfterSent;
      this.riskEvent.OID = this.respRequiredAfterSent;
    }
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    this.checkReferrals()
      .pipe(
        take(1),
        tap((continueSaving) => {
          if (!continueSaving) {
            this.documentGenerateSelected = null; // save cancelled, so no document either
          }
        }),
        filter((continueSaving) => continueSaving),
        tap(() => this.cleanUpSecureCommentBeforeSave()),
        switchMap(() =>
          this.riskEventService.saveRiskEvent(this.riskEvent, this.extScreenData, this.saveOnly).pipe(take(1))
        )
      )
      .subscribe(
        (response) => {
          if (response) {
            // AB#1778958: the first save of a new event is a Create (legacy RiskMgmt.vb bNewEntry), later ones Modify
            const wasNew = !(this.riskEvent?.OID > 0);
            this.respRequiredAfterSent = response;
            this.riskEventForm.get('OID')?.setValue(response, { emitEvent: false });
            this.riskEvent.OID = response;
            // Keep the Generate documents metadata in sync — a first save resolves the real EpisodeOID
            // (otherwise a new event generates against EpisodeOID 0 and gets "no records", AB#1795262).
            this.moduleInfo = { ...this.moduleInfo, EpisodeOID: String(response) };
            // auditLog
            this.accessLogAdd(
              wasNew ? AccessLogAction.Create : AccessLogAction.Modify,
              this.accessLog,
              this.functionCode,
              this.riskEvent
            );
            this.AccessLogSaved = true;
            this.newRiskEvent = this.riskEvent;
            if (this.saveOnly === 0) {
              this.cleanupPage();
              this.router.navigate([this.getReturnRoute()]);
              this.toastService.successToast();
            } else {
              if (this.CopytoComplianceClicked) {
                this.sendData();
              } else {
                if (!this.generateDocumentClicked) {
                  this.toastService.successToast();
                  this.byPassEventDuplicate = true;
                  this.generateDocumentClicked = false;
                }
              }
              this.rewriteURL();
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
              /** Generate document button click execution block — runs only after the save has returned the OID */
              if (this.documentGenerateSelected !== null) {
                this.cd.detectChanges(); // push the updated moduleInfo into cm-app-generate-documents
                if (this.documentGenerateSelected === 'singleDocument') {
                  this.generateDocumentsComponent?.loadSingleDocument();
                } else if (this.documentGenerateSelected === 'groupDocument') {
                  this.generateDocumentsComponent?.loadGroupDocument();
                }
                this.documentGenerateSelected = null; // reset document generation selection to null
              }
            }
          } else {
            this.documentGenerateSelected = null;
            this.toastService.ErrorToast();
          }
        },
        () => {
          this.documentGenerateSelected = null;
          this.toastService.ErrorToast();
        }
      );
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  /**clean Up SecureComment Before Save */
  private cleanUpSecureCommentBeforeSave() {
    for (const referral of this.riskEvent.Referrals) {
      if (referral.Comments?.charCodeAt(0) === 4) {
        referral.Comments = referral.Comments.substr(1);
      }
      if (referral.Reason?.charCodeAt(0) === 4) {
        referral.Reason = referral.Reason.substr(1);
      }
    }

    if (this.riskEvent._Abstract?.charCodeAt(0) === 4) {
      this.riskEvent._Abstract = this.riskEvent._Abstract.substr(1);
    }
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
      this.riskEvent.ExtScreen = this.extScreenData;
    }
  }

  /** checkReferrals checks the Referral multiple to see if any dependent grid fields have empty parent rows.
   *  If so, prompt the user to warn they will lose these records on save.
   * @return boolean value representing user continuing to save or representing no empty parent Referral records.
   */
  public checkReferrals(): Observable<boolean> {
    // Run after form is validated AND save has been selected. Before DeAuth Guard has triggered.

    // Check to see if referrals tab contains any empty rows with dependent data.
    // Empty rows with dependent data must happen after form validation but before save because we will perform delete for user.

    const fa = this.riskEventForm.get('Referrals') as UntypedFormArray;
    // Assume there is data in the parent row.
    let parentRowPopulated = true;
    const rowsToDelete = [];
    for (let i = 0; i < fa.length; i++) {
      // There is no logical separation between parent and child fields. So, if any fields have values, make sure at least one of the parent fields has a value.
      const keys = Object.keys(fa.value[i]);
      const populatedCols = [];
      for (const key of keys) {
        if (
          fa.value[i][key] &&
          fa.value[i][key] !== '' &&
          fa.value[i][key] !== this.emptyDictEntry &&
          fa.value[i][key].OID !== this.emptyDictEntry.OID
        ) {
          // Actions and Files are special cases.
          // Getting inside this loop shows the Actions and Files are not undefined.
          let subKey = '';
          if (key === 'Actions') {
            subKey = 'Action';
            // eslint-disable-next-line @typescript-eslint/prefer-for-of
            for (let k = 0; k < fa.value[i][key].length; k++) {
              if (
                fa.value[i][key][k][subKey] &&
                fa.value[i][key][k][subKey] !== '' &&
                fa.value[i][key][k][subKey] !== this.emptyDictEntry &&
                fa.value[i][key][k][subKey].OID !== this.emptyDictEntry.OID
              ) {
                // If there are values in this field, push an entry of this field name to the populatedColumns array.
                populatedCols.push(key);
              }
            }
          } else if (key === 'Files') {
            subKey = 'File';
            // eslint-disable-next-line @typescript-eslint/prefer-for-of
            for (let k = 0; k < fa.value[i][key].length; k++) {
              if (
                fa.value[i][key][k][subKey] &&
                fa.value[i][key][k][subKey] !== '' &&
                fa.value[i][key][k][subKey] !== this.emptyDictEntry &&
                fa.value[i][key][k][subKey].OID !== this.emptyDictEntry.OID
              ) {
                // If there are values in this field, push an entry of this field name to the populatedColumns array.
                populatedCols.push(key);
              }
            }
          } else {
            // If there are values in this field, push an entry of this field name to the populatedColumns array.
            populatedCols.push(key);
          }
        }
      }

      // If populatedCols has any data, there is data in this row. Check the specific parent fields. If they are all null, this row will be deleted on save; alert the user.
      if (populatedCols.length > 0) {
        // If none of these fields appear in the data tracking array, the row has child data and no parent data.
        parentRowPopulated = populatedCols.some(this.checkParentReferralFields);
        // We encountered an entry where there is some data in the child controls but not the parent. Warn the user.
        // if (!parentRowPopulated) { break; }
        if (!parentRowPopulated) {
          rowsToDelete.push(i);
        }
      }
    }

    if (rowsToDelete.length > 0) {
      // There is at least one empty parent row in the Referrals with data in the dependent grid.
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'One or More Empty Rows With Associated Data',
          message: 'Data associated with the empty rows in the referrals grid will be deleted. Continue saving?',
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
            // User selected "Continue" in modal. Remove empty parent rows from form prior to save, then return true.
            for (const row of rowsToDelete) {
              fa.removeAt(row);
            }
            this.riskEventForm.setControl('Referrals', fa);
            this.buildRiskEvent(); // need to update the Risk Event not just the form since this is in the save process.
            return of(true);
          } else {
            return of(false);
          }
        })
      );
    }
    return of(true);
  }

  /** checkParentReferralFields checks the provided field against the list of "parent grid" row fields in the referrals table
   * @param field - The name of the field to check and see if it is a parent field
   * @return boolean - indicating whether or not the provided field is a parent field
   */
  private checkParentReferralFields(field: string) {
    switch (field) {
      case 'DateReferred': {
        return true;
      }
      case 'RefFromDepartment': {
        return true;
      }
      case 'RefFromEmployee': {
        return true;
      }
      case 'RefToDepartment': {
        return true;
      }
      case 'RefToEmployee': {
        return true;
      }
      case 'Person': {
        return true;
      }
      // 273372 - remove files from parent row      case 'Files': { return true; }
      default: {
        return false;
      }
    }
  }

  /** Build Risk Event
   * @return riskEvent object
   */
  public buildRiskEvent(): void {
    if (!this.isInquiryMode) {
      const pe = this.riskEventForm.get('physiciannotified').enabled;
      if (!pe) {
        this.riskEventForm.get('physiciannotified').enable();
      }
      const le = this.riskEventForm.get('potentialliability').enabled;
      if (!le) {
        this.riskEventForm.get('potentialliability').enable();
      }
      const riskEvent = this.riskEventForm.value;

      riskEvent.PhysNotified = riskEvent.physiciannotified;
      riskEvent.Liability = riskEvent.potentialliability;
      if (!pe) {
        this.riskEventForm.get('physiciannotified').disable();
      }
      if (!le) {
        this.riskEventForm.get('potentialliability').disable();
      }
      this.riskEvent = { ...this.riskEvent, ...riskEvent };

      this.cleanUpForm();
    }
  }

  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
    this.clearEmpty(this.riskEvent.RiskParameters);
    this.clearEmpty(this.riskEvent.PhysicianWitnesses);
    this.clearEmpty(this.riskEvent.EmployeeWitnesses);
    this.clearEmpty(this.riskEvent.OtherWitnesses);
    this.clearEmpty(this.riskEvent.Outcomes);
    this.clearEmpty(this.riskEvent.Interventions);
    this.clearEmpty(this.riskEvent.Departments);
    this.clearEmpty(this.riskEvent.Employees);
    this.clearEmpty(this.riskEvent.AttributionPhysicians);
    // TODO: this next line properly!
    this.clearEmptyReferral(true);
  }

  /** checks to see if the user has permission to delete
   * @returns boolean true if user has permission to delete this risk event entry
   */
  public hasDeletePermission(): boolean {
    const permission = this.isNonPatient() ? MidasFunctions.NPDEL : MidasFunctions.DELRSK;
    return (
      this.riskEvent &&
      this.riskEvent.OID > 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(permission, true, false, true, false)
    );
  }

  /** checks to see if the user has permission to delete
   * @returns boolean true if user has permission to delete this risk event entry
   */
  public hasDocumentPermission(): boolean {
    const permission = this.isNonPatient() ? MidasFunctions.NPDEL : MidasFunctions.RIDOC;
    return (
      this.riskEvent &&
      this.riskEvent.OID >= 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(permission, true, false, true, false)
    );
  }

  /** checks to see if the user has permission to copy the Risk Event to Quality Management
   * @returns boolean true if user has permission to copy this risk event entry to Quality Management
   */
  public hasCopytoQMPermission(): boolean {
    let traverseFromWorkList = this.cameFromWorklist;
    return (
      this.riskEvent &&
      !this.isInquiryMode &&
      !this.isNonPatient() &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        MidasFunctions.REXQM,
        true,
        traverseFromWorkList,
        true,
        false
      ) &&
      (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        MidasFunctions.RETG,
        true,
        traverseFromWorkList,
        true,
        false
      ) ||
        this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
          MidasFunctions.RITG,
          true,
          traverseFromWorkList,
          true,
          false
        ))
    );
  }
  /** checks to see if the NonPatient is null */
  private isNonPatient(): boolean {
    const nonPatientName = this.patientService.getNonPatientName();
    return nonPatientName !== undefined && nonPatientName !== null && nonPatientName.length > 0;
  }

  /** clear empty referral loops through the existing referrals in the risk array and removes empty ones. */
  public clearEmptyReferral(copyFiles: boolean): void {
    const array = [];
    if (this.riskEvent.Referrals) {
      const ref = this.riskEventForm.get('Referrals') as UntypedFormArray;
      for (let i1 = 0; i1 < this.riskEvent.Referrals.length; i1++) {
        if (!this.isEmpty(this.riskEvent.Referrals[i1])) {
          const actionarray = [];
          if (this.riskEvent.Referrals[i1].Actions) {
            for (const action of this.riskEvent.Referrals[i1].Actions) {
              if (!this.isEmpty(action)) {
                actionarray.push(action);
              }
            }
            this.riskEvent.Referrals[i1].Actions = actionarray;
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
              this.riskEvent.Referrals[i1].Files = newFiles;
            }
          }
          array.push(this.riskEvent.Referrals[i1]);
        }
      }
      this.riskEvent.Referrals = array;
    }
  }

  get isSidebarActive(): boolean {
    return this.documentSidebarEnabled || this.sidebarEnabled || this.authenticationService.getSideBarState();
  }

  /** Get the various flags that indicate whether comments are secured */
  public getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.coreService.getSecureComment('RISKMANAGEMENT.ABSTRACT').subscribe(
      (response) => {
        this.secureAbstract = response.Secured;
      },
      (err) => console.log(err)
    );
    this.coreService.getSecureComment('RISKMANAGEMENT_REFERRALS.COMMENTS').subscribe(
      (response) => {
        this.secureComments = response.Secured;
      },
      (err) => console.log(err)
    );
    this.coreService.getSecureComment('RISKMANAGEMENT_REFERRALS.REASON').subscribe(
      (response) => {
        this.secureReason = response.Secured;
      },
      (err) => console.log(err)
    );
    this.coreService.getSecureComment('QUALITYMANAGEMENT.ABSTRACT').subscribe(
      (response) => {
        this.secureQMAbstract = response.Secured;
      },
      (err) => console.log(err)
    );
  }

  /** gets all local dictionaries needed for this form. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      .getDictionaries([DictionaryEnum.Interventions, DictionaryEnum.Dispositions, DictionaryEnum.Departments])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);

          this.interventions = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Interventions)
            .first() as DictLookupAndLookupResults;
          this.dispositions = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Dispositions)
            .first() as DictLookupAndLookupResults;
          this.departments = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Departments)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetRiskEventTabReference();
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  public initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EpisodeOID +
      '|' +
      this.validateNonPatientName(parameters.NonPatientNameParam);

    const route = '/risk-mgmt/event/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Risk Event - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.isDeletePermission = storedData.isDeletePermission;
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.episodeOID = storedData.episodeOID;
        this.riskEvent = storedData.riskEvent;
        this.theData = storedData.riskEvent;
        this.secureOverride = storedData.secureOverride;
        this.secureAbstract = storedData.secureAbstract;
        this.secureReason = storedData.secureReason;
        this.secureComments = storedData.secureComments;
        this.nonPatientNameParam = storedData.nonPatientNameParam;
        this.extScreenData = storedData.extScreenData;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        this.referralsTabBtnClicked = storedData.referralsTabBtnClicked;
        this.outcomesTabBtnClicked = storedData.outcomesTabBtnClicked;
        this.isReferralsDependentFieldExpanded = storedData.isReferralsDependentFieldExpanded;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.isDataSentToComplaince = storedData.isDataSentToComplaince;
        this.dataSentToComplainceToastMessage = storedData.dataSentToComplainceToastMessage;
        this.hideSendtoCompliance = storedData?.hideSendtoCompliance;
        this.sidebarEnabled = storedData?.commentSidebarState ?? false;
        this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar;
        this.storedRenderedUf = storedData.UserfieldsClicked;
        this.loadedUserFields = true;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        this.documentLength = storedData.documentLength;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        this.handleInlineOnSave = storedData?.handleInlineOnSave;
        this.isCopyToQmDisabled = storedData?.isCopyToQmDisabled;
        let desc = '';
        this.patient = storedData.patient;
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
        if (this.isCopyToQmDisabled) {
          this.riskEventService.notifyQM(true);
        }
        if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
          this.isDoclistOpen = true;
        }
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID);
      this.patientOID = parseInt(parameters.PatientOID);
      this.episodeOID = parseInt(parameters.EpisodeOID);
      this.nonPatientNameParam = parameters.NonPatientNameParam;
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.riskEventForm, this.riskEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  getDataToStore(): RiskEventStorageEntity {
    // Build this.riskEvent
    this.buildRiskEvent();
    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.riskEventForm.dirty });
    if (this.btnCopytoQMClicked ?? !this.btnCopytoQMClicked) {
      document.querySelector<HTMLButtonElement>('#btnCopytoQM')?.setAttribute('disabled', 'disabled');
      this.isCopyToQmDisabled = true;
    }
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      riskEvent: this.riskEvent,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      secureReason: this.secureReason,
      secureComments: this.secureComments,
      isDirty: this.riskEventForm.dirty,
      nonPatientNameParam: this.nonPatientNameParam,
      extScreenData: this.extScreenData,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      referralsTabBtnClicked: this.referralsTabBtnClicked,
      outcomesTabBtnClicked: this.outcomesTabBtnClicked,
      isReferralsDependentFieldExpanded: this.isReferralsDependentFieldExpanded,
      btnCopytoQMClicked: this.btnCopytoQMClicked,
      qmEventFromRiskCreated: this.qmEventFromRiskCreated,
      invalidTabAndFields: this.invalidTabAndFields,
      isDataSentToComplaince: this.isDataSentToComplaince,
      dataSentToComplainceToastMessage: this.dataSentToComplainceToastMessage,
      hideSendtoCompliance: this.hideSendtoCompliance,
      commentSidebarState: this.lastCommentStatus,
      UserfieldsClicked: this.renderedUF,
      documentSidebarState: this.lastDocumentStatus,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      isDeletePermission: this.isDeletePermission,
      documentLength: this.documentLength,
      handleInlineOnSave: this.handleInlineOnSave,
    };
  }

  /** validateTabs - Checks the controls on the active tab and makes sure the tab is valid.
   * @return a JSON object or null with the validation error.
   */
  validateTab() {
    return (): { [key: string]: string } | null => {
      // Looping is very expensive, so minimize this as much as possible!
      // If there is a previous submission attempt, valid risk event form, and an active tab
      if (this.submittedInvalid && this.riskEventForm && this.activeTabHeading) {
        // If there are validation tabs for the active tab
        const validationFields = this.tabReference.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields.length; i++) {
            // Using ! valid because any async validator reports as pending until state is resolved.
            if (
              !this.riskEventForm.controls[validationFields[i]].disabled &&
              !this.riskEventForm.controls[validationFields[i]].valid
            ) {
              i = validationFields.length;
              return { invalidTab: this.activeTabHeading };
            }
          }
          // The control check loop finished without finding an invalid control. Tab is valid.
          this.invalidTabAndFields.delete(RiskEventTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  public unsubscribeHandler(): void {
    super.unsubscribeHandler();

    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (this.cancelSubscription) {
      this.cancelSubscription.unsubscribe();
    }
    if (this.eventNoSubscription) {
      this.eventNoSubscription.unsubscribe();
    }
    if (!this.AccessLogSaved) {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.riskEvent);
    }
  }

  /** isEventNumberDuplicated is a sync call that will update the duplicateEventNo asynchronously.  */
  public isEventNumberDuplicated(): void {
    if (this.riskEventForm.get('EventNo').value) {
      if (this.riskEventForm.get('EventNo').value.length > 0) {
        this.riskEventService
          .isRiskManagementIncidentUnique(
            this.riskEventForm.get('OID')?.value,
            this.riskEventForm.get('EventNo')?.value
          )
          .subscribe((res) => {
            // JT 2020-03-13 only update the control if something changed on its status.
            this.duplicateEventNo = !res;
            this.riskEventForm.get('EventNo').updateValueAndValidity();
          });
      }
    }
  }

  /** eventNumberDuplicated is a validator function that will check against the local status flag for the duplicate EventNumber */
  eventNumberDuplicate() {
    return (): { [key: string]: string } | null => {
      return this.duplicateEventNo ? { duplicateeventno: 'Event number already assigned.' } : null;
    };
  }

  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.riskEventForm ? f.CountFiles(this.riskEventForm) : 0;
  }

  public copyTOComplianceModal() {
    const modalOptions = Utilities.getModalOptions<RiskCopyModalComponent>(
      {
        title: 'Copy to symplr Compliance',
        message:
          'Record information can be copied only once.' + '<br>' + 'Copy this risk event to symplr Compliance now?',
      },
      'risk-event-inner-modal .modal-content'
    );
    modalOptions.ignoreBackdropClick = false;
    this.RiskCopyModal = this.modalService.show(RiskCopyModalComponent, modalOptions);
  }

  public sendData() {
    const sourceData = this.riskEventForm.dirty ? this.newRiskEvent : this.BEEIntegrationDataResponse?.Data;
    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    const payloadee = [
      {
        PatientName: this.patientService.getPatient()?.PrivacyProfileInfo.Name.replace(',', ', '),
        AccountNumber: this.patient.Info?.EncLevelID,
        Facility: sourceData?.Facility?.Name,
        EventType: sourceData?.Type?.Name,
        EventDate: sourceData?.DateOfEvent,
        EventNo: sourceData?.EventNo,
        EnteredBy: sourceData?.EnteredBy?.Name,
        InfoSource: sourceData?.InfoSource?.Name,
        Room: sourceData?.Room,
        Quantity: sourceData?.Quantity,
        Time: sourceData?.Time,
        Significance: sourceData?.Significance?.Name,
        Status: sourceData?.Status?.Name,
        NotifiedPhysician: sourceData?.NotifiedPhysician?.Name,
        Location: sourceData?.Location?.Name,
        Comments: sourceData?._Abstract,
      },
    ];

    const payloader: BEERequestData = {
      Payload: payloadee,
      EpisodeOID: this.respRequiredAfterSent ?? this.episodeOID,
      UserOID: midasUser.OID, //need for backend audit logs purpose
    };

    this.apiBEEIntegrationService.apiBEEIntegrationSendComplainceDataToBEEEndpointPost(payloader).subscribe({
      next: (response) => {
        console.log('Data sent to BEE', response);
        const message = 'This record was copied to symplr Compliance.';
        this.spinner.hide();
        this.toastService.genericToast('Copied successfully', message, 'success');
        this.resetForm();
        this.hideSendtoCompliance = true;
        const date = new Date();
        const todayDate = formatDate(date, 'MM/dd/YYYY hh:mm a', 'en-US'); //local date time
        this.dataSentToComplainceToastMessage = 'Record copied to symplr Compliance on ' + todayDate;
      },
      error: (error) => {
        let errosMessage;
        if (error.status === 401) {
          errosMessage = error.error.title + ' Response';
        } else if (error.status === 500) {
          errosMessage = error.error;
        } else {
          errosMessage = error.error.title;
        }
        const message = `An error occurred while processing your record. Please try again later. If problems persist, contact IT support.`;
        const tertiaryText = `Status code ` + error.status + `-` + errosMessage;
        this.spinner.hide();
        this.toastService.genericToast('Record not copied', message, 'error', tertiaryText);
        this.resetForm();
      },
    });
  }

  /**Reset form after save and sent to handle cancel Button scenario - with Dirty Form */
  public resetForm() {
    this.CopytoComplianceClicked = false; /**making it false or else during normal save it won't navigate and cleanup*/
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isNewForm ? (this.byPassEventDuplicate = true) : (this.byPassEventDuplicate = false);
    this.riskEventForm.markAsPristine();
    this.riskEventForm.markAsUntouched();
    this.riskEventForm.updateValueAndValidity();
    /**Reset the userfield form */
    this.child.theForm.markAsPristine();
    this.child.theForm.markAsUntouched();
    this.child.theForm.updateValueAndValidity();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, this.riskEventForm.dirty);
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** Handle click on paperclip-button (Attach File) */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.riskEventForm, this.attachModalRef, this.isInquiryMode, 'Risk Management', this.modalService);
  }

  /** getDefaultRiskEventForm - Returns the default form, so it can be moved out of the variable declarations above */
  public getDefaultRiskEventForm(): UntypedFormGroup {
    return this.fb.group(
      {
        OID: ['', Validators.required],
        PatientOID: ['', Validators.required],
        EncounterOID: ['', Validators.required],
        Facility: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        DateReceived: [
          '',
          [
            Validators.required,
            this.customValidators.noFutureDateValidator(),
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        DateOfEvent: [
          '',
          [
            Validators.required,
            this.customValidators.noFutureDateValidator(),
            this.customValidators.dateSyntaxValidator(),
            this.customValidators.notBeforeOtherDateValidator('NonPTDOB', ' Birth Date'),
            this.customValidators.isBeforeBirthDate(this.patientService),
          ],
        ],
        EventNo: [
          '',
          {
            validators: [
              Validators.required,
              this.customValidators.noInvalidCacheCharacters(),
              this.eventNumberDuplicate(),
            ],
            updateOn: 'blur',
          },
        ],
        // event number needs an async validator but it isn't working with the overall form validation:
        //  [this.customValidators.eventNumberDuplicate(this.riskEventService)]]
        // May need to make this run on form field changed, and on the subscription set a local variable that can be checked synchronously.

        Location: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        Type: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        EnteredBy: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        RiskParameters: [this.fb.array([]), this.customValidators.noDuplicateValidator('Parameter')], // Validator requires the dict key field. (Name of Dict object)
        InfoSource: [''],
        Time: ['', this.customValidators.validateTime()],
        Shift: ['', this.customValidators.noInvalidCacheCharacters()],
        Significance: null,
        Room: ['', this.customValidators.noInvalidCacheCharacters()],
        Quantity: ['', this.customValidators.integer(1, 999)],
        PhysNotified: false,
        physiciannotified: false,
        NotifiedPhysician: null,
        Status: null,
        statusObject: null,
        Liability: false,
        potentialliability: false,
        DateClosed: [
          '',
          [
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        PhysicianWitnesses: [this.fb.array([]), this.customValidators.noDuplicateValidator('PhysicianWitness')], // Validator requires the dict key field. (Name of Dict object)
        EmployeeWitnesses: [this.fb.array([]), this.customValidators.noDuplicateValidator('EmployeeWitness')], // Validator requires the dict key field. (Name of Dict object)
        OtherWitnesses: this.fb.array(['', this.customValidators.noInvalidCacheCharacters()]),
        Employees: [this.fb.array([]), this.customValidators.noDuplicateValidator('Employee')], // Validator requires the dict key field. (Name of Dict object)
        Departments: [this.fb.array([]), this.customValidators.noDuplicateValidator('AttrDepartment')], // Validator requires the dict key field. (Name of Dict object)
        AttributionPhysicians: [this.fb.array([]), this.customValidators.noDuplicateValidator('AttributionPhysician')], // Validator requires the dict key field. (Name of Dict object)
        outcome: '',
        outcomesComment: '',
        Comment: ['', this.customValidators.noInvalidCacheCharacters()],
        Outcomes: [this.fb.array([]), this.customValidators.noDuplicateValidator('Outcome')], // Validator requires the dict key field. (Name of Dict object)
        outcomesTreatment: '',
        Treatment: ['', this.customValidators.noInvalidCacheCharacters()],
        Interventions: this.fb.array([
          this.fb.group({
            Intervention: [this.emptyDictEntry, [this.customValidators.conditionallyRequired()]],
            InterventionDate: ['', [this.customValidators.dateSyntaxValidator()]],
          }),
        ]),
        Referrals: this.fb.array([
          this.fb.group({
            Comments: ['', this.customValidators.noInvalidCacheCharacters()],
            DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
            Disposition: this.emptyDictEntry,
            Person: ['', this.customValidators.noInvalidCacheCharacters()],
            Reason: ['', this.customValidators.noInvalidCacheCharacters()],
            RefToDepartment: this.emptyDictEntry,
            RefFromDepartment: this.emptyDictEntry,
            RefFromEmployee: this.emptyDictEntry,
            RefToEmployee: this.emptyDictEntry,
            Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
          }),
        ]),
        _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTName: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
        NonPTID: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        NonPTDOB: [
          '',
          [
            this.customValidators.noFutureDateValidator(),
            this.customValidators.notAfterOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        CurrentAge: null,
        NonPTAge: null,
        NonPTOccupation: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTSex: null,
        NonPTAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTCity: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTState: null,
        NonPTZIP: ['', this.customValidators.zipCodeValidator()],
        NonPTHomePhone: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTWorkPhone: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTCellPhone: ['', this.customValidators.noInvalidCacheCharacters()],
        Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      },
      { validator: this.validateTab() }
    );
  }

  /** resetFormArrays - Resets all arrays inside risk event form when the page is refreshed. */
  public resetFormArrays(): void {
    this.riskEventForm.setControl('PhysicianWitnesses', this.fb.array([]));
    this.riskEventForm.setControl('EmployeeWitnesses', this.fb.array([]));
    this.riskEventForm.setControl(
      'OtherWitnesses',
      this.fb.array(['', this.customValidators.noInvalidCacheCharacters()])
    );
    this.riskEventForm.setControl('Employees', this.fb.array([]));
    this.riskEventForm.setControl('Departments', this.fb.array([]));
    this.riskEventForm.setControl('AttributionPhysicians', this.fb.array([]));
    this.riskEventForm.setControl('Outcomes', this.fb.array([]));
    this.riskEventForm.setControl('RiskParameters', this.fb.array([]));
    this.riskEventForm.setControl(
      'Interventions',
      this.fb.array([
        this.fb.group({
          Intervention: [this.emptyDictEntry, [this.customValidators.conditionallyRequired()]],
          InterventionDate: ['', [this.customValidators.dateSyntaxValidator()]],
        }),
      ])
    );
    this.riskEventForm.setControl(
      'Referrals',
      this.fb.array([
        this.fb.group({
          Comments: ['', this.customValidators.noInvalidCacheCharacters()],
          DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
          DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
          DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
          Disposition: this.emptyDictEntry,
          Person: ['', this.customValidators.noInvalidCacheCharacters()],
          Reason: ['', this.customValidators.noInvalidCacheCharacters()],
          RefToDepartment: this.emptyDictEntry,
          RefFromDepartment: this.emptyDictEntry,
          RefFromEmployee: this.emptyDictEntry,
          RefToEmployee: this.emptyDictEntry,
          Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
          Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
        }),
      ])
    );
    this.riskEventForm.setControl('Files', this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]));
  }

  /** deletes the risk event entry */
  public deleteEntry(): void {
    this.showMessage('Confirm Delete', 'Are you sure you want to permanently delete this entry?', MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(
        take(1),
        switchMap(() => this.deleteRiskEventModalActions())
      )
      .subscribe(
        () => {},
        (err: HttpErrorResponse) => this.showDeleteError(err.statusText)
      );
  }

  /** deleteRiskEventModalActions - based on the confirmation of DeleteRiskevent Modal perform the actions */
  private deleteRiskEventModalActions(): Observable<string> {
    if (this.saveWarningRef.content.formsaved) {
      if (this.saveWarningRef.content.value === 'delete') {
        // Remove Lock
        this.lockingService.removeLock(this.riskEvent.LockID);
        // User selected "Delete" in modal
        return this.riskEventService.deleteEpisode(this.riskEvent, this.isNonPatient()).pipe(
          tap((deleteResp) => {
            if (deleteResp === '') {
              this.toastService.genericToast('Risk event deleted', undefined, 'success');
              this.cleanupPage();
              // audit logs
              this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.riskEvent);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.showDeleteError(deleteResp);
            }
          }),
          take(1)
        );
      }
    } else {
      // User selected "Cancel" in modal
      this.closeEvent = null;
    }
    return of('');
  }

  /** Shows a message modal for error when deleting
   * @param deleteMessage string to show in the message box
   */
  private showDeleteError(deleteMessage: string) {
    this.showMessage(
      'Delete Failed',
      `Deleting this risk event entry failed. Result: ${deleteMessage}.` +
        ' Please try again. If this continues, please contact your System Administrator if this ',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** Shows a message modal for error when creating QM Event from Risk
   * @param deleteMessage string to show in the message box
   */
  private showQMEventError(errorMsg: string) {
    this.showMessage(
      'Failed to Created QM Event',
      `Creating QM Event from this risk form failed. Result: ${errorMsg}.`,
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('RiskEvent_RiskMgmt');
  }
  /** take the button status from referrals component */
  public viewMoreLessReferralsBtnClicked(buttonClicked: boolean): void {
    this.referralsTabBtnClicked = buttonClicked;
  }

  /** Button status from outcomes grid */
  public toggleViewMoreLessBtn(butttonClicked: boolean): void {
    this.outcomesTabBtnClicked = butttonClicked;
  }

  /** take the twisty icon status from referrals tab expand/collapse status */
  public referralsDependentFieldClicked(twistyIconClicked: boolean): void {
    this.isReferralsDependentFieldExpanded = twistyIconClicked;
  }

  /** This method will create QM Event after successful validation. */
  public copytoQM(): void {
    if (!this.theForm.invalid) {
      this.btnCopytoQMClicked = true;
      if (this.validateQMFields()) {
        this.checkOutcomesDataAndCreateQMEvent();
      }
    } else {
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
    }
  }

  /** This method will validate the two required fields Date Of Event and Type for QM Event generation
   * For Risk, there are other required Fields in addition to Date Of Event and Type
   * need to trigger only these two fields validation when CopytoQM is clicked
   */
  public validateQMFields(): boolean {
    if (
      this.riskEventForm.get('DateOfEvent').hasError('required') ||
      this.riskEventForm.get('Type').hasError('required')
    ) {
      this.submittedInvalid = true;
      return false;
    }
    return true;
  }

  /** Checks Outcomes Data and then Creates QM Event */
  public checkOutcomesDataAndCreateQMEvent(): void {
    if (this.riskEvent.Outcomes) {
      this.riskEventForm.get('Outcomes')?.updateValueAndValidity();

      if (this.isEmpty(this.riskEvent.Outcomes) && this.riskEventForm.get('Outcomes')?.value?.length === 1) {
        this.cancelSubscription = this.showMessage(
          'No outcomes have been entered.',
          'Continue creating QM entry?',
          MessageIcon.info,
          [
            { text: 'No', value: 'N', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Y', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ]
        ).subscribe(() => {
          if (this.cancelSubscription) {
            this.cancelSubscription.unsubscribe();
          }
          if (this.saveWarningRef.content.value === 'Y') {
            this.createQMEvent();
          } else if (this.saveWarningRef.content.value === '') {
            this.selectTab(2); // outcomes tab - will refactor later by passing the name
          }
        });
      } else {
        this.createQMEvent();
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildRiskEvent();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  /** Creates the QM Event after validating the Risk EVent Type Mapping.
   * If no mapping found, QM Event will not be created */
  public createQMEvent(): void {
    this.riskEventForm.get('Outcomes')?.updateValueAndValidity();
    this.riskEventForm.get('Type')?.updateValueAndValidity();
    let typeOID: number =
      this.riskEvent.Type?.OID === this.riskEventForm.get('Type')?.value?.OID
        ? this.riskEvent.Type?.OID
        : this.riskEventForm.get('Type')?.value?.OID; // existing Type or Type selected on the RiskEvent form. For creating QM Entry, we don't mandate any of the existing or saved Risk Event data. The data can be just selected on the form

    let outcomeOID: number =
      this.riskEvent.Outcomes?.length > 0 &&
      this.riskEvent.Outcomes[0]?.Outcome?.OID === this.riskEventForm.get('Outcomes')?.value[0]?.Outcome[0]?.OID
        ? this.riskEvent.Outcomes[0]?.Outcome?.OID
        : this.riskEventForm.get('Outcomes')?.value[0]?.Outcome?.OID || 0;

    this.riskEventService.getRiskQMLink(typeOID, outcomeOID).subscribe(
      (riskQMLink) => {
        this.riskQMLink = { ...this.riskQMLink, ...riskQMLink };
        if (this.riskQMLink) {
          if (!this.riskQMLink?.IsTypeMapped) {
            timer(10)
              .pipe(
                switchMap(() =>
                  this.showMessage('Event Type is not mapped', 'QM Entry cancelled.', MessageIcon.error, [
                    { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
                  ])
                ),
                take(1)
              )
              .subscribe(() => {
                if (this.saveWarningRef.content.value === '') {
                  return;
                }
              });
          } else {
            // we have mapping/
            const fa = this.riskEventForm.get('Outcomes') as UntypedFormArray;
            let iMappedOutcome: number = 0;
            let iUnmappedOutcomes: number = 0;
            let strOutcomes: string = '';
            this.risktoQM.QMDateOfReference =
              this.riskEvent?.DateOfEvent || this.riskEventForm.get('DateOfEvent')?.value;
            this.risktoQM.QMLocation = this.riskEvent?.Location || this.riskEventForm.get('Location')?.value;
            this.risktoQM.QMInfoSource = this.riskQMLink.QMInfoSource;
            this.risktoQM.QMEvent = this.riskQMLink.QMEvent;
            /* If the outcome is mapped and if the Risk EVent has multiple outcomes,
                then only the first outcome will be copied to QM Outcomes and the remaining will be added to the Comments Section of QM Event
              */
            if (this.riskQMLink.IsOutcomeMapped) {
              this.risktoQM.QMOutcome = this.riskQMLink.QMOutcome;
              iMappedOutcome = 1;
              if (this.riskQMLink?.QMSignificance) {
                this.risktoQM.QMSignificance = this.riskQMLink.QMSignificance;
              }
            }
            // Map the first Outcome to QM Event outcome and add remaining Outcomes to Comments
            // minus the empty row which is always by default;
            if (fa?.length === 1) {
              // grid always have any empty row
              iUnmappedOutcomes = 0;
              iMappedOutcome = 0;
              strOutcomes = '';
            } else if (fa?.length > 1) {
              iUnmappedOutcomes = fa?.length - iMappedOutcome - 1;
            }
            if (iUnmappedOutcomes >= 1) {
              if (iMappedOutcome === 1) {
                strOutcomes = 'Other Outcomes: ';
              } else {
                strOutcomes = 'Outcomes: ';
              } // if there are multiple outcomes,
              for (let i = iMappedOutcome; i < iUnmappedOutcomes + iMappedOutcome; i++) {
                if (this.riskEventForm.get('Outcomes')?.value[i]?.Outcome) {
                  strOutcomes = strOutcomes + this.riskEventForm.get('Outcomes')?.value[i]?.Outcome?.Name + ', ';
                }
              }
              strOutcomes = strOutcomes.replace(/,\s*$/, ''); // replace last comma and trim whitespace
            }
            let strComments: string = strOutcomes;
            this.getSecureComments();
            this.riskEventForm.get('_Abstract')?.updateValueAndValidity();

            let riskComments: string = this.riskEvent?._Abstract ? this.riskEvent?._Abstract : '';
            if (this.riskEventForm.get('_Abstract')) {
              riskComments = this.secureAbstract
                ? this.prepCommentForSave(this.riskEventForm.get('_Abstract')?.value)
                : this.riskEventForm.get('_Abstract')?.value;
            }
            if (strOutcomes?.length > 0) {
              strComments = strOutcomes + '\n';
            }
            if (riskComments?.length > 0) {
              strComments = strComments + 'Risk Comments: ' + '\n' + riskComments;
            }
            // If RM comments are not secure, but QM comments are - prepend the secure comments header
            if (this.secureQMAbstract && !this.secureAbstract) {
              strComments = this.authenticationService.getSecureCommentsHeader() + strComments;
            }
            this.risktoQM.QMAbstract = strComments;
            this.qmEvent._Abstract = strComments;
            this.saveQMDataFromRisk();
            this.riskEventService.notifyRiskQMComments(strComments);
          }
        }
      },
      (err: HttpErrorResponse) => this.showQMEventError(err.statusText)
    );
  }

  /** Save the QM Event Data created from risk and generate QM Event and load the QM Form in Inquiry Mode */
  public saveQMDataFromRisk(): void {
    const fromRiskMgmt = true;
    let riskQM: RisktoQM = this.risktoQM;
    let riskQMlnk: RiskQMLink = this.riskQMLink;
    this.navParams = { fromRiskMgmt, riskQM, riskQMlnk };
    //create QM  object from the QMDatafromRisk
    this.qmEvent.PatientOID = Number(this.route?.snapshot?.paramMap?.get('PatientOID'));
    this.qmEvent.EncounterOID = Number(this.route?.snapshot?.paramMap?.get('EncounterOID'));
    this.qmEvent.LockID = this.qmEvent?.LockID;
    this.qmEvent.OID = 0;
    this.qmEvent.ExtScreenID = this.qmEvent.ExtScreenID;
    this.qmEvent.DateOfReference = this.risktoQM.QMDateOfReference;
    this.qmService
      .getQMNumber(this.risktoQM.QMDateOfReference)
      .pipe(
        tap((response) => this.setQMEvent(response)),
        switchMap(() =>
          this.qmService
            .setQualityManagement({
              Data: this.qmEvent,
              ExtScreenData: this.qmEvent.ExtScreen,
            })
            .pipe(switchMap((res) => this.actionsAfterSetQM(res)))
        ),
        take(1)
      )
      .subscribe(
        () => {},
        () => this.toastService.ErrorToast()
      );
  }

  public registerForSidebarComments() {
    if (this.riskEventForm?.get('_Abstract')?.value) this.hasOldComments = true;
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureAbstract,
              commentsData: this.riskEventForm?.get('_Abstract')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode || this.disableCommentsForm,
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
        this.riskEventForm?.get('_Abstract')?.patchValue(commentsData);
        this.riskEventForm?.updateValueAndValidity();
        this.riskEventForm?.get('_Abstract')?.markAsDirty();
      });
  }

  toggleCommentSidebar() {
    const abstractCtrl = this.riskEventForm?.get('_Abstract');
    const docCtrl = this.riskEventForm?.get('documentList');

    if (
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) ||
      (this.sidebarEnabled && abstractCtrl?.enabled && abstractCtrl?.invalid)
    ) {
      return;
    }

    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.riskEventForm?.get('_Abstract')?.valid) ||
      this.isInquiryMode
    ) {
      if (this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.documentSidebarEnabled = false;
      }
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  /**actionsAfterSetQM - peform actions after QM is set like Navigation and show success/error message */
  private actionsAfterSetQM(res: number): Observable<unknown> {
    if (res) {
      document.querySelector<HTMLElement>('#btnCopytoQM')?.setAttribute('disabled', 'disabled');
      this.isCopyToQmDisabled = true;
      this.navigateToQM(res);

      return timer(500).pipe(
        switchMap(() =>
          this.showMessage(
            'Entry Created Successfully',
            'A Quality Management entry has been created.',
            MessageIcon.success,
            [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
          )
        ),
        tap(() => {
          if (this.saveWarningRef.content.value === '') {
            this.riskEventService.notifyRiskQMComments(this.qmEvent?._Abstract);
          }
        }),
        take(1)
      );
    } else {
      this.toastService.ErrorToast();
    }
    return of(null);
  }

  /**navigate from risk to QM */
  private navigateToQM(res: number): void {
    this.riskEventService.setQmEventFromRiskCreated(true);

    this.episodeOID = res;
    this.traverseFromRisk = true;
    this.qmEventFromRiskCreated = true;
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
      MidasFunctions.QAI,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      '',
      null,
      null,
      this.navParams,
      null
    );
  }

  /**
   * setQMEvent - set QM Event number and QMEvent data
   * @param response QMno from database
   */
  private setQMEvent(response: string): void {
    if (response) {
      this.qmEvent.QMNo = response;
    }

    this.qmEvent.InfoSource = this.risktoQM.QMInfoSource;
    this.qmEvent.Location = this.risktoQM.QMLocation;
    this.qmEvent._Abstract = this.risktoQM.QMAbstract;

    // crete QM Events
    this.qmEventData.DateOfEvent = this.risktoQM.QMDateOfReference;
    this.qmEventData.Event = this.risktoQM.QMEvent;
    this.qmEventData.Outcome = this.risktoQM.QMOutcome;
    this.qmEventData.Significance = this.risktoQM.QMSignificance;
    this.qmEvent.Events = this.qmEvents;
    this.qmEvent.Events.push(this.qmEventData);
    // Save the QM Entry
    this.qmEvent.ExtScreenID = '';
  }

  private validateNonPatientName(nonPatientName: string): string {
    if (nonPatientName) {
      return nonPatientName.indexOf('/') === -1 ? nonPatientName : encodeURIComponent(nonPatientName);
    }
  }

  removeNonPatientTab() {
    if (this.formTabs && this.hideNonPatientTab) {
      const npINdex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === RiskTabHeaders.NonPatient);
      if (npINdex > 0) {
        this.formTabs.tabs.splice(npINdex, 1);
      }
    }
  }

  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }
  public hasSecurityEnabled(): boolean {
    let traverseFromWorkList = this.cameFromWorklist;
    return (
      this.riskEvent &&
      !this.isNonPatient() &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        MidasFunctions.REXSCOMP,
        true,
        traverseFromWorkList,
        true,
        false
      ) &&
      (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        MidasFunctions.RETG,
        true,
        traverseFromWorkList,
        true,
        false
      ) ||
        this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
          MidasFunctions.RITG,
          true,
          traverseFromWorkList,
          true,
          false
        ))
    );
  }

  /** Navigate to user fields tab when mandatory fields are detected */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === RiskTabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(RiskEventTabs.UserFields.toString(), new Set(['UserFields']));
        // Force user fields to load when navigating to the tab
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  /** Update mandatory field flags when field values change */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      // Get current user field data from child component
      const currentUserFieldData = this.child?.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.riskEventForm
      );
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList(this.valueData);
    }
  };
  generateDocumentList() {
    this.subSink.sink = this.documentService?.documentGenerateList(this.valueData).subscribe((response) => {
      if (response) {
        this.theDocumentData = response?.Items;
        (this.theForm.get('documentList') as UntypedFormArray).clear();
        for (let i = 0; i < this.theDocumentData.length; i++) {
          (this.theForm.get('documentList') as UntypedFormArray).push(
            this.documentListForm(this.theDocumentData[i], i)
          );
        }
        this.documentLength = this.theDocumentData.length;
        this.cdRef.markForCheck();
        this.cdRef.detectChanges();
      }
    });
  }
  /** Check if there are visible mandatory fields to avoid unnecessary navigation */
  private hasVisibleMandatoryUserFields(): boolean {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      return MandatoryFieldChecker.hasVisibleMandatoryFields(currentUserFieldData, this.riskEventForm);
    }
    return false;
  }
}
