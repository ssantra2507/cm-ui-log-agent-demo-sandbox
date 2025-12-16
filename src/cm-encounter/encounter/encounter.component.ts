import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  ViewChild,
  effect,
  EffectRef,
} from '@angular/core';
import { Location } from '@angular/common';
import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import * as moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  DictLookupResults,
  DictTerm,
  IDNoCheckDuplicateEncounter,
  MidasFunctions,
  MultipleDictLookupResults,
  PatientPatientIDNumbers,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { filter, map, Observable, of, Subscription, tap } from 'rxjs';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { updateFormValidity, Utilities, deepCloneObj } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  Encounter,
  EncounterStorageEntity,
  EncounterTabs,
  GetEncounterTabReference,
  TabHeaders,
} from 'src/cm-model/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  RegistrationService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { EncounterModel } from '../classes/encounter-model';

/** Encounter Component used for the Encounter Page from the Encounter menu */
@Component({
  selector: 'cm-encounter-encounter',
  templateUrl: './encounter.component.html',
  styleUrls: ['./encounter.component.scss'],
})

/** Encounter Component used for the Encounter Entry from the Encounter menu */
export class EncounterComponent
  extends ModuleComponent<Encounter, EncounterStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, OnChanges
{
  public documentSidebarEnabled: boolean = false;
  public documentLength: number = 0;
  public documentList: UntypedFormGroup = this.fb.group({});
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public valueData: ReporTrackDocumentListQuery;
  functionCodeDocumentList: MidasFunctions;
  countEffect: EffectRef;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  private valueChangeSub?: Subscription;
  public saveClicked: boolean = false;
  private loadForm: boolean = false;
  /** Encounter Model */
  theModel: EncounterModel;
  /** Risk Event */
  encounter: Encounter;
  /** activeTabHeading is the heading value of the active tab in the RiskEvent tabset */
  activeTabHeading: string;
  /** Flag that indicates whether Encounter Comments are secure */
  secureComments = false;
  /** Flag that indicates if we can override the Secure Comments */
  secureOverride = false;
  /** presentOnAdmission dictionary array */
  presentOnAdmission: DictLookupAndLookupResults;
  /** providertypes dictionary array */
  providertypes: DictLookupAndLookupResults;
  /** APC dictionary array */
  APC: DictLookupResults;
  /** encounteridtypes dictionary array */
  encounteridtypes: DictLookupAndLookupResults;
  /** isInpatient */
  isInpatient: boolean = null;
  /** EncounterTypeDefaultOID - from Route if provided. */
  EncounterTypeDefaultOID: number = null;
  /** encounter Type Change Subscription for modal message box */
  encounterTypeChangeSubscription;
  /** encounter Type Change Subscription for form field being updated */
  encounterTypeSubscription;
  /** the typeahead is triggering a change event two times for some reason, so caching a temp copy of the encounter type */
  eTypeTemp: DictTerm = null;
  /** DRG Validator (async) tracker */
  DRGValid = true;
  /** DRG Subscription */
  DRGSubscription: Subscription;
  /** DRGCached is the cached value of the DRG - from the first time the DRG was checked. */
  DRGCached: DictTerm = null;
  /** AccountNumber Validator (async) tracker */
  AccountNumberValid = 'OK';
  /** AccountNumber Subscription */
  AccountNumberSubscription: Subscription;
  /** AccountNumberCached is the cached value of the DRG - from the first time the AccountNumber was checked. */
  AccountNumberCached: DictTerm = null;
  /** Account Number Type is the OID for the Account Number, required for validation and loaded during loading of the local dictionaries */
  AccountNumberType = 0;
  /** Account Number Message is the response message from the Account Number validator */
  AccountNumberMessage = '';
  /** canFinishSave is a tracks if we can save after each validator has run */
  canFinishSave = { AccountNumber: false, DRG: false, EncounterType: false, ProceduresCleared: false };

  /** length of providers grid */
  private providersTabBtnClicked = false;

  /** EncounterTypeCached is the original Encounter Type or the last type of Encounter. */
  EncounterTypeCached: DictTerm = null;
  /** general tab button toggle */
  public generalTabBtnClicked = false;
  /** diagnosis tab button toggle */
  public diagnosistabBtnClicked = false;
  /** procedure tab button toggle */
  public procedureTabBtnClicked = false;
  /** Procedures tab expand/collapse toggle */
  private isProceduresDependentGridExpanded = true;

  public cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  private hasOldComments: boolean = false;
  public lastCommentStatus: boolean = false;
  public sidebarEnabled: boolean = false;
  public saveOnly: number;
  public lastDocumentStatus: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  public storageKey: string;

  moduleInfo: ModuleInfo;
  public renderedUF: boolean = false;
  public hasMandatory: boolean;
  public isInvalidUF: boolean = false;
  public hasMandatoryUserFields: boolean;

  /** the form object of encounter component */
  formObject = {
    GeneralTab: {
      AccountNo: [
        '',
        [Validators.required, this.customValidators?.noInvalidCacheCharacters(), this.AccountNumberValidator()],
      ],
      Facility: ['', [Validators.required, this.customValidators?.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', [Validators.required, this.customValidators?.dictionaryRequiredValidator()]],
      StartDate: [
        '',
        [
          Validators.required,
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.noFutureDateValidator(),
        ],
      ],
      PrincipalPayer: this.emptyDictEntry,
      SecondaryPayer: this.emptyDictEntry,
      AdmittingStatus: this.emptyDictEntry,
      AdmittingService: this.emptyDictEntry,
      PrimaryCarePhysician: this.emptyDictEntry,
      StartTime: ['', this.customValidators?.validateTime()],
      EndTime: ['', this.customValidators?.validateTime()],
      DateTimeStart: '',
    },
    OtherTab: {
      Location: this.emptyDictEntry,
      PrincipalPayer: this.emptyDictEntry,
      SecondaryPayer: this.emptyDictEntry,
      Room: ['', this.customValidators?.noInvalidCacheCharacters()],
      AccommodationType: this.emptyDictEntry,
    },
    MedicalTab: {
      AdmittingSource: this.emptyDictEntry,
      ReferralSource: this.emptyDictEntry,
      MedicalGroup: this.emptyDictEntry,
      AdmittingSpecialty: this.emptyDictEntry,
    },
    CommentsTab: {
      EncounterComments: ['', this.customValidators?.noInvalidCacheCharacters()],
    },
    documentList: this.fb.array([]),
    HistoryTab: {},
    DiagnosesTab: {},
    ProceduresDRGsTab: {
      Charge: ['', this.customValidators?.currency(10)],
      DateOfFollowUp: '',
      DRG: [this.emptyDictEntry, this.DRGValidator()],
      EndDate: '',
      PrincipalPayer: this.emptyDictEntry,
      StateDRG: this.emptyDictEntry,
    },
    EncounterIDNumbers: {
      EncounterIDNumber: ['', this.customValidators?.noInvalidCacheCharacters()],
      EncounterIDType: [this.emptyDictEntry, [this.customValidators?.conditionallyRequired()]],
    },
    EncounterIDNumbersValidators: this.customValidators?.gridFieldConditionallyRequired('EncounterIDType', 'Type'),
    Providers: {
      Provider: [this.emptyDictEntry, this.customValidators?.conditionallyRequired()],
      ProviderType: [
        this.emptyDictEntry,
        [this.customValidators?.conditionallyRequired(), this.duplicateProviderType()],
      ],
    },
    ProvidersValidators: [
      this.customValidators?.gridFieldConditionallyRequired('ProviderType', 'Provider Type'),
      this.customValidators?.gridFieldConditionallyRequired('Provider'),
      this.providerTypeMultipleValidator(),
    ],
    Complaints: ['', this.customValidators?.noInvalidCacheCharacters()],
    DiagnosticOrders: { DiagnosticOrder: this.emptyDictEntry, DiagnosticOrderName: '' },
    DiagnosticOrdersValidators: this.customValidators?.noDuplicateValidator('DiagnosticOrder'),
    Diagnoses: {
      DateOfOnset: '',
      Dx: this.emptyDictEntry,
      DxPrincipal: '',
      PresentOnAdmission: this.emptyDictEntry,
      Status: this.emptyDictEntry,
    },
    APC: {
      APC: this.emptyDictEntry,
      APCMinimumUnadjCoinsurance: '',
      APCNationalUnadjCoinsurance: '',
      APCPaymentRate: '',
      APCRelativeWeight: '',
      APCStatusIndicator: '',
    },
    APCValidators: this.customValidators?.noDuplicateValidator('APC'), // Validator requires the dict key field. (Name of Dict object)
    Procedures: {
      AnesthesiaRisk: this.emptyDictEntry,
      AnesthesiaType: this.emptyDictEntry,
      Anesthesiologist: this.emptyDictEntry,
      DateOfProcedure: '',
      Procedure: [this.emptyDictEntry, [this.customValidators?.conditionallyRequired(['ProcedureProvider'])]],
      ProcedureProvider: this.emptyDictEntry,
      ProcPrincipal: '',
      SourceOfProcedure: '',
      SurgeryLink: this.emptyDictEntry,
      SurgicalClass: this.emptyDictEntry,
      CPTModifierDetails: this.fb.array([
        {
          CPTModifier: this.emptyDictEntry,
        },
      ]),
    },
    ProceduresValidators: this.customValidators?.gridFieldConditionallyRequired('Procedure', 'Procedure', [
      'ProcedureProvider',
    ]),
    CPTModifierDetails: {
      CPTModifier: this.emptyDictEntry,
    },

    Files: [{ File: { OID: 0, Code: '', Name: '' } }],
  };

  /** Procedures form array of discharge component */
  proceduresFormArray = this.fb.array(
    [
      this.fb.group({
        ...deepCloneObj(this.formObject?.Procedures),
        CPTModifierDetails: this.getFormArrayGroup('CPTModifierDetails', deepCloneObj(this.formObject)),
      }),
    ],
    this.formObject?.ProceduresValidators
  );

  /** Encounter Form */
  //theForm = this.getDefaultForm();

  /** ProviderTypeSettings holds the Allow Multiples setting for Provider Types that allow multiples */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ProviderTypeSettings: any = {};
  /** Encounter ID Validation Messages */
  encounterIdValidation: PatientPatientIDNumbers[] = [];

  idNoCheckDuplicate: IDNoCheckDuplicateEncounter = {};
  documentGenerateSelected: string = null;

  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the Toastr service
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the locking service
   * @param cd is the change detector reference
   * @param encounterService is the encounter service
   * @param riskEventService is the risk event service
   * @param coreService is the core service
   * @param accessLogService is the access log service
   * @param registrationService is the RegistrationService
   * @param helpService is the instance of Help Service
   * @param FieldRulesService is the instance of FieldRulesService
   * @param CommonPropertiesService is the instance of CommonPropertiesService
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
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
    private riskEventService: RiskEventService,
    protected coreService: CoreService,
    protected accessLogService: AccessLogService,
    public registrationService: RegistrationService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected rulesService: RulesService,
    private locationcur: Location,
    public commonPropertiesService: CommonPropertiesService,
    protected uiControlComponentService: UIControlComponentService,
    protected toastService: ToastNotificationService,
    private sidebarCommentService: SidebarCommentsService,
    private cdRef: ChangeDetectorRef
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
      accessLogService,
      fieldRulesService,
      null,
      rulesService,
      spinner,
      null,
      null,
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
    this.uiControlComponentService.GenericUF.next(true);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    if (this.valueChangeSub) {
      this.valueChangeSub.unsubscribe();
    }
    // prevent reloads when there's an active subscription.
    if (this.encounterTypeSubscription) {
      this.encounterTypeSubscription.unsubscribe();
    }
    // reset for when we are not unloading the form.
    this.encounter = null;
    this.theForm = this.getDefaultForm();
    this.isInpatient = null;
    this.submittedInvalid = false;
    this.theModel = new EncounterModel();
    this.loadLocalDictionaries();
    this.initializePageTracking({
      FunctionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: this.route?.snapshot?.paramMap?.get('EncounterOID'),
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    });

    if (this.encounterOID === 0) {
      setTimeout(() => {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
        this.theForm.markAsPristine();
        this.cd.detectChanges();
      }, 0);
    }
    // Get event information
    // Patient should be gathered by intializePageTracking.
    if (!this.patient && this.patientOID !== 0) {
      // Make sure patient setting is valid by clearing existing patient.
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.encounter) {
      this.getEncounterFromDB();
    }
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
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
      FocusOID: null,
    };
    this.countOfList(this.valueData);
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;
    window.addEventListener('storage', this.storageListener);
    this.cd.markForCheck();
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }
  ngOnChanges(changes: SimpleChanges) {
    if (changes && !this.submittedInvalid) {
      this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
        this.setupAppVarsWithPromise(this.encounter, this.theForm).subscribe();
      });
    }
  }

  afterUserFieldsLoaded(fromStorage?: boolean): void {
    if (!fromStorage && this.encounterOID !== 0) {
      if (this.hasMandatory || this.hasMandatoryUserFields) {
        this.rulesService.setValidationDisplayStatus(true);
        this.rulesService.setclikedsaveformStatus(true);
      }
    }
  }

  ngAfterViewInit() {
    this.uiControlComponentService?.UIControlValueChanges?.subscribe((data: [string, unknown]) => {
      if (data[0] === 'Complaints') {
        if (!this.isInpatient) {
          this.theForm.get('DiagnosesTab').patchValue({
            ...this.theForm.get('DiagnosesTab').value,
            Complaints: data[1],
          });
        }
        this.theForm.markAsDirty();
        this.cd.markForCheck();
      }
    });
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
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

  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService?.getSecureComment('ENCOUNTER.ENCOUNTERCOMMENTS').subscribe(
      (response) => {
        this.secureComments = response.Secured;
      },
      (err) => console.log(err)
    );
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  getPatientFromDB() {
    return this.patientService?.getPatDemo(Number(this.patientOID), Number(this.encounterOID))?.subscribe(
      (response) => {
        this.patient = response;
        this.patientService?.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encEndDate = '';
        let encType = '';
        if (this.patient?.Info) {
          if (this.patient?.Info?.Name) {
            desc += this.patient?.Info?.Name.replace(',', ', ');
          }
          encStartDate = this.patient?.Info?.EncStartDate ? this.patient?.Info?.EncStartDate : '';
          encEndDate = this.patient?.Info?.EncEndDate ? this.patient?.Info?.EncEndDate : '';
          encType = this.patient?.Info?.EncType ? this.patient?.Info?.EncType : '';
          this.theForm?.get('ProceduresDRGsTab')?.get('EndDate')?.setValue(encEndDate);
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get Encounter from Database */
  getEncounterFromDB() {
    this.subSink.sink = this.encounterService
      ?.getEncounter(this.encounterOID, this.patientOID, this.functionCode)
      ?.subscribe(
        (response) => {
          this.encounter = response?.Data || null;
          this.theData = this.encounter;
          this.extScreenData = response?.ExtScreenData;
          this.encounter.ExtScreen = response?.ExtScreenData;
          if (this.theData?.EncounterComments) {
            this.hasOldComments = true;
          }
          this.assignFields(false);
          const checkEncounterOID =
            this.encounterOID === 0 ? this.EncounterTypeDefaultOID : this.encounter?.EncounterTypeCurrent?.OID;

          if (checkEncounterOID) {
            this.getEncounterTypeType(checkEncounterOID);
          }
          this.theForm?.markAsPristine();
          this.theForm?.markAsUntouched();
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.saveClicked = false;
          this.loadForm = false;
          setTimeout(() => {
            this.valueChangeSub?.unsubscribe();
            this.valueChangeSub = this.theForm?.valueChanges.subscribe(() => {
              if (this.theForm?.dirty) {
                this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
              } else {
                this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              }
            });
          }, 10);
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    this.isLoading = true;

    let componentKey = parameters.FunctionCode + '|' + parameters.PatientOID + '|' + parameters.EncounterOID;
    if (parameters.EncounterTypeDefaultOID) {
      componentKey += '|' + parameters.EncounterTypeDefaultOID;
    }

    const route = '/encounter/encounter/' + componentKey?.split('|').join('/');
    const pillParams = { Name: 'Encounter - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.patient = storedData.patient;
        this.encounter = storedData.theData;
        this.theData = storedData.theData;
        this.patientService.setPatient(this.patient);
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.isInpatient = storedData.isInpatient;
        this.EncounterTypeCached = storedData.EncounterTypeCached;
        this.EncounterTypeDefaultOID = storedData.EncounterTypeDefaultOID;
        this.extScreenData = storedData.extScreenData;
        this.AccountNumberValid = storedData.AccountNumberValid;
        this.AccountNumberCached = storedData.AccountNumberCached;
        this.generalTabBtnClicked = storedData.generalTabBtnClicked;
        this.diagnosistabBtnClicked = storedData.diagnosistabBtnClicked;
        this.procedureTabBtnClicked = storedData.procedureTabBtnClicked;
        this.AccountNumberType = storedData.AccountNumberType;
        this.AccountNumberMessage = storedData.AccountNumberMessage;
        this.DRGValid = storedData.DRGValid;
        this.DRGCached = storedData.DRGCached;
        this.AccessLogID = storedData.accessLogID;
        this.providersTabBtnClicked = storedData.providersTabBtnClicked;
        this.isProceduresDependentGridExpanded = storedData.isProceduresDependentGridExpanded;
        this.submittedInvalid = storedData.submittedInvalid;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.sidebarEnabled = storedData?.commentSidebarState ?? false;
        this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar;
        let desc = '';
        if (this.patient?.Info?.Name) {
          desc += this.patient?.Info?.Name?.replace(',', ', ');
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          if (!this.encounter) return;

          this.assignFields(fromStorage);
          setTimeout(() => {
            this.sidebarCommentService.setCommentSidebarStatus(this.sidebarEnabled);
          }, 100);
        }, 10);
        if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
        }
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID);
      this.patientOID = parameters.PatientOID;
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID,
    });
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.encounter, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField(fromStorage?: boolean): void {
    this.setInquiryMode(this.encounter, 'EI', 'EE', this.theForm, 'Encounter - Read-Only');

    this.theModel.setEncounter(this.encounter);
    this.resetFormArrays();

    // make enough placeholders for the Files!
    const files = this.theForm?.get('Files') as UntypedFormArray;
    if (this.encounter?.Files) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.encounter?.Files?.length; i++) {
        files.push(
          this.fb.control({
            File: this.emptyDictEntry,
          })
        );
      }
    }

    // make enough placeholders for the Diagnoses!
    const diag = this.theForm?.get('DiagnosesTab')?.get('Diagnoses') as UntypedFormArray;
    if (this.encounter.Diagnoses) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.encounter?.Diagnoses?.length; i++) {
        diag.push(
          this.fb.group({
            DateOfOnset: '',
            Dx: this.emptyDictEntry,
            DxPrincipal: '',
            PresentOnAdmission: this.emptyDictEntry,
            Status: this.emptyDictEntry,
          })
        );
      }
    }

    // make enough placeholders for the APC!
    const apc = this.theForm?.get('ProceduresDRGsTab')?.get('APC') as UntypedFormArray;
    if (this.encounter?.APC) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.encounter?.APC?.length; i++) {
        apc.push(
          this.fb.group({
            APC: this.emptyDictEntry,
            APCMinimumUnadjCoinsurance: '',
            APCNationalUnadjCoinsurance: '',
            APCPaymentRate: '',
            APCRelativeWeight: '',
            APCStatusIndicator: '',
          })
        );
      }
    }

    // make enough placeholders for the Procedures!
    // TODO: make sure whether or not we need to do this for the child CPTModifierDetails as well!
    const procs = this.theForm?.get('ProceduresDRGsTab')?.get('Procedures') as UntypedFormArray;
    if (this.encounter?.Procedures) {
      for (let i = 0; i < this.encounter?.Procedures?.length; i++) {
        procs.push(
          this.fb.group({
            AnesthesiaRisk: this.emptyDictEntry,
            AnesthesiaType: this.emptyDictEntry,
            Anesthesiologist: this.emptyDictEntry,
            DateOfProcedure: '',
            Procedure: [this.emptyDictEntry, this.customValidators?.conditionallyRequired(['ProcedureProvider'])],
            ProcedureProvider: this.emptyDictEntry,
            ProcPrincipal: '',
            SourceOfProcedure: '',
            SurgeryLink: this.emptyDictEntry,
            SurgicalClass: this.emptyDictEntry,
            CPTModifierDetails: this.fb.array([
              {
                CPTModifier: this.emptyDictEntry,
              },
            ]),
          })
        );

        if (this.encounter?.Procedures[i]?.CPTModifierDetails) {
          const facptmd: UntypedFormArray = procs?.controls[i]?.get('CPTModifierDetails') as UntypedFormArray;
          for (let j = 1; j < this.encounter?.Procedures[i]?.CPTModifierDetails?.length; j++) {
            facptmd.push(this.fb.group({ CPTModifier: this.emptyDictEntry }));
          }
        }
      }
    }

    // make enough placeholders for the EncounterIDNumbers!
    const eid = this.theForm?.get('GeneralTab')?.get('EncounterIDNumbers') as UntypedFormArray;
    if (this.encounter.EncounterIDNumbers) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.encounter.EncounterIDNumbers.length; i++) {
        eid.push(
          this.fb.group({
            EncounterIDNumber: ['', [this.customValidators?.noInvalidCacheCharacters()]],
            EncounterIDType: [this.emptyDictEntry, [this.customValidators?.conditionallyRequired()]],
          })
        );
      }
    }

    // make enough placeholders for the Providers!
    const provs = this.theForm?.get('GeneralTab')?.get('Providers') as UntypedFormArray;
    if (this.encounter?.Providers) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.encounter?.Providers?.length; i++) {
        provs.push(
          this.fb.group({
            Provider: [this.emptyDictEntry, this.customValidators?.conditionallyRequired()],
            ProviderType: [
              this.emptyDictEntry,
              [this.customValidators?.conditionallyRequired(), this.duplicateProviderType()],
            ],
          })
        );
      }
    }
    Utilities.appVarUpdateDateTimeCombo(
      this.theForm?.get('GeneralTab')?.get('StartDate'),
      this.theForm?.get('GeneralTab')?.get('StartTime'),
      this.theForm?.get('GeneralTab')?.get('DateTimeStart')
    );
    this.theForm?.get('GeneralTab')?.patchValue(this.encounter);
    this.theForm?.get('OtherTab')?.patchValue(this.encounter);
    this.theForm?.get('MedicalTab')?.patchValue(this.encounter);
    this.theForm?.get('HistoryTab')?.patchValue(this.encounter);
    this.theForm?.get('DiagnosesTab')?.patchValue(this.encounter);
    this.theForm?.get('CommentsTab')?.patchValue(this.encounter);
    this.theForm?.get('ProceduresDRGsTab')?.patchValue(this.encounter);
    this.theForm?.patchValue(this.encounter);
    if (this.encounter && this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent').value?.Name) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }

    // Disable Facility and Account Number if the Encounter already exists
    if (this.encounterOID !== 0) {
      this.theForm?.get('GeneralTab')?.get('Facility').disable();
    }

    // TODO: handle any checkbox logic

    this.setFormStatus();

    // TODO: code to ensure that the encounter identifiers are not duplicated and that any async validators run

    // disable principal and secondary payer per user story requirements
    this.theForm?.get('OtherTab')?.get('PrincipalPayer').disable();
    this.theForm?.get('OtherTab')?.get('SecondaryPayer').disable();
    this.theForm?.get('GeneralTab')?.get('PrincipalPayer').disable();
    this.theForm?.get('GeneralTab')?.get('SecondaryPayer').disable();

    this.initializeEncounterTypeSubscription();
    this.setupDRGValidationSubscription();
    if (this.encounterOID === 0) {
      this.validateEncounterAccountNumber(this.theForm?.get('GeneralTab')?.get('AccountNo').value);
    }
    this.isLoading = false;

    if (!fromStorage && this.encounterOID !== 0) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.encounter);
    }

    this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.updateValueAndValidity();
  }

  /** StoreData - Build data object to store in session when leaving page, and store it in session */
  getDataToStore() {
    this.encounter = this.buildData();
    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child?.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      theData: this.encounter,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      isInpatient: this.isInpatient,
      EncounterTypeDefaultOID: this.EncounterTypeDefaultOID,
      EncounterTypeCached: this.EncounterTypeCached,
      extScreenData: this.extScreenData,
      AccountNumberValid: this.AccountNumberValid,
      AccountNumberCached: this.AccountNumberCached,
      AccountNumberType: this.AccountNumberType,
      AccountNumberMessage: this.AccountNumberMessage,
      DRGValid: this.DRGValid,
      DRGCached: this.DRGCached,
      accessLogID: this.AccessLogID,
      isDirty: this.theForm.dirty,
      providersTabBtnClicked: this.providersTabBtnClicked,
      generalTabBtnClicked: this.generalTabBtnClicked,
      diagnosistabBtnClicked: this.diagnosistabBtnClicked,
      procedureTabBtnClicked: this.procedureTabBtnClicked,
      isProceduresDependentGridExpanded: this.isProceduresDependentGridExpanded,
      submittedInvalid: this.submittedInvalid,
      invalidTabAndFields: this.invalidTabAndFields,
      commentSidebarState: this.lastCommentStatus,
      documentSidebarState: this.lastDocumentStatus,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
    };
  }

  /** gets all local dictionaries needed for this form. TODO Refactor into a single REST call. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      ?.getDictionaries([DictionaryEnum.DXPresentOnAdmission, DictionaryEnum.ProviderType, DictionaryEnum.APC])
      ?.pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);

          this.presentOnAdmission = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.DXPresentOnAdmission)
            .first() as DictLookupAndLookupResults;
          this.providertypes = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.ProviderType)
            .first() as DictLookupAndLookupResults;
          // APC is cached for multi dictionary reference. (Refactor?)
          this.APC = responseLookup.where((r) => r.DictNum === DictionaryEnum.APC).first().Results;

          this.setProviderTypeSettings();
        })
      )
      ?.subscribe();

    this.subSink.sink = this.dictionaryService
      ?.getDictionary(DictionaryEnum.IDType, { Filter: 'EncEntryEncIDType' }, false)
      ?.subscribe((idTyperesponse) => {
        idTyperesponse.Results.Dict = from(idTyperesponse.Results.Dict)
          .where((r: { Description: string }) => r.Description !== 'Account No')
          .toArray();
        let encounterIDTypes: DictLookupAndLookupResults = {
          DictNum: DictionaryEnum.IDType,
          DictFilter: { Filter: 'EncEntryEncIDType' },
          Results: idTyperesponse,
        };
        this.encounteridtypes = encounterIDTypes;
      });

    this.subSink.sink = this.encounterService?.encounterAcctNumGetOID()?.subscribe((accountNumberRes) => {
      if (accountNumberRes) {
        this.AccountNumberType = accountNumberRes;
      }
    });
  }
  // Updating tabReference to check if the tab should have 'Other' or 'Diagnoses' based on the encounter type.
  protected getTabReferences(): { ByField; ByTab? } {
    let tabsRef = GetEncounterTabReference().ByField;
    if (!this.isInpatient) {
      tabsRef = {
        ...tabsRef,
        Complaints: EncounterTabs.Diagnoses,
      };
    }
    return { ByField: tabsRef };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildData();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
    if (this.hasMandatory || this.hasMandatoryUserFields) {
      this.rulesService.setValidationDisplayStatus(true);
      this.rulesService.setclikedsaveformStatus(true);
    }
  }

  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      // Get current user field data from child component
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(currentUserFieldData, this.theForm);
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  /** Navigate to user fields tab when mandatory fields are detected */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => tab.heading === TabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(EncounterTabs.UserFields.toString(), new Set(['UserFields']));
        // Force user fields to load when navigating to the tab
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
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
  // saveOnly - 1
  // save&close - 0

  /** Save Form */
  async saveForm(saveAndClose: boolean = false, buttonName?: string) {
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (this.theForm.valid && (this.hasMandatory || this.hasMandatoryUserFields) && !this.renderedUF) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.navigateToUserFieldsTab();
      return;
    }
    this.isInvalidUF = false;
    this.closeEvent = 'Save';
    if (buttonName === 'SaveAndClose') {
      this.saveWarningRef = null;
    }
    this.saveOnly =
      saveAndClose || this?.saveWarningRef?.content?.value === 'Save' || this.documentGenerateSelected ? 1 : 0;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    // Build the local encounter object.
    this.buildData();
    this.processSessionStorageData();
    this.documentListSave();
    // Clear invalid tabs and fields prior to save attempt
    this.invalidTabAndFields.clear();

    // Clear ID validation
    this.encounterIdValidation = [];

    // Terrible hack needed.
    // Must recurse through all entries in form to individually update validity before saving to make sure the form is not valid if any control needs validity updated.
    updateFormValidity(this.theForm);

    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    // Process setValue rules before validation - works even if user fields tab not visited
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.theForm);
    }
    this.subSink.sink = this.registrationService
      .getIdValidation(this.theForm.get('GeneralTab').get('EncounterIDNumbers').value)
      .subscribe((res) => {
        this.encounterIdValidation = res;

        // Only save if valid
        if (
          this.theForm.valid &&
          (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
          !this.invalidIDs(res) &&
          !this.isLoading
        ) {
          this.submittedInvalid = false;
          this.subSink.sink = this.checkDRGValid(true)?.subscribe(() => {
            this.validateAccountNumber();
            this.checkProcedures();
            if (this.canFinishSave.DRG || this.canFinishSave.AccountNumber || this.canFinishSave.ProceduresCleared) {
              this.finishSave();
            }
          });
        } else {
          if (this.theForm?.get('CommentsTab')?.get('EncounterComments')?.invalid) {
            this.addInvalidTab('Comments');
          }
          this.processInvalidSave(EncounterTabs);
          this.documentGenerateSelected = null; // reset document generation selection to null
        }
      });
  }

  /** finish the Save (after validating that Account Number is unique) */
  finishSave() {
    if (!this.canFinishSave.AccountNumber || !this.canFinishSave.DRG || !this.canFinishSave.ProceduresCleared) {
      return false;
    } // not all validators are returned

    // required for all fields that have Secure Comments.
    this.encounter.EncounterComments = this.prepCommentForSave(this.encounter.EncounterComments);

    // Here we substitute the old User Fields for the updated object.
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.encounter.ExtScreen = this.extScreenData;
      this.coreService.cleanupSecureCommentsFrom(this.encounter.ExtScreen);
    }
    if (this.encounterOID !== 0) {
      this.encounter.OID = this.encounterOID;
    }
    // this.coreService.saveExtendedScreen(this.extScreenData).subscribe((r) => {
    this.subSink.sink = this.encounterService.setEncounter(this.encounter, this.saveOnly).subscribe(
      (response) => {
        if (response !== -1) {
          // audit logs
          if (this.encounter?.OID === 0) {
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.encounter);
            this.AccessLogSaved = true;
          } else {
            this.accessLogApi(AccessLogAction.Modify);
            this.AccessLogSaved = true;
          }
          this.encounterOID = response;
          if (!this.saveOnly) {
            this.cleanupPage(this.encounter.LockID);
            this.router.navigate([this.getReturnRoute()]);
          } else {
            this.loadTheData();
            this.rewriteURL();
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
            this.theForm?.markAsUntouched();
            this.child?.theForm?.markAsPristine();
            this.saveClicked = false;
          }
          if (this.documentGenerateSelected === null) {
            this.toastService.successToast();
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
        } else {
          this.toastService.ErrorToast();
        }
      },
      () => this.toastService.ErrorToast()
    );
  }

  isFormDirty() {
    let isDirty = this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty');
    if (isDirty && this.saveClicked && !this.loadForm) {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      this.theForm?.markAsPristine();
      this.valueChangeSub?.unsubscribe();
    }
    const formIsDirty = this.theForm?.dirty;
    if (!formIsDirty) {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    }
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.encounterOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.locationcur.go(newUrl);
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  /** Build Data
   * @return PatientData object
   */
  buildData(): Encounter {
    if (!this.isInquiryMode) {
      this.theForm?.get('GeneralTab')?.get('PrincipalPayer').enable();
      this.theForm?.get('GeneralTab')?.get('SecondaryPayer').enable();
      this.theForm?.get('OtherTab')?.get('PrincipalPayer').enable();
      this.theForm?.get('OtherTab')?.get('SecondaryPayer').enable();

      const theFormData = this.theForm?.value;
      this.encounter = { ...this.encounter, ...theFormData.GeneralTab };
      // this.encounter = { ...this.encounter, ...theFormData.HistoryTab }; - read only.
      this.encounter = { ...this.encounter, ...theFormData.CommentsTab };
      this.encounter = { ...this.encounter, ...theFormData.OtherTab };
      this.encounter = { ...this.encounter, ...theFormData.MedicalTab };
      this.encounter = { ...this.encounter, ...theFormData.DiagnosesTab };
      this.encounter = { ...this.encounter, ...theFormData.ProceduresDRGsTab };

      if (this.isInpatient) {
        this.encounter.Complaints = theFormData?.OtherTab?.Complaints;
      } else {
        this.encounter.Complaints = theFormData?.DiagnosesTab?.Complaints;
      }

      this.encounter.EndTime = theFormData?.GeneralTab?.EndTime;
      Utilities.appVarUpdateDateTimeCombo(
        this.theForm?.get('GeneralTab')?.get('StartDate'),
        this.theForm?.get('GeneralTab')?.get('StartTime'),
        this.theForm?.get('GeneralTab')?.get('DateTimeStart')
      );

      this.encounter.Files = this.theForm?.get('Files').value; // manually patch Files as they were not getting updated.

      this.theForm?.get('GeneralTab')?.get('PrincipalPayer').disable();
      this.theForm?.get('GeneralTab')?.get('SecondaryPayer').disable();
      this.theForm?.get('OtherTab')?.get('PrincipalPayer').disable();
      this.theForm?.get('OtherTab')?.get('SecondaryPayer').disable();

      // Clear empty fields
      this.cleanUpForm();
    }

    return this.encounter;
  }

  /**
   * Cleans up form cleans up empty fields / rows
   */
  protected cleanUpForm(): void {
    this.clearEmpty(this.encounter?.Complaints);
    this.clearEmpty(this.encounter?.Diagnoses);
    this.clearEmpty(this.encounter?.DiagnosticOrders);
    this.clearEmpty(this.encounter?.Procedures);
    this.clearEmpty(this.encounter?.APC);
    this.clearEmpty(this.encounter?.EncounterIDNumbers);
    this.clearEmpty(this.encounter?.Providers);
    this.clearEmpty(this.encounter?.Files);

    if (this.encounter?.Procedures) {
      // eslint-disable-next-line no-unsafe-optional-chaining
      for (const procedure of this.encounter?.Procedures) {
        this.clearEmpty(procedure?.CPTModifierDetails);
      }
    }
  }

  /** Handle click on paperclip-button (Attach File) */
  AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Encounter', this.modalService);
  }

  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** resetFormArrays - Resets all arrays inside encounter form when the page is refreshed. */
  resetFormArrays() {
    const generalTab: UntypedFormGroup = this.theForm?.get('GeneralTab') as UntypedFormGroup;
    const otherTab: UntypedFormGroup = this.theForm?.get('OtherTab') as UntypedFormGroup;
    const diagnosisTab: UntypedFormGroup = this.theForm?.get('DiagnosesTab') as UntypedFormGroup;
    const proceduresDRGsTab: UntypedFormGroup = this.theForm?.get('ProceduresDRGsTab') as UntypedFormGroup;
    generalTab?.setControl(
      'EncounterIDNumbers',
      this.getFormArrayGroup(
        'EncounterIDNumbers',
        deepCloneObj(this.formObject),
        this.formObject?.EncounterIDNumbersValidators
      )
    );
    if (generalTab) {
      generalTab.setControl(
        'Providers',
        this.getFormArrayGroup('Providers', deepCloneObj(this.formObject), this.formObject?.ProvidersValidators)
      );
    }
    if (otherTab) {
      otherTab?.setControl('Complaints', this.getFormArray('Complaints', deepCloneObj(this.formObject)));
    }
    if (diagnosisTab) {
      diagnosisTab?.setControl('Diagnoses', this.getFormArrayGroup('Diagnoses', deepCloneObj(this.formObject)));
      diagnosisTab?.setControl('Complaints', this.getFormArray('Complaints', deepCloneObj(this.formObject)));
      diagnosisTab?.setControl(
        'DiagnosticOrders',
        this.getFormArrayGroup(
          'DiagnosticOrders',
          deepCloneObj(this.formObject),
          deepCloneObj(this.formObject?.DiagnosticOrdersValidators)
        )
      );
    }
    if (proceduresDRGsTab) {
      proceduresDRGsTab.setControl(
        'APC',
        this.getFormArrayGroup('APC', deepCloneObj(this.formObject), deepCloneObj(this.formObject?.APCValidators))
      );
      proceduresDRGsTab.setControl('Procedures', deepCloneObj(this.proceduresFormArray));
    }
    if (this.theForm) {
      this.theForm?.setControl('Files', this.getFormArray('Files', deepCloneObj(this.formObject)));
    }
  }

  /** getEncounterTypeType runs when the form first loads and when the Encounter Type is updated. */
  getEncounterTypeType(checkEncounterOID: number, isChanging: boolean = false, val: DictTerm = null) {
    this.subSink.sink = this.encounterService
      ?.isEncounterTypeInpatient(checkEncounterOID)
      ?.subscribe((encTypeResponse) => {
        if (isChanging) {
          if (this.EncounterTypeCached === null) {
            this.isInpatient = encTypeResponse;
            this.EncounterTypeCached = val;
            this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.updateValueAndValidity();
          } else if (this.isInpatient !== encTypeResponse) {
            this.updateFormValidity(this.theForm);
            if (!this.theForm.valid) {
              this.encounterTypeChangeSubscription = this.openMessage(
                'Unable to change Encounter Type',
                'All errors must be cleared before changing the Encounter Type.',
                MessageIcon.warning,
                [{ text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close }]
              )?.subscribe(() => {
                if (this.encounterTypeChangeSubscription) {
                  this.encounterTypeChangeSubscription.unsubscribe();
                }
              });

              this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.setValue(this.EncounterTypeCached);
              this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.updateValueAndValidity();
              this.processInvalidSave(EncounterTabs, false);
              return false;
            }

            this.encounterTypeChangeSubscription = this.openMessage(
              'Confirm Encounter Type Change',
              'Changing the Encounter Type will update the fields available on the form.',
              MessageIcon.warning,
              [
                {
                  text: 'Cancel',
                  value: 'Cancel',
                  buttonType: MessageButtonType.secondary,
                  action: MessageAction.close,
                },
                {
                  text: 'Continue',
                  value: 'change',
                  buttonType: MessageButtonType.primary,
                  action: MessageAction.save,
                },
              ]
            )?.subscribe(() => {
              if (this.encounterTypeChangeSubscription) {
                this.encounterTypeChangeSubscription?.unsubscribe();
              }
              if (this.messageRef.content.value === 'change') {
                this.isInpatient = encTypeResponse;
                this.EncounterTypeCached = val;
              } else {
                this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.setValue(this.EncounterTypeCached);
                this.theForm?.get('GeneralTab')?.get('EncounterTypeCurrent')?.updateValueAndValidity();
              }
              this.getOutPatientPrimaryCarePhysician();
            });
          }
        } else {
          this.isInpatient = encTypeResponse;
          if (!this.isEmpty(this.encounter?.EncounterTypeCurrent)) {
            this.EncounterTypeCached = this.encounter?.EncounterTypeCurrent;
          }
        }
        this.getOutPatientPrimaryCarePhysician();
      });
  }
  /**
   * Gets Primary Care Physician from registration data in case found missing for current outpatient encounter.
   */
  getOutPatientPrimaryCarePhysician() {
    if (
      this.isInpatient === false &&
      this.theForm !== undefined &&
      this.theForm?.get('GeneralTab') !== undefined &&
      this.theForm?.get('GeneralTab') !== null &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician') !== undefined &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician') !== null &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician').value !== undefined &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician').value !== null &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician').value.OID !== undefined &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician').value.OID !== null &&
      this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician').value.OID === 0 &&
      this.encounter !== undefined &&
      this.encounter !== null &&
      (this.encounter?.PrimaryCarePhysician === undefined ||
        this.encounter?.PrimaryCarePhysician === null ||
        (this.encounter?.PrimaryCarePhysician !== undefined &&
          this.encounter?.PrimaryCarePhysician !== null &&
          this.encounter?.PrimaryCarePhysician.OID !== undefined &&
          this.encounter?.PrimaryCarePhysician.OID !== null &&
          this.encounter?.PrimaryCarePhysician.OID === 0))
    ) {
      this.subSink.sink = this.registrationService
        ?.getPatientRegistration(+this.patientOID, this.functionCode)
        ?.subscribe(
          (patientResponse) => {
            if (patientResponse?.Data) {
              if (patientResponse?.Data?.LockID) {
                this.lockingService?.removeLock(patientResponse?.Data?.LockID);
              }

              for (let i = 0; i < patientResponse?.Data?.Physicians?.length; i++) {
                if (patientResponse?.Data.Physicians[i]?.PrimaryPhysicianFlag) {
                  this.theForm
                    ?.get('GeneralTab')
                    ?.get('PrimaryCarePhysician')
                    ?.setValue(patientResponse?.Data?.Physicians[i]?.Physicians);
                  this.theForm?.get('GeneralTab')?.get('PrimaryCarePhysician')?.updateValueAndValidity();
                  break;
                }
              }
            }
          },

          (err) => this.handleCriticalError('load', err)
        );
    }
  }

  /** initializeEncounterTypeSubscription sets up the subscription for the Encounter Type changs.  Must be after initialization. */
  initializeEncounterTypeSubscription() {
    if (!this.encounterTypeSubscription) {
      this.encounterTypeSubscription = this.theForm
        ?.get('GeneralTab')
        ?.get('EncounterTypeCurrent')
        ?.valueChanges?.subscribe((val) => {
          if (this.eTypeTemp && val) {
            if (this.eTypeTemp?.OID.toString() !== val?.OID?.toString()) {
              this.eTypeTemp = val;
              if (val?.OID) {
                this.getEncounterTypeType(val?.OID?.toString(), true, val);
              }
            }
          } else {
            this.eTypeTemp = val;
            if (val) {
              if (val?.OID) {
                this.getEncounterTypeType(val?.OID, true, val);
              }
            }
          }
        });
    }
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  unsubscribeHandler() {
    super.unsubscribeHandler();
    if (this.encounterTypeChangeSubscription) {
      this.encounterTypeChangeSubscription.unsubscribe();
    }
    if (this.encounterTypeSubscription) {
      this.encounterTypeSubscription.unsubscribe();
    }
    if (this.DRGSubscription) {
      this.DRGSubscription.unsubscribe();
    }
    if (this.AccountNumberSubscription) {
      this.AccountNumberSubscription.unsubscribe();
    }
    if (this.valueChangeSub) {
      this.valueChangeSub.unsubscribe();
    }
  }

  /** getDefaultForm returns back the default form definition */
  protected getDefaultForm(): UntypedFormGroup {
    const theForm = this.fb?.group({
      GeneralTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.GeneralTab),
        EncounterIDNumbers: this.getFormArrayGroup(
          'EncounterIDNumbers',
          deepCloneObj(this.formObject),
          this.formObject?.EncounterIDNumbersValidators
        ),
        Providers: this.getFormArrayGroup(
          'Providers',
          deepCloneObj(this.formObject),
          this.formObject?.ProvidersValidators
        ),
      }),

      OtherTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.OtherTab),
        Complaints: this.getFormArray('Complaints', deepCloneObj(this.formObject)),
      }),
      MedicalTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.MedicalTab),
      }),
      CommentsTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.CommentsTab),
      }),
      HistoryTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.HistoryTab),
      }),
      DiagnosesTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.DiagnosesTab),
        Complaints: this.getFormArray('Complaints', deepCloneObj(this.formObject)),
        DiagnosticOrders: this.getFormArrayGroup(
          'DiagnosticOrders',
          deepCloneObj(this.formObject),
          deepCloneObj(this.formObject?.DiagnosticOrdersValidators)
        ),
        Diagnoses: this.getFormArrayGroup('Diagnoses', deepCloneObj(this.formObject)),
      }),
      ProceduresDRGsTab: this.fb?.group({
        ...deepCloneObj(this.formObject?.ProceduresDRGsTab),
        APC: this.getFormArrayGroup('APC', deepCloneObj(this.formObject), deepCloneObj(this.formObject?.APCValidators)),
        Procedures: this.getFormArrayGroup(
          'Procedures',
          deepCloneObj(this.formObject),
          deepCloneObj(this.formObject?.ProceduresValidators)
        ),
      }),
      Files: this.getFormArray('Files', deepCloneObj(this.formObject)),
      documentList: this.getFormArray('documentList', { ...deepCloneObj(this.formObject?.documentList) }),
    });
    // there's a special validator on the Procedures / DRGs tab that has to reference the General Tab; adding this manually.
    theForm
      ?.get('ProceduresDRGsTab')
      ?.get('DateOfFollowUp')
      ?.setValidators([
        this.customValidators?.dateSyntaxValidator(),
        this.customValidators?.notBeforeOtherDateValidatorFC(
          theForm?.get('GeneralTab')?.get('StartDate') as UntypedFormControl,
          'Start Date'
        ),
      ]);

    // there's a special validator on the General tab that has to reference the Procedures Tab; adding this manually.
    theForm
      ?.get('GeneralTab')
      ?.get('StartDate')
      ?.setValidators([
        Validators.required,
        this.customValidators?.dateSyntaxValidator(),
        this.customValidators?.noFutureDateValidator(),
        this.customValidators?.notAfterOtherDateValidatorFC(
          theForm?.get('ProceduresDRGsTab')?.get('DateOfFollowUp') as UntypedFormControl,
          'Follow-up Date'
        ),
      ]);
    this.cd.markForCheck();
    return theForm;
  }

  /** set up the validation subscription for DRG's async validator */
  setupDRGValidationSubscription() {
    this.DRGSubscription = this.theForm
      ?.get('ProceduresDRGsTab')
      ?.get('DRG')
      ?.valueChanges?.subscribe((val) => {
        if (this.DRGCached !== val) {
          if (val === '') {
            this.DRGValid = false;
            this.theForm?.get('ProceduresDRGsTab')?.get('DRG')?.setErrors(null);
            this.DRGCached = val;
          } else {
            this.DRGCached = val;
            this.checkDRGValid();
          }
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

  /** check to see if the DRG is valid asynchronously */
  checkDRGValid(saving: boolean = false): Observable<boolean> {
    if (this.isInpatient) {
      this.canFinishSave.DRG = true;
      return of(true);
    } else {
      const contextDate = this.theForm?.get('ProceduresDRGsTab')?.get('EndDate')?.value
        ? this.theForm?.get('ProceduresDRGsTab')?.get('EndDate')?.value
        : moment().format('MM/DD/YYYY');
      return this.dictionaryService
        ?.isDictionaryVersionOK(this.theForm?.get('ProceduresDRGsTab')?.get('DRG')?.value?.OID, contextDate)
        ?.pipe(
          map((res: number) => res === 1),
          tap((isValid: boolean) => {
            this.DRGValid = isValid;
            this.theForm?.get('ProceduresDRGsTab')?.get('DRG')?.updateValueAndValidity();
            if (saving) {
              if (this.DRGValid) {
                this.canFinishSave.DRG = true;
              } else {
                this.processInvalidSave(EncounterTabs, false);
              }
            }
          })
        );
    }
  }

  /** AccountNumberValidator checks for the AccountNumberValidator boolean and returns it to the validation routines in Angular
   * @return AbstractControl (validator)
   */
  AccountNumberValidator() {
    return (): { [key: string]: string } | null => {
      return this.AccountNumberValid !== 'OK' ? { invalid: 'Account Number is already in use' } : null;
    };
  }

  /** check to see if the AccountNumber is valid asynchronously */
  checkAccountNumberValid(saving: boolean = false) {
    this.idNoCheckDuplicate.EncOID = this.encounterOID;
    this.idNoCheckDuplicate.TypeOID = this.AccountNumberType;
    this.idNoCheckDuplicate.IDNo = this.theForm?.get('GeneralTab')?.get('AccountNo').value;
    this.idNoCheckDuplicate.FacOID = this.theForm?.get('GeneralTab')?.get('Facility')?.value?.OID;

    this.subSink.sink = this.encounterService?.accountNumberValidation(this.idNoCheckDuplicate)?.subscribe((res) => {
      if (res === '') {
        this.AccountNumberValid = 'OK';
        this.AccountNumberMessage = '';
      } else {
        this.AccountNumberValid = res;
        let anm: string = res;
        anm = anm.replace(/\(/g, '<br />');
        anm = anm.replace(/\)/g, '<br />');
        anm = anm.replace('<br /> <br />', '<br />');
        anm = anm.replace(/=/g, ': ');
        this.AccountNumberMessage = anm;
      }

      this.theForm?.get('GeneralTab')?.get('AccountNo')?.updateValueAndValidity();

      if (saving) {
        if (this.AccountNumberValid === 'OK') {
          this.canFinishSave.AccountNumber = true;
          this.finishSave();
        } else {
          this.processInvalidSave(EncounterTabs);
        }
      }
    });
  }

  /** providerTypeMultipleValidator checks for the providerTypeMultipleValidator boolean and returns it to the validation routines in Angular
   * @return AbstractControl (validator)
   */
  providerTypeMultipleValidator() {
    return (): { [key: string]: string } | null => {
      if (!this.theForm) {
        return null;
      }
      return this.isErrorProviderTypesMultiples() ? { invalid: 'Duplicate Provider Types not allowed.' } : null;
    };
  }

  /** duplicateProviderType checks for the providerTypeMultipleValidator boolean and returns it to the validation routines in Angular
   * @return AbstractControl (validator)
   */
  duplicateProviderType() {
    return (control: AbstractControl): { [key: string]: string } | null => {
      if (!this.theForm) {
        // console.log('PTI: not initialized');
        return null;
      }

      let fa: UntypedFormArray = null;
      fa = this.theForm?.get('GeneralTab')?.get('Providers') as UntypedFormArray;

      if (!control.value.OID) {
        // console.log('PTI: no value');
        fa.updateValueAndValidity();
        return null;
      }
      if (!this.ProviderTypeSettings[control?.value?.OID]) {
        // console.log('PTI: evaluating' + JSON.stringify(control.value));
        let cnt = 0;
        for (let i = 0; i < fa.length; i++) {
          const cont: UntypedFormControl = fa.controls[i]?.get('ProviderType') as UntypedFormControl;
          if (cont.value.OID.toString() === control?.value?.OID.toString()) {
            cnt++;
          }
          if (cnt > 1) {
            break;
          }
        }
        if (cnt > 1) {
          // console.log('PTI: invalid OID' + control.value.OID);
          fa.updateValueAndValidity();
          return { invalid: 'Duplicate Provider Types not allowed.' };
        }
      }
      // console.log('PTI: pass');
      fa.updateValueAndValidity();
      return null;
    };
  }

  /** setProviderTypeSettings loops through provider types and adds to ProviderTypeSettings array if multiples allowed. */
  private setProviderTypeSettings(): void {
    const array = this.providertypes?.Results?.Results?.Dict;
    this.subSink.sink = this.encounterService?.bulkAllowMultipleProviders(array)?.subscribe((response) => {
      if (response?.length > 0) {
        for (let allowMultiple of response) {
          this.ProviderTypeSettings[allowMultiple.Item1] = allowMultiple?.Item2;
        }
      }
    });
    this.updateFormValidity(this.theForm?.get('GeneralTab')?.get('Providers'));
  }

  /** isErrorProviderTypesMultiples will perform a one time validation of the provider type array.
   * @returns boolean
   */
  isErrorProviderTypesMultiples(): boolean {
    if (!this.theForm) {
      return false;
    }
    // console.log('Validating Provider Types');
    const thePTypes: UntypedFormArray = this.theForm?.get('GeneralTab')?.get('Providers') as UntypedFormArray;
    if (!thePTypes) {
      // console.log('No Provider Types to Validate.');
      return false;
    }

    for (let i = 0; i < thePTypes?.length; i++) {
      const cont: UntypedFormControl = thePTypes?.controls[i]?.get('ProviderType') as UntypedFormControl;
      if (cont.hasError('invalid')) {
        return true;
      }
    }

    return false;
  }

  /** checkProcedures checks the Procedures grid to see if the dependent grid rows with data have empty parent rows.
   *  If so, prompt the user to warn they will lose these records on save.
   */
  private checkProcedures(): void {
    // Run after form is validated AND save has been selected. Before DeAuth Guard has triggered.

    // Check to see if procedures tab contains any empty rows with dependent data.
    // Empty rows with dependent data must happen after form validation but before save because we will perform delete for user.

    const fa = this.theForm?.get('ProceduresDRGsTab')?.get('Procedures') as UntypedFormArray;
    // Assume there is data in the parent row.
    const rowsToDelete = [];
    for (let i = 0; i < fa?.length; i++) {
      // There is no logical separation between parent and child fields. So, if any fields have values, make sure at least one of the parent fields has a value.
      if (this.hasValue(fa?.controls[i]?.get('CPTModifierDetails'))) {
        if (
          !this.hasValue(fa?.controls[i]?.get('ProcedureProvider')) &&
          !this.hasValue(fa?.controls[i]?.get('Procedure'))
        ) {
          rowsToDelete.push(i);
        }
      }
    }

    if (rowsToDelete?.length > 0) {
      this.subSink.sink = this.openMessage(
        'One or More Empty Rows With Associated Data',
        'Data associated with the empty rows in the procedures grid will be deleted. Continue saving?',
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Continue', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      )?.subscribe(() => {
        if (this.messageRef.content.value === 'Save') {
          // User selected "Continue" in modal. Remove empty parent rows from form prior to save, then return true.
          for (const row of rowsToDelete) {
            fa.removeAt(row);
          }
          const tab: UntypedFormGroup = this.theForm?.get('ProceduresDRGsTab') as UntypedFormGroup;
          tab.setControl('Procedures', fa);
          this.buildData();
          this.canFinishSave.ProceduresCleared = true;
        }
      });
    } else {
      this.canFinishSave.ProceduresCleared = true;
    }
  }

  /** Determine if there are any invalid IDs. */
  private invalidIDs(idValidationArray: PatientPatientIDNumbers[]): boolean {
    return idValidationArray.filter((id) => id.Valid?.length > 0)?.length > 0;
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService?.loadHelpDocument('Encounter_Encounter');
  }

  /** maintain button state for contacts grid */
  private viewMoreLessProvidersBtnClicked(buttonClicked: boolean): void {
    this.providersTabBtnClicked = buttonClicked;
  }

  private viewMoreLessBtnClicked(buttonClicked: boolean): void {
    this.generalTabBtnClicked = buttonClicked;
  }

  private viewMoreLessDiagnosisBtnClicked(buttonClicked: boolean): void {
    this.diagnosistabBtnClicked = buttonClicked;
  }

  private viewMoreLessProcedureBtnClicked(buttonClicked: boolean): void {
    this.procedureTabBtnClicked = buttonClicked;
  }

  /** take the twisty icon status from Procedures tab expand/collapse status */
  private proceduresGridDependentClicked(twistyIcon: boolean): void {
    this.isProceduresDependentGridExpanded = twistyIcon;
  }

  private validateAccountNumber() {
    if (this.AccountNumberValid === 'OK') {
      this.canFinishSave.AccountNumber = true;
    } else {
      this.processInvalidSave(EncounterTabs);
    }
  }
  /**This method is used to validate encounter number  */
  public validateEncounterAccountNumber(accountnumber) {
    if (this.AccountNumberCached !== accountnumber) {
      if (accountnumber === '') {
        this.AccountNumberValid = 'OK';
        this.theForm?.get('GeneralTab')?.get('AccountNo')?.setErrors(null);
        this.AccountNumberCached = accountnumber;
      } else {
        this.AccountNumberCached = accountnumber;
        this.checkAccountNumberValid();
      }
    }
  }

  public registerForSidebarComments() {
    if (this.theForm?.get('CommentsTab')?.get('EncounterComments')?.value) this.hasOldComments = true;

    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureComments,
              commentsData: this.theForm?.get('CommentsTab')?.get('EncounterComments')?.value, //EncounterComments
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
              encounterOID: this.encounterOID,
              functionCode: this.functionCode,
              patientOID: this.patientOID,
              episodeOID: this.episodeOID?.toString(),
            });
          }
        })
      )
      .subscribe();
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.encounter.EncounterComments = commentsData;
        this.theForm?.get('CommentsTab')?.patchValue(this.encounter);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('CommentsTab')?.get('EncounterComments').markAsDirty();
      });
  }

  toggleCommentSidebar() {
    if (this.documentSidebarEnabled && !this.theForm?.get('documentList')?.valid) return;
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('CommentsTab')?.get('EncounterComments')?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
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
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList(this.valueData);
      this.coreService.listOfDocument.set(true);
    }
  };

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
  ngOnDestroy(): void {
    if (this.valueChangeSub) {
      this.valueChangeSub.unsubscribe();
    }
    if (this.encounterTypeSubscription) {
      this.encounterTypeSubscription.unsubscribe();
    }
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.documentSidebarEnabled = false;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.countEffect.destroy();
    this.coreService.countOfDocument?.set(false);
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
  }
}
