import { Component, EventEmitter, OnDestroy, OnInit, ViewChild, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { NgModel } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import _toLower from 'lodash/toLower';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActiveToast, ToastrService } from 'ngx-toastr';
import { Table } from 'primeng/table';
import {
  DictTerm,
  EncounterSecurityMessage,
  EpisodeLUParameters,
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  FunctionLevel,
  HCMService,
  MidasFunctions,
  PatLUParams,
  PatLUResults,
  PatLUResultsEncounter,
  PatLUResultsFunctionSpecific,
  PatLUResultsPatient,
  RecentLUResults,
  RecentPatient,
} from 'projects/cm-midas-api';
import { FunctionDefn } from 'projects/cm-midas-api/model/functionDefn';
import { combineLatest, forkJoin, Observable, of, throwError } from 'rxjs';
import { catchError, concatMap, filter, map, switchMap, take, tap } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Navigation } from 'src/cm-core/classes/navigation';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction, CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MidasUser, Patient } from 'src/cm-model/public-api';
import { LoaderService } from 'src/cm-services/core/loader.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MicrobiologyService } from 'src/cm-services/microbiology/microbiology.service';
import { QMService } from 'src/cm-services/qm/qm.service';
import { NeonatalService } from 'src/cm-services/qm/neonatal.service';
import { DictionaryEnum } from '../../classes/dictionaries';
import { fieldMarkupText, Utilities } from '../../classes/utilities';
import { EpisodeselectComponent } from '../episodeselect/episodeselect.component';
import { SelectfocusComponent } from '../selectfocus/selectfocus.component';
import { SelectMedicalRecordsComponent } from '../select-medical-records/select-medical-records.component';
export interface PatientSecurityResult {
  hasEntryAccess: boolean;
  hasInquiryAccess: boolean;
  entrySecurityMessage: string;
  inquirySecurityMessage: string;
}
/**
 * Patient Lookup component represents the page that comes up from the top level menu and allows the user to search for
 * a patient, non-patient, and their encounters.  This will allow bringing up module forms.
 */
/** PatLUResultsEncounter has no patient-identifying field of its own — multi-select callers
 *  display "Start Date - Patient Name", so emitMultiSelectDone() stamps the owning patient's
 *  name onto each picked encounter here. */
export interface EncounterMultiSelectRow extends PatLUResultsEncounter {
  PatientName?: string;
}

@Component({
  standalone: false,
  selector: 'cm-core-patientlookup',
  templateUrl: './patientlookup.component.html',
  styleUrls: ['./patientlookup.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})

/**
 * PatientlookupComponent serves as the main class for the Patient Lookup Component.
 */
export class PatientlookupComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('encountersTable') encountersTableWrapper: Table;
  @ViewChild('recentTable') recentTableWrapper: Table;
  @ViewChild('patientsTable') patientsTableWrapper: Table;

  /** the title of the form */
  title = 'Patient lookup';
  /** the subtitle of the form. Used for Focus (only, for now) */
  subtitle = '';
  /** function code is an input parameter used to identify what form we connect to.  */
  cmFunction: CMFunction;
  /** functionDefn is the function definition info for a given Function Code. */
  functionDefn: FunctionDefn;
  updatedEntryFunctionCodes: string;
  /** focusDefn is the focus definition if coming in from a Focus lookup or favorite. */
  focusDefn: DictTerm;
  /** focusType is the level/type of focus form (P or E) */
  focusType: FunctionLevel;
  /** used for patient or non-patient radio buttons */
  formtype = 'Patient';
  /** used for identifying if this function is encounter level or patient level */
  formLevel: 'Patient' | 'Encounter' = 'Patient';

  // Data Variables for Search
  /**  Patient First Name: Used as a search parameter  */
  firstname = '';
  /**  Patient Last Name: Used as a search parameter  */
  lastname = '';
  /**  Patient Date of Birth: Used as a search parameter  */
  dob = '';
  /**  Patient First Name Contains: Used as a search parameter  */
  firstnamecontains = '';
  /**  Patient Last Name Contains: Used as a search parameter */
  lastnamecontains = '';
  /**  Event Number: Used as a search parameter  */
  eventnumber = '';
  /**  ID Number: Used as a search parameter  */
  idnumber = '';
  /**  ID Type: Used as a search parameter, Dictionary type ID Type  */
  idtype: DictTerm = null;
  /**  Facility: Used as a search parameter  */
  facility: DictTerm = null;
  /**  Existing Data Only: Used as a search parameter  */
  existingdataonly = false;
  /**  Search Results: the JSON object returned from the Patient Search call  */
  results: PatLUResults = {};
  /**  Current Selected Encounters: After a patient is selected this holds the list of encounters for that Patient  */
  currentEncounters: PatLUResultsEncounter[];
  /**  Selected Patient: The patient that has been selected by the user in the form.  */
  selectedPatient: PatLUResultsPatient = null;
  /**  Selected Encounter: The encounter that has been selected by the user in the form.  */
  selectedEncounter: PatLUResultsEncounter = null;
  /** When true, the results tables let the caller pick several patients/encounters and return
   *  them via multiSelectDone instead of completing the single-select flow — used by report
   *  criteria pickers (e.g. Focus Summary's Encounter/Patient Entry fields). Set via
   *  BsModalService initialState, same as cmFunction above. Existing single-select callers are
   *  unaffected since this defaults to false. */
  multiSelect = false;
  /** Emits the checked rows when the caller closes the dialog with OK in multi-select mode. */
  multiSelectDone = new EventEmitter<PatLUResultsPatient[] | EncounterMultiSelectRow[]>();
  /** Selected rows in multi-select mode (parallel to selectedPatient/selectedEncounter above). */
  selectedPatientsMulti: PatLUResultsPatient[] = [];
  selectedEncountersMulti: PatLUResultsEncounter[] = [];
  /** Has Set the Current Patient:Boolean for determining completion of the service call and assignments of models*/
  hasSetCurrentPatient = false;
  /** boolean to determine if the recent patient list is being displayed */
  isRecentShown = false;
  /** current patient */
  currentPatient: Patient = null;
  /** moreclicked shows the detailed name search when true */
  moreclicked = false;
  /** recent patients is the list of patients returned from the recent patient call */
  recentresults: RecentLUResults = {};
  /** selectedRecent is the selected recent patient. */
  selectedRecent: RecentPatient = null;
  /** search status message will be the happy text message. */
  searchStatusMessage = 'Search for a patient using the search criteria above';
  /** Error Message Text for when date has invalid format */
  dobDateErrorText = '';
  /** object containing message panel */
  messageRef: BsModalRef;
  /** toggling between non-patient and patient forms, false=hides pt form, true=hides nonpt form */
  toggleFormsFlag: boolean;
  /** non-pt selection from radio buttons */
  nonpatientType = 'existingNP';
  /** input value for new non-patient */
  newPatientName = null;
  /** selected existing non-pt */
  selectedNP = null;
  /** input value for existing non-patient */
  existingNPName = null;
  /** encounter from search result */
  encounterOID = 0;
  /** patient from search result */
  patientOID = 0;
  /** episode from search result */
  episodeOID = 0;
  /** enteringPatientOID is the already selected patient */
  enteringPatientOID: number;
  /** disabledSelections are entries the caller already holds (e.g. report episode lists); matching rows can't be selected. */
  disabledSelections: { patientOID: number; encounterOID?: number }[] = [];
  /** selected non-patient name is used for opening pages using this variable */
  nonpatientName = '';
  /** nonPatientDictionary is the dictionary to use for the non-patient lookup.  This changes based on function. */
  nonPatientDictionary: DictionaryEnum;
  /** flag to allow user to lookup existing Non-Patients */
  allowExistingNPLookup = false;
  /** show new non patient entry */
  showNewNonPatientEntry = true;
  /** flag to show add to patient type buttons */
  showAddToPatientTypeButtons = true;
  /** flag to center the buttons at the top */
  centerButtons = false;
  /** flag to show new patient button */
  showButtonNewPatient = false;
  /** flag to show new encounter button */
  showButtonNewEncounter = false;
  /** flag to show current encounter button */
  showButtonCurrentEncounter = true;
  /** flag to show if encounters should be selectable or not */
  isEncounterSelectionEnabled = true;
  /** flag to show facility vs event number */
  isFacilitySearchShown = false;
  /** hide event number */
  hideEventNumberField = false;
  /** hideFieldsWithDataOnlyFieldDisplayed displayed */
  hideFieldsWithDataOnlyFieldDisplayed = false;
  /** newPatientButtenEnabledByDefault flag for whether this button is enabled by default */
  newPatientButtonEnabledByDefault = true;
  /** flag for whether patient search has been clicked or not */
  patientSearchClicked = false;
  /** validationToast is the toast object used when we fail validation on the patient search */
  validationToast: ActiveToast<null> = null;
  /** Parameters to pass though navigation */
  navParams = {};
  /** Boolean opening */
  opening = false;
  /**Is Encounter data loaded */
  isEncounterLoaded: boolean = false;
  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;
  /** patient lookup pagination table height */
  public paginationTableHeight: number;
  /** patient lookup encounter table height */
  public encounterTableHeight: number;
  /** recent table height */
  public recentTableHeight: number;
  public params :PatLUParams;
  /** Security Modal Options */
  private securityModalOptions = Utilities.getModalOptions<MessageComponent>(
    {
      title: '',
      icon: MessageIcon.warning,
      responseButtons: [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ],
    },
    'message-dialog'
  );
  /** hasSecurityForPatient boolean - User can access current patient */
  hasSecurityForPatient = false;
  /** hasSecurityForEncounter boolean - User can access current encounter */
  hasSecurityForEncounter = false;
  /** flag to indicate if Search is  by QM Number when using Quality Review Entry/Inquiry Lookup */
  public isSearchbyQMNo: boolean = false;
  public hasEntryAccess: boolean = false;
  public hasInquiryAccess: boolean = false;
  private oldIsContainsNameSearch = false;
  private oldIsEntriesWithDataOnlyShown = false;
  public inquiryFunctionCode: MidasFunctions;
  public entryFunctionCode: MidasFunctions;
  /** flag to indicate if the User profile has access to Encounters based on the Privacy profile */
  public blockEncDisForPat: boolean = false;

  firstPatientEncounter: boolean = false;

  // tooltipcontent
  tooltipData = {
    tooltipText: `Enter one or more of the beginning letters of the patient's last name.  Or, enter lastname, firstname and press tab key.`,
  };

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;
  maxscrollableBodyHeight: string;
  entryResponse: boolean;
  inquiryResponse: boolean;
  newestFlag: boolean;
  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;
  functionCode: MidasFunctions;
  securityResponse: boolean = false;

  securityResponseValue: string;
  focusReadonly: boolean = false;
  /**
   * class constructor
   *
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param toastr - Toaster Service
   * @param router - Router
   * @param patientservice - Patient Service
   * @param modalService - Modal Service
   * @param openitemsService - Open Items Service
   * @param helpService is the instance of Help Service.
   * @param coreService - Core Service for Focus Lookup
   * @param loaderService is the instance of Loader Service
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    private patientservice: PatientService,
    private router: Router,
    public authservice: AuthenticationService,
    private modalService: BsModalService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    protected helpService: HelpService,
    private coreService: CoreService,
    public loaderService: LoaderService,
    private navigationPillsService: NavigatePillsService,
    protected route: ActivatedRoute,
    private dictService: DictionaryService,
    private hcmApiService: HCMService,
    protected toastService: ToastNotificationService,
    private microbiologyService: MicrobiologyService,
    // Passed into Navigation so the Obstetrics male/baby eligibility gate runs at the lookup, before
    // the OB form is opened (blocks navigation for a male/newborn patient instead of opening + refusing).
    private qmService: QMService,
    // Passed into Navigation so the Neonatal mother eligibility gate runs at the lookup, before the
    // Neonatal form is opened (blocks navigation for a mother patient instead of opening + refusing).
    private neonatalService: NeonatalService
  ) {
    super();
  }

  /** ngOnInit - initializes the form   */
  ngOnInit(): void {
    this.subSink.sink = this.loaderService.isLoading.subscribe((val) => {
      this.opening = val;
    });
    // Initialise params with all defaults so that the recent/current patient path
    // (which calls setCurrentPatient → getRecentEncounterWithFacilityRestriction without ever
    // going through the search handler that normally builds this.params at line 1250) never
    // operates on an undefined object. The search handler overwrites these with the user's actual
    // criteria; for the recent path they stay as defaults and the PatientOID / FunctionCode are
    // patched on just before the API call.
    this.params = {
      LastName: '',
      FirstName: '',
      MaxToReturn: 100,
      FunctionCode: this.cmFunction?.FunctionCode,
      PatientOID: 0,
      IncorrectEncounterOID: this.cmFunction?.LookupOptions?.IncorrectEncounterOID ?? 0,
      ExistingDataOnly: false,
      BirthDate: '',
      IDTypeOID: 0,
      FacilityOID: 0,
      IDNumber: '',
      IsReportFunction: false,
    };
    const muser = this.authservice.getUser();
    this.blockEncDisForPat = muser?.PrivacyProfile?.BlockEncDispPatLevelFunc;
    this.currentPatient = this.patientservice.getLastPatient();
    this.functionCodeInquiryAccess();

    const accessRights = this.checkFunctionAccess(this.functionCode);
    this.entryFunctionCode = accessRights.entryFunctionCode;
    this.inquiryFunctionCode = accessRights.inquiryFunctionCode;
    this.hasEntryAccess = accessRights.hasEntryAccess;
    this.hasInquiryAccess = accessRights.hasInquiryAccess;
    const defnFunctionCode = this.hasEntryAccess ? this.entryFunctionCode : this.inquiryFunctionCode;
    if (defnFunctionCode) {
      this.subSink.sink = this.coreService
        .getFunctionDefn(defnFunctionCode)
        .subscribe((response) => {
          this.functionDefn = response;
          this.applyReportLookupTitle();
        });
    }
    this.title = 'Patient lookup - ';
    if (this.enteringPatientOID) {
      this.selectCurrentPatient();
      this.title = 'Select Encounter - ';
      // Check security for patient
      this.subSink.sink = this.coreService
        .userHasSecurityForPatient(this.cmFunction.FunctionCode, this.enteringPatientOID)
        .subscribe((response) => {
          this.hasSecurityForPatient = response !== '' ? false : true;
        });
    }
    this.setDefaultIdType(muser);
    this.setDefaultFacility(muser);
    this.getRecentPatients(); // load recent patient list.

    // Pre-fill name search fields when provided by the caller.
    if (this.cmFunction?.LookupOptions?.InitialLastName) {
      this.lastname = this.cmFunction.LookupOptions.InitialLastName;
    }
    if (this.cmFunction?.LookupOptions?.InitialFirstName) {
      this.firstname = this.cmFunction.LookupOptions.InitialFirstName;
    }

    // Auto-load a specific patient's data and encounters on open (e.g. Merge Encounter
    // keeper lookup pre-loading the already-selected patient) without hiding the search form.
    const autoLoadOID = this.cmFunction?.LookupOptions?.AutoLoadPatientOID;
    if (autoLoadOID > 0 && !this.enteringPatientOID) {
      const autoParams: PatLUParams = {
        ...this.params,
        PatientOID: autoLoadOID,
      };
      this.getRecentEncounterWithFacilityRestriction(autoParams, null);
    }
    this.showAddToPatientTypeButtons = false;
    this.showButtonNewPatient = true;
    this.showButtonNewEncounter = true;

    if (this.cmFunction?.LookupOptions?.LookupTitle) {
      this.title += this.cmFunction?.LookupOptions?.LookupTitle;
    } else if (this.cmFunction?.DisplayName) {
      this.title += this.cmFunction?.DisplayName?.replace(' Entry', '').replace(' Inquiry', '');
    } else {
      // Select Encounter only (no function/episode lookup yet, typically when launched from worklist)
      this.title = this.title.replace(' - ', '');
    }

    this.subtitle = this.focusDefn ? this.focusDefn.Name : '';

    if (this.cmFunction.LookupOptions?.FormLevel) {
      this.setFormLevel(this.cmFunction.LookupOptions?.FormLevel);
    }

    if (this.cmFunction.LookupOptions?.ReadOnly) {
      this.setFormLevel('ReadOnly');
    }

    if (this.cmFunction.LookupOptions?.NonPatientDictionary) {
      this.nonPatientDictionary = this.cmFunction.LookupOptions?.NonPatientDictionary;
      this.showAddToPatientTypeButtons = true;
    }

    if (this.cmFunction.LookupOptions?.HideEventNumberField) {
      this.hideEventNumberField = true;
    }

    if (this.cmFunction.LookupOptions?.ShowFacilitySearch) {
      this.isFacilitySearchShown = true;
    }

    if (this.cmFunction.LookupOptions?.HideOptionOnlyFieldsWithData) {
      this.hideFieldsWithDataOnlyFieldDisplayed = true;
    }

    switch (this.cmFunction.FunctionCode) {
      case 'REG':
        this.newPatientButtonEnabledByDefault = true;
        break;
      case 'FEE':
        this.title = 'Patient lookup - Focus Encounter';
        this.hideFieldsWithDataOnlyFieldDisplayed = true;
        this.hideEventNumberField = true;
        this.isFacilitySearchShown = true;
        this.setFormLevel('Encounter');
        break;
      case 'FPE':
        this.title = 'Patient lookup - Focus Patient';
        this.setFormLevel('Patient');
        this.hideFieldsWithDataOnlyFieldDisplayed = true;
        break;
      case 'FCI': {
        // FCI (Focus Study Inquiry) is a combination of patient and encounter so we need additional information
        const formLevel = this.focusType === FunctionLevel.Patient ? 'Patient' : 'Encounter';
        this.setFormLevel(formLevel);
        // Different from FormLevel setting
        this.formLevel = 'Patient';
        this.isEncounterSelectionEnabled = true;
        this.showButtonCurrentEncounter = false;
        break;
      }
      case MidasFunctions.BE:
      case MidasFunctions.BI:
      case MidasFunctions.DTE:
      case MidasFunctions.DTI:
      case MidasFunctions.OBE:
      case MidasFunctions.OBI:
      case MidasFunctions.NNE:
      case MidasFunctions.NNI:
        // QM sub-modules (Blood Bank/Drug Therapy/Obstetrics/Neonatal) search by Facility, not Event Number.
        this.hideEventNumberField = true;
        this.isFacilitySearchShown = true;
        break;
    }

    // Reporting lookups name themselves as legacy does ("Episode lookup - ReporTrack"), after the per-function titles above.
    this.applyReportLookupTitle();

    this.centerButtons = !this.showAddToPatientTypeButtons;

    this.showButtonNewEncounter = this.authservice.hasFunctionOrWorklistFunctionSecurity('EE', true, false)
      ? this.showButtonNewEncounter
      : false;
  }

  /**
   * applyReportLookupTitle - a reporting lookup's own title. With `TitleHost`, the function definition decides the level
   * as legacy `PatientLookup.SetupReportingConfig` (`PatientLookup.vb:2091-2099`): Encounter level selecting episodes is
   * "Episode lookup", Encounter level otherwise "Encounter lookup", any other level "Patient lookup".
   */
  private applyReportLookupTitle(): void {
    const options = this.cmFunction?.LookupOptions;
    if (!options?.Title) return;
    this.title = options.Title;
    if (options.TitleHost && this.functionDefn) {
      const { Level, AllowSelectEpisode } = this.functionDefn;
      const level = Level === 'Encounter' ? (AllowSelectEpisode ? 'Episode' : 'Encounter') : 'Patient';
      this.title = `${level} lookup - ${options.TitleHost}`;
    }
  }

  /** ngOnDestroy - Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy(): void {
    this.closeValidationToast();
    if (this.messageRef) {
      this.messageRef.hide();
    }
    super.ngOnDestroy();
    this.spellCheckSet();
  }

  /**
   * setDefaultIdType - sets the id type to the user defaults
   *
   * @param muser : MidasUser
   */
  private setDefaultIdType(muser: MidasUser): void {
    if (muser?.Preferences?.DefaultIDLookup) {
      this.idtype = muser.Preferences.DefaultIDLookup;
    }
  }

  public checkFunctionAccess(funcCode: MidasFunctions): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
    inquiryFunctionCode: MidasFunctions;
    entryFunctionCode: MidasFunctions;
  } {
    const isFocusCodeMatch = funcCode === ('FEE,FPE' as MidasFunctions);
    if (isFocusCodeMatch) {
      funcCode = this.focusType === 'Encounter' ? 'FEE' : 'FPE';
      this.cmFunction.FunctionCode = funcCode;
    }

    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    const inquiryFunctionCode = this.authservice.cmFunctions.getViewFromEdit(funcCode);
    let entryFunctionCode = funcCode;

    return {
      hasEntryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === funcCode) ?? false,
      hasInquiryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === inquiryFunctionCode) ?? false,
      inquiryFunctionCode,
      entryFunctionCode,
    };
  }

  /**
   * setDefaultFacility - sets the facility to the user's primary facility if it is set.
   *
   * @param muser : MidasUser is the MidasUser for the default facility
   */
  private setDefaultFacility(muser: MidasUser): void {
    if (muser?.PrimaryFacility?.Name) {
      this.facility = muser.PrimaryFacility;
    }
  }

  /**  close - closes the form without saving  */
  public close(): void {
    this.closeValidationToast();
    this.modalRef.hide();
    this.closeAllToasts();
  }

  /** Close All Toast messages */
  private closeAllToasts(): void {
    this.toastr.toasts.forEach((message) => {
      this.toastr.clear(message.toastId);
    });
  }

  /**
   * checkHasContent - checks if there is content in a field (null and empty)
   *
   * @param item - the field to be checked
   * @return true if there is content in the string
   */
  private checkHasContent(item: string): boolean {
    return item?.length > 0;
  }

  /** okButtonFunction - route the correct OK button function depending on the functioncode */
  public okButtonFunction(): void {
    if (this.multiSelect) {
      this.emitMultiSelectDone();
      return;
    }
    if (!this.opening) {
      this.opening = true;
      if (!['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim())) {
        if (this.cmFunction?.LookupOptions?.ReadOnly) {
          this.cmFunction.FunctionCode = this.inquiryFunctionCode;
        }
      }
      if (this.cmFunction?.ClickAction === 'reportEncounterLookup') {
        this.openPatientLookupDocumentUtility();
      } else {
        switch (this.cmFunction.FunctionCode) {
          case 'REG':
          case 'REGI':
            this.openPatientRegistration();
            break;
          case 'NAV':
            this.openPatientExplorer();
            break;
            case 'CMDL':
              this.openPatientLookupDocumentUtility();
              break;
          default:
            this.openEncounterOrFocus(false, this.hasEntryAccess, this.hasInquiryAccess);
            break;
        }
      }
    }
  }
  //this function when the functioncode is CMDL and invokes patient lookup and encounter lookup
  openPatientLookupDocumentUtility() {
    // Current patient/encounter and Recent-row shortcuts all funnel through here. In multi-select
    // mode, add the pick to the running list instead of closing — the caller finishes via OK
    // (emitMultiSelectDone), same as checking rows in the search results table.
    if (this.multiSelect) {
      if (this.formLevel === 'Encounter') {
        if (this.selectedEncounter && !this.selectedEncountersMulti.some((e) => e.OID === this.selectedEncounter.OID)) {
          this.selectedEncountersMulti = [...this.selectedEncountersMulti, this.selectedEncounter];
        }
      } else if (this.selectedPatient && !this.selectedPatientsMulti.some((p) => p.OID === this.selectedPatient.OID)) {
        this.selectedPatientsMulti = [...this.selectedPatientsMulti, this.selectedPatient];
      }
      this.opening = false;
      return;
    }
    this.close();
    this.opening = false;
    this.patientservice.patientLookupDetails.next({
      ...this.selectedPatient,
      // AB#1762452: on the main Search path `selectedPatient` is taken from the
      // `getPatientInfoByParamsWithoutEnc` response, so it carries no `Encounters` — the encounters are
      // merged into a separate result graph and only ever reach `currentEncounters`, which is what this
      // modal's own encounters grid renders. Spreading `selectedPatient` alone therefore handed consumers
      // (Move Encounter, Merge Encounter) an empty encounter list even though the user could see
      // encounter rows in the modal. Prefer the patient's own encounters when the patient-row-click path
      // populated them, otherwise fall back to the rows the user was just looking at.
      Encounters: this.selectedPatient?.Encounters?.length
        ? this.selectedPatient.Encounters
        : this.currentEncounters ?? [],
      SelectedEncounter: this.selectedEncounter,
    });
  }

  /** Emits the checked rows for a multi-select caller (e.g. a report criteria picker) instead of
   *  the single-result patientLookupDetails stream existing callers use. */
  private emitMultiSelectDone(): void {
    this.close();
    this.opening = false;
    if (this.formLevel === 'Encounter') {
      // Stamp the owning patient's name onto each picked encounter — encounters have no name of
      // their own, and the caller displays "Start Date - Patient Name" per row.
      const patientName = this.selectedPatient?.Name ?? '';
      this.multiSelectDone.emit(this.selectedEncountersMulti.map((e) => ({ ...e, PatientName: patientName })));
    } else {
      this.multiSelectDone.emit(this.selectedPatientsMulti);
    }
  }

  /**
   * okButtonDisabled - determine button disabled state based on functioncode
   *
   * @returns true if button is disabled
   */
  public okButtonDisabled(): boolean {
    if (this.multiSelect) {
      return this.formLevel === 'Encounter' ? !this.selectedEncountersMulti?.length : !this.selectedPatientsMulti?.length;
    }
    return this.formLevel === 'Encounter'
      ? !this.selectedEncounter
      : !this.selectedPatient || !this.hasSecurityForPatient;
  }

  /**
   * getEncounterSelectionMode - gets the encounter select mode
   *
   * @returns a string of the encounter select mode or empty string if no select mode is enabled
   */
  public getEncounterSelectionMode(): string {
    if (this.multiSelect) return 'multiple';
    return this.isEncounterSelectionEnabled ? 'single' : '';
  }

  /** Routes the patients table's selection to whichever selection model is active. */
  public onPatientSelectionChange(value: PatLUResultsPatient | PatLUResultsPatient[]): void {
    if (this.multiSelect) {
      this.selectedPatientsMulti = (value as PatLUResultsPatient[]) ?? [];
    } else {
      this.selectedPatient = value as PatLUResultsPatient;
    }
  }

  /** Routes the encounters table's selection to whichever selection model is active. */
  public onEncounterSelectionChange(value: PatLUResultsEncounter | PatLUResultsEncounter[]): void {
    if (this.multiSelect) {
      this.selectedEncountersMulti = (value as PatLUResultsEncounter[]) ?? [];
    } else {
      this.selectedEncounter = value as PatLUResultsEncounter;
    }
  }

  /**
   * getDisabledEncounterStyle - get the background style for the row when it's disabled
   */
  public getDisabledEncounterStyle(): string {
    return !this.isEncounterSelectionEnabled ? '#F4F4F4' : '';
  }

  /**
   * setFormLevel - set the form level and other options that are dependent on form level information
   *
   * @param formLevel- takes the form level as a string
   */
  private setFormLevel(formLevel: 'Patient' | 'Encounter' | 'ReadOnly'): void {
    // set the stuff that happens at that particular form level
    switch (formLevel) {
      case 'Encounter':
        this.formLevel = formLevel;
        break;
      case 'Patient':
        this.formLevel = formLevel;
        this.newPatientButtonEnabledByDefault = false;
        this.isEncounterSelectionEnabled = false;
        this.showButtonCurrentEncounter = false;
        this.hideFieldsWithDataOnlyFieldDisplayed = false;
        if (this.cmFunction.FunctionCode === 'MRELE' || this.cmFunction.FunctionCode === 'MRELI') {
          this.hideEventNumberField = false;
        } else {
          this.hideEventNumberField = true;
        }
        this.isFacilitySearchShown = true;
        break;
      case 'ReadOnly':
        this.showNewNonPatientEntry = false;
        this.showButtonNewPatient = false;
        this.showButtonNewEncounter = false;
        break;
    }
  }

  /**
   * isIdSearch - checks if this is an active search by id.
   *
   * @return true if an id search is active
   */
  public isIdSearch(): boolean {
    if (this.isContainsNameSearch()) {
      return false;
    }
    if (this.checkHasContent(this.idnumber)) {
      return true;
    }
    return false;
  }

  /**
   * isNameSearchValid - checks if this is an active search by name.
   *
   * @return true if an event number search is active
   */
  public isNameSearchValid(): boolean {
    return (
      this.checkHasContent(this.firstname) ||
      this.checkHasContent(this.lastname) ||
      this.checkHasContent(this.firstnamecontains) ||
      this.checkHasContent(this.lastnamecontains)
    );
  }

  /**
   * isEventNumberSearch - checks if this is an active search by event number.
   *
   * @return true if an event number search is active
   */
  public isEventNumberSearch(): boolean {
    if (this.isContainsNameSearch()) {
      return false;
    }
    if (this.checkHasContent(this.eventnumber)) {
      return true;
    }
    return false;
  }

  /**
   * isContainsNameSearch - Is Detailed Name Search:
   *
   * @return boolean for determining if the extra fields for name searches are shown.
   */
  public isContainsNameSearch(): boolean {
    let result: boolean = null;
    const mUser = this.authservice.getUser();
    if (mUser?.PrivacyProfile?.BlockContainsLookup) {
      result = false;
    }

    if (result == null && this.moreclicked) {
      result = true;
    }
    if (result == null && (this.isNameSearchValid() || this.checkHasContent(this.dob))) {
      result = true;
    }
    if (result == null) {
      result = false;
    }

    if (result !== this.oldIsContainsNameSearch) {
      this.oldIsContainsNameSearch = result;
    }
    return result;
  }

  /**
   * isDOBShown - Is DOB Shown:
   *
   * @return boolean for determining if the the dob field is displayed.
   */
  public isDOBShown(): boolean {
    if (!this.isNameShown()) {
      return false;
    }

    return (
      this.authservice.getUser()?.PrivacyProfile?.BlockLookupByNumber ||
      this.moreclicked ||
      this.isNameSearchValid() ||
      this.checkHasContent(this.dob)
    );
  }

  /**
   * isDOBEnabled - Is DOB Enabled:
   *
   * @return boolean true if DOB field is enabled.
   */
  public isDOBEnabled(): boolean {
    if (this.isDOBShown()) {
      // this line isn't needed but is an extra check... commenting for unit tests if (this.isIdSearch()) { return false; }
      if (this.checkHasContent(this.eventnumber)) {
        return false;
      }
      return true;
    }
    return false;
  }

  /**
   * isFacilityDisabled - Is Facility Disabled:
   *
   * @return boolean for determining if the the Facility field is disabled.
   */
  public isFacilityDisabled(): boolean {
    return this.authservice.getUser()?.PrivacyProfile?.BlockLookupByNumber;
  }

  /**
   * isNameShown - Is Name Shown:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isNameShown(): boolean {
    const mUser = this.authservice.getUser();
    if (mUser?.PrivacyProfile?.BlockLookupByName) {
      return false;
    }
    return true;
  }

  /**
   * isMoreShown - Is More Shown:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isMoreShown(): boolean {
    const mUser = this.authservice.getUser();

    if (mUser?.PrivacyProfile?.BlockContainsLookup) {
      return false;
    }
    if (mUser?.PrivacyProfile?.BlockLookupByName) {
      return false;
    }

    return !this.isResetSearchShown();
  }

  /**
   * isResetSearchShown - Is ResetSearch Shown:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isResetSearchShown(): boolean {
    if (this.moreclicked) {
      return true;
    }
    if (this.isEventNumberSearch() || this.isIdSearch() || this.isNameSearchValid() || this.checkHasContent(this.dob)) {
      return true;
    }
    return false;
  }

  /**
   * isEntriesWithDataOnlyShown
   *
   * @return boolean for determining if the the field is displayed.
   */
  isEntriesWithDataOnlyShown(): boolean {
    let result = true;
    if (
      !this.checkHasContent(this.firstname) &&
      !this.checkHasContent(this.lastname) &&
      !this.checkHasContent(this.firstnamecontains) &&
      !this.checkHasContent(this.lastnamecontains) &&
      !this.checkHasContent(this.dob) &&
      !this.moreclicked
    ) {
      result = false;
    }

    if (result) {
      const mUser = this.authservice.getUser();

      if (mUser?.PrivacyProfile?.BlockHasDataLookup) {
        result = false;
      }

      if (this.hideFieldsWithDataOnlyFieldDisplayed) {
        result = false;
      }
    }
    if (result !== this.oldIsEntriesWithDataOnlyShown) {
      this.oldIsEntriesWithDataOnlyShown = result;
    }
    return result;
  }

  /**
   * isFacilityShown - Is Facility Shown:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isFacilityShown(): boolean {
    return this.isIdSearch() || !this.isNameShown() || this.isFacilitySearchShown;
  }

  /**
   * isEventNumberShown - Is EventNumber Shown:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isEventNumberShown(): boolean {
    if (!this.isNameShown()) {
      return true;
    }
    if (this.isContainsNameSearch()) {
      return false;
    }
    if (this.isIdSearch()) {
      return false;
    }
    if (this.hideEventNumberField) {
      return false;
    }
    return true;
  }

  /**
   * isEventNumberEnabled - Is EventNumber Enabled:
   *
   * @return boolean for determining if the the field is displayed.
   */
  isEventNumberEnabled(): boolean {
    if (this.isIdSearch()) {
      return false;
    }
    if (this.isNameSearchValid() || this.checkHasContent(this.dob)) {
      return false;
    }
    return true;
  }

  /**
   * isIDShown - Is ID Shown:
   *
   * @return boolean for determining if the id type and id number is shown.
   */
  isIDShown(): boolean {
    const mUser = this.authservice.getUser();
    if (mUser?.PrivacyProfile?.BlockLookupByNumber) {
      return false;
    }
    if (this.isContainsNameSearch()) {
      return false;
    }
    return true;
  }

  /**
   * selectCurrentPatient - loads the data for the current patient
   *
   * @param selEncounter - if the current encounter should be selected set this to true. Defaults to false.
   */
  selectCurrentPatient(selEncounter: boolean = false): void {
    this.closeAllToasts();

    // Prefer enteringPatientOID (explicitly scoped caller) over the app's last patient.
    const patientOIDToLoad = this.enteringPatientOID > 0
      ? this.enteringPatientOID
      : this.currentPatient?.Info?.PatientOID;

    if (patientOIDToLoad) {
      // Reset selected items
      this.resetSelectedPatient();

      const tPayload: PatLUParams = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        FunctionCode: this.entryFunctionCode,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        MaxToReturn: 50,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        PatientOID: patientOIDToLoad,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        IncorrectEncounterOID: this.cmFunction?.LookupOptions?.IncorrectEncounterOID ?? 0,
      };
      const viewFunction = this.inquiryFunctionCode;
      let inquiryParams = Object.assign({}, tPayload);
      inquiryParams.FunctionCode = viewFunction;

      this.subSink.sink = forkJoin([
        this.patientservice.lookUp(tPayload),
        this.patientservice.lookUp(inquiryParams),
      ]).subscribe(
        (response) => {
          for (let i = 0; i < response[0].Patients.length; i++) {
            // If original response has Encounters...
            if (response[0]?.Patients[i]?.Encounters) {
              // ... and inquiry response has Encounters, merge them
              if (response[1].Patients[i]?.Encounters && (this.hasEntryAccess || this.hasInquiryAccess)) {
                let combinedEncounters = [...response[0].Patients[i].Encounters, ...response[1].Patients[i].Encounters];
                response[0].Patients[i].Encounters = combinedEncounters;

                const uniqueEncounters = combinedEncounters.filter(
                  (encounter, index, self) => index === self.findIndex((e) => e.OID === encounter.OID)
                );
                response[0].Patients[i].Encounters = uniqueEncounters;
              }
            } else {
              response[0].Patients[i].Encounters = response[1].Patients[i].Encounters;
            }
          }

          this.results = this.cleanPatientResults(response[0]);
          this.isEncounterLoaded = true;
          this.selectedPatient = this.results.Patients[0];
          this.setCurrentPatient({ data: this.selectedPatient }, selEncounter);
          if (!['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim())) {
            this.cmFunction.LookupOptions.ReadOnly = this.cmFunction.FunctionCode.endsWith('I') ? true : false;
          }
          this.setCurrentEncounters();

          if (selEncounter) {
            if (this.cmFunction?.ClickAction === 'reportEncounterLookup' || this.cmFunction?.ClickAction === 'reportEpisodeLookup') {
              this.selectRecentPatient(this.selectedPatient);
            } else {
              for (let iEnc = 0; iEnc < this.selectedPatient?.Encounters.length; iEnc++) {
                if (this.selectedPatient.Encounters[iEnc]?.OID === this.currentPatient.Info.EncounterOID) {
                  this.selectedEncounter = this.selectedPatient.Encounters[iEnc];
                  this.openEncounterOrFocus(false, this.hasEntryAccess, this.hasInquiryAccess);
                }
              }
            }
          } else {
            this.selectRecentPatient(this.selectedPatient);
          }
        },
        (err) => console.log(err)
      );
    }
  }

  /**
   * newPatientButtonEnabled - has a patient search been performed or the new patient button enabled by default
   *
   * @returns boolean
   */
  newPatientButtonEnabled(): boolean {
    if (this.showButtonNewPatient) {
      if (!this.authservice.hasFunctionOrWorklistFunctionSecurity('REG', true, false)) {
        return false;
      }

      if (this.newPatientButtonEnabledByDefault || this.patientSearchClicked) {
        if (
          this.checkHasContent(this.firstname) ||
          this.checkHasContent(this.lastname) ||
          this.checkHasContent(this.firstnamecontains) ||
          this.checkHasContent(this.lastnamecontains) ||
          this.checkHasContent(this.dob) ||
          this.checkHasContent(this.idnumber) ||
          this.checkHasContent(this.idtype?.Name)
        )
          return true;
      }
    }
    return false;
  }

  /**
   * newEncounterButtonEnabled - Check to see if a patient has been selected
   * and if the user has security permissions for the patient and adding encounters
   *
   * @returns boolean
   */
  newEncounterButtonEnabled(): boolean {
    return (
      this.selectedPatient &&
      this.authservice.hasFunctionOrWorklistFunctionSecurity('EE', true, false) &&
      this.hasSecurityForPatient &&
      this.showButtonNewEncounter
    );
  }

  /**
   * getSearchStatusClass - get search status class
   *
   * @return string - either happy text or unhappy text based on the message.
   */
  getSearchStatusClass(): string {
    if (
      this.searchStatusMessage === 'No results found.' ||
      this.searchStatusMessage === 'Error encountered while searching.'
    ) {
      return 'unhappy-text';
    }
    return 'happy-text';
  }

  /**
   * isSearchPrivacyProfileValid checks to see if the search is allowed based off of the privacy profile settings.
   * It will pop up a warning toast at the top center of the screen if invalid.
   *
   * @return - boolean - Privacy Profile Validity
   */
  isSearchPrivacyProfileValid(): boolean {
    let violatedLastNameMinChars = false;
    let violatedFirstNameMinChars = false;
    let violatedContains = false;
    const mUser = this.authservice.getUser();
    if (mUser?.PrivacyProfile?.MinCharsFirstName > 0) {
      if (
        this.firstname.length > 0 ||
        this.firstnamecontains.length > 0 ||
        this.lastname.length > 0 ||
        this.lastnamecontains.length > 0
      ) {
        if (
          this.firstname.length < mUser?.PrivacyProfile?.MinCharsFirstName &&
          this.firstnamecontains.length < mUser?.PrivacyProfile?.MinCharsFirstName
        ) {
          violatedFirstNameMinChars = true;
        }
      }
    }
    if (mUser?.PrivacyProfile?.MinCharsLastName > 0) {
      if (
        this.firstname.length > 0 ||
        this.firstnamecontains.length > 0 ||
        this.lastname.length > 0 ||
        this.lastnamecontains.length > 0
      ) {
        if (
          this.lastname.length < mUser?.PrivacyProfile?.MinCharsLastName &&
          this.lastnamecontains.length < mUser?.PrivacyProfile?.MinCharsLastName
        ) {
          violatedLastNameMinChars = true;
        }
      }
    }
    if (mUser?.PrivacyProfile?.BlockContainsLookup) {
      if (this.lastname.includes('[') || this.firstname.includes('[')) {
        violatedContains = true;
      }
    }

    if (violatedContains || violatedFirstNameMinChars || violatedLastNameMinChars) {
      let title = null;
      let message = null;
      if (violatedContains) {
        title = 'Contains search is not supported with your privacy settings.';
      } else if (violatedFirstNameMinChars && violatedLastNameMinChars) {
        title =
          'Last Name must be at least ' +
          mUser?.PrivacyProfile?.MinCharsLastName +
          ' characters and First Name must be at least ' +
          mUser?.PrivacyProfile?.MinCharsFirstName +
          ' characters.';
        message = 'If the name is less than the minimum, then enter the entire Last Name and First Name.';
      } else if (violatedFirstNameMinChars) {
        title = 'First Name must be at least ' + mUser?.PrivacyProfile?.MinCharsFirstName + ' characters.';
        message = 'If the name is less than the minimum, then enter the entire Last Name and First Name.';
      } else if (violatedLastNameMinChars) {
        title = 'Last Name must be at least ' + mUser?.PrivacyProfile?.MinCharsLastName + ' characters.';
        message = 'If the name is less than the minimum, then enter the entire Last Name and First Name.';
      }
      this.toastService.genericToast(title, message, 'warning');
      return false;
    }
    return true;
  }

  /**
   * closeValidationToast - Closes the toast message if it is up
   *
   * @param event is the event if any.
   * @return boolean
   */
  closeValidationToast(event = null): boolean {
    if (event?.key === 'Enter') {
      return false;
    }
    this.toastr.clear();
  }

  /**
   * patientSearch - performs the patient search
   * NOTE: If the More... button is clicked for the purpose of doing a detailed dictionary search then we won't send id's into search.
   */
  patientSearch(): void {
    this.closeAllToasts();

    this.patientSearchClicked = true;
    // Hide Recents.
    this.isRecentShown = false;

    this.searchStatusMessage = 'Search underway, please wait...';
    // Reset selected items
    this.resetSelectedPatient();
    this.isSearchbyQMNo = false;
    // The code for restricting based on the name is weird.  The code always adds the begins with,
    // and the contains together with a [ before the contains.
    let lastname = this.lastname ? this.lastname : '';
    let firstname = this.firstname ? this.firstname : '';
    let dob = this.dob ? this.dob : '';
    let idnumber = this.idnumber ? this.idnumber : '';
    let eventnumber = this.eventnumber ? this.eventnumber : '';
    let idtype = 0;
    let facility = 0;
    if (this.idtype) {
      idtype = this.idtype.OID;
    }
    if (this.facility) {
      facility = this.facility.OID;
    }
    // trim search
    this.lastnamecontains = this.lastnamecontains.trim();
    this.firstnamecontains = this.firstnamecontains.trim();
    if (this.isContainsNameSearch()) {
      if (this.checkHasContent(this.lastnamecontains)) {
        lastname = lastname + '[' + this.lastnamecontains;
      }
      if (this.checkHasContent(this.firstnamecontains)) {
        firstname = firstname + '[' + this.firstnamecontains;
      }
      idtype = 0;
      idnumber = '';
      eventnumber = '';
      facility = 0;
    } else {
      dob = '';
    }
    // Search by Event Number
    if (this.isSearchPrivacyProfileValid()) {
      if (this.checkHasContent(eventnumber)) {
        /* Search by QM number for Quality Review Entry/Inquiry requires a different approach.
         One QM number will have multiple Quality Reviews. So search by QM number( For QR Entry/Inquiry) should always open Episode Selection fist*/
        if (this.cmFunction.LookupOptions?.SearchByQMNumber) {
          this.searchByQMNumber(this.cmFunction.FunctionCode, this.eventnumber);
        } else {
          let inquiryResponse;
          this.subSink.sink = this.patientservice
            .lookUpByFunction(this.entryFunctionCode, this.eventnumber)
            .pipe(
              concatMap((response1) =>
                this.patientservice.lookUpByFunction(this.inquiryFunctionCode, this.eventnumber).pipe(
                  map((response2) => ({ response1, response2 })) // Combine responses
                )
              )
            )
            .subscribe(
              ({ response1, response2 }) => {
                let finalResponse;
                if (response1?.EpisodeOID > 0) {
                  finalResponse = response1;
                } else if (response2?.EpisodeOID > 0) {
                  finalResponse = response2;
                } else {
                  finalResponse = { episode: 0 }; // Default case
                }
                if (finalResponse?.EncounterOID && finalResponse?.PatientOID && finalResponse?.FunctionCode) {
                  this.subSink.sink = this.encounterService
                    ?.getEncounter(finalResponse?.EncounterOID, finalResponse?.PatientOID, finalResponse?.FunctionCode)
                    ?.subscribe((response) => {
                      const newFacility = response?.Data?.Facility?.Name;
                      this.isFacilityRestricted(newFacility).subscribe((res) => {
                        inquiryResponse = res;
                      });
                    });
                }
                // this.isFacilityRestricted(finalResponse?.EncounterOID)
                if (finalResponse?.EpisodeOID > 0) {
                  // Episode found
                  this.encounterOID = finalResponse.EncounterOID ?? 0;
                  this.patientOID = finalResponse.PatientOID ?? 0;
                  this.episodeOID = finalResponse.EpisodeOID ?? 0;
                  this.nonpatientName = finalResponse.NonPatientName ? finalResponse.NonPatientName : '';
                  const nv = new Navigation(
                    this.toastr,
                    this.toastService,
                    this.router,
                    this.authservice,
                    this.modalService,
                    this.openitemsService,
                    this.lockingService,
                    this.encounterService,
                    this.qmService,
                    this.neonatalService
                  );
                  // Check sub-level securities
                  if (finalResponse.IsSecured) {
                    // If secured, check if user should be re-directed to lookup function
                    if (this.authservice.allowLookupForSecuredEntry(this.cmFunction.FunctionCode)) {
                      // Redirect user to Episode Lookup
                      const lookupFunctionCode = this.inquiryFunctionCode;
                      // Medical Records (MRE/MRI) requires FocusOID (Focus Definition OID) for navigation.
                      // Other modules don't use formOID, so default to 0.
                      const formOID = (lookupFunctionCode === MidasFunctions.MRE || lookupFunctionCode === MidasFunctions.MRI)
                        ? (finalResponse.FocusOID ?? 0)
                        : 0;
                      nv.navigate(
                        lookupFunctionCode,
                        this.patientOID,
                        this.encounterOID,
                        this.episodeOID,
                        this.nonpatientName,
                        this.messageRef,
                        this.modalRef,
                        this.navParams,
                        formOID
                      );
                      this.searchStatusMessage = 'Opening module form.';
                    } else {
                      // Episode is blocked by sub-level securities
                      this.searchStatusMessage = 'No results found.';
                    }
                  } else {
                    // Launch module
                    let funcsCode;
                    if (!this.hasEntryAccess && this.hasInquiryAccess && (inquiryResponse ?? true)) {
                      funcsCode = this.inquiryFunctionCode;
                    }
                    const targetFunctionCode = funcsCode ?? finalResponse?.FunctionCode;
                    // Medical Records (MRE/MRI) requires FocusOID (Focus Definition OID) for navigation.
                    // Other modules don't use formOID, so default to 0.
                    const formOID = (targetFunctionCode === MidasFunctions.MRE || targetFunctionCode === MidasFunctions.MRI)
                      ? (finalResponse.FocusOID ?? 0)
                      : 0;
                    nv.navigate(
                      funcsCode ?? finalResponse?.FunctionCode,
                      this.patientOID,
                      this.encounterOID,
                      this.episodeOID,
                      this.nonpatientName,
                      this.messageRef,
                      this.modalRef,
                      this.navParams,
                      formOID
                    );
                    this.searchStatusMessage = 'Opening module form.';
                  }
                } else {
                  // Episode not found
                  this.searchStatusMessage = 'No results found.';
                }
              },
              (err) => {
                this.searchStatusMessage = 'Error encountered while searching.';
                console.log(err);
              }
            );
        }
      } else {
        this.params = {
          // eslint-disable-next-line @typescript-eslint/naming-convention
          LastName: lastname,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          FirstName: firstname,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          MaxToReturn: 50,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          ExistingDataOnly: this.existingdataonly,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          BirthDate: dob,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          FacilityOID: facility,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          IDTypeOID: idtype,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          IDNumber: idnumber,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          IsReportFunction: false,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          IncorrectEncounterOID: this.cmFunction?.LookupOptions?.IncorrectEncounterOID ?? 0,
          // eslint-disable-next-line @typescript-eslint/naming-convention
          FunctionCode: this.entryFunctionCode,
          PatientOID: 0,
        };
        // to display first patient encounters by default on initial load of patient lookup
        const accessRights = this.checkFunctionAccess(this.cmFunction.FunctionCode);
        this.hasEntryAccess = accessRights.hasEntryAccess;
        this.hasInquiryAccess = accessRights.hasInquiryAccess;
        if (this.hasInquiryAccess && !this.hasEntryAccess) {
          this.cmFunction.FunctionCode = this.authservice.cmFunctions.getViewFromEdit(this.cmFunction.FunctionCode);
        }
        const viewFunction = this.inquiryFunctionCode;
        let inquiryParams = Object.assign({}, this.params);
        inquiryParams.FunctionCode = viewFunction;
        this.patientservice.apiPatientService
          .getPatientInfoByParamsWithoutEnc(this.params)
          .pipe(
            switchMap((firstRes) => {
              if (firstRes?.Patients) {
                this.params.PatientOID = firstRes.Patients[0]?.OID;
                inquiryParams.PatientOID = firstRes.Patients[0]?.OID;
              }
              return forkJoin([
                this.patientservice.lookUp(this.params),
                this.patientservice.lookUp(inquiryParams),
              ]).pipe(
                switchMap((secondRes) =>
                  this.checkPatientSecurity(
                    this.params.PatientOID,
                    accessRights.entryFunctionCode,
                    accessRights.inquiryFunctionCode,
                    this.hasEntryAccess,
                    this.hasInquiryAccess
                  ).pipe(
                    map((security) => ({
                      patientWithoutEncounterValue: firstRes,
                      firstPatientEncounterValue: secondRes,
                      UserSecurity: security,
                    }))
                  )
                )
              );
            })
          )
          .subscribe(({ patientWithoutEncounterValue, firstPatientEncounterValue, UserSecurity }) => {
            this.results = this.cleanPatientResults(patientWithoutEncounterValue);
            if (!patientWithoutEncounterValue?.Patients) {
              this.searchStatusMessage = 'No results found.';
              this.results = {};
            } else {
              this.firstPatientEncounter = true;
              this.selectedPatient = this.results.Patients[0];
              if (this.hasEntryAccess && !UserSecurity.entrySecurityMessage) {
                this.hasSecurityForPatient = false;
                if(this.cmFunction.LookupOptions){
                this.cmFunction.LookupOptions.ReadOnly = this.cmFunction.FunctionCode.endsWith('I') ? true : false;
                }
              } else if (!UserSecurity.inquirySecurityMessage) {
                this.setSecurityResponse(false,this.cmFunction.FunctionCode);
              }
              if (!UserSecurity.hasEntryAccess && !UserSecurity.hasInquiryAccess) {
                this.hasSecurityForPatient = false;
                // There is a message regarding Security For Patient
                this.securityModalOptions.initialState.title =
                  UserSecurity.entrySecurityMessage || UserSecurity.inquirySecurityMessage;
                this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
              } else {
                for (let i = 0; i < firstPatientEncounterValue[0]?.Patients?.length; i++) {
                  if (this.hasEntryAccess || this.hasInquiryAccess) {
                    // ... and inquiry response has Encounters, merge them
                    if (firstPatientEncounterValue[0]?.Patients[i]?.Encounters) {
                      if (firstPatientEncounterValue[1]?.Patients[i]?.Encounters) {
                        let combinedEncounters = [
                          ...firstPatientEncounterValue[0].Patients[i].Encounters,
                          ...firstPatientEncounterValue[1].Patients[i].Encounters,
                        ];
                        const uniqueEncounters = combinedEncounters.filter(
                          (encounter, index, self) => index === self.findIndex((e) => e.OID === encounter.OID)
                        );
                        firstPatientEncounterValue[0].Patients[i].Encounters = uniqueEncounters;
                      }
                    } else {
                      firstPatientEncounterValue[0].Patients[i].Encounters =
                        firstPatientEncounterValue[1].Patients[i].Encounters;
                    }
                  }
                }
                this.inquiryFunctionCode = this.entryFunctionCode === 'NAV' ? 'NAV' : this.inquiryFunctionCode;
                if (firstPatientEncounterValue[0].Patients[0].Encounters) {
                  this.hasSecurityForPatient = true;
                  this.setCurrentEncounters(firstPatientEncounterValue[0].Patients[0].Encounters);
                } else {
                  this.hasSetCurrentPatient = true;
                  this.hasSecurityForPatient =
                    this.selectedPatient && !firstPatientEncounterValue[0].Patients[0].Encounters ? true : false;
                  this.setCurrentEncounters();
                }
                // to display first patient encounters by default on initial load of patient lookup
              }
              this.hasSetCurrentPatient = true;
            }
          });
      }
    }
  }
  public getRecentEncounterWithFacilityRestriction(params, curentPatient?) {
    const viewFunction = this.inquiryFunctionCode;
    let inquiryParams = Object.assign({}, params);

    inquiryParams.FunctionCode = viewFunction;

    this.subSink.sink = forkJoin([
      this.patientservice.lookUp(params),
      this.patientservice.lookUp(inquiryParams),
    ]).subscribe(
      (response) => {
        for (let i = 0; i < response[0]?.Patients?.length; i++) {
          if (this.securityResponseValue) {
            response[0].Patients[i].Encounters = null;
          } else {
            if (this.hasEntryAccess || this.hasInquiryAccess) {
              // ... and inquiry response has Encounters, merge them
              if (response[0]?.Patients[i]?.Encounters) {
                if (response[1]?.Patients[i]?.Encounters) {
                  let combinedEncounters = [
                    ...response[0].Patients[i].Encounters,
                    ...response[1].Patients[i].Encounters,
                  ];
                  const uniqueEncounters = combinedEncounters.filter(
                    (encounter, index, self) => index === self.findIndex((e) => e.OID === encounter.OID)
                  );
                  response[0].Patients[i].Encounters = uniqueEncounters;
                }
              } else {
                response[0].Patients[i].Encounters = response[1].Patients[i].Encounters;
              }
            }
          }
        }
        this.inquiryFunctionCode = this.entryFunctionCode === 'NAV' ? 'NAV' : this.inquiryFunctionCode;
        if (curentPatient) {
          const patientDetails = this.cleanPatientResults(response[0]);

          if (!patientDetails?.Patients) {
            this.searchStatusMessage = 'No results found.';
            return;
          }

          // No prior search in this modal instance — bootstrap results from the fresh API
          // response so the encounter mapping below can proceed. This is the common path for
          // the "Encounter to keep" lookup where the user selects from recents without searching.
          if (!this.results?.Patients) {
            this.results = patientDetails;
          }

          const patientMap = new Map();
          let selectedPatientEncounter = null;

          this.results.Patients.forEach((p) => {
            patientMap.set(p.Name + p.OID, p);
          });
          patientDetails.Patients.forEach((sourcePatient) => {
            const patientWithEncounter = patientMap.get(curentPatient + sourcePatient.OID);
            if (patientWithEncounter) {
              patientWithEncounter.Encounters = sourcePatient.Encounters;
              selectedPatientEncounter = patientWithEncounter;
            }
          });
          this.selectedPatient = this.results.Patients[selectedPatientEncounter.ID];
        } else {
          this.results = this.cleanPatientResults(response[0]);
          if (!this.results?.Patients) {
            this.searchStatusMessage = 'No results found.';
            return;
          }
          this.selectedPatient = this.results.Patients[0];
        }
        this.hasSetCurrentPatient = true;
        this.setCurrentEncounters();

        let encOpened = false;
        if (this.selectedRecent?.EncOID && this.selectedPatient?.Encounters?.length) {
          for (let iEnc = 0; iEnc < this.selectedPatient?.Encounters?.length; iEnc++) {
            if (this.selectedPatient.Encounters[iEnc].OID === this.selectedRecent.EncOID) {
              this.selectedEncounter = this.selectedPatient.Encounters[iEnc];
              if (this.functionCode === 'CMDL' || this.cmFunction?.ClickAction === 'reportEncounterLookup') {
                this.openPatientLookupDocumentUtility();
              } else {
                this.openEncounterOrFocus(true, this.hasEntryAccess, this.hasInquiryAccess);
              }
              encOpened = true;
            }
          }
        }
        if (!encOpened) {
          this.closeRecents();
        }

        if (!this.results.Patients) {
          this.searchStatusMessage = 'No results found.';
        }
      },
      (err) => {
        this.searchStatusMessage = 'Error encountered while searching.';
        console.log(err);
      }
    );
  }
  checkPatientSecurity(
    patientOID: number,
    entryFunctionCode: MidasFunctions,
    inquiryFunctionCode: MidasFunctions,
    hasEntryAccess: boolean,
    hasInquiryAccess: boolean
  ): Observable<PatientSecurityResult> {
    const messages: Observable<string>[] = [];

    if (entryFunctionCode) {
      messages.push(this.coreService.userHasSecurityForPatient(entryFunctionCode, patientOID));
    }

    if (inquiryFunctionCode) {
      messages.push(this.coreService.userHasSecurityForPatient(inquiryFunctionCode, patientOID));
    }

    if (messages.length === 0) {
      // No function codes available
      return of({
        hasEntryAccess: false,
        hasInquiryAccess: false,
        entrySecurityMessage: null,
        inquirySecurityMessage: null,
        recommendedFunctionCode: null,
      });
    }

    return forkJoin(messages).pipe(
      map((responses) => {
        let entrySecurityMessage = '';
        let inquirySecurityMessage = '';

        let responseIndex = 0;
        if (entryFunctionCode) {
          entrySecurityMessage = responses[responseIndex++];
        }
        if (inquiryFunctionCode) {
          inquirySecurityMessage = responses[responseIndex];
        }

        return {
          hasEntryAccess: hasEntryAccess && entryFunctionCode && entrySecurityMessage === '',
          hasInquiryAccess: hasInquiryAccess && inquiryFunctionCode && inquirySecurityMessage === '',
          entrySecurityMessage,
          inquirySecurityMessage,
        };
      })
    );
  }

  public getEncounterWithFacilityRestriction(params, currentPatient?) {
    const viewFunctions = this.inquiryFunctionCode;
    let inquiryParams = Object.assign({}, params);
    inquiryParams.FunctionCode = viewFunctions;

    this.subSink.sink = forkJoin([
      this.patientservice.lookUp(params),
      this.patientservice.lookUp(inquiryParams),
    ]).subscribe(
      (response) => {
        // User may only have inquiry access for select facilities.  Due to the merging of menu items within web application, encounters
        //  from inquiry-only facilities will not qualify for users that have both entry/inquiry access to a given function.  This is because
        //  we select the highest level function access (entry) in these cases, but facility restriction validations are executed deep in
        //  the Cache patient lookup code and rely on exact function code (inquiry, in this case).
        //
        // If this is an ENTRY function, run another lookup for the inquiry function and merge encounter results.

        // Update params

        // Execute lookup
        // Patients[] array should be the same for each response - Loop them and merge Encounters[] array
        for (let i = 0; i < response[0]?.Patients?.length; i++) {
          // If original response has Encounters...
          if (this.hasEntryAccess || this.hasInquiryAccess) {
            // ... and inquiry response has Encounters, merge them
            if (response[0]?.Patients[i]?.Encounters) {
              if (response[1]?.Patients[i]?.Encounters) {
                let combinedEncounters = [...response[0].Patients[i].Encounters, ...response[1].Patients[i].Encounters];
                const uniqueEncounters = combinedEncounters.filter(
                  (encounter, index, self) => index === self.findIndex((e) => e.OID === encounter.OID)
                );
                response[0].Patients[i].Encounters = uniqueEncounters;
              }
            } else {
              response[0].Patients[i].Encounters = response[1].Patients[i].Encounters;
            }
          }
        }

        const patientDetails = this.cleanPatientResults(response[0]);

        if (!patientDetails?.Patients || !this.results?.Patients) {
          this.searchStatusMessage = 'No results found.';
          return;
        }

        const patientMap = new Map();
        let selectedPatientEncounter = null;

        this.results.Patients.forEach((p) => {
          patientMap.set(p.Name + p.OID, p);
        });

        patientDetails.Patients.forEach((sourcePatient) => {
          const patientWithEncounter = patientMap.get(currentPatient + sourcePatient.OID);
          if (patientWithEncounter) {
            patientWithEncounter.Encounters = sourcePatient.Encounters;
            selectedPatientEncounter = patientWithEncounter;
          }
        });
        this.selectedPatient = this.results.Patients[selectedPatientEncounter.ID];
      },
      (err) => {
        this.searchStatusMessage = 'Error encountered while searching.';
        console.log(err);
      }
    );
  }
  /** search by QM number for the Function Codes QAR ad QARI only*
    One QM Number may have multiple Quality Reviews. So Search by QM number for Quality Review Entry/Inquiry
    should open Episode Selection first*/
  public searchByQMNumber(functionCode: MidasFunctions, eventNumber: string): void {
    let newEenetNumber = eventNumber;
    this.isSearchbyQMNo = true;
    this.subSink.sink =
      // this.patientservice
      //   .lookUpByFunction(functionCode, eventNumber)
      //   .pipe(
      //     take(1),
      //     switchMap((response) => this.getEpisodeForQMNumber(response))
      //   )
      //   .subscribe();
      this.patientservice
        .lookUpByFunction(this.entryFunctionCode, newEenetNumber)
        .pipe(
          concatMap((response1) =>
            this.patientservice.lookUpByFunction(this.inquiryFunctionCode, newEenetNumber).pipe(
              map((response2) => ({ response1, response2 })) // Combine responses
            )
          )
        )
        .subscribe(({ response1, response2 }) => {
          let finalResponse;
          if (response1?.EpisodeOID > 0) {
            finalResponse = response1;
          } else if (response2?.EpisodeOID > 0) {
            finalResponse = response2;
          } else {
            finalResponse = { episode: 0 }; // Default case
          }
          this.getEpisodeForQMNumber(finalResponse);
        });
  }

  /**
   * getEpisodeForQMNumber - get episode and perform actions
   * @param response - api response of lookUpByFunction
   * @returns - observable<unknown>
   */
  private getEpisodeForQMNumber(response: PatLUResultsFunctionSpecific): Observable<unknown> {
    const userOID = this.authservice.getUser().OID;
    let focusDefnOID = 0;
    let addlParams: EpisodeLUParameters = {};
    if (response?.EpisodeOID > 0) {
      // Episode found
      this.patientOID = response.PatientOID ?? 0;
      this.episodeOID = response.EpisodeOID ?? 0;
      this.nonpatientName = response.NonPatientName ? response.NonPatientName : '';
      // For QAR /QARI, we need to pass this.episodeOID to encounterOID to get the Episodes, once We get the episodes, we will flip it back to the original Encounter OID
      this.encounterOID = response.EpisodeOID ?? 0; //

      // Check sub-level securities
      // return
      this.coreService
        .getEpisodes(
          response?.FunctionCode,
          this.encounterOID,
          this.patientOID,
          userOID,
          focusDefnOID,
          true,
          addlParams
        )
        .pipe
        // tap((episodeResponse) => this.actionAfterGettingEpisodes(episodeResponse, response)),
        // catchError((err) => {
        //   // console.log('ee',err)
        //   this.searchStatusMessage = 'Error encountered while searching.';
        //   console.log(err);
        //   return throwError(err);
        // })
        ()
        .subscribe((respons) => {
          this.actionAfterGettingEpisodes(respons, response);
          this.newestFlag = false;
        });
    } else {
      // Episode not found
      this.searchStatusMessage = 'No results found.';
    }
    return of(null);
  }

  /**
   * actionAfterGettingEpisodes
   * @param episodeResponse - api response of getEpisodes
   * @param response - api response of lookUpByFunction
   */
  actionAfterGettingEpisodes(episodeResponse: EpisodeLUResults, response: PatLUResultsFunctionSpecific) {
    if (episodeResponse.Episodes) {
      // direct user to appropriate episode select modal if any episodes are available, given sub-level securities
      //  otherwise, skip selection screen and open form
      // Search by QM number for Quality review will have this special function codes coming from the API response
      // Need to trim that '-SPEC' from the Function code and send the original Function code
      // Also, need to flip back this.encounter ID to Reponse.EncounterOID so that the subsequent functions
      // like OpenModuleForm and Patient Demographics works as normal.
      if (episodeResponse.FunctionCode.includes('QAR-SPEC')) {
        episodeResponse.FunctionCode = MidasFunctions.QAR;
      } else if (episodeResponse.FunctionCode.includes('QARI-SPEC')) {
        episodeResponse.FunctionCode = MidasFunctions.QARI;
      }

      this.encounterOID = response.EncounterOID ?? 0;
      episodeResponse.EncounterOID = response.EncounterOID;
      const episodes = episodeResponse.Episodes;
      this.toggleFormsFlag = false;
      if (episodes.length >= 0) {
        this.openEpisodeSelection(episodeResponse);
        //}
      } else {
        // EncounterOID: number,
        // // eslint-disable-next-line @typescript-eslint/naming-convention
        // PatientOID: number,
        // // eslint-disable-next-line @typescript-eslint/naming-convention
        // EpisodeOID: number,
        // // eslint-disable-next-line @typescript-eslint/naming-convention
        // NonPatientName: string,
        // // eslint-disable-next-line @typescript-eslint/naming-convention
        // FunctionCodeOverride: MidasFunctions = null
        this.openModuleForm(this.encounterOID, this.patientOID, 0, '');
      }
    } else {
      // Episode not found
      this.searchStatusMessage = 'No results found.';
    }
  }

  /** Load a previous batch of patients */
  loadPreviousPatient(): void {
    // Reset selected items
    this.resetSelectedPatient();

    if (this.results.PreviousExists) {
      this.subSink.sink = this.patientservice.lookUpPrevious().subscribe(
        (response) => {
          this.results = this.cleanPatientResults(response);
        },
        (err) => console.log(err)
      );
    }
  }

  /** Load the net set of patients */
  loadNextPatient(): void {
    // Reset selected items
    this.resetSelectedPatient();

    if (this.results.NextExists) {
      this.subSink.sink = this.patientservice.lookUpNext().subscribe(
        (response) => {
          this.results = this.cleanPatientResults(response);
        },
        (err) => console.log(err)
      );
    }
  }

  /** Gets the list of recent patients, run on initialization of the component */
  getRecentPatients(): void {
    this.subSink.sink = this.patientservice.lookUpRecent().subscribe(
      (response) => {
        if (response) {
          // Synthetically create an ID field to key off of for the patient selection.
          for (let i = 0; i < response.RecentPatients.length; i++) {
            // Cannot type correctly due to synthetic ID.
            // (response.RecentPatients[i] as RecentPatient).ID = i;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (response.RecentPatients[i] as any).ID = i;
          }
          this.recentresults = response;
        }
      },
      (err) => {
        this.recentresults = {};
        console.log(err);
      }
    );
  }

  /** showRecents will show the recent patient list. */
  showRecents(): void {
    this.closeAllToasts();
    this.isRecentShown = true;
    this.isSearchbyQMNo = false;
    this.cmFunction.FunctionCode = this.entryFunctionCode;
  }

  /** cleanPatientResults adds a unique identifier to each patient record for the purpose of tracking the patient. */
  cleanPatientResults(results: PatLUResults): PatLUResults {
    if (results.Patients) {
      // Synthetically create an ID field to key off of for the patient selection.
      for (let i = 0; i < results.Patients.length; i++) {
        // Cannot type correctly due to synthetic ID.
        // (results.Patients[i] as RecentPatient).ID = i;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (results.Patients[i] as any).ID = i;
      }
    }

    return results;
  }

  /** close off the recent patient list */
  closeRecents(): void {
    this.closeAllToasts();
    this.isRecentShown = false;
  }

  /** clear the recent patient list */
  clearRecents(): void {
    this.closeAllToasts();

    this.showClearRecentsModal();

    this.subSink.sink = this.modalService.onHidden
      .pipe(
        take(1),
        filter(() => this.messageRef.content.formsaved && this.messageRef.content.value === 'clear'),
        tap(() => {
          this.closeRecents();
          this.recentresults = {};
        }),
        switchMap(() => this.patientservice.clearRecent())
      )
      .subscribe();
  }

  /** intialize and show the clear recent modal */
  private showClearRecentsModal(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Clear Recents',
        message: 'Continue?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Clear Recents', value: 'clear', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /**
   * hasRecentResults returns true if there are recent patients
   *
   * @return boolean - true if there are recent patients loaded, otherwise false.
   */
  hasRecentResults(): boolean {
    return this.recentresults?.RecentPatients?.length > 0;
  }

  /** True when the caller pre-selected a patient — search fields and recents are locked. */
  get isSearchLocked(): boolean {
    return (this.cmFunction?.LookupOptions?.AutoLoadPatientOID ?? 0) > 0;
  }

  spellCheckSet() {
    let functionCode;
    this.helpService.routeNo.subscribe((res) => {
      functionCode = res;
    });
    // eslint-disable-next-line @typescript-eslint/dot-notation
    if (this.cmFunction.FunctionCode !== 'FEE' && functionCode === 'FEE' && window['shouldRunSpellcheck'] === false) {
      // eslint-disable-next-line @typescript-eslint/dot-notation
      window['shouldRunSpellcheck'] = true;
    }
  }

  /**
   * Has Current Encounters: Boolean for determining if the selected patient has encounters.
   *
   * @return boolean: true if there are current encounters
   */
  get hasCurrentEncounters(): boolean {
    return this.currentEncounters?.length > 0;
  }

  /**
   * is 'No Encounters to show' message shown: Boolean for determining if 'No Encounters to show' message is displayed
   *
   * @returns boolean: true if patient is not selected, or service call and assignment is not completed in
   * setCurrentPatient method, or has no Current Encounter
   */
  get isNoEncountersMessageShown(): boolean {
    // AB#1771065: Hide the "No Encounters" message when encounters are blocked by privacy profile
    if (this.shouldBlockEncountersForPatientLevel()) {
      return true;
    }

    // special handling for when lookup is launched from worklist entry
    if (_toLower(location.hash).indexOf('worklist') > 0 && this.enteringPatientOID && this.currentPatient) {
      return this.hasCurrentEncounters;
    } else {
      return !this.selectedPatient || !this.hasSetCurrentPatient || this.hasCurrentEncounters;
    }
  }

  functionCodeInquiryAccess() {
    this.functionCode = this.cmFunction.FunctionCode;
    if (this.cmFunction.FunctionCode.endsWith('I')) {
      this.functionCode = this.authservice.cmFunctions.getEditFromView(this.cmFunction.FunctionCode) as MidasFunctions;
      this.cmFunction.FunctionCode = this.functionCode;
    }
  }
  /**
   * setCurrentPatient - sets the current patient on click.
   *
   * @param event - the Event identifier for setting the current patient (from PrimeNg on Select)
   */
  setCurrentPatient(event, isSelectedEncounter: boolean = false): void {
    this.closeAllToasts();
    this.functionCodeInquiryAccess();
    this.hasSetCurrentPatient = false;
    const accessRights = this.checkFunctionAccess(this.cmFunction.FunctionCode);
    this.hasEntryAccess = accessRights.hasEntryAccess;
    this.hasInquiryAccess = accessRights.hasInquiryAccess;
    if (this.hasInquiryAccess && !this.hasEntryAccess) {
      this.cmFunction.FunctionCode = this.authservice.cmFunctions.getViewFromEdit(this.cmFunction.FunctionCode);
    }
    if (this.isPatientLevel()) {
      // Check Security for Registration
      this.subSink.sink = this.checkPatientSecurity(
        event.data.OID,
        this.entryFunctionCode,
        this.inquiryFunctionCode,
        this.hasEntryAccess,
        this.hasInquiryAccess
      ).subscribe((securityResult) => {
        if (!securityResult.hasEntryAccess && !securityResult.hasInquiryAccess) {
          this.hasSecurityForPatient = false;
          this.resetCurrentEncounters();
          this.securityModalOptions.initialState.title =
            securityResult.entrySecurityMessage || securityResult.inquirySecurityMessage;
          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
          return;
        }
        if (this.hasEntryAccess && !securityResult.entrySecurityMessage) {
          this.hasSecurityForPatient = true;
          if (this.cmFunction?.LookupOptions?.ReadOnly) {
            this.cmFunction.LookupOptions.ReadOnly = false;
          }
          this.params.PatientOID = event?.data?.OID;
          this.params.FunctionCode = accessRights.entryFunctionCode;
          this.getRecentEncounterWithFacilityRestriction(this.params, event.data.Name);
          this.setCurrentEncounters(event.data.Encounters);
        } else {
          this.hasSecurityForPatient = true;
          this.params.PatientOID = event?.data?.OID;
          this.params.FunctionCode = accessRights.inquiryFunctionCode;
          this.getRecentEncounterWithFacilityRestriction(this.params, event.data.Name);
          this.setCurrentEncounters(event.data.Encounters);
          this.setSecurityResponse(false,this.params.FunctionCode );
        }
        this.hasSetCurrentPatient = true;
      });
    } else {
      // Not Registration
      this.subSink.sink = this.checkPatientSecurity(
        event.data.OID,
        this.entryFunctionCode,
        this.inquiryFunctionCode,
        this.hasEntryAccess,
        this.hasInquiryAccess
      ).subscribe((response) => {
        if (!response.hasEntryAccess && !response.hasInquiryAccess) {
          this.hasSecurityForPatient = false;
          this.isEncounterLoaded = false;
          this.resetCurrentEncounters();

          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
          return;
        }
        if (this.hasEntryAccess && !response.entrySecurityMessage) {
          this.isEncounterLoaded = false;
          if (this.cmFunction?.LookupOptions?.ReadOnly) {
            this.cmFunction.LookupOptions.ReadOnly = false;
          }
          this.params.PatientOID = event?.data?.OID;
          this.params.FunctionCode = accessRights.entryFunctionCode;
          this.getRecentEncounterWithFacilityRestriction(this.params, event.data.Name);
        } else if (!response.inquirySecurityMessage && accessRights.inquiryFunctionCode) {
          this.isEncounterLoaded = true;
          this.params.PatientOID = event?.data?.OID;
          this.params.FunctionCode = accessRights.inquiryFunctionCode;
          this.getRecentEncounterWithFacilityRestriction(this.params, event.data.Name);
          this.setSecurityResponse(false,this.params.FunctionCode);
        }
        // the below block code is added for reg bug 1202550 but in 11.2.1 we need to change according to the code
        if (isSelectedEncounter) {
          for (let iEnc = 0; iEnc < this.selectedPatient?.Encounters.length; iEnc++) {
            if (this.selectedPatient.Encounters[iEnc]?.OID === this.currentPatient.Info.EncounterOID) {
              this.selectedEncounter = this.selectedPatient.Encounters[iEnc];
            }
          }
        }
        this.hasSetCurrentPatient = true;
      });
    }
  }

  /**
   * Set the encounters after a patient has been selected.
   *
   * @param encounters
   */
  setCurrentEncounters(encounters: PatLUResultsEncounter[] = []): void {
    this.selectedEncounter = null;
    if (encounters.length === 0) {
      encounters = this.selectedPatient.Encounters;
    }

    // AB#1771065: Block encounters for patient-level functions when privacy profile requires it
    // Matches legacy PatientLookup.vb behavior where encounters are hidden when:
    // MidasObj.CurrentFunction.Level = FunctionLevel.Patient AND BlockEncDispPatLevelFunc = true
    if (this.shouldBlockEncountersForPatientLevel()) {
      this.resetCurrentEncounters();
      return;
    }

    if (encounters) {
      this.currentEncounters = encounters;
    } else {
      this.resetCurrentEncounters();
    }
    this.isEncounterLoaded = false;
  }

  /** deselects the current patient */
  resetSelectedPatient(): void {
    this.selectedPatient = null;
    this.selectedEncounter = null;
    this.resetCurrentEncounters();
  }

  /** resets current encounters */
  resetCurrentEncounters(): void {
    this.isEncounterLoaded = false;
    this.firstPatientEncounter = false;
    this.currentEncounters = [];
  }

  /** selectRecentPatient - selects the recent patient or encounter by click.
   *
   * @param event - the Event identifier for setting the recent patient/encounter (from PrimeNg on Select)
   */
  selectRecentPatient(event): void {
    // Set selected recent patient
    //fix for bug 1186414 - need to reset the inquiry and entry response to undefined for recent patient
    this.inquiryResponse = undefined;
    this.entryResponse = undefined;
    this.selectedRecent = event.data ?? event;
    const accessRights = this.checkFunctionAccess(this.cmFunction.FunctionCode);
    this.hasEntryAccess = accessRights.hasEntryAccess;
    this.hasInquiryAccess = accessRights.hasInquiryAccess;
    if (this.hasInquiryAccess && !this.hasEntryAccess) {
      this.cmFunction.FunctionCode = this.authservice.cmFunctions.getViewFromEdit(this.cmFunction.FunctionCode);
    }
    const patientOID = this.patientOID ? this.patientOID : event.data ? event.data.PatOID : event.OID;
    // Check security for Registration
    if (this.isPatientLevel()) {
      this.subSink.sink = this.checkPatientSecurity(
        patientOID,
        accessRights.entryFunctionCode,
        accessRights.inquiryFunctionCode,
        this.hasEntryAccess,
        this.hasInquiryAccess
      ).subscribe((securityResult) => {
        if (!securityResult.hasEntryAccess && !securityResult.hasInquiryAccess) {
          this.hasSecurityForPatient = false;
          this.securityModalOptions.initialState.title =
            securityResult.entrySecurityMessage || securityResult.inquirySecurityMessage;
          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
        } else {
          this.hasSecurityForPatient = true;
          if (event.data) {
            if (this.hasEntryAccess && !securityResult.entrySecurityMessage) {
              this.setRecentPatient();
              this.setSecurityResponse(true);
            } else if (!securityResult.inquirySecurityMessage && accessRights.inquiryFunctionCode) {
              this.setRecentPatient(accessRights.inquiryFunctionCode);
              this.setSecurityResponse(false, accessRights.inquiryFunctionCode);
            }
          }
        }
      });
    } else {
      combineLatest([
        this.isFacilityRestricted(this.selectedRecent?.Facility ?? this.selectedEncounter?.FacilityName ?? '').pipe(),
        this.coreService
          .userHasSecurityForPatient(this.cmFunction.FunctionCode, event.data ? event.data.PatOID : event.OID)
          .pipe(),
        this.checkPatientSecurity(
          patientOID,
          accessRights.entryFunctionCode,
          accessRights.inquiryFunctionCode,
          this.hasEntryAccess,
          this.hasInquiryAccess
        ),
      ]).subscribe(([isRestrictedFacility, securityResponse, response]) => {
        // Handle facility restriction
        if (isRestrictedFacility && !this.hasEntryAccess && this.hasInquiryAccess) {
          this.cmFunction.FunctionCode = this.inquiryFunctionCode;
        }

        // Handle patient security
        this.hasSecurityForPatient = securityResponse === '';
        if (!response.hasEntryAccess && !response.hasInquiryAccess) {
          this.hasSecurityForPatient = false;
          this.securityModalOptions.initialState.title =
            response.entrySecurityMessage || response.inquirySecurityMessage;
          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
          return;
        }

        if (event.data) {
          if (event.data.EncOID === 0) {
            // No security issues - User has permissions for selected Patient
            if (this.hasEntryAccess && !response.entrySecurityMessage) {
              this.setRecentPatient();
              if (this.cmFunction?.LookupOptions?.ReadOnly) {
                this.cmFunction.LookupOptions.ReadOnly = false;
              }
            } else if (!response.inquirySecurityMessage && accessRights.inquiryFunctionCode) {
              this.setRecentPatient(accessRights.inquiryFunctionCode);
              this.setSecurityResponse(false, accessRights.inquiryFunctionCode);
            }
          } else {
            if (this.hasEntryAccess && !response.entrySecurityMessage) {
              this.setSecurityResponse(true);
              this.checkFacilitySecurity(this.cmFunction.FunctionCode, event.data.EncOID);
            } else if (!response.inquirySecurityMessage && accessRights.inquiryFunctionCode) {
              this.checkFacilitySecurity(accessRights.inquiryFunctionCode, event.data.EncOID);
              this.setSecurityResponse(false, accessRights.inquiryFunctionCode);
            }
          }
        }
      });
    }
  }

  setSecurityResponse(hasValue?, fCodes?:MidasFunctions) {
    const codes = ['FEE', 'FPE', 'FCI'];
    const functionCode = this.cmFunction.FunctionCode?.trim();
    if (fCodes?.endsWith('I')) {
      this.focusReadonly = true;
    }

    if (codes.includes(functionCode)) {
      this.securityResponse = true;
    } else {
      if (hasValue) {
        this.cmFunction.LookupOptions.ReadOnly = this.cmFunction.FunctionCode.endsWith('I') ? true : false;
      } else {
        this.cmFunction.LookupOptions.ReadOnly = true;
      }
    }
  }

  /**
   * checkEncounterSecurity
   *
   * @param functioncode
   * @param encounterOID
   */
  checkEncounterSecurity(functioncode: MidasFunctions, encounterOID: number) {
    this.subSink.sink = this.coreService
      .userHasSecurityForEncounter(functioncode, encounterOID, '')
      .subscribe((securityResponse) => {
        if (
          securityResponse?.EncounterInquiryOnly ||
          (securityResponse?.FunctionOriginalInquireMode && securityResponse?.Message) ||
          securityResponse?.FunctionOriginalAllowAddEpisode
        ) {
          // There is a message regarding Security For Encounter
          this.hasSecurityForEncounter = false;
          this.securityModalOptions.initialState.title = '' + securityResponse?.Message;
          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
        } else {
          // No security issues - User has permissions for selected Encounter
          this.hasSecurityForEncounter = true;
          this.setRecentPatient();
        }
      });
  }

  /**
   * checkFacilitySecurity
   *
   * @param functioncode
   * @param encounterOID
   */
  checkFacilitySecurity(functioncode: MidasFunctions, encounterOID: number) {
    this.subSink.sink = this.coreService
      .userHasSecurityForEncounter(functioncode, encounterOID, '')
      .subscribe((securityResponse) => {
        let firstCondition = this.entryResponse === undefined && this.inquiryResponse === undefined ? true : undefined;

        if (
          (!(this.entryResponse ?? firstCondition) && !(this.inquiryResponse ?? firstCondition)) ||
          (!(this.inquiryResponse ?? true) && securityResponse?.Message) ||
          (!(this.entryResponse ?? false) && !(this.inquiryResponse ?? false) && securityResponse?.Message)
        ) {
          this.hasSecurityForEncounter = false;
          this.securityModalOptions.initialState.title = '' + securityResponse?.Message;
          this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
        } else {
          // No security issues - User has permissions for selected Encounter
          this.hasSecurityForEncounter = true;
          if (functioncode.endsWith('I')) {
            this.setRecentPatient(functioncode);
          } else {
            this.setRecentPatient();
          }
        }
      });
  }

  /** sets recent patient */
  setRecentPatient(functionCode?): void {
    // Reset selected items
    this.resetSelectedPatient();

    const tPayload: PatLUParams = {
      // eslint-disable-next-line @typescript-eslint/naming-convention
      FunctionCode: functionCode ? functionCode : this.entryFunctionCode,
      // eslint-disable-next-line @typescript-eslint/naming-convention
      MaxToReturn: 50,
      // eslint-disable-next-line @typescript-eslint/naming-convention
      PatientOID: this.selectedRecent?.PatOID,
      // Carry IncorrectEncounterOID so the server excludes the already-selected duplicate
      // encounter from the keeper lookup results when selecting via recents.
      // eslint-disable-next-line @typescript-eslint/naming-convention
      IncorrectEncounterOID: this.cmFunction?.LookupOptions?.IncorrectEncounterOID ?? 0,
    };

    this.getRecentEncounterWithFacilityRestriction(tPayload);
  }

  /**
   * hasCurrentEncounter - Has Current Encounter investigates the current patient to see if there was
   * a specific encounter selected for this patient
   *
   * @return boolean - true if there is a current encounter
   */
  hasCurrentEncounter(): boolean {
    if (this.currentPatient) {
      if (this.currentPatient.Info.EncounterOID) {
        if (this.currentPatient.Info.EncounterOID > 0) {
          return true;
        }
      }
    }
    return false;
  }

  /** open New Encounter - placeholder for opening a new encounter */
  openNewEncounter(): void {
    if (this.authservice.hasFunctionOrWorklistFunctionSecurity('EE', true, false)) {
      const patientOID = this.selectedPatient?.OID;
      this.openModuleForm(0, patientOID, 0, '', 'EE');
    }
  }

  /**
   * search on enter will run the search function if the form is ready to be searched.
   *
   * @param event is a keyboard event from a keyup event.
   */
  searchOnEnter(event): void {
    if (event.key === 'Enter') {
      // trim search
      this.lastname = this.lastname.trim();
      this.firstname = this.firstname.trim();
      this.lastnamecontains = this.lastnamecontains.trim();
      this.firstnamecontains = this.firstnamecontains.trim();
      if (
        this.isEventNumberSearch() ||
        this.isIdSearch() ||
        this.isNameSearchValid() ||
        this.checkHasContent(this.dob)
      ) {
        this.patientSearch();
      }
    }
  }

  /** Reset Search resets all search fields and turns off the More function if it is enabled. */
  resetSearch(): void {
    this.closeAllToasts();
    this.patientSearchClicked = false;
    this.lastnamecontains = '';
    this.lastname = '';
    this.firstnamecontains = '';
    this.firstname = '';
    this.dob = '';
    this.idnumber = '';
    const muser = this.authservice.getUser();
    this.idtype = null;
    this.setDefaultIdType(muser);
    this.eventnumber = '';
    this.resetSelectedPatient();
    // eslint-disable-next-line @typescript-eslint/naming-convention
    this.facility = { OID: 0, Name: '', Code: '' };
    this.results = {};
    this.searchStatusMessage = 'Search for a patient using the search criteria above';
    this.moreclicked = false;
    this.existingdataonly = false;
  }

  /**  doMore function enables the MoreClicked functionality */
  doMore(): void {
    this.moreclicked = true;
  }

  /** Open Encounter panel */
  /** Open Encounter panel */
  openEncounterOrFocus(
    closeRecents: boolean = false,
    hasEntryAccess: boolean = false,
    hasInquiryAccess: boolean = false
  ): void {
    this.cmFunction.FunctionCode = this.cmFunction?.LookupOptions?.ReadOnly
      ? this.inquiryFunctionCode
      : this.entryFunctionCode;
    this.closeAllToasts();
    this.opening = true;
    const userOID = this.authservice.getUser().OID;
    let focusDefnOID = 0;
    let addlParams: EpisodeLUParameters = {};
    let encounterOID = 0;
    let focusType = this.focusType;
    let inquiryMode = false;
    if (this.focusDefn) {
      if (!focusType) {
        switch (this.cmFunction.LookupOptions?.FormLevel) {
          case 'Encounter':
            focusType = 'Encounter';
            break;
          case 'Patient':
            focusType = 'Patient';
            break;
          default:
            focusType = 'Process';
        }
      }
      if (this.cmFunction.FunctionCode?.trim() === 'FPE'|| this.cmFunction.FunctionCode?.trim() === 'FEE') {
        if (this.securityResponse && this.focusReadonly) {
          this.cmFunction.FunctionCode = this.inquiryFunctionCode;
        } else {
          this.cmFunction.FunctionCode = this.entryFunctionCode;
        }
      }
      switch (this.cmFunction.FunctionCode) {
        case 'FEE':
          encounterOID = this.selectedEncounter.OID;
          break;
        case 'FCI':
          // Combined patient and encounter lookup uses patient level
          inquiryMode = true;
          encounterOID = this.selectedEncounter && this.selectedEncounter.OID ? this.selectedEncounter.OID : 0;
          break;
      }

      focusDefnOID = this.focusDefn.OID;
      addlParams = {
        MatchString: '',
        Level: focusType,
        InquiryMode: inquiryMode,
      };
    } else {
      encounterOID = this.selectedEncounter?.OID ? this.selectedEncounter?.OID : 0;
      // Medical Records uses the Encounter-level focus lookup — the server returns the episodes list
      // only when Level is supplied; without it the response has metadata but no Episodes array.
      if (this.cmFunction.FunctionCode === MidasFunctions.MRE || this.cmFunction.FunctionCode === MidasFunctions.MRI) {
        addlParams = { Level: FunctionLevel.Encounter };
      }
    }

    // Bug #1668651: Check patient security first (similar to recent patient flow)
    // This determines which function code to use for encounter security check
    const patientOID = this.selectedPatient?.OID || 0;

    // Use combineLatest to handle facility restriction, patient security, and encounter security checks
    combineLatest([
      this.isFacilityRestricted(this.selectedEncounter?.FacilityName ?? this.selectedRecent?.Facility ?? '').pipe(
        catchError((error) => {
          console.error('Facility restriction check failed', error);
          return of(false);
        })
      ),
      this.checkPatientSecurity(
        patientOID,
        this.entryFunctionCode,
        this.inquiryFunctionCode,
        hasEntryAccess,
        hasInquiryAccess
      ),
    ]).subscribe(([isRestrictedFacility, patientSecurityResult]) => {
      // Check if user has any access at patient level
      if (!patientSecurityResult.hasEntryAccess && !patientSecurityResult.hasInquiryAccess) {
        this.hasSecurityForEncounter = false;
        this.securityModalOptions.initialState.title =
          patientSecurityResult.entrySecurityMessage || patientSecurityResult.inquirySecurityMessage;
        this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
        this.opening = false;
        return;
      }

      // Determine which function code to use based on patient security and facility restriction
      // This matches the pattern in selectRecentPatient (recent patient flow)
      if (hasEntryAccess && !patientSecurityResult.entrySecurityMessage && !(isRestrictedFacility && this.formLevel !== 'Patient')) {
        // User has entry access at patient level and no facility restriction
        this.cmFunction.FunctionCode = this.entryFunctionCode;
        if (this.cmFunction?.LookupOptions?.ReadOnly) {
          this.cmFunction.LookupOptions.ReadOnly = false;
        }
      } else if (!patientSecurityResult.inquirySecurityMessage && this.inquiryFunctionCode) {
        // Entry failed or facility restricted - use inquiry fallback
        this.cmFunction.FunctionCode = this.inquiryFunctionCode;
        if (this.cmFunction.LookupOptions) {
          this.cmFunction.LookupOptions.ReadOnly = true;
        }
      } else {
        // No access available
        this.hasSecurityForEncounter = false;
        this.securityModalOptions.initialState.title =
          patientSecurityResult.entrySecurityMessage || patientSecurityResult.inquirySecurityMessage;
        this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
        this.opening = false;
        return;
      }

      // Since we've already validated patient security and determined the correct function code,
      // we can proceed directly to loading episodes
      this.entryResponse = undefined;
      this.inquiryResponse = undefined;
      this.hasSecurityForEncounter = true;
      this.coreService.focusFunctionCode.next(this.cmFunction.FunctionCode);

      // Infection Control (MICE/MICI) - fetch micro results and show episode selection before navigating
      if ([MidasFunctions.MICE, MidasFunctions.MICI].includes(this.cmFunction.FunctionCode as MidasFunctions)) {
        this.subSink.sink = this.microbiologyService.getMicroResults(encounterOID).subscribe({
          next: (response) => {
            const results = response?.Results || [];
            if (results.length > 0) {
              const episodeLUResults: EpisodeLUResults = {
                FunctionCode: this.cmFunction.FunctionCode,
                PatientOID: this.selectedPatient.OID,
                EncounterOID: encounterOID,
                Caption: 'Microbiology results',
                ColumnHeaders: ['Collect date/time', 'Test', 'Culture source', 'Organism', 'Status', 'Last update', 'Review status', 'Attach/Import'],
                Episodes: results.map((r) => ({
                  OID: r.OID,
                  Fields: [
                    r.CollectDate ? `${r.CollectDate} ${r.CollectTime || ''}`.trim() : '',
                    r.DiagnosticTest?.Name || '',
                    r.CultureSource?.Name || '',
                    r.Organisms?.map((o) => o.Organism?.Name).filter(Boolean).join(', ') || '',
                    r.ResultStatus || '',
                    r.LastUpdateDate ? `${r.LastUpdateDate} ${r.LastUpdateTime || ''}`.trim() : '',
                    r.ResultReviewStatus?.Name || '',
                    r.AttachImportFlag || '',
                  ],
                  IsSecured: false,
                } as EpisodeLUResultsEpisode)),
              };
              this.openEpisodeSelection(episodeLUResults);
            } else {
              this.openModuleForm(encounterOID, this.selectedPatient.OID, 0, '');
            }
          },
          error: () => {
            this.openModuleForm(encounterOID, this.selectedPatient.OID, 0, '');
          },
        });
        return;
      }

      this.subSink.sink = this.coreService
          .getEpisodes(
            this.cmFunction.FunctionCode,
            encounterOID,
            this.selectedPatient?.OID,
            userOID,
            focusDefnOID,
            false,
            addlParams
          )
          .subscribe(
            (response) => {
              if (this.cmFunction?.ClickAction === 'reportEpisodeLookup') {
                if (response.Episodes?.length > 0) {
                  this.openEpisodeSelection(response);
                } else if (this.cmFunction.LookupOptions?.AllowNoEpisode) {
                  // The caller only needs the encounter, not an episode, so report it back rather than
                  // blocking on a patient/encounter with no episodes yet.
                  this.close();
                  this.opening = false;
                  this.patientservice.patientLookupDetails.next({
                    ...this.selectedPatient,
                    SelectedEncounter: this.selectedEncounter,
                    SelectedEpisodeOID: 0,
                  });
                } else {
                  this.toastService.genericToast('No episode available for this patient/encounter', '', 'warning');
                  this.opening = false;
                }
                return;
              }
              if (response.Episodes) {
                // direct user to appropriate episode select modal if any episodes are available, given sub-level securities
                //  otherwise, skip selection screen and open form
                const episodes = response.Episodes;
                if (episodes.length >= 0) {
                  if (this.focusDefn) {
                    this.openSelectFocus(encounterOID, this.selectedPatient.OID, response);
                  } else {
                    switch (this.cmFunction.FunctionCode) {
                      case MidasFunctions.URE:
                      case MidasFunctions.URSE:
                        this.openModuleForm(encounterOID, this.selectedPatient.OID, 0, '');
                        break;
                      case MidasFunctions.URI:
                      case MidasFunctions.URSI:
                        // eslint-disable-next-line no-case-declarations
                        const episodeOID = this.isFutureDate(episodes[0].Fields[0]) //checking if there's any review for future date , then open the previous latest review
                          ? episodes[1]?.OID ?? 0
                          : episodes[0].OID;
                        this.openModuleForm(encounterOID, this.selectedPatient.OID, episodeOID, '');
                        break;
                      case MidasFunctions.MRE:
                      case MidasFunctions.MRI:
                        this.openSelectMedicalRecords(encounterOID, this.selectedPatient.OID, response);
                        break;
                      default:
                        this.openEpisodeSelection(response);
                        break;
                    }
                  }
                } else {
                  this.openModuleForm(encounterOID, this.selectedPatient.OID, 0, '');
                }
              } else if (
                (this.functionDefn.AllowSelectEpisode &&
                (this.functionDefn?.InquireMode ||
                  this.cmFunction.FunctionCode.endsWith('I') ||
                  this.cmFunction.LookupOptions?.RequireEpisode))
                  && (this.functionDefn?.EpisodeLURef)
              ) {
                if (this.cmFunction.FunctionCode === 'URSI') {
                  let Newepisode;
                  this.subSink.sink = this.hcmApiService
                    .getHCMSupport(encounterOID, this.episodeOID, true)
                    .subscribe((responses) => {
                      if (responses?.Data?.PatientSupportServices) {
                        Newepisode = responses.Data.PatientSupportServices.sort((a, b) => a.OID - b.OID).reverse();
                        this.openModuleForm(encounterOID, this.selectedPatient?.OID, Newepisode[0]?.OID, '');
                      } else {
                        this.closeAllToasts();
                        // Need to give closeAllToasts time to finish.
                        setTimeout(
                          () =>
                            this.toastr.warning(
                              'No ' +
                                this.functionDefn?.FunctionText.replace('Inquiry', '').replace('Entry', '').trim() +
                                ' entries found.',
                              'No Items to Display',
                              {
                                positionClass: 'toast-top-center',
                                disableTimeOut: true,
                                tapToDismiss: false,
                                closeButton: true,
                              }
                            ),
                          100
                        );
                      }
                    });
                } else {
                  this.closeAllToasts();
                  // Need to give closeAllToasts time to finish.
                  // eslint-disable-next-line @typescript-eslint/no-unused-vars
                  let text = this.functionDefn?.FunctionText
                    ? this.functionDefn?.FunctionText.replace('Inquiry', '').replace('Entry', '').trim()
                    : this.cmFunction?.LookupOptions?.LookupTitle.split(' ')
                        .map((word) => word[0].toLowerCase() + word.slice(1))
                        .join(' ');
                  setTimeout(
                    () =>
                      this.toastService.genericToast(
                        'No Items to Display',
                        'No ' + text + ' entries found.',
                        'warning'
                      ),
                    100
                  );
                }
              } else {
                let Newepisode;
                if (this.cmFunction.FunctionCode === 'URSI' && this.hasInquiryAccess && !this.hasEntryAccess) {
                  this.subSink.sink = this.hcmApiService.getHCMSupport(encounterOID, 0, true).subscribe((responses) => {
                    if (responses?.Data?.PatientSupportServices) {
                      Newepisode = responses.Data.PatientSupportServices.sort((a, b) => a.OID - b.OID).reverse();
                      this.openModuleForm(encounterOID, this.selectedPatient?.OID, Newepisode[0]?.OID, '');
                    } else {
                      this.closeAllToasts();
                      // Need to give closeAllToasts time to finish.
                      setTimeout(
                        () =>
                          this.toastService.genericToast(
                            'No Items to Display',
                            'No ' +
                              this.functionDefn?.FunctionText.replace('Inquiry', '').replace('Entry', '').trim() +
                              'entries found.',
                            'warning'
                          ),
                        100
                      );
                    }
                  });
                } else {
                  let functionCode = null;
                  functionCode = this.cmFunction?.LookupOptions?.ReadOnly
                    ? this.inquiryFunctionCode
                    : this.entryFunctionCode;
                  if (['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim())) {
                    this.openModuleForm(encounterOID, this.selectedPatient?.OID, 0, '');
                  } else {
                    this.openModuleForm(encounterOID, this.selectedPatient?.OID, 0, '', functionCode);
                  }
                }
              }
              if (closeRecents) {
                this.closeRecents();
              }
              this.opening = false;
            },
            (err) => {
              console.log(err);
              this.toastService.genericToast('Unable to get episode information.', '', 'warning');
              if (closeRecents) {
                this.closeRecents();
              }
              this.opening = false;
            }
          );
    });
  }

  /** Determines if an ENTRY function should be changed to INQUIRY based on Facility Restrictions
   * @param patientOID
   * @param encounterOID
   * @returns boolean
   */
  isFacilityRestricted(selectedFacility): Observable<boolean> {
    if (!selectedFacility) return of(false);
    return this.dictService
      .getDictionary('Facility_501', {
        Input: selectedFacility,
        SearchColumn: 'Description',
      })
      .pipe(
        switchMap((response) => {
          const facilityOID = response?.Results?.Dict?.[0]?.OID;
          if (!facilityOID) {
            return of(false);
          }
          return this.coreService.userHasSecurityForFacility('Entry', facilityOID).pipe(
            switchMap((entryResponse) => {
              this.entryResponse = entryResponse;
              if (entryResponse) {
                return of(false);
              }
              // If no entry permission, check inquiry permission
              return this.coreService.userHasSecurityForFacility('Inquiry', facilityOID).pipe(
                map((inquiryResponse) => {
                  this.inquiryResponse = inquiryResponse;
                  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                  return inquiryResponse;
                })
              );
            })
          );
        })
      );
  }

  /**
   * Open Episode Selection opens up the Episode Selection Modal Dialog.
   *
   * @param episodeResult - PatLUEpisodes - List of episodes available to select.
   */
  openEpisodeSelection(episodeResult: EpisodeLUResults): void {
    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResult,
        encounter: this.selectedEncounter,
        patient: this.selectedPatient,
        nonpatient: this.existingNPName,
        toggleformsflag: this.toggleFormsFlag,
        isSearchyByQMNo: this.isSearchbyQMNo,
      },
      'episode-search-form'
    );
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.cmFunction.FunctionCode.endsWith('I') || !this.hasEntryAccess
      ? this.patientservice.InquiryValue.next(true)
      : this.patientservice.InquiryValue.next(false);
    const episodeModal = this.modalService.show(EpisodeselectComponent, modalOptions);
    let nonPatientName = '0';
    if (episodeModal.content.nonpatient && episodeModal.content.nonpatient.NonPatientName) {
      nonPatientName = episodeModal.content.nonpatient.NonPatientName;
    }

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (episodeModal.content.formResult) {
        if (this.cmFunction?.ClickAction === 'reportEpisodeLookup') {
          const episodeOID = typeof episodeModal.content.formResult !== 'string'
            ? episodeModal.content.formResult?.OID ?? 0
            : 0;
          this.close();
          this.opening = false;
          if (this.toggleFormsFlag) {
            // Non-patient episode (legacy Report_ChosenPatient.IsNonPatient / NonPatientName, LetterEpisodes.vb:930-931).
            const npName: string = this.existingNPName?.NonPatientName || this.existingNPName?.Name || '';
            this.patientservice.patientLookupDetails.next({
              OID: 0,
              Name: npName,
              IsNonPatient: true,
              NonPatientName: npName,
              SelectedEpisodeOID: episodeOID ?? 0,
            });
            return;
          }
          this.patientservice.patientLookupDetails.next({
            ...this.selectedPatient,
            SelectedEncounter: this.selectedEncounter,
            SelectedEpisodeOID: episodeOID ?? 0,
          });
        } else if (episodeModal.content.formResult === 'NEW') {
          let encounterOID = 0;
          if (this.selectedEncounter?.OID) {
            encounterOID = this.selectedEncounter.OID;
          }
          let patientOID = 0;
          if (this.selectedPatient?.OID) {
            patientOID = this.selectedPatient.OID;
          }
          this.openModuleForm(encounterOID, patientOID, 0, nonPatientName);
        } else {
          const functionCode = this.cmFunction?.LookupOptions?.ReadOnly
            ? this.inquiryFunctionCode
            : episodeModal.content.episoderesult.FunctionCode;
          const selectedEpisodeOID = typeof episodeModal.content.formResult !== 'string' ? episodeModal.content.formResult?.OID : null;
          const selectedEncounterOID = episodeModal.content.episoderesult.EncounterOID;
          const selectedPatientOID = episodeModal.content.episoderesult.PatientOID || 0;

          this.openModuleForm(selectedEncounterOID, selectedPatientOID, selectedEpisodeOID, nonPatientName, functionCode);
        }
      }
    });
  }

  isFutureDate(dateString: string): boolean {
    const today = new Date();
    const date = new Date(dateString);
    return date > today;
  }
  /** openPatientRegistration opens the registration page for a new patient */
  openPatientRegistration(newPatient = false): void {
    this.opening = true;
    let patientOID = 0;
    if (!newPatient && this.selectedPatient?.OID) {
      patientOID = this.selectedPatient?.OID;
    } else {
      this.navParams = { firstName: this.firstname, lastName: this.lastname };
    }
    let functionCode = this.cmFunction?.LookupOptions?.ReadOnly ? MidasFunctions.REGI : MidasFunctions.REG;
    this.openModuleForm(0, patientOID, 0, '', functionCode);
    this.opening = false;
  }

  /** openPatientExplorer opens the patient explorer on the selected encounter
   * Pass a zero for the selectedEncounter.OID so we don't need a selected encounter to open the patient explorer
   */
  public openPatientExplorer(): void {
    this.opening = true;
    setTimeout(() => {
      this.router.navigate([
        CMFunctionsTree.PatientExplorer.DefaultRoute,
        CMFunctionsTree.PatientExplorer.IDView,
        this.selectedPatient.OID,
        this.encounterOID,
      ]);
    }, 300);
    this.close();
    this.opening = false;
  }

  /**
   * openSelectMedicalRecords opens the Select Medical Record or Add modal.
   *
   * Unlike the generic `openEpisodeSelection`, this path passes `episode.FocusOID` (the focus
   * DEFINITION OID) as `formOID` to Navigation so the MRE route carries the correct Structure OID
   * and the pill key is stable across sessions.
   *
   * @param encounterOID - encounter OID for the selected patient
   * @param patientOID - patient OID
   * @param episodeResult - pre-fetched episode list from episodeLookup
   */
  openSelectMedicalRecords(encounterOID: number, patientOID: number, episodeResult: EpisodeLUResults): void {
    const isInquiryMode =
      this.cmFunction.FunctionCode === MidasFunctions.MRI || (this.cmFunction.LookupOptions?.ReadOnly ?? false);

    const modalOptions = Utilities.getModalOptions<SelectMedicalRecordsComponent>(
      {
        episoderesult: episodeResult,
        encounter: this.selectedEncounter,
        patient: this.selectedPatient,
        isInquiryMode,
      },
      'select-medical-records-modal'
    );

    const recordsModal = this.modalService.show(SelectMedicalRecordsComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();

      if (!recordsModal.content.formResult) {
        this.opening = false;
        return;
      }

      const functionCode = this.cmFunction.LookupOptions?.ReadOnly
        ? this.inquiryFunctionCode
        : (recordsModal.content.episoderesult.FunctionCode ?? this.cmFunction.FunctionCode);

      const nv = new Navigation(
        this.toastr,
        this.toastService,
        this.router,
        this.authservice,
        this.modalService,
        this.openitemsService,
        this.lockingService,
        this.encounterService
      );

      if (recordsModal.content.formResult === 'NEW') {
        // New record: both episodeOID and formOID are 0 → component enters awaitingStructure state.
        nv.navigate(functionCode, patientOID, encounterOID, 0, '0', this.messageRef, this.modalRef, this.navParams, 0);
      } else {
        const episode = recordsModal.content.formResult as EpisodeLUResultsEpisode;
        // Pass FocusOID as formOID so the route and pill key carry the correct Structure OID.
        nv.navigate(
          functionCode,
          patientOID,
          encounterOID,
          episode.OID,
          '0',
          this.messageRef,
          this.modalRef,
          this.navParams,
          episode.FocusOID ?? 0
        );
      }
    });
  }

  /**
   * openModuleForm opens up a Module form given the Encounter, Patient, Episode, and or Non-Patient Name
   *
   * @param EncounterOID - Number - OID for patient encounter selected
   * @param PatientOID - Number - OID for patient selected
   * @param EpisodeOID - Number - OID for episode selected if any
   * @param NonPatientName - string - Non Patient Name if selected
   * @param FunctionCodeOverride - string - Code for when the function code for opening a form is different from what opened the lookup.
   */
  openModuleForm(
    // eslint-disable-next-line @typescript-eslint/naming-convention
    EncounterOID: number,
    // eslint-disable-next-line @typescript-eslint/naming-convention
    PatientOID: number,
    // eslint-disable-next-line @typescript-eslint/naming-convention
    EpisodeOID: number,
    // eslint-disable-next-line @typescript-eslint/naming-convention
    NonPatientName: string,
    // eslint-disable-next-line @typescript-eslint/naming-convention
    FunctionCodeOverride: MidasFunctions = null
  ): void {
    // this is a selected existing episode.
    this.encounterOID = EncounterOID;
    this.patientOID = PatientOID;
    this.episodeOID = EpisodeOID;
    this.nonpatientName = NonPatientName;

    if (!this.hasEntryAccess && this.hasInquiryAccess) {
      FunctionCodeOverride = this.inquiryFunctionCode;
    }
    if (
      ['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim()) &&
      this.securityResponse &&
      this.focusReadonly
    ) {
      FunctionCodeOverride = this.inquiryFunctionCode;
    } else if (
      ['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim()) &&
      this.securityResponse &&
      !this.focusReadonly
    ) {
      FunctionCodeOverride = this.entryFunctionCode;
    }
    const fc = FunctionCodeOverride ? FunctionCodeOverride : this.cmFunction.FunctionCode;

    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService,
      this.qmService,
      this.neonatalService
    );

    if (this.focusDefn) {
      // Need to initialize Focus Form prior to navigation.
      const initParams = {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        PatientOID: Number(this.patientOID),
        // eslint-disable-next-line @typescript-eslint/naming-convention
        EncounterOID: Number(this.encounterOID),
        // eslint-disable-next-line @typescript-eslint/naming-convention
        FormOID: this.focusDefn.OID,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        EpisodeOID: Number(this.episodeOID),
        // eslint-disable-next-line @typescript-eslint/naming-convention
        ProviderOID: 0,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        OrganizationOID: 0,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        WorkID: 0,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        InquiryMode: fc === 'FCI',
      };

      this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe((initResponse) => {
        if (initResponse) {
          this.navParams = { initParams, initResponse };
          nv.navigate(
            fc,
            this.patientOID,
            this.encounterOID,
            this.episodeOID,
            this.nonpatientName,
            this.messageRef,
            this.modalRef,
            this.navParams,
            this.focusDefn.OID
          );
        }
      });
    } else {
      if (
        (this.cmFunction.FunctionCode === MidasFunctions.URE || this.cmFunction.FunctionCode === MidasFunctions.URSE) &&
        this.encounterOID !== 0
      ) {
        this.cmFunction.FunctionCode = this.cmFunction?.LookupOptions?.ReadOnly
          ? this.inquiryFunctionCode
          : this.entryFunctionCode;
        this.navigationPillsService.openReviewInNewPill(
          this.cmFunction.FunctionCode,
          this.patientOID,
          this.encounterOID,
          this.episodeOID,
          undefined,
          this.messageRef,
          undefined,
          true,
          this.modalRef
        );
      } else {
        nv.navigate(
          fc,
          this.patientOID,
          this.encounterOID,
          this.episodeOID,
          this.nonpatientName,
          this.messageRef,
          this.modalRef,
          this.navParams
        );
      }
    }
    if (['FEE', 'FPE', 'FCI'].includes(this.cmFunction.FunctionCode?.trim())) {
      this.securityResponse = true;
    } else {
      this.cmFunction.LookupOptions.ReadOnly = false;
    }
  }

  /** clear dob clears the date of birth on a change when the detailed name search is not active. */
  clearDOB(): void {
    if (
      !this.checkHasContent(this.lastname) &&
      !this.checkHasContent(this.firstname) &&
      !this.checkHasContent(this.lastnamecontains) &&
      !this.checkHasContent(this.firstnamecontains)
    ) {
      this.dob = '';
    }
  }

  /** onPatientLastName Blur event copies any firstname to the firstname, any [ to the contains and closes the validation toast */
  onPatientLastNameBlur(): void {
    // dismiss validation toast
    this.closeValidationToast();

    // Only if there is a last name
    if (this.lastname) {
      // copy values to firstname
      if (this.lastname.includes(',')) {
        if (this.lastname.search(',') < this.lastname.length) {
          this.firstname = this.lastname.substring(this.lastname.search(',') + 1);
        }
        this.lastname = this.lastname.split(',')[0].trim();
      }
      // if privacy profile allows, move contains to contains search field
      let blockContains = false;
      const mUser = this.authservice.getUser();
      if (mUser?.PrivacyProfile?.BlockContainsLookup) {
        blockContains = true;
      }

      if (!blockContains) {
        if (this.lastname.includes('[')) {
          this.lastnamecontains = this.lastname.split('[')[1].trim();
          this.lastname = this.lastname.split('[')[0].trim();
        }
      }
      // trim search
      this.lastname = this.lastname.trim();
      this.firstname = this.firstname.trim();
    }
  }

  /** onPatientFirstName Blur event copies any [ to the contains and closes the validation toast  */
  onPatientFirstNameBlur(): void {
    this.closeValidationToast();

    // Only if there is a first name
    if (this.firstname) {
      // if privacy profile allows, move contains to contains search field
      let blockContains = false;
      const mUser = this.authservice.getUser();
      if (mUser?.PrivacyProfile?.BlockContainsLookup) {
        blockContains = true;
      }

      if (!blockContains) {
        if (this.firstname.includes('[')) {
          this.firstnamecontains = this.firstname.split('[')[1].trim();
          this.firstname = this.firstname.split('[')[0].trim();
        }
      }
      // trim search
      this.firstname = this.firstname.trim();
    }
  }

  /** Determine whether there is an error message to be shown for the birthdate
   *  Sets dobDateErrorText to either '' (when there is no error)
   *  or to a string that indicates the nature of the error
   */
  dobDateValidationError(): void {
    if (this.searchForm.control.value === '') {
      this.dobDateErrorText = '';
    } else {
      const isInvalid = this.searchForm.control.get('dob').hasError('dateSyntax');
      if (isInvalid) {
        this.dobDateErrorText = 'Invalid date';
      } else {
        this.dobDateErrorText = '';
      }
    }
  }

  /** Flips between PT and NON-PT forms and updates the modal title
   *  Also checks to see if user is allowed to view existing non-patients
   */
  toggleForms(): void {
    if (!this.toggleFormsFlag) {
      const mUser = this.authservice.getUser();
      this.allowExistingNPLookup = true;
      if (mUser?.PrivacyProfile?.BlockNonPatLookup) {
        this.allowExistingNPLookup = false;
      } else {
        this.allowExistingNPLookup = true;
      }

      this.title = this.title.replace('Patient', 'Non-Patient');
      this.closeRecents();
    } else {
      this.title = this.title.replace('Non-Patient', 'Patient');
    }
    this.toggleFormsFlag = !this.toggleFormsFlag;
  }

  /** Manages radio button on new non-patient selection */
  handleNewnonpatient(): void {
    this.nonpatientType = 'newNP';
  }

  /** Manages radio button on existing non-patient selection */
  handleExistingNonpatient(): void {
    this.nonpatientType = 'existingNP';
  }

  /**
   * nonpatientSelected - called from the UI, manages disabling/enabling OK button on existing non-pt lookup
   *
   * @return boolean - disables if non-patient is not selected, enables if one is selected
   */
  nonpatientSelected(): boolean {
    return (this.existingNPName.NonPatientName || this.newPatientName) as boolean;
  }

  /**  handles and opens the modal for displaying episodes for a given non-patient
   */
  openNPEncounters(): void {
    if (!this.opening) {
      this.opening = true;

      if (this.newPatientName && this.nonpatientType === 'newNP') {
        this.openModuleForm(0, 0, 0, this.newPatientName);
      } else {
        this.subSink.sink = this.coreService
          .userHasSecurityForEncounter(this.cmFunction.FunctionCode, 0, '')
          .pipe(
            take(1),
            switchMap((securityResponse) => this.getEpisodesForNPEncounters(securityResponse))
          )
          .subscribe();
      }
    }
  }

  /**
   * getEpisodesForNPEncounters
   * @param securityResponse - api response of userHasSecurityForEncounter
   * @returns -  Observable<unknown>
   */
  private getEpisodesForNPEncounters(securityResponse: EncounterSecurityMessage): Observable<unknown> {
    const userOID = this.authservice.getUser().OID;
    if (
      securityResponse?.EncounterInquiryOnly ||
      (securityResponse?.FunctionOriginalInquireMode && securityResponse?.Message) ||
      securityResponse?.FunctionOriginalAllowAddEpisode
    ) {
      // Security Message for Encounters needs to be diplayed.
      this.hasSecurityForEncounter = false;
      this.securityModalOptions.initialState.title = '' + securityResponse?.Message;
      this.messageRef = this.modalService.show(MessageComponent, this.securityModalOptions);
    } else {
      // No security issues - User has permissions for selected Encounter
      this.hasSecurityForEncounter = true;
      return this.coreService
        .getEpisodes(this.cmFunction.FunctionCode, 0, 0, userOID, 0, false, {
          // eslint-disable-next-line @typescript-eslint/naming-convention
          NonPatientName: this.existingNPName.NonPatientName,
        })
        .pipe(
          tap((response) => {
            if (this.cmFunction?.ClickAction === 'reportEpisodeLookup') {
              // Reporting picks an existing episode; it never opens the module form.
              if (response.Episodes?.length > 0) {
                this.openEpisodeSelection(response);
              } else {
                this.toastService.genericToast('No episode available for this non-patient', '', 'warning');
                this.opening = false;
              }
              return;
            }
            if (
              response.Episodes &&
              (this.cmFunction.FunctionCode === (MidasFunctions.URE || MidasFunctions.URI || MidasFunctions.URSE)
                ? !this.functionDefn.AllowSelectEpisode
                : true) //skipping episodeselection modal for concurrent review module as per US989016
            ) {
              this.openEpisodeSelection(response);
            } else {
              // no episodes means new record.
              this.openModuleForm(0, 0, 0, this.existingNPName.NonPatientName);
            }
          }),
          catchError((err) => {
            console.log(err);
            this.toastService.genericToast('Unable to get episode information.', '', 'warning');
            return throwError(err);
          })
        );
    }
    return of(null);
  }

  /**
   * translateDemo will take the demographic settings and translate all <Blocked> text blocks to HTML Lock icons.
   *
   * @param value the value of the demographic cell
   * @return string - HTML output for the cell.
   */
  translateDemo(value: string): string {
    const newValue = value.replace(/<Blocked>/g, '<i class="fa fa-lock text-lightgrey"></i>');
    return newValue;
  }

  /** clearNonPt will clear the non-patient box that is not checked if needed. */
  clearNonPt(): void {
    if (this.nonpatientType !== 'newNP') {
      if (this.newPatientName && this.newPatientName !== '') {
        this.newPatientName = null;
      }
    } else if (this.existingNPName?.OID !== 0) {
      // eslint-disable-next-line @typescript-eslint/naming-convention
      this.existingNPName = { OID: 0, Name: '', Code: '' };
    }
  }

  /**
   * openSelectFocus opens the Select Focus or Add modal
   *
   * @param focusResults - JSON Object containing the results to show
   */
  openSelectFocus(encounterOID: number, patientOID: number, focusResults: EpisodeLUResults): void {
    const modalOptions = Utilities.getModalOptions<SelectfocusComponent>(
      {
        functioncode: this.cmFunction.FunctionCode,
        focusDefn: this.focusDefn,
        focusResults,
        selectedPatient: this.selectedPatient,
        selectedEncounter: this.cmFunction.FunctionCode === 'FEE' ? this.selectedEncounter : null,
      },
      'select-focus-modal'
    );
    const episodeModal = this.modalService.show(SelectfocusComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      // Closing locked message modal within selectfocus component triggers onHidden event on modal service
      //  Only unsubscribe when formResult is returned with a proper formResult object
      if (episodeModal.content.formResult && episodeModal.content.formResult !== 'locked') {
        finishedSubscriber.unsubscribe();
        const nv = new Navigation(
          this.toastr,
          this.toastService,
          this.router,
          this.authservice,
          this.modalService,
          this.openitemsService,
          this.lockingService,
          this.encounterService,
          this.qmService,
          this.neonatalService
        );

        this.navParams = episodeModal.content.formResult;
        let functionCode = null;
        functionCode =
          this.securityResponse && this.cmFunction?.LookupOptions?.ReadOnly
            ? this.inquiryFunctionCode
            : episodeModal.content.focusResults.FunctionCode;
        nv.navigate(
          functionCode,
          patientOID,
          encounterOID,
          Number(episodeModal.content?.episodeOID),
          this.nonpatientName,
          this.messageRef,
          this.modalRef,
          this.navParams,
          this.focusDefn.OID
        );
        this.close();
      }
    });
  }

  /** Loads Help Documentation */
  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('PatientLookup_PatientLookup');
  }

  /**
   * get the label of the field (either Event Number or QM Number) based on the Function code
   *
   * @return string - the label.
   */
  getLabel(): string {
    // Medical Records uses "Med Rec ID" instead of "Event number"
    if (this.cmFunction?.FunctionCode === MidasFunctions.MRE || this.cmFunction?.FunctionCode === MidasFunctions.MRI) {
      return 'Med Rec ID';
    }
    return this.cmFunction.LookupOptions?.EventLabel ?? 'Event number';
  }

  /**
   * isPatientLevel
   *
   * @param functionCode
   */
  isPatientLevel(): boolean {
    return this.cmFunction.LookupOptions?.FormLevel === 'Patient' || this.formLevel === 'Patient';
  }

  /** isRecentRowDisabled - the recent patient (patient level) or encounter is already in disabledSelections. */
  public isRecentRowDisabled(recent: RecentPatient): boolean {
    return this.isAlreadySelected(recent?.PatOID, this.isPatientLevel() ? undefined : recent?.EncOID);
  }

  /** isPatientRowDisabled - the patient is already in disabledSelections (patient-level lookups only). */
  public isPatientRowDisabled(patient: PatLUResultsPatient): boolean {
    return this.isPatientLevel() && this.isAlreadySelected(patient?.OID);
  }

  /** isEncounterRowDisabled - the selected patient's encounter is already in disabledSelections. */
  public isEncounterRowDisabled(encounter: PatLUResultsEncounter): boolean {
    return !this.isPatientLevel() && this.isAlreadySelected(this.selectedPatient?.OID, encounter?.OID);
  }

  /** Episode-level lookups stay selectable: an encounter can hold several episodes. */
  private isAlreadySelected(patientOID: number, encounterOID?: number): boolean {
    if (!this.disabledSelections?.length || !patientOID || this.cmFunction?.ClickAction === 'reportEpisodeLookup') {
      return false;
    }
    return this.disabledSelections.some(
      (s) => s.patientOID === patientOID && (encounterOID === undefined || (s.encounterOID ?? 0) === (encounterOID ?? 0))
    );
  }

  /**
   * Determines if encounters should be blocked based on privacy profile.
   * Encounters are blocked ONLY when:
   * 1. User's privacy profile has BlockEncDispPatLevelFunc set to true, AND
   * 2. The current function is Patient-level (not Encounter-level)
   *
   * This matches legacy behavior in PatientLookup.vb line 2048, which checks:
   * MidasObj.CurrentFunction.Level = ServerClasses.FunctionLevel.Patient
   *
   * @returns true if encounters should be hidden
   */
  shouldBlockEncountersForPatientLevel(): boolean {
    if (!this.blockEncDisForPat) {
      return false;
    }

    // Check the function's actual Level from the database (matches legacy MidasObj.CurrentFunction.Level)
    // The functionDefn.Level is loaded from the API and represents the function's true level
    if (this.functionDefn?.Level === FunctionLevel.Patient) {
      return true;
    }

    // Fallback to UI formLevel check if functionDefn is not yet loaded or doesn't have Level set
    // This handles edge cases during initialization
    return this.isPatientLevel();
  }
}
