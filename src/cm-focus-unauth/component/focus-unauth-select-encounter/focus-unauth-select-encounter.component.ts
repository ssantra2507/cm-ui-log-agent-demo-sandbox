import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { fieldMarkupText, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatLUParams, PatLUResults } from 'projects/cm-midas-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { take } from 'rxjs/operators';
import { iif } from 'rxjs';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

/** Feature component for encounter selection screen */
@Component({
  standalone: false,
  selector: 'lib-cm-focus-unauth-select-encounter',
  templateUrl: './focus-unauth-select-encounter.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: [
    '../../../../src/cm-core/modal/patientlookup/patientlookup.component.scss',
    '../focus-unauth-home/focus-unauth-home.component.scss',
    './focus-unauth-select-encounter.component.scss',
  ],
})
export class FocusUnauthSelectEncounterComponent extends CleanUpComponent implements OnInit {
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
  /** flag for showing and hiding the encounter select table */
  showEncounterTable = false;
  /** header for results table */
  tableHeader = '';
  /**  Search Results: the JSON object returned from the Patient Search call  */
  results: PatLUResults = {};
  /**  Encounter Column Headers */
  EncounterColumnHeaders: string[] = [
    'Patient Name',
    'Birth Date',
    'Encounter Type',
    'Enc. Start Date',
    'Discharge Date',
    'Location',
  ];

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
   * @param route is the instance of ActivatedRoute
   * @param router Router used for navigation and/or accessing navigation URL
   * @param customValidators - CMValidators, Custom Validation class for Care Management
   * @param patientService - PatientService used for setting a patient in context and gathering patient data
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param modalService - BsModalService used to manage bootstrap modal
   */
  constructor(
    private authenticationService: AuthenticationService,
    private fb: UntypedFormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    protected customValidators: CMValidators,
    private patientService: PatientService,
    public rdeService: RdeService,
    private modalService: BsModalService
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
      Facility: [''],
      StartDate: [''],
      LastName: [''],
      FirstName: [''],
      IDNumber: [''],
      IDType: [''],
    });

    // Set Form Validators
    this.setFormValidators();

    // Update search options and validators based on form changes via real-time user input
    this.subSink.sink = this.focusForm.controls.searchBy.valueChanges.subscribe(() => {
      this.toggleLookup();
    });
  }

  /** Toggle Lookup Type */
  toggleLookup() {
    this.searchByName = !this.searchByName;
    this.setFormValidators();
  }

  /** Set validators for form */
  setFormValidators() {
    // Encounter Lookup Requirements

    this.focusForm.controls.Facility.setValidators([
      Validators.required,
      this.customValidators.dictionaryRequiredValidator(),
    ]);
    this.focusForm.controls.StartDate.setValidators([
      Validators.required,
      this.customValidators.noFutureDateValidator(),
      this.customValidators.dateSyntaxValidator(),
    ]);

    if (this.focusForm?.controls?.searchBy?.value === 'Name') {
      // Search By Name
      this.focusForm.controls.LastName.setValidators([
        Validators.required,
        Validators.minLength(this.lastNameMinLength),
      ]);
      this.focusForm.controls.FirstName.setValidators([Validators.minLength(this.firstNameMinLength)]);
      // Remove others and clear errors
      this.focusForm.controls.IDNumber.setValidators(null);
      this.focusForm.controls.IDType.setValidators(null);
      this.focusForm.controls.IDNumber.setErrors(null);
      this.focusForm.controls.IDType.setErrors(null);
    } else {
      // Search By Number
      this.focusForm.controls.IDNumber.setValidators([Validators.required]);
      this.focusForm.controls.IDType.setValidators(null);
      // Remove others and clear errors
      this.focusForm.controls.LastName.setValidators(null);
      this.focusForm.controls.FirstName.setValidators(null);
      this.focusForm.controls.LastName.setErrors(null);
      this.focusForm.controls.FirstName.setErrors(null);
    }
  }

  /** displays encounter list based on search parameters */
  showEncounterLookup() {
    const search =
      this.focusForm?.controls?.searchBy?.value === 'Name'
        ? this.focusForm.controls.LastName.value
        : this.focusForm.controls.IDNumber.value;
    this.tableHeader = `Results for '${search}'`;
    this.rdeService.selectedPatient = null;
    this.encounterLookup();
  }

  /** function to do the lookup/search on patient specific encounters
   * @returns encounter search results
   */
  encounterLookup() {
    const lastName = this.focusForm.controls.LastName.value || '';
    const firstName = this.focusForm.controls.FirstName.value || '';
    const idNumber = this.focusForm.controls.IDNumber.value || '';
    const idType = this.focusForm.controls.IDType.value || 0;
    const facilityOID = this.focusForm.controls.Facility.value.OID || 0;
    const startDate = this.focusForm.controls.StartDate.value || '';

    const params: PatLUParams = {
      LastName: lastName,
      FirstName: firstName,
      MaxToReturn: 50,
      ExistingDataOnly: false,
      BirthDate: '',
      FacilityOID: facilityOID,
      IDTypeOID: idType.Code,
      IDNumber: idNumber,
      IsReportFunction: false,
      IncorrectEncounterOID: 0,
    };
    // Update parameters based on Search Type but do not over-write form data
    if (this.focusForm?.controls?.searchBy?.value === 'Name') {
      params.IDNumber = '';
      params.IDTypeOID = 0;
    } else {
      params.LastName = '';
      params.FirstName = '';
    }
    // Get patient list
    iif(
      () => this.focusForm?.controls?.searchBy?.value === 'Name',
      this.patientService.rdeLookUpByName(params, startDate),
      this.patientService.rdeLookUpByID(params, startDate)
    )
      .pipe(take(1))
      .subscribe((response) => {
        // Initialize results if response returns undefined
        if (response) {
          this.results = response;
        } else {
          this.results.Patients = null;
        }
        this.showEncounterTable = true;
      });
  }

  /** Load a previous batch of patients
   * @param table instance of the table control
   */
  loadPreviousPatient(table: Table) {
    if (!this.results || !this.results.PreviousExists) {
      return false;
    }

    // Reset selected item
    this.rdeService.removeSelectedPatient();

    return this.patientService.lookUpPrevious().subscribe(
      (response) => {
        this.results = response;
        this.scrollToTop(table);
      },
      (err) => console.log(err)
    );
  }

  /** Load the next set of patients
   * @param table instance of the table control
   */
  loadNextPatient(table: Table) {
    if (!this.results || !this.results.NextExists) {
      return false;
    }

    // Reset selected item
    this.rdeService.removeSelectedPatient();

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
    this.subSink.sink = this.patientService.getPatDemo(Number(event.data.PatOID), Number(event.data.EncOID)).subscribe(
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
