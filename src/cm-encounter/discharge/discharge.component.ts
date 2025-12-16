import { Location } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, DoCheck, effect, EffectRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import _cloneDeep from 'lodash/cloneDeep';
import * as moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  DictLookupResults,
  DictTerm,
  Encounter,
  MidasFunctions,
  MultipleDictLookupResults,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { Subscription, tap } from 'rxjs';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { DischargeStorageEntity } from 'src/cm-model/discharge';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { deepCloneObj } from 'src/cm-core/classes/utilities';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { EncounterModel } from '../classes/encounter-model';

type navParams = { outpatientCheck: boolean };
type stateNavParams = { navParams: navParams };

/** Discharge Component used for the Discharge Page from the Encounter menu */
@Component({
  selector: 'cm-encounter-discharge',
  templateUrl: './discharge.component.html',
  styleUrls: ['./discharge.component.scss'],
})
/** Discharge Component used for the Discharge Page from the Encounter menu */
export class DischargeComponent
  extends ModuleComponent<Encounter, DischargeStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, DoCheck
{
  public documentSidebarEnabled: boolean = false;
  public documentLength: number = 0;
  public documentList: UntypedFormGroup = this.fb.group({});
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public valueData: ReporTrackDocumentListQuery;
  public sidebarEnabled: boolean = false;
  public functionCodeDocumentList: MidasFunctions;
  countEffect: EffectRef;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  /** Encounter Model */
  encounterModel: EncounterModel;
  /** activeTabHeading is the heading value of the active tab in the RiskEvent tabset */
  activeTabHeading: string;

  /** Resetting form of discharge component */
  resettingForm = false;

  /** presentOnAdmission dictionary array */
  presentOnAdmission: DictLookupAndLookupResults;
  /** status dictionary array */
  status: DictLookupAndLookupResults;
  /** anesthesiologists dictionary array */
  anesthesiaTypes: DictLookupAndLookupResults;
  /** anesthesiaRisks dictionary array */
  anesthesiaRisks: DictLookupAndLookupResults;
  /** surgicalClasses dictionary array */
  surgicalClasses: DictLookupAndLookupResults;
  /** costCenters dictionary array */
  costCenters: DictLookupAndLookupResults;
  /** APRMDC dictionary array */
  APRMDC: DictLookupResults;
  /** APC dictionary array */
  APC: DictLookupResults;
  /** information about dependant grids for this form */
  gridData = [
    { tab: 'ProceduresTab', grid: 'Procedures' },
    { tab: 'GeneralTab', grid: 'Diagnoses' },
    { tab: 'ChangesTab', grid: 'CostCenters' },
  ];

  /** Parameters to pass though navigation */
  navParams: navParams;
  /** outpatientCheck is a check to know if the record has been checked to not be an outpatient ecounter type */
  outpatientCheck = false;

  /** DRG Validator (async) tracker */
  DRGValid = true;
  /** DRG Subscription */
  DRGSubscription: Subscription;
  /** DRGCached is the cached value of the DRG - from the first time the DRG was checked. */
  DRGCached: DictTerm = null;
  /** DRGEndDate  Validator (async) tracker */
  DRGEndDateValid = true;
  /** DRGEndDate  Subscription */
  DRGEndDateSubscription: Subscription;
  /** DRGEndDate Cached is the cached value of the DRG - from the first time the DRG was checked. */
  DRGEndDateCached: DictTerm = null;
  /** tracks the current DRG OID value */
  currentDRGOID;
  /** general tab button flag status */
  private generalTabBtnClicked = false;
  /** procedure tab button flag status */
  private proceduresTabBtnClicked = false;
  /** changes tab button flag status */
  private changesTabBtnClicked = false;
  public saveOnly: number;
  public lastDocumentStatus: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  public storageKey: string;
  public saveAndClose: boolean;

  public cptCopyright$ = this.commonPropertiesService.getModuleCPTCopyrightNotice();

  moduleInfo: ModuleInfo;
  /** the form object of discharge component */
  formObject = {
    GeneralTab: {
      EndDate: [
        '',
        [
          this.customValidators.notBeforeOtherDateValidator('StartDate', 'Encounter Start Date'),
          this.customValidators.dateSyntaxValidator(),
        ],
      ],
      EndTime: ['', this.customValidators.validateTime()],
      LOS: '',
      StartDate: '',
      DischPhysician: this.emptyDictEntry,
      DischDisposition: this.emptyDictEntry,
      DRG: [this.emptyDictEntry, this.DRGValidator()],
      StateDRG: this.emptyDictEntry,
      PrincipalPayer: this.emptyDictEntry,
    },
    ProceduresTab: {},
    ChangesTab: {
      DRGReimbursement: ['', this.customValidators.currency()],
      ActualReimbursement: ['', this.customValidators.currency()],
      Charge: ['', this.customValidators.currency()],
      Cost: ['', this.customValidators.currency()],
      PrincipalPayer: this.emptyDictEntry,
    },
    SeverityTab: {
      APRDRG: this.emptyDictEntry,
      APRMDC: this.emptyDictEntry,
      APRDRGSeverity: this.emptyDictEntry,
      APRDRGRiskOfMortality: this.emptyDictEntry,
      SeverityAdmission: ['', this.customValidators.noInvalidCacheCharacters()],
      SeverityOutcome: ['', this.customValidators.noInvalidCacheCharacters()],
      SeverityOther: ['', this.customValidators.noInvalidCacheCharacters()],
    },
    Diagnoses: {
      DateOfOnset: ['', this.customValidators.dateSyntaxValidator()],
      Dx: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
      DxPrincipal: '',
      PresentOnAdmission: this.emptyDictEntry,
      Status: this.emptyDictEntry,
    },
    APC: {
      APC: this.emptyDictEntry,
    },
    APCValidators: this.customValidators.noDuplicateValidator('APC'),
    Procedures: {
      Procedure: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
      ProcedureProvider: this.emptyDictEntry,
      DateOfProcedure: ['', this.customValidators.dateSyntaxValidator()],
      Anesthesiologist: this.emptyDictEntry,
      AnesthesiaType: this.emptyDictEntry,
      AnesthesiaRisk: this.emptyDictEntry,
      SurgicalClass: this.emptyDictEntry,
      SourceOfProcedure: '',
    },
    CPTModifierDetails: {
      CPTModifier: this.emptyDictEntry,
    },
    CPTModifierDetailsValidators: this.customValidators.noDuplicateValidator('CPTModifier'),
    Consultants: {
      Consultant: this.emptyDictEntry,
    },
    ConsultantsValidators: this.customValidators.noDuplicateValidator('Consultant'),
    CostCenters: {
      CostCenter: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
      CostCenterAmount: ['', this.customValidators.currency()],
    },
    documentList: this.fb.array([]),
  };

  /** Procedures form array of discharge component */
  proceduresFormArray = this.fb.array([
    this.fb.group({
      ..._cloneDeep(this.formObject).Procedures,
      CPTModifierDetails: this.getFormArrayGroup(
        'CPTModifierDetails',
        _cloneDeep(this.formObject),
        _cloneDeep(this.formObject).CPTModifierDetailsValidators
      ),
    }),
  ]);

  /** Encounter Form */
  theForm = this.getDefaultForm();

  /** procedures tab expand/collapse toggle */
  public isProcedureDependentGridExpanded = true;
  documentGenerateSelected: string = null;
  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the toast controller service
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the the locking service
   * @param cd is the angular change detection service
   * @param encounterService is the encounter service
   * @param coreService is the core service
   * @param accesslogService is the audit log service
   * @param helpService is the instance of Help Service.
   * @param CommonPropertiesService is the instance of CommonPropertiesService
   */
  constructor(
    private documentService: DocumentService,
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
    private encounterService: EncounterService,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected loaderService: LoaderService,
    private location: Location,
    public commonPropertiesService: CommonPropertiesService,
    protected uiControlComponentService: UIControlComponentService,
    protected rulesService: RulesService,
    protected toastService: ToastNotificationService,
    private sidebarCommentService: SidebarCommentsService,
    private cdRef:ChangeDetectorRef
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
      null,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService,
      commonPropertiesService,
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
  /**
   * on init
   * @param suppressNavSubscription Angular supress nav subscription
   */
  ngOnInit() {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    const stateNavParams = this.location.getState() as stateNavParams;
    if (stateNavParams?.navParams) {
      this.navParams = stateNavParams.navParams;
      if (this.navParams?.outpatientCheck) {
        this.outpatientCheck = this.navParams.outpatientCheck;
      }
    }

    this.encounterModel = new EncounterModel();
    this.loadLocalDictionaries();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
    });

    if (this.outpatientCheck) {
      // Get event information
      // Patient should be gathered by intializePageTracking.
      if (!this.patient && this.patientOID !== 0) {
        // Make sure patient setting is valid by clearing existing patient.
        this.patientService.clearPatient();
        this.getPatientFromDB();
      }

      if (!this.theData) {
        this.getEncounterFromDB();
      }
    } else {
      this.subSink.sink = this.encounterService
        .isDischargeTypeOutpatient(this.encounterOID)
        .subscribe((encounterType) => {
          if (encounterType) {
            this.showDischargeIsOutpatient();
            this.theData = {};
            this.cancelForm(this.theForm, this.theData);
          } else {
            this.outpatientCheck = true;
            // Get event information
            // Patient should be gathered by intializePageTracking.
            if (!this.patient && this.patientOID !== 0) {
              // Make sure patient setting is valid by clearing existing patient.
              this.patientService.clearPatient();
              this.getPatientFromDB();
            }

            if (!this.theData) {
              this.getEncounterFromDB();
            }
          }
        });
    }
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    window.addEventListener('storage', this.storageListener);
    // Initialize document list sidebar
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
        FunctionCode: 'DC',
      EncounterOID: this.encounterOID,
      FocusOID: null,
    };
    this.countOfList(this.valueData);
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }
  ngAfterViewInit() {
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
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
  /** Destroy current instance */
  ngOnDestroy() {
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.documentSidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.countEffect.destroy();
    this.coreService.countOfDocument?.set(false);
    this.spinner.hide();
    if (this.DRGEndDateSubscription) {
      this.DRGEndDateSubscription.unsubscribe();
    }
    if (this.DRGSubscription) {
      this.DRGSubscription.unsubscribe();
    }
    this.documentSidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  getPatientFromDB() {
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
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

  /** Get Encounter from Database */
  getEncounterFromDB() {
    this.subSink.sink = this.encounterService.getDischarge(this.encounterOID, this.functionCode).subscribe(
      (response) => {
        this.theData = response;
        this.assignFields();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** showDischargeIsOutpatient - opens up a modal informing user that encounter is oupatient type and can't be opened. */
  showDischargeIsOutpatient() {
    this.openMessage(
      'Outpatient Record',
      'You cannot use the Discharge function with an outpatient encounter',
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }]
    );
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const componentKey = parameters.FunctionCode + '|' + parameters.PatientOID + '|' + parameters.EncounterOID;
    const route = '/encounter/discharge/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Discharge - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.patient = storedData.patient;
        this.theData = storedData.theData;
        this.patientService.setPatient(this.patient);
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.outpatientCheck = storedData.outpatientCheck;
        this.AccessLogID = storedData.accessLogID;
        this.generalTabBtnClicked = storedData.generalTabBtnClicked;
        this.proceduresTabBtnClicked = storedData.proceduresTabBtnClicked;
        this.changesTabBtnClicked = storedData.changesTabBtnClicked;
        this.isProcedureDependentGridExpanded = storedData.isProcedureDependentGridExpanded;
        this.submittedInvalid = storedData.submittedInvalid;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar;
        this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
        let desc = '';
        if (this.patient.Info) {
          if (this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          if (this.patient.Info.SSN) {
            desc += ' ' + this.patient.Info.SSN;
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          if (this.theData) {
            this.assignFields(fromStorage);
          }
        }, 10); // JT 20200313 allow isLoading to propogate down.
        if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
        }
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parameters.EncounterOID;
      this.patientOID = parameters.PatientOID;
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField(fromStorage?: boolean): void {
    this.setInquiryMode(this.theData, 'DI', 'DC', this.theForm, 'Discharge - Read-Only', this.gridData);
    this.encounterModel.setEncounter(this.theData);

    // TODO: prepare arrays to have the same number of items in them as the data does before patch Value
    const diagnoses = this.theForm.get('GeneralTab').get('Diagnoses') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.Diagnoses?.length; i++) {
      diagnoses.push(this.fb.group(_cloneDeep(this.formObject).Diagnoses));
    }

    const apc = this.theForm.get('GeneralTab').get('APC') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.APC?.length; i++) {
      apc.push(this.fb.group(_cloneDeep(this.formObject).APC));
    }

    const procedures = this.theForm.get('ProceduresTab').get('Procedures') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.Procedures?.length; i++) {
      procedures.push(
        this.fb.group({
          ..._cloneDeep(this.formObject).Procedures,
          CPTModifierDetails: this.getFormArrayGroup('CPTModifierDetails', _cloneDeep(this.formObject)),
        })
      );
    }

    const consultants = this.theForm.get('ProceduresTab').get('Consultants') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.Consultants?.length; i++) {
      consultants.push(this.fb.group(_cloneDeep(this.formObject).Consultants));
    }

    const costCenters = this.theForm.get('ChangesTab').get('CostCenters') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.CostCenters?.length; i++) {
      costCenters.push(this.fb.group(_cloneDeep(this.formObject).CostCenters));
    }

    // this.theForm.get('GeneralTab').get('Diagnoses').patchValue(this.theData.Diagnoses);

    this.theForm.get('GeneralTab').patchValue(this.theData);
    this.theForm.get('ProceduresTab').patchValue(this.theData);
    this.theForm.get('ChangesTab').patchValue(this.theData);
    this.theForm.get('SeverityTab').patchValue(this.theData);
    this.theForm.patchValue(this.theData);

    this.theForm.get('GeneralTab').get('LOS').disable();
    this.theForm.get('GeneralTab').get('PrincipalPayer').disable();
    this.theForm.get('ChangesTab').get('PrincipalPayer').disable();

    const proc = this.theForm.get('ProceduresTab').get('Procedures');
    for (let i = 0; i < proc.value.length; i++) {
      proc
        .get(i + '')
        .get('SourceOfProcedure')
        .disable();
    }

    this.theForm.get('SeverityTab').get('APRMDC').disable();

    // TODO: handle any checkbox logic

    this.setFormStatus();
    this.setDRGOID();

    this.setupDRGValidationSubscription();
    this.setupDRGEndDateValidationSubscription();
    this.checkDRGValid();
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }

    this.spinner.hide();
  }

  /** Sets drgoid Value to help the MDC value */
  setDRGOID() {
    if (
      this.theForm &&
      this.theForm.get('SeverityTab') &&
      this.theForm.get('SeverityTab').get('APRDRG') &&
      this.theForm.get('SeverityTab').get('APRDRG').value &&
      (this.theForm.get('SeverityTab').get('APRDRG').value.OID ||
        this.theForm.get('SeverityTab').get('APRDRG').value.OID === 0)
    ) {
      this.currentDRGOID = this.theForm.get('SeverityTab').get('APRDRG').value.OID;
    }
  }

  protected getDataToStore() {
    if (this.functionCode === 'DC') {
      this.buildData();
    }
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      theData: this.theData,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      outpatientCheck: this.outpatientCheck,
      accessLogID: this.AccessLogID,
      isDirty: this.theForm.dirty,
      generalTabBtnClicked: this.generalTabBtnClicked,
      proceduresTabBtnClicked: this.proceduresTabBtnClicked,
      changesTabBtnClicked: this.changesTabBtnClicked,
      isProcedureDependentGridExpanded: this.isProcedureDependentGridExpanded,
      submittedInvalid: this.submittedInvalid,
      invalidTabAndFields: this.invalidTabAndFields,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  /** gets all local dictionaries needed for this form. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.DXPresentOnAdmission,
        DictionaryEnum.ICD9DischargeStatus,
        DictionaryEnum.AnesthesiaTypes,
        DictionaryEnum.AnesthesiaRisk,
        DictionaryEnum.ProviderType,
        DictionaryEnum.SurgicalClass,
        DictionaryEnum.CostCenters,
        DictionaryEnum.APRMDC,
        DictionaryEnum.APC,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);
          this.presentOnAdmission = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.DXPresentOnAdmission)
            .first() as DictLookupAndLookupResults;
          this.status = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.ICD9DischargeStatus)
            .first() as DictLookupAndLookupResults;
          this.anesthesiaTypes = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.AnesthesiaTypes)
            .first() as DictLookupAndLookupResults;
          this.anesthesiaRisks = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.AnesthesiaRisk)
            .first() as DictLookupAndLookupResults;
          this.surgicalClasses = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.SurgicalClass)
            .first() as DictLookupAndLookupResults;
          this.costCenters = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.CostCenters)
            .first() as DictLookupAndLookupResults;
          // APRMDC is cached for reference as old dictionary. (Refactor?)
          this.APRMDC = responseLookup.where((r) => r.DictNum === DictionaryEnum.APRMDC).first().Results;
          // APC is cached for multi dictionary reference. (Refactor?)
          this.APC = responseLookup.where((r) => r.DictNum === DictionaryEnum.APC).first().Results;
        })
      )
      .subscribe();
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
        Object.entries(documentData).forEach(([docOID, data]: [string, any]) => {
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
  /** Save Form */
  saveForm(saveAndClose?: boolean) {
    // setTimeout fixes race issue where clicking save with a field selected saves the form
    // before the field has time to update and validate, creating an incorrect validation check.
    this.saveAndClose = saveAndClose;
    this.saveOnly = saveAndClose ? 0 : 1;
    setTimeout(() => {
      this.closeEvent = 'Save';

      // Build the local discharge object.
      this.buildData();
      this.processSessionStorageData();
      this.documentListSave();
      // Clear invalid tabs and fields prior to save attempt
      this.invalidTabAndFields.clear();

      // Only save if valid
      if (this.theForm.valid && !this.isLoading) {
        // TODO: Check for duplicate Account Numbers?
        this.submittedInvalid = false;
        this.checkDRGValid(true);
      } else {
        this.processInvalidSave();
        this.documentGenerateSelected = null; // reset document generation selection to null
      }
    }, 10);
  }

  /** Process an invalid save. */
  processInvalidSave() {
    this.submittedInvalid = true;
    this.selectFirstInvalidTab();
  }

  /** finish the Save (after validating that Account Number is unique) */
  finishSave(saveAndClose: boolean) {
    this.subSink.sink = this.encounterService.setDischarge(this.theData, this.saveOnly).subscribe(
      (response) => {
        if (response === 1) {
          // audit logs
          this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
          this.AccessLogSaved = true;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.child?.theForm.markAsPristine();
          if (saveAndClose) {
            this.cleanupPage(this.theData.LockID);
            this.router.navigate([this.getReturnRoute()]);
          }
          /** Generate document button click execution block */
          if (this.documentGenerateSelected !== null) {
            //this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.qrEvent);
            this.AccessLogSaved = true;

            if (this.documentGenerateSelected === 'singleDocument') {
              this.generateDocumentsComponent.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.generateDocumentsComponent.loadGroupDocument();
            }
            this.documentGenerateSelected = null; // reset document generation selection to null
            return;
          }
          /** End */
          this.toastService.successToast();
        } else {
          this.toastService.ErrorToast();
        }
      },
      () => this.toastService.ErrorToast()
    );
  }

  /** Build Data
   * @return PatientData object
   */
  buildData(): void {
    // enable any fields that need to be saved.
    const dg = this.theForm.get('GeneralTab').get('Diagnoses').enabled;
    if (!dg) {
      this.theForm.get('GeneralTab').get('Diagnoses').enable();
    }
    const los = this.theForm.get('GeneralTab').get('LOS').enabled;
    if (!los) {
      this.theForm.get('GeneralTab').get('LOS').enable();
    }
    this.theForm.get('ChangesTab').get('PrincipalPayer').enable();
    const proc = this.theForm.get('ProceduresTab').get('Procedures');
    for (let i = 0; i < proc.value.length; i++) {
      proc
        .get(i + '')
        .get('SourceOfProcedure')
        .enable();
    }

    const theFormData = this.theForm.value;
    this.theData = { ...this.theData, ...theFormData.GeneralTab };
    this.theData = { ...this.theData, ...theFormData.ProceduresTab };
    this.theData = { ...this.theData, ...theFormData.ChangesTab };
    this.theData = { ...this.theData, ...theFormData.SeverityTab };

    // resetting the forms disabled values back to their original state.
    if (!dg) {
      this.theForm.get('GeneralTab').get('Diagnoses').disable();
    }
    if (!los) {
      this.theForm.get('GeneralTab').get('LOS').disable();
    }
    this.theForm.get('ChangesTab').get('PrincipalPayer').disable();
    for (let i = 0; i < proc.value.length; i++) {
      proc
        .get(i + '')
        .get('SourceOfProcedure')
        .disable();
    }

    // Clear empty fields
    this.cleanUpForm();
  }

  /**
   * Cleans up form cleans up empty fields / rows
   */
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Diagnoses);
    this.clearEmpty(this.theData.APC);
    this.clearEmpty(this.theData.Procedures);
    this.clearEmpty(this.theData.Consultants);
    this.clearEmpty(this.theData.CostCenters);
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.theData?.Procedures?.length; i++) {
      this.clearEmpty(this.theData.Procedures[i].CPTModifierDetails);
    }
  }

  /** resetFormArrays - Resets all arrays inside discharge event form when the page is refreshed. */
  resetFormArrays() {
    this.resettingForm = true;
    setTimeout(() => {
      const generalTab: UntypedFormGroup = this.theForm.get('GeneralTab') as UntypedFormGroup;
      const proceduresTab: UntypedFormGroup = this.theForm.get('ProceduresTab') as UntypedFormGroup;
      const changesTab: UntypedFormGroup = this.theForm.get('ChangesTab') as UntypedFormGroup;
      if (generalTab) {
        generalTab.setControl('Diagnoses', this.getFormArrayGroup('Diagnoses', _cloneDeep(this.formObject)));
        generalTab.setControl('APC', this.getFormArrayGroup('APC', _cloneDeep(this.formObject)));
      }
      if (proceduresTab) {
        proceduresTab.setControl('Procedures', _cloneDeep(this.proceduresFormArray));
        proceduresTab.setControl('Consultants', this.getFormArrayGroup('Consultants', _cloneDeep(this.formObject)));
      }
      if (changesTab) {
        changesTab.setControl('CostCenters', this.getFormArrayGroup('CostCenters', _cloneDeep(this.formObject)));
      }
      this.resettingForm = false;
    }, 10);
  }

  /** isTabValid - A helper routine to check the validity of the tab in question. Used by all tabs to determine if all fields on that tab are valid
   * @param tab - the tab name
   * @returns boolean
   */
  isTabValid(tab: string): boolean {
    if (!this.submittedInvalid) {
      return true;
    }
    return this.theForm.get(tab) ? this.theForm.get(tab).valid : true;
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return null;
  }

  /** selectFirstInvalidTab - A helper routine set the focus to the first tab that is invalid. */
  selectFirstInvalidTab() {
    const tabSet = this.formTabs.tabs;
    for (const tab of tabSet) {
      if (tab.active) {
        if (!this.isTabValid(tab.id)) {
          return false;
        }
      }
    }

    for (let i = 0; i < tabSet.length; i++) {
      if (!this.isTabValid(tabSet[i].id)) {
        this.selectTab(i);
        break;
      }
    }
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  unsubscribeHandler() {
    super.unsubscribeHandler();
  }

  /** getDefaultForm returns back the default form definition */
  getDefaultForm(): UntypedFormGroup {
    return this.fb.group({
      GeneralTab: this.fb.group({
        ..._cloneDeep(this.formObject).GeneralTab,
        Diagnoses: this.getFormArrayGroup('Diagnoses', _cloneDeep(this.formObject)),
        APC: this.getFormArrayGroup('APC', _cloneDeep(this.formObject), _cloneDeep(this.formObject).APCValidators),
      }),
      ProceduresTab: this.fb.group({
        ..._cloneDeep(this.formObject).ProceduresTab,
        Procedures: _cloneDeep(this.proceduresFormArray),
        Consultants: this.getFormArrayGroup(
          'Consultants',
          _cloneDeep(this.formObject),
          _cloneDeep(this.formObject).ConsultantsValidators
        ),
      }),
      ChangesTab: this.fb.group({
        ..._cloneDeep(this.formObject).ChangesTab,
        CostCenters: this.getFormArrayGroup('CostCenters', _cloneDeep(this.formObject)),
      }),
      SeverityTab: this.fb.group({
        ..._cloneDeep(this.formObject).SeverityTab,
      }),
      documentList: this.getFormArray('documentList',{...deepCloneObj(this.formObject?.documentList)})
    });
  }

  /** set up the validation subscription for DRG's async validator */
  setupDRGValidationSubscription() {
    if (this.DRGSubscription) {
      this.DRGSubscription.unsubscribe();
    }
    this.DRGSubscription = this.theForm
      .get('GeneralTab')
      .get('DRG')
      .valueChanges.subscribe((val) => {
        if (this.DRGCached !== val) {
          if (val === '') {
            this.DRGValid = false;
            this.theForm.get('DRG').setErrors(null);
            this.DRGCached = val;
          } else {
            this.DRGCached = val;
            this.checkDRGValid();
          }
        }
      });
  }

  /** set up the validation subscription for DRG's async validator */
  setupDRGEndDateValidationSubscription() {
    if (this.DRGEndDateSubscription) {
      this.DRGEndDateSubscription.unsubscribe();
    }
    this.DRGEndDateSubscription = this.theForm
      .get('GeneralTab')
      .get('EndDate')
      .valueChanges.subscribe((val) => {
        if (this.DRGEndDateCached !== val) {
          this.DRGEndDateCached = val;
          this.checkDRGValid();
        }
      });
  }

  /** DRGValidator checks for the DRGValidator boolean and returns it to the validation routines in Angular
   * @return AbstractControl (validator)
   */
  DRGValidator() {
    return (): { [key: string]: boolean } | null => {
      return !this.DRGValid ? { versionvalid: true } : null;
    };
  }

  /** check to see if the DRG is valid asynchronously
   * @param saving - Boolean, are we saving?
   */
  checkDRGValid(saving: boolean = false) {
    const contextDate = this.theForm.get('GeneralTab').get('EndDate').value
      ? this.theForm.get('GeneralTab').get('EndDate').value
      : moment().format('MM/DD/YYYY');
    this.subSink.sink = this.dictionaryService
      .isDictionaryVersionOK(this.theForm.get('GeneralTab').get('DRG').value.OID, contextDate)
      .subscribe((res) => {
        this.DRGValid = res === 1;
        this.theForm.get('GeneralTab').get('DRG').updateValueAndValidity();
        if (this.DRGValid && saving) {
          this.finishSave(this.saveAndClose);
        } else if (saving) {
          this.processInvalidSave();
        }
      });
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Discharge_Disch');
  }

  /** maintain button state for contacts grid */
  private viewMoreLessDiagnosesBtnClicked(buttonClicked: boolean): void {
    this.generalTabBtnClicked = buttonClicked;
  }

  /** variable for maintain button state for changes grid*/
  private viewMoreLessChangesBtnClicked(buttonClicked: boolean): void {
    this.changesTabBtnClicked = buttonClicked;
  }

  /** variable for maintain button state for procedures grid*/
  private viewMoreLessProceduresBtnClicked(buttonClicked: boolean): void {
    this.proceduresTabBtnClicked = buttonClicked;
  }

  /** take the twisty icon status from procedures grid expand/collapse status */
  private proceduresDependentGridClicked(twistyIconClicked: boolean): void {
    this.isProcedureDependentGridExpanded = twistyIconClicked;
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
      (this.sidebarEnabled && !this.theForm?.get('_Abstract')?.valid) ||
      (this.documentSidebarEnabled && !this.theForm?.get('documentList')?.valid)
    )
      return;
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
      this.documentSidebarEnabled = false;
      return;
    }
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
      this.sidebarEnabled = false;
    }
    this.sidebarCommentService.setDocumentDetails({
      documentList: this.theForm.get('documentList'),
    });
    this.sidebarCommentService.setDocumentSidebarStatus(true);
    this.documentSidebarEnabled = true;
  }

  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cdRef.markForCheck();
      this.cdRef.detectChanges();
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
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              documentLength: this.documentLength,
              functionCode: 'EE',
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  generateDocumentList() {
    this.subSink.sink = this.documentService?.documentGenerateList(this.valueData).subscribe((response) => {
      if (response) {
        this.theDocumentData = response?.Items;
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
}
