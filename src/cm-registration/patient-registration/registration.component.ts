import { Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  effect,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import {
  AccessLogAction,
  MidasFunctions,
  DictTerm,
  MultipleDictLookupResults,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
  PatientPatientIDNumbers,
  UIUXHasFacility,
  UIUXPatRegIDTypes,
} from 'projects/cm-midas-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { RegistrationStorageEntity } from 'src/cm-model/patient-registration';
import { GetPatRegTabReference, MidasUser, PatReg, PatRegTabs, TabHeaders } from 'src/cm-model/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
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
  RegistrationService,
} from 'src/cm-services/public-api';
import { tap } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';

type navParams = { firstName: string; lastName: string };
type stateNavParams = { navParams: navParams };

/** Component declarator for the Registration component */
@Component({
  standalone: false,
  selector: 'cm-registration',
  templateUrl: 'registration.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['registration.component.scss'],
})
/** Export class for the Registration component */
export class RegistrationComponent
  extends ModuleComponent<PatReg, RegistrationStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit, DoCheck
{
  /** patientName is the title for the TreeView header  */
  patientName: string;
  /** patientData is the raw Patient data from API  */
  patientData: PatReg = {};
  /** object containing user information and preferences */
  midasUser: MidasUser;
  /** ID Type dictionary array */
  idType: UIUXPatRegIDTypes;
  /** Facilities dictionary array */
  facilities: DictLookupAndLookupResults;
  /** Advance Directive dictionary array */
  advanceDirective: DictLookupAndLookupResults;
  /** States dictionary array */
  states: DictLookupAndLookupResults;
  /** Contact Type dictionary array */
  contactType: DictLookupAndLookupResults;
  /** relationship dictionary array */
  relationship: DictLookupAndLookupResults;
  /** insPayer dictionary array */
  insPayer: DictLookupAndLookupResults;
  /** insStatus dictionary array */
  insStatus: DictLookupAndLookupResults;
  /** insGroupId dictionary array */
  insGroupId: DictLookupAndLookupResults;
  /** insReimbType dictionary array */
  insReimbType: DictLookupAndLookupResults;
  /** insCoverageOpt dictionary array */
  insCoverageOpt: DictLookupAndLookupResults;
  /** Validation check to see if entered UNVID alread exists on another patient */
  UNVIDAlreadyExists = false;
  /** Check for whether patient has UNVID */
  hasUNVID = false;
  /** hasFacility is an array of Type OIDs and a 0 / 1 value for whether the id requires a facility (1 being requires) */
  hasFacility: UIUXHasFacility[] = [];
  /** Insurance Grid expand/collapse toggle */
  public isInsuranceDependentGridExpanded = true;
  /** View More Less Button toggle for physician tab */
  public physiciansTabBtnClicked = false;
  /** View More Less Button toggle for directives tab */
  public directivesTabBtnClicked = false;
  /** View more less button for insurance tab */
  public insuranceTabBtnClicked = false;
  /** getting variable length  */
  public contactsTabBtnClicked = false;
  /** Viewmore ViewLess button modal */
  public demographicsTabBtnClicked = false;
  /** contacts tab expand/collapse toggle */
  public isContactDependentGridExpanded = true;
  documentGenerateSelected: string = null;

  renderedUF: boolean = false;
  hasMandatory: boolean;
  isInvalidUF: boolean = false;
  hasMandatoryUserFields: boolean; //**to check weather user click on save or saveAndClose */
  public saveOnly: number;
  public sidebarEnabled: boolean = false;
  public documentSidebarEnabled: boolean = false;
  public documentLength: number = 0;
  public documentList: UntypedFormGroup = this.fb.group({});
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public valueData: ReporTrackDocumentListQuery;
  public functionCodeDocumentList: MidasFunctions;
  public countEffect: EffectRef;
  public lastDocumentStatus: boolean = false;
  public isInvalidDocSidebar: boolean = false;
  public storageKey: string;
  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  moduleInfo: ModuleInfo;
  documentGenerateSelectied: string = null;
  /*end */

  /** Registration Form */
  patRegForm = this.fb.group(
    {
      /** Demographic Tab */
      OID: '',
      Name: [
        '',
        [Validators.required, this.customValidators.nameValidator(), this.customValidators.noInvalidCacheCharacters()],
      ],
      UNVID: [
        '',
        [
          Validators.required,
          this.customValidators.validUniversalID(),
          this.alreadyExistingUNVID(),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      PatientIDNumbers: this.fb.array([
        this.fb.group({
          Facility: [this.emptyDictEntry, this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility)],
          PatientIDNumber: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          PatientIDType: [
            this.emptyDictEntry,
            [this.customValidators.conditionallyRequired(), this.customValidators.ptRegIDGridDups()],
          ],
        }),
      ]),
      DOB: [
        '',
        [
          Validators.required,
          this.customValidators.noFutureDateValidator(),
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('DateOfDeath', 'Date Of Death'),
        ],
      ],
      Age: '',
      Sex: ['', Validators.required],
      DateOfDeath: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.noFutureDateValidator(),
          this.customValidators.notBeforeOtherDateValidator('DOB', 'Date Of Birth'),
        ],
      ],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: this.fb.array(
        [
          this.fb.group({
            Race: this.emptyDictEntry,
          }),
        ],
        [this.customValidators.noDuplicateValidator('Race')]
      ),
      /** PhysiciansDirectives Tab */
      Physicians: this.fb.array([
        this.fb.group({
          Physicians: this.emptyDictEntry,
          PrimaryPhysicianFlag: '',
        }),
      ]),
      AdvanceDirective: this.fb.array([
        this.fb.group({
          AdvanceDirective: this.emptyDictEntry,
          Designee: ['', this.customValidators.noInvalidCacheCharacters()],
          DocumentLocation: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ]),
      /** Home Tab */
      Address1: ['', this.customValidators.noInvalidCacheCharacters()],
      Address2: ['', this.customValidators.noInvalidCacheCharacters()],
      City: ['', this.customValidators.noInvalidCacheCharacters()],
      HomeCounty: '',
      State: '',
      ZIP: ['', this.customValidators.zipCodeValidator()],
      HomeCountry: '',
      HomePhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
      HomeEmail: ['', [this.customValidators.emailValidator(), this.customValidators.noInvalidCacheCharacters()]],
      /** Work Tab */
      WorkAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
      WorkAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
      WorkCity: ['', this.customValidators.noInvalidCacheCharacters()],
      WorkCounty: '',
      WorkState: '',
      WorkZIP: ['', this.customValidators.zipCodeValidator()],
      WorkCountry: '',
      WorkPhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
      WorkEmail: ['', [this.customValidators.emailValidator(), this.customValidators.noInvalidCacheCharacters()]],
      Organization: '',
      Occupation: ['', this.customValidators.noInvalidCacheCharacters()],
      VocationalEffort: '',
      /** Contacts Tab */
      Contacts: this.fb.array([
        this.fb.group({
          ContactAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactCity: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactHomePhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactName: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          ContactState: this.emptyDictEntry,
          ContactType: this.emptyDictEntry,
          ContactWorkPhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactZIP: [
            '',
            [this.customValidators.zipCodeValidator(), this.customValidators.noInvalidCacheCharacters()],
          ],
          Relationship: this.emptyDictEntry,
        }),
      ]),
      /** Insurance Tab */
      Payer: this.fb.array(
        [
          this.fb.group({
            CoverageOption: this.emptyDictEntry,
            DateEffective: [
              '',
              [
                this.customValidators.notAfterOtherDateValidator('DateOfTermination', 'Term. Date'),
                this.customValidators.dateSyntaxValidator(),
              ],
            ],
            DateOfTermination: [
              '',
              [
                this.customValidators.notBeforeOtherDateValidator('DateEffective', 'Eff. Date'),
                this.customValidators.dateSyntaxValidator(),
              ],
            ],
            GroupID: this.emptyDictEntry,
            Payer: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
            PolicyNumber: ['', this.customValidators.noInvalidCacheCharacters()],
            ReimbursementType: this.emptyDictEntry,
            RelationshipOfSubscriber: this.emptyDictEntry,
            Status: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
            Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
            SubscribersSSN: ['', this.customValidators.ssnValidator()],
            HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
          }),
        ],
        [
          this.customValidators.conditionalGridFieldValueRequired('Status', 'PRINCIPAL', true),
          this.customValidators.noGridFieldValueDuplicate('Status', 'PRINCIPAL', true),
          this.customValidators.noGridFieldValueDuplicate('Status', 'SECONDARY', true),
        ]
      ),
      /** Other Names Tab */
      PreviousPatientName: this.fb.array([
        this.fb.group({
          DateNameEntered: '',
          PreviousPatientName: '',
        }),
      ]),
    },
    { validator: this.validateTab() }
  );
  /** Patient ID Validation Messages */
  patientIdValidation: PatientPatientIDNumbers[] = [];

  /** Registration Form */
  userFieldsForm = new UntypedFormGroup({});

  /** Parameters to pass though navigation */
  navParams: navParams;
  /** information about dependant grids for this form */
  gridData = [
    { grid: 'Payer' },
    { grid: 'Contacts' },
    { grid: 'PatientIDNumbers' },
    { grid: 'Physicians' },
    { grid: 'AdvanceDirective' },
  ];

  /**
   * Creates an instance of registration component.
   * @param registrationService - Registration Service
   * @param patientService - Patient Service
   * @param fb - Angular Form Builder
   * @param openItemsService - Open Item Service
   * @param authenticationService - Auth Service
   * @param route - Angular Activated Route
   * @param customValidators - Custom Validators for form validation
   * @param toastr - Toast Service
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param router Angular Router
   * @param helpService is the instance of Help Service.
   * @param FieldRulesService is the instance of FieldRulesService
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(
    public registrationService: RegistrationService,
    public documentService: DocumentService,
    public cdRef: ChangeDetectorRef,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    protected openItemsService: OpenitemsService,
    protected authenticationService: AuthenticationService,
    protected route: ActivatedRoute,
    protected customValidators: CMValidators,
    protected toastr: ToastrService,
    protected dictionaryService: DictionaryService,
    protected modalService: BsModalService,
    protected router: Router,
    protected cd: ChangeDetectorRef,
    protected lockingService: LockingService,
    protected coreService: CoreService,
    protected accessLogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected rulesService: RulesService,
    protected toastService: ToastNotificationService,
    private location: Location,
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
      accessLogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      null,
      toastService,
      null,
      uiControlComponentService
    );
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
    this.navStartEventSubscribe();
  }

  /** Initialization Function */
  ngOnInit() {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.uiControlComponentService.GenericUF.next(true);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    const stateNavParams = this.location.getState() as stateNavParams;
    if (stateNavParams?.navParams) {
      this.navParams = stateNavParams?.navParams;
    }

    this.loadLocalDictionaries();
    this.patientName = 'New Patient';
    this.midasUser = this.authenticationService.getUser();
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    const patientOID = this.route.snapshot.paramMap.get('PatientOID');
    this.initializePageTracking({ FunctionCode: functionCode, PatientOID: patientOID });

    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: '0',
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    if (!this.patRegForm.get('documentList')) {
      this.patRegForm.addControl('documentList', this.fb.array([]));
    }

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
    window.addEventListener('storage', this.storageListener);
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;

    // Patient should be gathered by intializePageTracking.
    if (!this.patient) {
      // Make sure patient setting is valid by clearing existing patient.
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.patRegForm && this.patRegForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.patRegForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    super.ngAfterViewInit(this.patRegForm, this.patientData);
    this.registerForSidebarDocument();
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument();
      }, 400);
    }
  }

  /** Get Patient Data
   * @returns reference to http service that obtains patient information, and sets it to this.patientData
   */
  getPatientData() {
    this.subSink.sink = this.registrationService.getPatientRegistration(this.patientOID, this.functionCode).subscribe(
      (response) => {
        this.patientData = response.Data;
        this.theData = this.patientData;
        //Hispanic related rules are excepting 'Y' and 'N' values. so the below condition was added ....
        this.theData.Hispanic = this.theData?.Hispanic === 'Yes' ? 'Y' : 'N';
        if (this.patientData && this.patientData.Name) {
          this.patientName = this.patientData.Name;
        }
        if (this.patientData && this.patientData.UNVID) {
          this.hasUNVID = true;
        }
        this.extScreenData = response.ExtScreenData;
        this.updateMyFooter({ description: this.patientName });
        this.assignFields();
        this.setPatReg();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get patient from Database
   * @param newPatient: boolean to identify if a new Patient added through Registration.
   * This method will be called twice, once ngOnInit and that time, this.patient OID = 0 and again on finsishSave where
   * new Patient registration info is saved and patientOID is available.
   * The purpose of this change is to show the newly added Patient in the recents list
   * @return Observable pointing to the patient demo from the database.
   */
  private getPatientFromDB(newPatient: boolean = false) {
    if (!this.patientOID || this.patientOID === 0) {
      this.patient = {
        Info: {
          PatientOID: 0,
          EncounterOID: 0,
          Name: 'New Patient',
        },
        PrivacyProfileInfo: {
          PatientOID: 0,
          EncounterOID: 0,
          Name: 'New Patient',
        },
      };
      this.patientService.setPatient(this.patient);
      return;
    }
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
        // Don't display the patient header with new patient after successful Patient registration.
        if (!newPatient && this.patientOID !== 0) {
          this.patientService.setPatient(this.patient);
        }
        let desc = '';
        if (this.patient.Info.Name) {
          desc += this.patient.Info.Name.replace(',', ', ');
        }
        if (this.patient.Info.SSN) {
          desc += ' ' + this.patient.Info.SSN;
        }

        this.updateMyFooter({ description: desc });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  private setPatReg(): void {
    this.patientData.AdvanceDirective = this.patientData.AdvanceDirective ?? [];
    this.patientData.Contacts = this.patientData.Contacts ?? [];
    this.patientData.PatientIDNumbers = this.patientData.PatientIDNumbers ?? [];
    this.patientData.Payer = this.patientData.Payer ?? [];
    this.patientData.Physicians = this.patientData.Physicians ?? [];
    this.patientData.PreviousPatientName = this.patientData.PreviousPatientName ?? [];
    this.patientData.Races = this.patientData.Races ?? [];
  }
  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.buildPatientData();
    this.saveForm();
  }
  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField() {
    this.setInquiryMode(
      this.patientData,
      'REGI',
      'REG',
      this.patRegForm,
      'Patient Registration - Read-Only',
      this.gridData
    );
  }

  /** afterUserFieldsLoaded - perform acttion after userfield is loaded*/
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.setPatReg();
    const patId = this.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.patientData?.PatientIDNumbers?.length; i++) {
      patId.push(
        this.fb.group({
          Facility: [this.emptyDictEntry, this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility)],
          PatientIDNumber: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          PatientIDType: [
            this.emptyDictEntry,
            [this.customValidators.conditionallyRequired(), this.customValidators.ptRegIDGridDups()],
          ],
        })
      );
    }

    // due to timing this.hasFacility needs to be pushed in after Local Dictionaries are loaded, so resetting this validator.
    patId.controls[0]
      .get('Facility')
      .setValidators(this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility));

    const phy = this.patRegForm.get('Physicians') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.patientData?.Physicians?.length; i++) {
      phy.push(
        this.fb.group({
          Physicians: this.emptyDictEntry,
          PrimaryPhysicianFlag: '',
        })
      );
    }
    const advdir = this.patRegForm.get('AdvanceDirective') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.patientData?.AdvanceDirective?.length; i++) {
      advdir.push(
        this.fb.group({
          AdvanceDirective: this.emptyDictEntry,
          Designee: ['', this.customValidators.noInvalidCacheCharacters()],
          DocumentLocation: ['', this.customValidators.noInvalidCacheCharacters()],
        })
      );
    }

    const contacts = this.patRegForm.get('Contacts') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.patientData?.Contacts?.length; i++) {
      contacts.push(
        this.fb.group({
          ContactAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactCity: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactHomePhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactName: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          ContactState: this.emptyDictEntry,
          ContactType: this.emptyDictEntry,
          ContactWorkPhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactZIP: [
            '',
            [this.customValidators.zipCodeValidator(), this.customValidators.noInvalidCacheCharacters()],
          ],
          Relationship: this.emptyDictEntry,
        })
      );
    }

    const payer = this.patRegForm.get('Payer') as UntypedFormArray;
    // eslint-disable-next-line @typescript-eslint/prefer-for-of
    for (let i = 0; i < this.patientData?.Payer?.length; i++) {
      payer.push(
        this.fb.group({
          CoverageOption: this.emptyDictEntry,
          DateEffective: [
            '',
            [
              this.customValidators.notAfterOtherDateValidator('DateOfTermination', 'Term. Date'),
              this.customValidators.dateSyntaxValidator(),
            ],
          ],
          DateOfTermination: [
            '',
            [
              this.customValidators.notBeforeOtherDateValidator('DateEffective', 'Eff. Date'),
              this.customValidators.dateSyntaxValidator(),
            ],
          ],
          GroupID: this.emptyDictEntry,
          Payer: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
          PolicyNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ReimbursementType: this.emptyDictEntry,
          RelationshipOfSubscriber: this.emptyDictEntry,
          Status: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
          Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
          SubscribersSSN: ['', this.customValidators.ssnValidator()],
          HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
        })
      );
    }
    this.patRegForm.patchValue(this.patientData);

    // make sure that the Facility fields in Patient Numbers are properly set,
    // they are getting cleared by the Type update during the Patch Value
    const fa: UntypedFormArray = this.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
    if (this.patientData.PatientIDNumbers) {
      for (let i = 0; i < this.patientData.PatientIDNumbers.length; i++) {
        fa.controls[i].get('Facility').setValue(this.patientData.PatientIDNumbers[i].Facility);
      }
    }

    this.updateFacilityState();

    if (this.hasUNVID) {
      this.patRegForm.get('UNVID').disable();
    }
    this.patRegForm.get('Age').disable();
    if (this.navParams?.firstName || this.navParams?.lastName) {
      const [lastName, firstName] = this.patRegForm
        .get('Name')
        .value.split(',')
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        .map((x) => x.trim());

      const patientLastName = this.navParams?.lastName || lastName || '';
      const patientFirstName = this.navParams?.firstName || firstName || '';

      this.patRegForm.get('Name')?.setValue(`${patientLastName},${patientFirstName}`.substring(0, 80));
    }
    if (this.patRegForm && this.patRegForm.get('Name')?.value) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }
    this.setFormStatus();

    setTimeout(() => {
      if (!fromStorage) {
        const patRegFormData = this.patRegForm.value;
        if (!this.isInquiryMode) {
          this.patientData = { ...this.patientData, ...patRegFormData };
        }
        this.accessLogAdd(
          AccessLogAction.Access,
          this.accessLog,
          this.functionCode,
          this.patient?.Info || '',
          this.patRegForm.get('Name').value
        );
        if (this.hasMandatory || this.hasMandatoryUserFields) {
          this.rulesService.setValidationDisplayStatus(true);
          this.rulesService.setclikedsaveformStatus(true);
        }
      }
    });
  }

  /** updateFacilityState will set the enabled / disabled state for facilities in the PatientIDNumbers after the hasFacility has been loaded */
  updateFacilityState() {
    const fa: UntypedFormArray = this.patRegForm.get('PatientIDNumbers') as UntypedFormArray;
    for (let i = 0; i < fa.length; i++) {
      let pDisable = true;
      if (fa.controls[i].get('PatientIDType').value) {
        if (fa.controls[i].get('PatientIDType').value.OID > 0) {
          // find index within hasFacility array that includes the PatientIDType OID
          const index = this.hasFacility.findIndex(
            (idType) => idType.OID === fa.controls[i].get('PatientIDType').value.OID
          );
          // if PatientIDType allows facility, enable it
          if (this.hasFacility[index]?.YN) {
            pDisable = false;
          }
        }
      }
      if (pDisable) {
        fa.controls[i].get('Facility').disable();
      } else {
        fa.controls[i].get('Facility').enable();
      }
    }
  }

  /**
   * Resets form arrays
   */
  resetFormArrays() {
    this.patRegForm.setControl(
      'PatientIDNumbers',
      this.fb.array([
        this.fb.group({
          Facility: [this.emptyDictEntry, this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility)],
          PatientIDNumber: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          PatientIDType: [
            this.emptyDictEntry,
            [this.customValidators.conditionallyRequired(), this.customValidators.ptRegIDGridDups()],
          ],
        }),
      ])
    );
    this.patRegForm.setControl(
      'Physicians',
      this.fb.array([
        this.fb.group({
          Physicians: this.emptyDictEntry,
          PrimaryPhysicianFlag: '',
        }),
      ])
    );
    this.patRegForm.setControl(
      'AdvanceDirective',
      this.fb.array([
        this.fb.group({
          AdvanceDirective: this.emptyDictEntry,
          Designee: ['', this.customValidators.noInvalidCacheCharacters()],
          DocumentLocation: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ])
    );
    this.patRegForm.setControl(
      'Contacts',
      this.fb.array([
        this.fb.group({
          ContactAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactCity: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactHomePhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactName: [
            '',
            [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
          ],
          ContactState: this.emptyDictEntry,
          ContactType: this.emptyDictEntry,
          ContactWorkPhoneNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ContactZIP: [
            '',
            [this.customValidators.zipCodeValidator(), this.customValidators.noInvalidCacheCharacters()],
          ],
          Relationship: this.emptyDictEntry,
        }),
      ])
    );
    this.patRegForm.setControl(
      'Payer',
      this.fb.array([
        this.fb.group({
          CoverageOption: this.emptyDictEntry,
          DateEffective: [
            '',
            [
              this.customValidators.notAfterOtherDateValidator('DateOfTermination'),
              this.customValidators.dateSyntaxValidator(),
            ],
          ],
          DateOfTermination: [
            '',
            [
              this.customValidators.notBeforeOtherDateValidator('DateEffective'),
              this.customValidators.dateSyntaxValidator(),
            ],
          ],
          GroupID: this.emptyDictEntry,
          Payer: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
          PolicyNumber: ['', this.customValidators.noInvalidCacheCharacters()],
          ReimbursementType: this.emptyDictEntry,
          RelationshipOfSubscriber: this.emptyDictEntry,
          Status: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
          Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
          SubscribersSSN: ['', this.customValidators.ssnValidator()],
          HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
        }),
      ])
    );
    this.patRegForm.setControl(
      'PreviousPatientName',
      this.fb.array([
        this.fb.group({
          DateNameEntered: '',
          PreviousPatientName: '',
        }),
      ])
    );
  }

  /**
   * Validates tab
   * @returns  whether tab is valid or not.
   */
  validateTab() {
    return (): { [key: string]: string } | null => {
      // Looping is very expensive, so minimize this as much as possible!
      // If there is a previous submission attempt, valid risk event form, and an active tab
      if (this.submittedInvalid && this.patRegForm && this.activeTabHeading) {
        // If there are validation tabs for the active tab
        const validationFields = this.tabReference.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields.length; i++) {
            // Using ! valid because any async validator reports as pending until state is resolved.
            if (
              !this.patRegForm.controls[validationFields[i]].disabled &&
              !this.patRegForm.controls[validationFields[i]].valid
            ) {
              i = validationFields.length;
              return { invalidTab: this.activeTabHeading };
            }
          }
          // The control check loop finished without finding an invalid control. Tab is valid.
          this.invalidTabAndFields.delete(PatRegTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }
  /** setFormStatus - Used to set form clean or dirty programmatically */
  setFormStatus() {
    if (this.isDirty) {
      this.patRegForm.markAsTouched();
      this.patRegForm.markAsDirty();
    } else {
      this.patRegForm.markAsUntouched();
      this.patRegForm.markAsPristine();
    }
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const componentKey = parameters.FunctionCode + '|' + parameters.PatientOID;
    const route = '/registration/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Patient Registration - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.patientOID = storedData.PatientOID;
        this.patientName = storedData.patientName;
        this.patientData = storedData.patientData;
        this.theData = this.patientData;
        this.hasUNVID = storedData.hasUNVID;
        this.extScreenData = storedData.extScreenData;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        this.demographicsTabBtnClicked = storedData.demographicsTabBtnClicked;
        this.physiciansTabBtnClicked = storedData.physiciansTabBtnClicked;
        this.directivesTabBtnClicked = storedData.directivesTabBtnClicked;
        this.insuranceTabBtnClicked = storedData.insuranceTabBtnClicked;
        this.contactsTabBtnClicked = storedData.contactsTabBtnClicked;
        this.isContactDependentGridExpanded = storedData.isContactDependentGridExpanded;
        this.isInsuranceDependentGridExpanded = storedData.isInsuranceDependentGridExpanded;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        let desc = '';
        this.patient = storedData.patient;
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient.Info) {
            if (this.patient.Info.Name) {
              desc += this.patient.Info.Name.replace(',', ', ');
            }
            if (this.patient.Info.SSN) {
              desc += ' ' + this.patient.Info.SSN;
            }
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          this.assignFields(fromStorage);
        }, 10);
        if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
        }
      }
    } else {
      if (parameters.FunctionCode) {
        this.functionCode = parameters.FunctionCode;
      } else {
        this.functionCode = 'REG';
      }
      if (parameters.PatientOID) {
        this.patientOID = parameters.PatientOID;
      } else {
        this.patientOID = 0;
      }
      if (this.patientOID) {
        this.getPatientData();
      }
    }
    this.updateMyFooter({ componentKey: this.functionCode + '|' + this.patientOID });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.patRegForm, this.patientData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore(): RegistrationStorageEntity {
    if (this.functionCode === 'REG') {
      this.buildPatientData();
    }
    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      PatientOID: this.patientOID,
      patientName: this.patientName,
      patientData: this.patientData,
      hasUNVID: this.hasUNVID,
      patient: this.patient,
      isDirty: this.patRegForm.dirty,
      extScreenData: this.extScreenData,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      demographicsTabBtnClicked: this.demographicsTabBtnClicked,
      physiciansTabBtnClicked: this.physiciansTabBtnClicked,
      directivesTabBtnClicked: this.directivesTabBtnClicked,
      insuranceTabBtnClicked: this.insuranceTabBtnClicked,
      contactsTabBtnClicked: this.contactsTabBtnClicked,
      isContactDependentGridExpanded: this.isContactDependentGridExpanded,
      isInsuranceDependentGridExpanded: this.isInsuranceDependentGridExpanded,
      invalidTabAndFields: this.invalidTabAndFields,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  /** gets all local dictionaries needed for this form. */
  protected loadLocalDictionaries() {
    this.subSink.sink = this.registrationService.getIDTypes().subscribe((responseTypes: UIUXPatRegIDTypes) => {
      this.idType = responseTypes;
      // Filter out UNV (Universal ID)
      this.idType.Results.Results = this.filterOutUNV(this.idType.Results.Results);
      this.hasFacility = this.idType.Results.HasFacility;
      this.updateFacilityState();
    });

    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.InsCoverageOpt,
        DictionaryEnum.InsReimbType,
        DictionaryEnum.InsGroupId,
        DictionaryEnum.InsStatus,
        DictionaryEnum.InsPayer,
        DictionaryEnum.ContactType,
        DictionaryEnum.Relationship,
        DictionaryEnum.States,
        DictionaryEnum.Facilities,
        DictionaryEnum.AdvanceDirective,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);

          this.facilities = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Facilities)
            .first() as DictLookupAndLookupResults;
          this.advanceDirective = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.AdvanceDirective)
            .first() as DictLookupAndLookupResults;
          this.states = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.States)
            .first() as DictLookupAndLookupResults;
          this.relationship = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Relationship)
            .first() as DictLookupAndLookupResults;
          this.contactType = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.ContactType)
            .first() as DictLookupAndLookupResults;
          this.insPayer = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.InsPayer)
            .first() as DictLookupAndLookupResults;
          this.insStatus = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.InsStatus)
            .first() as DictLookupAndLookupResults;
          this.insGroupId = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.InsGroupId)
            .first() as DictLookupAndLookupResults;
          this.insReimbType = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.InsReimbType)
            .first() as DictLookupAndLookupResults;
          this.insCoverageOpt = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.InsCoverageOpt)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetPatRegTabReference();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildPatientData();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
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
  /** Save Registration Event */
  async saveForm(saveAndCloseStatus: boolean = false) {
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (this.patRegForm.valid && (this.hasMandatory || this.hasMandatoryUserFields) && !this.renderedUF) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(PatRegTabs);
      return;
    }
    this.isInvalidUF = false;
    this.closeEvent = 'Save';
    this.saveOnly = !saveAndCloseStatus ? 1 : null;

    // Build the local risk event object.
    this.buildPatientData();
    this.processSessionStorageData();
    this.documentListSave();
    this.invalidTabAndFields.clear();

    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    // Clear ID validation
    this.patientIdValidation = [];

    // Terrible hack needed.
    // Must recurse through all entries in form to individually update validity before saving to make sure the form is not valid if any control needs validity updated.
    updateFormValidity(this.patRegForm);

    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    // Process setValue rules before validation - works even if user fields tab not visited
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.patRegForm);
    }

    let idnumbers = this.patRegForm.get('PatientIDNumbers').value as PatientPatientIDNumbers[];

    this.registrationService
      .getIdValidation(
        //the service methods takes encounter object, we need to re-map patient data.
        idnumbers.map((p) => {
          return { EncounterIDNumber: p.PatientIDNumber, EncounterIDType: p.PatientIDType };
        })
      )
      .subscribe((res) => {
        this.patientIdValidation = res;
        const copyres = [...res];
        const excludeBlockedSSN = copyres?.filter((el) => {
          return el?.PatientIDNumber !== '<Blocked>';
        });

        // Only save if valid
        if (
          this.patRegForm.valid &&
          (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
          !this.invalidIDs(excludeBlockedSSN) &&
          !this.isLoading
        ) {
          this.finishSave(saveAndCloseStatus);
        } else {
          this.processInvalidSave(PatRegTabs);
          this.documentGenerateSelected = null; // reset document generation selection to null
        }
      });
  }

  /** Build Patient Data Object */
  buildPatientData(): void {
    if (!this.isInquiryMode) {
      // checking if fields need to be enabled so that their values will
      // be available when we save the data.
      const ppn = this.patRegForm.get('PreviousPatientName').enabled;
      const age = this.patRegForm.get('Age').enabled;
      const unvid = this.patRegForm.get('UNVID').enabled;
      if (!ppn) {
        this.patRegForm.get('PreviousPatientName').enable();
      }
      if (!age) {
        this.patRegForm.get('Age').enable();
      }
      if (!unvid) {
        this.patRegForm.get('UNVID').enable();
      }
      // setting the form data to the patientData object to be saved.
      const patRegFormData = this.patRegForm.value;
      this.patientData = { ...this.patientData, ...patRegFormData };

      // resetting the forms disabled values back to their original state.
      if (!ppn) {
        this.patRegForm.get('PreviousPatientName').disable();
      }
      if (!age) {
        this.patRegForm.get('Age').disable();
      }
      if (!unvid) {
        this.patRegForm.get('UNVID').disable();
      }
      // Clear empty fields
      this.cleanUpForm();
    }
  }

  /**
   * Cleans up form cleans up empty fields / rows
   */
  protected cleanUpForm(): void {
    this.clearEmpty(this.patientData.PatientIDNumbers);
    this.clearEmpty(this.patientData.Races);
    this.clearEmpty(this.patientData.Physicians);
    this.clearEmpty(this.patientData.AdvanceDirective);
    this.clearEmpty(this.patientData.Contacts);
    this.clearEmpty(this.patientData.Payer);
    this.clearEmpty(this.patientData.PreviousPatientName);
  }

  /** after Event number is validated, continue the save process.  Otherwise bail. */
  finishSave(saveAndCloseStatus: boolean = false) {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.patientData.ExtScreen = this.extScreenData;
      this.coreService.cleanupSecureCommentsFrom(this.patientData.ExtScreen);
    }
    if (this.patient?.Info?.PatientOID !== 0) {
      this.patientData.OID = this.patient?.Info?.PatientOID;
    }
    this.subSink.sink = this.registrationService
      .savePatientRegistration(this.patientData, this.patientData.ExtScreen, this.saveOnly)
      .subscribe(
        (response) => {
          if (response) {
            /** Generate document button click execution block */
            if (this.documentGenerateSelected !== null) {
              // this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.patient.Info);
              this.AccessLogSaved = true;

              if (this.documentGenerateSelected === 'singleDocument') {
                this.generateDocumentsComponent.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.generateDocumentsComponent.loadGroupDocument();
              }
              this.documentGenerateSelected = null; // reset document generation selection to null
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
              return;
            }
            /** End */
            // Patient registration success and the response is OID of newly created Patient.
            // Assign this OID to this.PatientOID and call getPatientFromDB to show this patient in Recent Patients list
            this.patientOID = response;
            this.encounterOID = 0;
            this.getPatientFromDB(true);
            this.toastService.successToast();

            // audit logs
            if (this.patientData?.OID === 0) {
              this.accessLog.PatientOID = response;
              this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.patient.Info);
              this.AccessLogSaved = true;
            } else {
              this.accessLogApi(AccessLogAction.Modify);
              this.AccessLogSaved = true;
            }
            if (saveAndCloseStatus) {
              this.cleanupPage(this.patientData.LockID);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.patientData.OID = response;
              this.loadTheData();
              this.rewriteURL();
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
            }
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.patientOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID;
    this.updateMyFooter({ componentKey });

    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  /** isAlreadyExistingUNVID is a sync call that will update the UNVIDAlreadyExists asynchronously.  */
  isAlreadyExistingUNVID() {
    if (this.hasUNVID) {
      return;
    }
    if (
      this.patRegForm.get('UNVID').value.length > 0 &&
      this.patRegForm.get('UNVID').value.toUpperCase().slice(0, 2) !== 'U-'
    ) {
      return this.registrationService
        .duplicateUniversalIDCheck(this.patRegForm.get('OID').value, this.patRegForm.get('UNVID').value)
        .subscribe((res) => {
          this.UNVIDAlreadyExists = res !== '';
          this.patRegForm.get('UNVID').updateValueAndValidity();
          return this.UNVIDAlreadyExists;
        });
    } else {
      this.UNVIDAlreadyExists = false;
      this.patRegForm.get('UNVID').updateValueAndValidity();
    }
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
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(!this.documentSidebarEnabled);
  }
  getDocumentCount() {
    this.countOfList(this.valueData);
    this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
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
              documentList: this.patRegForm.get('documentList'),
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
      this.countOfList();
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
  /** take the button status from physicians grid */
  public viewMoreLessPhysiciansBtnClicked(buttonClicked: boolean): void {
    this.physiciansTabBtnClicked = buttonClicked;
  }
  /** take the button status from directives grid */
  public viewMoreLessDirectivesBtnClicked(buttonClicked: boolean): void {
    this.directivesTabBtnClicked = buttonClicked;
  }

  /** eventNumberDuplicated is a validator function that will check against the local status flag for the duplicate UNVID */
  alreadyExistingUNVID() {
    return (): { [key: string]: string } | null => {
      return this.UNVIDAlreadyExists ? { duplicateUniversalID: 'This Universal ID exists on another patient.' } : null;
    };
  }

  /** Returns idType array without UNV (Universal ID) */
  filterOutUNV(idTypeArray: DictTerm[]): DictTerm[] {
    const newArray = [] as DictTerm[];
    for (const idType of idTypeArray) {
      if (idType.Code !== 'UNV') {
        newArray.push(idType);
      }
    }
    return newArray;
  }

  /** Determine if there are any invalid IDs. */
  invalidIDs(idValidationArray: PatientPatientIDNumbers[]): boolean {
    return from(idValidationArray).any((id) => id.Valid?.length > 0);
  }

  /** closeAccessLog - called from unsubscribeHandler -
   * adds accesslog when moving from openitem to openitem
   * @param fromCloseEvent if close event was called from an unload event or not
   */
  closeAccessLogReg(fromCloseEvent?: boolean) {
    if (!this.AccessLogSaved || fromCloseEvent) {
      this.closeEvent = 'Destroy';

      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.patient.Info);
    }
  }

  /** Button status from insurance grid */
  public toggleViewMoreLessBtn(butttonClicked: boolean): void {
    this.insuranceTabBtnClicked = butttonClicked;
  }

  /** maintain button state for contacts grid */
  public viewMoreLessContactsBtnClicked(buttonClicked: boolean): void {
    this.contactsTabBtnClicked = buttonClicked;
  }

  /** maintain button state for demographics grid */
  public viewMoreLessDemographicsBtnClicked(buttonClicked: boolean): void {
    this.demographicsTabBtnClicked = buttonClicked;
  }

  /** take the twisty icon status from contacts grid expand/collapse status */
  public contactsDependentGridClicked(twistyIconClicked: boolean): void {
    this.isContactDependentGridExpanded = twistyIconClicked;
  }
  /** take the twisty icon status from insurance grid expand/collapse status */
  public insuranceDependentGridClicked(twistyIconClicked: boolean): void {
    this.isInsuranceDependentGridExpanded = twistyIconClicked;
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('PatientRegistration_PatReg');
  }
  /** Navigate to user fields tab when mandatory fields are detected */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === TabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(PatRegTabs.UserFields.toString(), new Set(['UserFields']));
        // Force user fields to load when navigating to the tab
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }
  ngOnDestroy(): void {
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.countEffect.destroy();
    this.coreService.countOfDocument?.set(false);
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
  }
  /** Update mandatory field flags when field values change */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      // Get current user field data from child component
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.patRegForm
      );
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }
}
