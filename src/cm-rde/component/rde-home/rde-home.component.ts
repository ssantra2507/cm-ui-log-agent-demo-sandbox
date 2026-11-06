import { DatePipe, Location } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import _toNumber from 'lodash/toNumber';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { SelectItem } from 'primeng/api';
import { Listbox } from 'primeng/listbox';
import { Dictionaries, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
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
  DictLookupResults,
  DictTerm,
  FocusDefnCriteriaOrigin,
  MultipleDictLookupResults,
  PatLUParams,
  PatLUResults,
  RDEEmpLUResults,
  UserFormForms,
  UserPrivacyProfile,
} from 'projects/cm-midas-api';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';
import { RdeFormStateParameters, RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, CoreService, DictionaryService, PatientService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { defer, iif } from 'rxjs';
import { take, tap } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { RdeEncounterComponentComponent } from '../rde-encounter-component/rde-encounter-component.component';
import { RdeEmployeeComponentComponent } from '../rde-employee-component/rde-employee-component.component';

/** RDE Home Component */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'cm-app-rde-home',
  templateUrl: './rde-home.component.html',
  styleUrls: ['./rde-home.component.scss'],
  // This allows over-riding PrimeNG styling
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})

/** Export class for RDE Home Component */
export class RdeHomeComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** reference to the listbox */
  @ViewChild('rdeListbox') rdeListbox: Listbox;
  /** rdeForm is the form group for remote data entry */
  rdeForm: UntypedFormGroup;
  /** reference to our encounter component */
  @ViewChild(RdeEncounterComponentComponent) private encounterTable: RdeEncounterComponentComponent;
  /** reference to our employee component */
  @ViewChild(RdeEmployeeComponentComponent) private employeeTable: RdeEmployeeComponentComponent;
  /** show facility lookup form section */
  showFacilityLookup = false;
  /** show patient lookup form section */
  showPatientLookup = false;
  /** rde form title */
  formTitle = 'Select a Form';
  /** The list of forms displayed on listbox */
  forms: SelectItem[] = [];
  /** The list of forms displayed on listbox */
  riskForms: SelectItem[] = [];
  /** The list of forms displayed on listbox */
  prForms: SelectItem[] = [];
  /** The list of Employee Health forms displayed on listbox */
  employeeHealthForms: SelectItem[] = [];
  /** Search Results: the JSON object returned from the Patient Search call  */
  patientResults: PatLUResults = {};
  /** Employee Search Results: the JSON object returned from the Employee Search call  */
  employeeResults: RDEEmpLUResults;
  /** dynamic minlength variable from rde settings */
  lastNameMinLength = 0;
  /** dynamic minlength variable from rde settings */
  firstNameMinLength = 0;
  /** Facilities array */
  facilities: DictLookupResults;
  parsedFacilities: DictTerm[];

  /**facilityArrayDropdown */
  facilityDropdown: { key: number; text: string; secondaryText: string }[];

  /** FormType Name */
  formTypeName: 'risk' | 'pt-relation' | 'employee-health';
  /** this determines what facility UI component we should be using */
  facilityIsDictionary = true;
  /** removes radio button selection when only one form type is available */
  singleFormType: string;
  /** Text to display when only one form type is available */
  singleFormTypeDisplayText: string;
  /** today's date in mm/dd/yyyy format */
  today = this.datePipe.transform(new Date(), 'MM/dd/yyyy');
  /** modal reference for form launch message */
  multipleEncountersRef: BsModalRef;
  /** flag for showing and hiding the encounter table */
  showEncounterTable = false;
  /** flag for disabling name lookup  */
  blockLookupByName = false;
  /** flag for disabling number lookup  */
  blockLookupByNumber = false;
  /** flag for disabling hospital/facility lookup (Employee Health only) */
  blockLookupByFacility = false;
  /** flag for identifying if form was manually reset via cancel */
  cancelButtonClicked = false;
  /** validation error */
  public validationError = Utilities.validationError;
  /** has error */
  public hasError = Utilities.hasError;
  /** isIOSDevice being imported from utilities and used as a local function in the html */
  public isIOSDevice = isIOSDevice;
  /** stores facility selected value */
  public facilityName = '';
  /** stores hospital selected value */
  public hospitalName = '';
  /** User's privacy profile for applying lookup restrictions */
  private userPrivacyProfile: UserPrivacyProfile;

  /**For handling description data  */
  public RDERiskDescription: string = '';
  public RDEPatrelDescription: string = '';
  public RDEEmployeeHealthDescription: string = '';
  isRiskCardSelected: boolean = false;
  isPatientRelationsCardSelected: boolean = false;
  isEmployeeHealthCardSelected: boolean = false;

  /** Returns true if all three card types are visible */
  get allThreeCardsVisible(): boolean {
    return (
      this.rdeService?.siteParameters?.RDERiskScreenActive &&
      this.rdeService?.siteParameters?.RDEPatRelScreenActive &&
      this.rdeService?.siteParameters?.RDEEmployeeScreenActive
    );
  }

  /** Returns true if the current form type is Employee Health */
  get isEmployeeHealthForm(): boolean {
    return this.rdeForm.controls.formType.value === 'employee-health';
  }

  /** Returns true if the current form type is Risk or Patient Relations */
  get isRiskOrPatientRelations(): boolean {
    const formType = this.rdeForm.controls.formType.value;
    return formType === 'risk' || formType === 'pt-relation';
  }

  /** Returns true if the search button should be enabled */
  get isSearchEnabled(): boolean {
    const searchType = this.rdeForm.controls.searchType.value;

    if (!searchType) {
      return false;
    }

    // For Employee Health
    if (this.isEmployeeHealthForm) {
      if (searchType === 'nameSearch') {
        // Name search: Last Name and First Name must be valid
        return !this.rdeForm.controls.LastName.errors && !this.rdeForm.controls.FirstName.errors;
      } else if (searchType === 'numberSearch') {
        // Number search (Code): Only IDNumber must be filled
        return !this.rdeForm.controls.IDNumber.errors;
      }
    }

    // For Risk/Patient Relations
    if (this.isRiskOrPatientRelations) {
      if (searchType === 'nameSearch') {
        // Name search: Last Name and First Name must be valid
        return !this.rdeForm.controls.LastName.errors && !this.rdeForm.controls.FirstName.errors;
      } else if (searchType === 'numberSearch') {
        // Number search: Both IDNumber and IDType must be filled
        return !this.rdeForm.controls.IDNumber.errors && !this.rdeForm.controls.IDType.errors;
      }
    }

    return false;
  }

  /**
   * Creates an instance of rde home component.
   * @param authenticationService - AuthenticationService for user credentialling
   * @param fb - FormBuilder for building Reactive Form
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param emrLinkingService - EMRLinkService used for processing EMRLink functionality in URL's
   * @param customValidators - CMValidators, Custom Validation class for Care Management
   * @param patientService - PatientService used for setting a patient in context and gathering patient data
   * @param router - Router used for navigation and/or accessing navigation URL
   * @param dictionaryService - DictionaryService used to query server dictionaries
   * @param modalService - BsModalService used to manage bootstrap modal
   * @param cd - Change Detector Reference
   * @param datePipe - DatePipe,
   * @param location - Location,
   * @param coreService - Core Service to access user fields methods
   * @param helpService is the instance of Help Service.
   * @param commonProperties is the instance of CommonPropertiesService
   */

  constructor(
    private authenticationService: AuthenticationService,
    private fb: UntypedFormBuilder,
    public rdeService: RdeService,
    public emrLinkingService: EMRLinkService,
    protected customValidators: CMValidators,
    private patientService: PatientService,
    private router: Router,
    private dictionaryService: DictionaryService,
    public modalService: BsModalService,
    protected cd: ChangeDetectorRef,
    private datePipe: DatePipe,
    public location: Location,
    public coreService: CoreService,
    protected helpService: HelpService,
    private commonProperties: CommonPropertiesService
  ) {
    super();
    this.rdeService.isReady.next(false);
  }

  /** destroy */
  ngOnDestroy(): void {
    this.rdeService.cleanupHeader();
    this.rdeService.stopTimeout();
    this.emrLinkingService.resetParameters();
    super.ngOnDestroy();
  }

  /** initialization of lists and forms */
  ngOnInit() {
    this.rdeService.formEntry = false;
    this.rdeService.startTimeout('RDE');
    this.rdeService.originalSource = 'RDE';
    // forces refresh
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    const stateObject = this.location.getState() as RdeFormStateParameters;
    // immediately display patient lookup screen if patient form was cancelled
    if (stateObject?.PatientOID) {
      this.showPatientLookup = true;
    }
    // Set lookup form validations from privacy profile
    const mUser = this.authenticationService.getUser();
    if (mUser) {
      if (mUser.PrivacyProfile) {
        // Store privacy profile for later use when form type is selected
        this.userPrivacyProfile = mUser.PrivacyProfile;
        if (mUser.PrivacyProfile.MinCharsFirstName) {
          this.firstNameMinLength = mUser.PrivacyProfile.MinCharsFirstName;
        }
        if (mUser.PrivacyProfile.MinCharsLastName) {
          this.lastNameMinLength = mUser.PrivacyProfile.MinCharsLastName;
        }
        // Initial restrictions - will be updated when form type is selected
        this.blockLookupByName = mUser.PrivacyProfile.BlockLookupByName;
        this.blockLookupByNumber = mUser.PrivacyProfile.BlockLookupByNumber;
      }
    }

    // Define lookup form
    this.rdeForm = this.fb.group({
      formType: null,
      entryType: null,
      eventDate: [
        '',
        [
          Validators.required,
          this.customValidators.noFutureDateValidator(),
          this.customValidators.dateSyntaxValidator(),
        ],
      ],
      Facility: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
      Hospital: [null], // Optional hospital field for Employee Health (no validators)
      FacilityName: null,
      HospitalName: null,
      selectedForm: null,
      LastName: ['', [Validators.required, Validators.minLength(this.lastNameMinLength)]],
      FirstName: ['', [Validators.required, Validators.minLength(this.firstNameMinLength)]],
      searchType: null,
      IDNumber: ['', [Validators.required]],
      IDType: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
      selectedFacility: null,
      eventDateReadOnly: null,
    });

    this.subSink.sink = this.rdeForm.controls.eventDate.valueChanges.subscribe((value) => {
      this.rdeForm.controls.eventDateReadOnly.setValue(value);
    });

    // Apply privacy restrictions when form type changes (Employee Health vs Risk/Patient Relations)
    this.subSink.sink = this.rdeForm.controls.formType.valueChanges.subscribe(() => {
      this.applyPrivacyRestrictions();
    });

    // Get list of facilities (for when Facility dictionary entry is drop-down single-select form element)
    this.dictionaryService
      .getDictionaries([DictionaryEnum.Facilities])
      .pipe(
        tap((dictionaryResponse: MultipleDictLookupResults[]) => {
          const responseLookup = from(dictionaryResponse);

          this.facilities = responseLookup.where((r) => r.DictNum === DictionaryEnum.Facilities).first().Results;
          this.parsedFacilities = Dictionaries.parseDictionary(this.facilities);
          this.facilityDropdown = this.parsedFacilities.map((facility) => {
            return { key: facility.OID, text: facility.Name, secondaryText: facility.Name };
          });
        })
      )
      .subscribe();

    // Facility field changes
    this.subSink.sink = this.rdeForm.controls.Facility.valueChanges.subscribe((facility) => {
      this.facilityName = facility?.Name;
      if (facility?.Name) {
        this.rdeForm.controls.FacilityName.setValue(facility.Name);
      }
      if (facility?.Description) {
        this.rdeForm.controls.FacilityName.setValue(facility.Description);
      }
    });

    // Hospital field changes (for Employee Health)
    this.subSink.sink = this.rdeForm.controls.Hospital.valueChanges.subscribe((hospital) => {
      if (hospital?.Name) {
        this.hospitalName = hospital.Name;
        this.rdeForm.controls.HospitalName.setValue(hospital.Name);
      } else {
        // Clear hospital name when hospital is cleared
        this.hospitalName = '';
        this.rdeForm.controls.HospitalName.setValue('');
      }
    });

    // When search type on screen 2 changes
    this.subSink.sink = this.rdeForm.controls.searchType.valueChanges.subscribe((searchType) => {
      if (searchType) {
        if (searchType === 'numberSearch') {
          // Remove NAME Validators
          this.rdeForm.controls.LastName.setValidators(null);
          this.rdeForm.controls.FirstName.setValidators(null);
          this.rdeForm.controls.LastName.setErrors(null);
          this.rdeForm.controls.FirstName.setErrors(null);
          // Setup ID Validators
          // ID number is mandatory for all cases
          this.rdeForm.controls.IDNumber.setValidators([Validators.required]);
          // For Employee Health, IDType is NOT required (only Code/IDNumber)
          // For Risk/Patient Relations, IDType IS required (conditional for standard RDE access)
          if (this.isEmployeeHealthForm) {
            // Employee Health: No IDType needed
            this.rdeForm.controls.IDType.setValidators(null);
            this.rdeForm.controls.IDType.setErrors(null);
          } else if (this.rdeService.originalSource === 'RDE') {
            // Risk/Patient Relations: IDType required for standard RDE
            this.rdeForm.controls.IDType.setValidators([
              Validators.required,
              this.customValidators.dictionaryRequiredValidator(),
            ]);
          }
        } else {
          // Remove ID Number Validators
          this.rdeForm.controls.IDNumber.setValidators(null);
          this.rdeForm.controls.IDNumber.setErrors(null);
          // Remove ID type Validators
          this.rdeForm.controls.IDType.setValidators(null);
          this.rdeForm.controls.IDType.setErrors(null);
          // Setup NAME Validators
          if (this.lastNameMinLength > 0) {
            this.rdeForm.controls.LastName.setValidators([
              Validators.required,
              Validators.minLength(this.lastNameMinLength),
            ]);
          } else {
            this.rdeForm.controls.LastName.setValidators([Validators.minLength(this.lastNameMinLength)]);
          }
          if (this.firstNameMinLength > 0) {
            this.rdeForm.controls.FirstName.setValidators([
              Validators.required,
              Validators.minLength(this.firstNameMinLength),
            ]);
          } else {
            this.rdeForm.controls.FirstName.setValidators([Validators.minLength(this.firstNameMinLength)]);
          }
        }
        // Reset form data to avoid validation exceptions when changing search type
        this.rdeForm.controls.LastName.reset();
        this.rdeForm.controls.FirstName.reset();
        this.rdeForm.controls.IDType.reset();
        this.rdeForm.controls.IDNumber.reset();
      }
    });

    this.subSink.sink = this.coreService.getSiteParameter('RDE WEB PATH').subscribe();

    // Adds Risk forms to local array
    this.subSink.sink = this.rdeService.getFormList('RSK').subscribe(
      (formsData: UserFormForms) => {
        if (formsData?.Forms) {
          this.riskForms = [];

          for (const form of formsData.Forms) {
            const formItem: SelectItem = {
              label: form.Name,
              value: form,
            };
            if (form.OID.toString() === this.emrLinkingService.urlParameters.InternalID) {
              this.forms.push(formItem);
              this.rdeForm.controls.selectedForm.setValue(form);
              this.rdeForm.controls.formType.setValue('risk');
              this.formSelected(true);
            }
            this.riskForms.push(formItem);
          }
          this.showFormsIfTypeSelected('risk', this.riskForms);
        }
      },
      (err) => console.log(err)
    );

    // Adds Patient Relations forms to local array
    this.subSink.sink = this.rdeService.getFormList('PTRL').subscribe(
      (formsData: UserFormForms) => {
        if (formsData?.Forms) {
          this.prForms = [];

          for (const form of formsData.Forms) {
            const formItem: SelectItem = {
              label: form.Name,
              value: form,
            };
            if (form.OID.toString() === this.emrLinkingService.urlParameters.InternalID) {
              this.forms.push(formItem);
              this.rdeForm.controls.selectedForm.setValue(form);
              this.rdeForm.controls.formType.setValue('pt-relation');
              this.formSelected(true);
            }
            this.prForms.push(formItem);
          }
          this.showFormsIfTypeSelected('pt-relation', this.prForms);
        }
      },
      (err) => console.log(err)
    );

    // Adds Employee Health forms to local array
    this.subSink.sink = this.rdeService.getFormList('RDEEHE').subscribe(
      (formsData: UserFormForms) => {
        if (formsData?.Forms) {
          this.employeeHealthForms = [];

          for (const form of formsData.Forms) {
            const formItem: SelectItem = {
              label: form.Name,
              value: form,
            };
            if (form.OID.toString() === this.emrLinkingService.urlParameters.InternalID) {
              this.forms.push(formItem);
              this.rdeForm.controls.selectedForm.setValue(form);
              this.rdeForm.controls.formType.setValue('employee-health');
              this.formSelected(true);
            }
            this.employeeHealthForms.push(formItem);
          }
          this.showFormsIfTypeSelected('employee-health', this.employeeHealthForms);
        }
      },
      (err) => console.log(err)
    );

    // Sets local variables for setting up UX
    //  Delays by 1000ms to ensure all subscriptions complete first (this will change)
    setTimeout(() => {
      // Facility is always the dictionary lookup (PO 2026-10-15: the Facility lookup style option is retired).
      // The stored FacilityIsDictionary is deliberately ignored, so a Drop Down Select saved from the legacy
      // RDE Parameters screen has no effect. The drop-down branch in the template is kept but unused.
      this.facilityIsDictionary = true;
      // update form type if only one module available
      if (this.rdeService.singleFormType) {
        this.rdeForm.controls.formType.setValue(this.rdeService.singleFormType);
        if (!this.emrLinkingService.urlParameters.InternalID) {
          this.resetForm();
        }
      }
      /** auto-complete form elements if EMR Linking enabled */
      this.subSink.sink = this.emrLinkingService.isReady.subscribe((data) => {
        if (data) {
          if (this.emrLinkingService.siteParameters.EnableEMRLinking) {
            // Assign Original Source
            if (this.emrLinkingService.originalSource) {
              this.rdeService.originalSource = 'EMR';
              // Override ID Type validators based on EMR Linking Phase II requirements
              this.rdeForm.controls.IDType.setValidators(null);
              this.rdeForm.controls.IDType.setErrors(null);
            }
            // Apply privacy restrictions (handles EMR Linking override internally)
            this.applyPrivacyRestrictions();
            // Auto complete RDE Form elements
            this.autoCompleteForm();
          }
        }
      });

      // Checks if form detailed were previously entered (e.g. canceling out of form entry screen)
      this.handlePersistedForm(stateObject);
      this.RDERiskDescription = this.rdeService?.siteParameters?.RDERiskDescription
        ? this.rdeService?.siteParameters?.RDERiskDescription
        : 'Use Risk forms to log events such as patient falls, medication errors, violence, or risks to the hospital or personnel.';
      this.RDEPatrelDescription = this.rdeService?.siteParameters?.RDEPatrelDescription
        ? this.rdeService?.siteParameters?.RDEPatrelDescription
        : // eslint-disable-next-line quotes
          "Use Patient Relations forms to log events of a patient's experience such as provider compliments, complaints, dietary concerns, or delays.";
      this.RDEEmployeeHealthDescription = this.rdeService?.siteParameters?.RDEEmployeeDescription
        ? this.rdeService?.siteParameters?.RDEEmployeeDescription
        : null;

      this.isRiskCardSelected =
        this.rdeService?.siteParameters?.RDERiskScreenActive && !this.rdeService?.siteParameters?.RDEPatRelScreenActive
          ? true
          : false;
      this.isPatientRelationsCardSelected =
        !this.rdeService?.siteParameters?.RDERiskScreenActive && this.rdeService?.siteParameters?.RDEPatRelScreenActive
          ? true
          : false;
      this.isEmployeeHealthCardSelected =
        !this.rdeService?.siteParameters?.RDERiskScreenActive &&
        !this.rdeService?.siteParameters?.RDEPatRelScreenActive &&
        this.rdeService?.siteParameters?.RDEEmployeeScreenActive
          ? true
          : false;
    }, 1000);
    this.rdeService.isReady.next(true);
  }

  public getPlainTextFromHTML(html: string): string {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || '';
  }

  /**
   * Apply privacy profile lookup restrictions based on the selected form type.
   * Employee Health forms use BlockEmpLookByName/BlockEmpLookByNumber/BlockEmpLookByFacility,
   * while Risk and Patient Relations forms use BlockLookupByName/BlockLookupByNumber.
   * Uses the original user's privacy profile (captured at ngOnInit), not the guest RDE user.
   */
  private applyPrivacyRestrictions(): void {
    if (!this.userPrivacyProfile) {
      return;
    }

    const formType = this.rdeForm?.controls?.formType?.value;
    const mUser = this.authenticationService.getUser();

    if (formType === 'employee-health') {
      // Employee Health: use employee-specific privacy restrictions
      this.blockLookupByName = this.userPrivacyProfile.BlockEmpLookByName || false;
      this.blockLookupByNumber = this.userPrivacyProfile.BlockEmpLookByNumber || false;
      this.blockLookupByFacility = this.userPrivacyProfile.BlockEmpLookByFacility || false;

      // Disable/enable the Hospital form control based on BlockEmpLookByFacility
      if (this.blockLookupByFacility) {
        this.rdeForm.controls.Hospital.disable();
      } else {
        this.rdeForm.controls.Hospital.enable();
      }
    } else {
      // Risk and Patient Relations: use patient privacy restrictions
      this.blockLookupByName = this.userPrivacyProfile.BlockLookupByName || false;
      this.blockLookupByNumber = this.userPrivacyProfile.BlockLookupByNumber || false;
      this.blockLookupByFacility = false; // Not applicable for Risk/Patient Relations

      // Hospital field is only used for Employee Health, so always enable it for Risk/Patient Relations
      this.rdeForm.controls.Hospital.enable();
    }

    // Override: Remove lookup restrictions for guest RDE users if EMR Linking is passing lookup data
    // (applies to all form types: RRDE, PRDE, RDEEHE)
    if (mUser?.Code === 'RRDE' || mUser?.Code === 'PRDE' || mUser?.Code === 'RDEEHE') {
      if (this.emrLinkingService.urlParameters?.IDNumber || this.emrLinkingService.urlParameters?.LastName) {
        this.blockLookupByName = false;
        this.blockLookupByNumber = false;
      }
    }
  }

  get generalInstructionsText(): string {
    const siteParams = this.rdeService.siteParameters;
    const formType = this.rdeForm.get('formType')?.value;
    let rawText = '';
    if (formType === 'risk' || formType === 'pt-relation' || formType === 'employee-health') {
      rawText = this.getPlainTextFromHTML(siteParams.RDEGeneralInstructions || '');
    }
    // Trim leading/trailing spaces and collapse multiple blank lines
    return rawText
      .trim()
      .replace(/^\s*[\r\n]/gm, '')
      .replace(/\n{2,}/g, '\n');
  }

  /** symplr Tools Menu Selection */
  onToolsMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'help':
        this.loadHelpDocument();
        return;
    }
  }

  /** this function manages the form values when a persisted state object exists
   * @param stateObject any
   */
  private handlePersistedForm(stateObject: RdeFormStateParameters): void {
    if (stateObject?.FacilityOID && stateObject.EventDate) {
      const selectedFacility = this.parsedFacilities.find((f: { OID: number }) => f.OID === stateObject.FacilityOID);
      if (selectedFacility) {
        this.rdeForm.controls.Facility.setValue(selectedFacility);
        this.rdeForm.controls.eventDate.setValue(stateObject.EventDate);
        if (stateObject.FormOrigin === FocusDefnCriteriaOrigin.PatientRelations) {
          this.formTypeName = 'pt-relation';
          this.forms = this.prForms?.length === 0 ? stateObject.PRForms : this.prForms;
        }

        if (stateObject.FormOrigin === FocusDefnCriteriaOrigin.RiskManagement) {
          this.formTypeName = 'risk';
          this.forms = this.riskForms?.length === 0 ? stateObject.RiskForms : this.riskForms;
        }
        if (stateObject.PatientOID) {
          this.rdeForm.controls.entryType.setValue('patient');
          this.submitFormNavigation();
          this.rdeForm.controls.searchType.setValue(stateObject.SearchType);
          if (stateObject.SearchType === 'nameSearch') {
            this.rdeForm.controls.LastName.setValue(stateObject.LastNameSearch);
            this.rdeForm.controls.FirstName.setValue(stateObject.FirstNameSearch);
          } else {
            this.rdeForm.controls.IDNumber.setValue(stateObject.IDNumberSearch);
            this.rdeForm.controls.IDType.setValue(stateObject.IDTypeSearch);
          }
          this.showPatientEncounterLookup();
        } else {
          this.rdeForm.controls.entryType.setValue('nonpatient');
        }
        this.rdeForm.controls.Facility.setValue(
          this.parsedFacilities.find((item) => item.OID === stateObject.FacilityOID)
        );
        this.rdeForm.controls.formType.setValue(this.formTypeName);
        const selectedForm = this.forms.find((form) => form.value.OID === _toNumber(stateObject.FormOID));
        this.rdeForm.controls.selectedForm.setValue(selectedForm?.value);
        this.formSelected(true);
      }
    }
  }

  /** replace line breaks with HTML <br> elements
   * @param text string
   * @returns text string
   */
  protected formatInnerHTML(text: string): string {
    return text.replace(/\n/g, '<br />');
  }

  private facilityEvent(event) {
    const selectedFacilityDropDown = this.parsedFacilities.find((f) => {
      return f?.OID === event?.detail;
    });
    this.rdeForm.controls.Facility?.setValue(selectedFacilityDropDown);
  }
  /** Auto complete form fields based on URL query parameters */
  private autoCompleteForm(): void {
    // get facility item based on Facility OID in url
    const selectedFacility = this.parsedFacilities.find(
      (f: { OID: number }) => +f.OID === +this.emrLinkingService.urlParameters.FacilityOID
    );
    if (selectedFacility) {
      this.rdeForm.controls.Facility.setValue(selectedFacility);
      this.rdeForm.controls.FacilityName.setValue(selectedFacility.Name);
    }

    // set default EVENT DATE and ENTRY TYPE form values only if FACILITY NAME is found
    if (this.rdeForm.controls.Facility.value) {
      this.rdeForm.controls.eventDate.setValue(this.today);
      this.rdeForm.controls.entryType.setValue('patient');
    }
    // set LAST NAME / FIRST NAME if found in url parameters
    if (this.emrLinkingService.urlParameters.LastName) {
      this.rdeForm.controls.searchType.setValue('nameSearch');
      this.rdeForm.controls.LastName.setValue(this.emrLinkingService.urlParameters.LastName);
      this.rdeForm.controls.FirstName.setValue(this.emrLinkingService.urlParameters.FirstName);
    }
    // set ID NUMBER if found in url parameters (ID TYPE is not required based on EMR Linking Phase II)
    if (this.emrLinkingService.urlParameters.IDNumber) {
      this.rdeForm.controls.searchType.setValue('numberSearch');
      this.rdeForm.controls.IDNumber.setValue(this.emrLinkingService.urlParameters.IDNumber);
    }
    // Initialize EMR Linking Workflow
    this.emrLinkStart();
  }

  /** show details form after a selection has been made and initialize EMR Link Workflow (if applicable)
   * @param showform - Boolean value for toggling form selected header
   */
  protected formSelected(showForm: boolean): void {
    this.showFacilityLookup = showForm;
    this.formTitle = this.showFacilityLookup ? 'Form Selected ' : 'Select a Form';
    const formType = this.rdeForm?.controls?.formType?.value;
    const mUser = this.authenticationService.getUser();

    // Login with the appropriate guest user code (RRDE, PRDE, or RDEEHE) based on form type
    // Only call loginRDEForm for guest users (not already-authenticated internal users)
    if (this.showFacilityLookup) {
      const isGuestUser = mUser?.Code === 'RRDE' || mUser?.Code === 'PRDE' || mUser?.Code === 'RDEEHE';
      if (isGuestUser) {
        this.authenticationService?.loginRDEForm(formType);
      }
    }
    // Associate Default Employee
    this.addEmployeeToSession();
    // For EMR clients that do not specify an Internal ID, automation is triggered upon selection of form
    //  Only performed if InternalID was not provided in URL parameters and if EMR is the source of entry
    if (this.emrLinkingService.originalSource && !this.emrLinkingService.urlParameters.InternalID) {
      this.emrLinkStart();
    }
  }

  /** Entry point for EMR Linking Automation Workflow */
  private emrLinkStart(): void {
    // EMR Linking Check (Step #1: Bypass Facility and Event Date Entry)
    if (
      this.showFacilityLookup &&
      !this.rdeForm.controls.Facility.errors &&
      this.emrLinkingService.bypassOptions.facilityEventDateLookup
    ) {
      this.showPatientLookup = true;
      this.submitFormNavigation(true);
    }
  }

  /** controls navigation between facility and patient lookup sections of form as well as launch non patient form entry
   * @param EMRLink identifies if method called during automation
   */
  protected submitFormNavigation(EMRLink: boolean = false): void {
    // Employee Health: navigate to employee lookup
    if (this.isEmployeeHealthForm) {
      this.showPatientLookup = true;
      this.updateFormHeaders();
      // TODO: Will implement employee lookup in next step
      return;
    }

    // user is entering data on non-patient, direct to form entry component
    if (this.rdeForm.controls.entryType.value === 'nonpatient' && this.rdeForm.controls.selectedForm.value) {
      this.rdeService.rdeFormName = this.rdeForm.controls.selectedForm.value?.Name;
      this.rdeService.showFormHeader(true);
      this.launchForm();
    } else {
      this.showEncounterTable = false;
      // user is on patient lookup screen, display episode select table
      if (this.showPatientLookup) {
        this.updateFormHeaders();
        if (EMRLink) {
          // EMR Linking Check (Step #2: Lookup Encounters)
          //  only display episode select if site parameter allows and form valid
          if (this.emrLinkingService.bypassOptions.encounterLookup && this.rdeForm.valid) {
            this.showPatientEncounterLookup();
          }
        } else {
          if (this.rdeForm.valid) {
            this.showPatientEncounterLookup();
          }
        }
      } else {
        // user is on facility lookup screen, direct to patient lookup
        this.showPatientLookup = true;
        this.updateFormHeaders();
      }
    }
  }

  /** updates form headers given location within form navigation */
  public updateFormHeaders(): void {
    if (this.showPatientLookup && this.rdeForm.controls.selectedForm.value) {
      // Set title based on form type
      if (this.isEmployeeHealthForm) {
        this.formTitle = 'Select an Employee';
      } else {
        this.formTitle = 'Select a Patient and Encounter';
      }
      this.rdeService.rdeFormName = this.rdeForm.controls.selectedForm.value?.Name;
      this.rdeService.showFormHeader(true);
    } else {
      this.rdeService.showFormHeader(false);
      this.formTitle = 'Form Selected ';
    }
  }

  /** BACK button navigation on Patient Lookup */
  public cancelPatientLookup(): void {
    this.showPatientLookup = false;
    this.updateFormHeaders();
  }

  /** CANCEL button navigation on Form Lookup */
  public cancelFormLookup(): void {
    this.cancelButtonClicked = true;
    this.resetForm();
  }

  /** this function resets the first screen back to default */
  protected resetForm(): void {
    this.showFacilityLookup = false;
    const formType = this.rdeForm.controls.formType.value;
    this.formSelected(false);
    if (this.rdeListbox) {
      //removed _filterValue since it was a plain property earlier in primeNg version 15 and in version 17 it is a signal and since it is set to null, it was destroying the signal and for the nextr resetfilter line it was not able to access that signal/property and hence it was crashing while resetting the filter
      // so resetfilter does the job
      this.rdeListbox.resetFilter();
      this.rdeListbox.writeValue(null);
    }
    // only reset form values if user has not launched directly from EMR or if Cancel button clicked
    if (!this.emrLinkingService.originalSource || this.cancelButtonClicked) {
      this.rdeForm.reset();
      this.rdeForm.controls.formType.setValue(formType);
      this.rdeForm.controls.Facility.markAsUntouched();
      this.rdeForm.controls.eventDate.markAsUntouched();
    }
    // set form array given current form type selection
    if (formType === 'pt-relation') {
      this.forms = this.prForms;
    } else if (formType === 'employee-health') {
      this.forms = this.employeeHealthForms;
    } else {
      this.forms = this.riskForms;
    }
    // Re-apply privacy restrictions after form reset (reset() re-enables all controls)
    this.applyPrivacyRestrictions();
  }

  /** Associate appropriate RDE Employee name to Midas User (session object) */
  private addEmployeeToSession(): void {
    const formType = this.rdeForm.controls.formType.value;
    const mUser = this.authenticationService.getUser();
    mUser.Employee.OID = 0;
    mUser.Employee.Name = formType === 'pt-relation' ? 'PTREL,RDE' : 'Risk,RDE';
    this.commonProperties.setMidasUser(mUser);
  }

  /**
   * Handle Enter key press in search fields to trigger search
   */
  public onSearchFieldKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.isSearchEnabled) {
      event.preventDefault();
      this.showPatientEncounterLookup();
    }
  }

  /** displays encounter list based on search parameters */
  protected showPatientEncounterLookup(): void {
    // Employee Health uses employee lookup instead
    if (this.isEmployeeHealthForm) {
      this.showEmployeeLookup();
      return;
    }

    this.patientEncounterLookup();
    // EMR Linking Check (Step #3: Auto Select Encounter)
    if (this.emrLinkingService.bypassOptions.encounterSelect) {
      // Auto-select encounter and launch form if only one encounter qualified
      //  Wait to ensure lookup subscription returns
      setTimeout(() => {
        if (this.encounterTable.encounterList.length === 1) {
          this.encounterTable.selectedEncounter = this.encounterTable.encounterList[0];
          this.launchForm();
        }
      }, 1000);
    }
  }

  /** displays employee list based on search parameters */
  protected showEmployeeLookup(): void {
    this.employeeLookup();
  }

  /** function to do the lookup/search on employees */
  protected employeeLookup(): void {
    this.showEncounterTable = true;
    const lastName = this.rdeForm.controls.LastName.value ? this.rdeForm.controls.LastName.value : '';
    const firstName = this.rdeForm.controls.FirstName.value ? this.rdeForm.controls.FirstName.value : '';
    const employeeNumber = this.rdeForm.controls.IDNumber.value ? this.rdeForm.controls.IDNumber.value : '';
    // Use Hospital OID if selected, otherwise 0 (do not fall back to Facility OID)
    const hospitalOID = this.rdeForm.controls.Hospital.value?.OID || 0;

    const empLookupType = this.rdeForm.controls.searchType.value;
    this.subSink.sink = iif(
      () => empLookupType === 'numberSearch',
      // Wrap in defer to delay observable creation until condition is evaluated
      defer(() => this.rdeService.rdeEmployeeLookupByNumber(hospitalOID, employeeNumber)),
      defer(() => this.rdeService.rdeEmployeeLookupByName(hospitalOID, lastName, firstName))
    )
      .pipe(take(1))
      .subscribe((response) => {
        this.employeeResults = response;
        this.employeeTable.filterEmployeeResults(this.employeeResults);
      });
  }

  /** function to do the lookup/search on patient specific encounters */
  protected patientEncounterLookup(): void {
    this.showEncounterTable = true;
    const lastName = this.rdeForm.controls.LastName.value ? this.rdeForm.controls.LastName.value : '';
    const firstName = this.rdeForm.controls.FirstName.value ? this.rdeForm.controls.FirstName.value : '';
    const idNumber = this.rdeForm.controls.IDNumber.value ? this.rdeForm.controls.IDNumber.value : '';
    // IDTypeCode is optional for EMR Linking - default should be blank character to execute API correctly
    const idTypeCode = this.rdeForm.controls.IDType.value?.Code ? this.rdeForm.controls.IDType.value?.Code : ' ';
    const facilityOID = this.rdeForm.controls.Facility.value.OID ? this.rdeForm.controls.Facility.value.OID : 0;
    const eventDate = this.rdeForm.controls.eventDate.value ? this.rdeForm.controls.eventDate.value : '';
    const params: PatLUParams = {
      LastName: lastName,
      FirstName: firstName,
      MaxToReturn: 50,
      ExistingDataOnly: false,
      BirthDate: '',
      FacilityOID: facilityOID,
      IDTypeOID: idTypeCode,
      IDNumber: idNumber,
      IsReportFunction: false,
      IncorrectEncounterOID: 0,
    };

    const ptLookupType = this.rdeForm.controls.searchType.value;
    this.subSink.sink = iif(
      () => ptLookupType === 'numberSearch',
      // Wrap in defer to delay observable creation until condition is evaluated
      defer(() => this.patientService.rdeLookUpByID(params, eventDate)),
      defer(() => this.patientService.rdeLookUpByName(params, eventDate))
    )
      .pipe(take(1))
      .subscribe((response) => {
        this.patientResults = response;
        this.encounterTable.filterPatientResults(this.patientResults);
      });
  }

  /** this function handles the user form launch for both patients and non-patients */
  protected launchForm(): void {
    const formOID = this.rdeForm.controls.selectedForm.value.OID;
    const facilityOID = this.isEmployeeHealthForm
      ? this.rdeForm.controls.Hospital.value?.OID || 0
      : this.rdeForm.controls.Facility.value?.OID || 0;
    const eventDate = this.rdeForm.controls.eventDate.value;

    // Handle Employee Health form launch
    if (this.isEmployeeHealthForm && this.employeeTable) {
      const selectedEmployee = this.employeeTable.selectedEmployee;
      const employeeOID = selectedEmployee.OID ? selectedEmployee.OID : 0;

      // Don't set employee here - it will be cleared by ngOnDestroy when navigating away
      // Employee details are stored in form state parameters and restored in form-entry component

      this.navigateToFormEntry(formOID, facilityOID, eventDate, null, null, employeeOID);
      return;
    }

    // Handle Risk/Patient Relations form launch
    if (this.rdeForm.controls.entryType.value !== 'nonpatient' && this.encounterTable) {
      const selectedEncounter = this.encounterTable.selectedEncounter;
      const multiplePatEnc = this.encounterTable.encounterList.filter(
        (encounter) => encounter.PatOID === selectedEncounter.PatOID
      );
      const patientOID = selectedEncounter.PatOID ? selectedEncounter.PatOID : '';
      const encOID = selectedEncounter.EncOID ? selectedEncounter.EncOID : '';

      if (multiplePatEnc.length < 2) {
        this.navigateToFormEntry(formOID, facilityOID, eventDate, +patientOID, +encOID);
        return;
      }

      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Multiple Encounters For Patient',
          message:
            'Would you like to continue opening the Encounter for "' +
            selectedEncounter.Name +
            '" on "' +
            selectedEncounter.StartDate +
            '"',
          icon: MessageIcon.info,
          responseButtons: [
            { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.multipleEncountersRef = this.modalService.show(MessageComponent, modalOptions);

      const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
        finishedSubscriber.unsubscribe();
        if (this.multipleEncountersRef.content.formsaved) {
          if (this.multipleEncountersRef.content.value === 'yes') {
            this.navigateToFormEntry(formOID, facilityOID, eventDate, +patientOID, +encOID);
          }
        }
      });
    } else {
      this.navigateToFormEntry(formOID, facilityOID, eventDate);
    }
  }

  /** Function for routing to form entry page
   * @param formOID is the form oid
   * @param facilityOID is the facility oid
   * @param eventDate is the date of event
   * @param patientOID is the patient oid
   * @param encounterOID is the encounter oid
   * @param employeeOID is the employee oid
   */
  private navigateToFormEntry(
    formOID: number,
    facilityOID: number,
    eventDate: string,
    patientOID: number = null,
    encounterOID: number = null,
    employeeOID: number = null
  ): void {
    const initParams = {
      PatientOID: patientOID,
      EncounterOID: encounterOID,
      FormOID: formOID,
      EpisodeOID: 0,
      ProviderOID: 0,
      FacilityOID: facilityOID,
      EventDate: eventDate,
      OrganizationOID: 0,
      WorkID: 0,
    };

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Record Locked',
        icon: MessageIcon.info,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.coreService.requestUserFormInit(initParams).pipe(take(1)).subscribe((initResponse) => {
      const lockMessage = initResponse.LockMessage;
      if (lockMessage) {
        const modalRef = this.modalService.show(MessageComponent, modalOptions);
        modalRef.content.message = lockMessage;
      } else {
        const rdeParams = this.getRdeFormParameters(
          patientOID,
          encounterOID,
          eventDate,
          facilityOID,
          initResponse?.LockID,
          initResponse?.WorkID,
          employeeOID
        );
        this.rdeService.setFormStateParams(rdeParams, true);
        this.router.navigate(['/rde/forms', this.rdeForm.controls.selectedForm.value.OID], { replaceUrl: true });
      }
    });
  }

  /**
   * Get Rde form parameters
   * @param patientOID
   * @param encounterOID
   * @param eventDate
   * @param facilityOID
   * @param lockId
   * @param workID
   * @param employeeOID
   * @returns
   */
  private getRdeFormParameters(
    patientOID: number,
    encounterOID: number,
    eventDate: string,
    facilityOID: number,
    lockId = 0,
    workID: number,
    employeeOID: number = null
  ): RdeFormStateParameters {
    const params: RdeFormStateParameters = {
      PatientOID: patientOID,
      EncOID: encounterOID,
      EventDate: eventDate,
      FacilityOID: facilityOID,
      FormName: this.rdeForm.controls.selectedForm.value.Name,
      FormOrigin: this.rdeForm.controls.selectedForm.value.Origin,
      WorkOID: workID,
      SearchType: this.rdeForm.controls.searchType ? this.rdeForm.controls.searchType.value : '',
      LastNameSearch: this.rdeForm.controls.LastName ? this.rdeForm.controls.LastName.value : '',
      FirstNameSearch: this.rdeForm.controls.FirstName ? this.rdeForm.controls.FirstName.value : '',
      IDNumberSearch: this.rdeForm.controls.IDNumber ? this.rdeForm.controls.IDNumber.value : '',
      IDTypeSearch: this.rdeForm.controls.IDType ? this.rdeForm.controls.IDType.value : '',
      PRForms: this.prForms,
      RiskForms: this.riskForms,
      LockID: lockId,
      EmployeeOID: employeeOID,
    };

    // Add employee details if Employee Health form
    if (employeeOID && this.employeeTable?.selectedEmployee) {
      params.EmployeeName = this.employeeTable.selectedEmployee.Name;
      params.EmployeeCode = this.employeeTable.selectedEmployee.Code;
      params.EmployeeJobTitle = this.employeeTable.selectedEmployee.JobTitle;
      params.EmployeeDepartment = this.employeeTable.selectedEmployee.Department;
    }

    return params;
  }

  /** Loads Help Documentation */
  protected loadHelpDocument(): void {
    if (this?.formTitle === 'Select a Patient and Encounter' || this.showEncounterTable) {
      this.helpService.loadHelpDocument('PatientLookup');
    } else {
      this.helpService.loadHelpDocument('Forms');
    }
  }

  /** Used by DOM to close any open modals when timeout expires
   * @returns access boolean
   */
  public checkAccess(): boolean {
    const accessAllowed = this.rdeService.getAccess();
    if (!accessAllowed) {
      for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
        this.modalService.hide(i);
      }
    }
    return accessAllowed;
  }

  /**
   * A form list that arrives after its section was already picked (the single-section auto-select in
   * ngOnInit runs on a fixed 1s timer) would leave the list box on the empty array resetForm() assigned,
   * until the card is clicked again. Show the list as soon as it arrives when its section is the active one.
   * Skipped for an EMR launch with an InternalID, which builds `forms` itself.
   */
  private showFormsIfTypeSelected(type: string, formList: SelectItem[]): void {
    if (this.rdeForm.controls.formType.value === type && !this.emrLinkingService.urlParameters.InternalID) {
      this.forms = formList;
    }
  }

  public setFormType(type: string) {
    this.isRiskCardSelected = type === 'risk' ? true : false;
    this.isPatientRelationsCardSelected = type === 'pt-relation' ? true : false;
    this.isEmployeeHealthCardSelected = type === 'employee-health' ? true : false;
    this.rdeForm.controls.formType.setValue(type);
    this.resetForm();
  }
}
