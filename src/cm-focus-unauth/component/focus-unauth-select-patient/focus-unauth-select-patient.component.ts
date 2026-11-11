import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { Table } from 'primeng/table';
import { fieldMarkupText, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatLUParams, PatLUResults } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { trackByFn } from 'src/cm-core/classes/utilities';
/** Feature component for patient selection screen */
@Component({
  standalone: false,
  selector: 'lib-cm-focus-unauth-select-patient',
  templateUrl: './focus-unauth-select-patient.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: [
    '../../../../src/cm-core/modal/patientlookup/patientlookup.component.scss',
    '../focus-unauth-home/focus-unauth-home.component.scss',
    './focus-unauth-select-patient.component.scss',
  ],
})
export class FocusUnauthSelectPatientComponent extends CleanUpComponent implements OnInit {
  /** focusForm is the form group for focus (unauthenticated) */
  focusForm: UntypedFormGroup;
  /** search Patient By Name */
  searchByName = false;
  /** dynamic minlength variable from rde settings */
  lastNameMinLength = 0;
  /** dynamic minlength variable from rde settings */
  firstNameMinLength = 0;
  /** flag for disabling name lookup  */
  blockLookupByName = false;
  /** flag for disabling number lookup  */
  blockLookupByNumber = false;
  /** flag for showing and hiding the patient select table */
  showPatientTable = false;
  /** header for results table */
  tableHeader = '';
  /**  Search Results: the JSON object returned from the Patient Search call  */
  results: PatLUResults = {};
  /**  Patient Column Headers */
  PatientColumnHeaders: string[] = ['Patient Name', 'Birth Date', 'SSN', 'Universal ID'];
  public trackByFn = trackByFn;
  /** validation error */
  public validationError = Utilities.validationError;
  /** has error */
  public hasError = Utilities.hasError;
  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;
  searchOptionList = [
    {
      key: 'Name',
      text: 'Name',
    },
    {
      key: 'Number',
      text: 'Number',
    },
  ];
  /**
   * Creates an instance of Focus (Unauthenticated) component.
   * @param authenticationService is the instance of AuthenticationService
   * @param fb - FormBuilder for building Reactive Form
   * @param customValidators - CMValidators, Custom Validation class for Care Management
   * @param patientService - PatientService used for setting a patient in context and gathering patient data
   * @param rdeService - RdeService used for REST calls and core functionality
   */
  constructor(
    private authenticationService: AuthenticationService,
    private fb: UntypedFormBuilder,
    protected customValidators: CMValidators,
    private patientService: PatientService,
    public rdeService: RdeService,
    private cdRef: ChangeDetectorRef
  ) {
    super();
  }

  /** Initializing our component */
  ngOnInit() {
    // Midas User Privacy Profiles
    const mUser = this.authenticationService.getUser();
    if (mUser?.PrivacyProfile) {
      if (mUser.PrivacyProfile.MinCharsFirstName) {
        this.firstNameMinLength = mUser.PrivacyProfile.MinCharsFirstName;
      }
      if (mUser.PrivacyProfile.MinCharsLastName) {
        this.lastNameMinLength = mUser.PrivacyProfile.MinCharsLastName;
      }
      this.blockLookupByName = mUser.PrivacyProfile.BlockLookupByName;
      this.blockLookupByNumber = mUser.PrivacyProfile.BlockLookupByNumber;
    }

    // Form Definition
    this.focusForm = this.fb.group({
      searchBy: 'Name',
      LastName: [''],
      FirstName: [''],
      DOB: [''],
      IDNumber: [''],
      IDType: [''],
      Facility: [''],
    });

    // Set Form Validators
    this.setFormValidators();

    // Update search options and validators based on form changes via real-time user input
    this.subSink.sink = this.focusForm.controls.searchBy.valueChanges.subscribe(() => {
      this.toggleLookup();
    });
    this.cdRef.detectChanges();
  }

  /** Toggle Lookup Type */
  toggleLookup() {
    this.searchByName = !this.searchByName;
    this.setFormValidators();
  }

  /** Set validators for form */
  setFormValidators() {
    // Patient Lookup Requirements
    if (this.focusForm?.controls?.searchBy?.value === 'Name') {
      // Search By Name
      this.focusForm.controls.LastName.setValidators([
        Validators.required,
        Validators.minLength(this.lastNameMinLength),
      ]);
      this.focusForm.controls.FirstName.setValidators([Validators.minLength(this.firstNameMinLength)]);
      this.focusForm.controls.DOB.setValidators([
        this.customValidators.noFutureDateValidator(),
        this.customValidators.dateSyntaxValidator(),
      ]);
      // Remove others and clear errors
      this.focusForm.controls.IDNumber.setValidators(null);
      this.focusForm.controls.IDNumber.setErrors(null);
    } else {
      // Search By Number
      this.focusForm.controls.IDNumber.setValidators([Validators.required]);
      // Remove others and clear errors
      this.focusForm.controls.LastName.setValidators(null);
      this.focusForm.controls.FirstName.setValidators(null);
      this.focusForm.controls.DOB.setValidators(null);
      this.focusForm.controls.LastName.setErrors(null);
      this.focusForm.controls.FirstName.setErrors(null);
      this.focusForm.controls.DOB.setErrors(null);
    }
  }

  /** displays patient list based on search parameters */
  showPatientLookup() {
    const search =
      this.focusForm?.controls?.searchBy?.value === 'Name'
        ? this.focusForm.controls.LastName.value
        : this.focusForm.controls.IDNumber.value;
    this.tableHeader = `Results for '${search}'`;
    this.rdeService.selectedPatient = null;
    this.patientLookup();
  }

  /** function to do the lookup/search on patient specific patients
   * @returns patient search results
   */
  patientLookup() {
    const lastName = this.focusForm.controls.LastName.value || '';
    const firstName = this.focusForm.controls.FirstName.value || '';
    const idNumber = this.focusForm.controls.IDNumber.value || '';
    const idTypeOID = this.focusForm.controls.IDType.value.OID || 0;
    const facilityOID = this.focusForm.controls.Facility.value.OID || 0;
    const dob = this.focusForm.controls.DOB.value || '';

    const params: PatLUParams = {
      LastName: lastName,
      FirstName: firstName,
      MaxToReturn: 50,
      ExistingDataOnly: false,
      BirthDate: dob,
      FacilityOID: facilityOID,
      IDTypeOID: idTypeOID,
      IDNumber: idNumber,
      IsReportFunction: false,
      IncorrectEncounterOID: 0,
    };
    // Update parameters based on Search Type but do not over-write form data
    if (this.focusForm?.controls?.searchBy?.value === 'Name') {
      params.IDNumber = '';
      params.IDTypeOID = 0;
      params.FacilityOID = 0;
    } else {
      params.LastName = '';
      params.FirstName = '';
      params.BirthDate = '';
    }
    // Get patient list
    return this.patientService.lookUp(params).subscribe((response) => {
      // Initialize results if response returns undefined
      if (response) {
        this.results = response;
      } else {
        this.results.Patients = null;
      }
      this.showPatientTable = true;
    });
  }

  /** Load a previous batch of patients
   * @param table instance of the table control
   */
  loadPreviousPatient(table: Table) {
    if (!this.results || !this.results.PreviousExists) {
      return false;
    }

    // Reset selected items
    this.rdeService.selectedPatient = null;

    return this.patientService.lookUpPrevious().subscribe(
      (response) => {
        this.results = response;
        this.scrollToTop(table);
      },
      (err) => console.log(err)
    );
  }

  /** Load the net set of patients
   * @param table instance of the table control
   */
  loadNextPatient(table: Table) {
    if (!this.results || !this.results.NextExists) {
      return false;
    }

    // Reset selected items
    this.rdeService.selectedPatient = null;

    return this.patientService.lookUpNext().subscribe(
      (response) => {
        this.results = response;
        this.scrollToTop(table);
      },
      (err) => console.log(err)
    );
  }

  /** Sets Patient to RDE Service 'selectedPatient' property
   * @param event - event fired upon selecting table row
   */
  setPatient(event) {
    this.subSink.sink = this.patientService.getPatDemo(Number(event.data.OID), Number(0)).subscribe(
      (response) => {
        this.rdeService.selectedPatient = response;
      },
      (err) => console.log(err)
    );
  }

  /**
   * Scrolls to the top
   * @param table instance of table control
   */
  private scrollToTop(table: Table): void {
    if (
      table?.containerViewChild?.nativeElement &&
      table.containerViewChild.nativeElement.getElementsByClassName('p-datatable-scrollable-body') &&
      table.containerViewChild.nativeElement.getElementsByClassName('p-datatable-scrollable-body').length >= 1
    ) {
      const body = table.containerViewChild.nativeElement.getElementsByClassName('p-datatable-scrollable-body')[0];
      body.scrollTop = 0;
    }
  }
  updatedValue(event) {
    this.focusForm?.controls?.searchBy?.setValue(event?.detail);
  }
}
