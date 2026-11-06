import { AfterViewInit, ChangeDetectorRef, Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PatientRelationsEvent, RiskEvent } from 'src/cm-model/public-api';
import { PatientService } from 'src/cm-services/public-api';
import { MidasTabComponent } from '../../classes/tab-component';
import { Utilities } from '../../classes/utilities';

/** component declaration for the non-patient tab */
@Component({
  standalone: false,
  selector: 'cm-tab-non-patient',
  templateUrl: './non-patient.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./non-patient.component.scss'],
})

/** NonPatientComponent describes the class for the non-patient component. */
export class NonPatientComponent
  extends MidasTabComponent<PatientRelationsEvent | RiskEvent>
  implements OnInit, AfterViewInit
{
  /** Used to disable form by user permissions. */
  @Input() disableNonpatientForm: boolean;
  /** Shows the non-patient ID lookup. Claims Management has no NonPTID on its data contract, so it
   * opts out; Risk Event and Patient Relations both own the field and keep the default.
   */
  @Input() showId = true;
  /** utils set of shared, commonly used functions */
  utils = new Utilities();
  /** Invalid Zipcode check */
  invalidZip = false;
  /** Error message for non patient DOB date */
  nonptDOBError = '';
  genderOptionList = [];
  /** constructor method for non-patient tab
   */
  constructor(private patientservice: PatientService, private cd: ChangeDetectorRef, modalService: BsModalService) {
    super(modalService);
  }

  /** init routine for the non-patient tab  */
  ngOnInit() {
    const dob = this.theForm.get('NonPTDOB');

    if (dob) {
      this.subSink.sink = dob.valueChanges.subscribe((dobField: string) => {
        const dobMoment = moment(new Date(dobField));
        if (dobMoment.isValid()) {
          this.updateAgeFields();
        }
      });
    }

    const doe = this.theForm.get('DateOfEvent');

    if (doe) {
      this.subSink.sink = doe.valueChanges.subscribe((doeField: string) => {
        const doeMoment = moment(new Date(doeField));
        if (doeMoment.isValid()) {
          this.updateAgeFields();
        }
      });
    }
    this.genderOptionList = [
      { key: 'Male', text: 'Male' },
      { key: 'Female', text: 'Female' },
      { key: 'Unknown', text: 'Unknown' },
    ];
  }
  /** Used to call change detection for observable field changes. */
  ngAfterViewInit() {
    this.cd.detectChanges();
    if (!this.theForm.controls.NonPTSex.disabled && this.disableNonpatientForm) {
      this.theForm.controls.NonPTSex.disable();
      this.theForm.controls.NonPTState.disable();
      // Consumers that opt out of the ID field have no NonPTID control to disable.
      if (this.showId) {
        this.theForm.controls.NonPTID.disable();
      }
    }
  }

  /** birthDateValidationError sets the validation error text for the birthDate field if there is an error
   * @return boolean Return Value indicates whether or not there is an error.
   */
  birthDateValidationError(): boolean {
    if (this.theForm.get('NonPTDOB').hasError('required') && this.submittedInvalid) {
      this.nonptDOBError = 'Birth Date is required.';
      return true;
    } else if (this.theForm.get('NonPTDOB').hasError('dateSyntax')) {
      this.nonptDOBError = 'Invalid Date.';
      return true;
    } else if (this.theForm.get('NonPTDOB').hasError('dateAfterEvent')) {
      this.nonptDOBError = 'Cannot be after Event Date.';
      return true;
    } else if (this.theForm.get('NonPTDOB').hasError('futureDate')) {
      this.nonptDOBError = 'Birth Date cannot be in the future.';
      return true;
    } else {
      this.nonptDOBError = '';
      return false;
    }
  }

  /** Function for checking for invalid dob's from general and non-patient tabs */
  updateAgeFields() {
    const dob: Date = new Date(this.theForm.get('NonPTDOB').value);
    const dateOfEvent: Date = new Date(this.theForm.get('DateOfEvent').value);
    const NonPTAge = this.theForm.get('NonPTAge');
    const currentAge = this.theForm.get('CurrentAge');
    const today = new Date();
    const dob_str = dob.toString();

    if (dob) {
      currentAge.setValue(this.patientservice.calculateMidasAge(today.toString(), dob_str));
    }

    if (dateOfEvent) {
      NonPTAge.setValue(this.patientservice.calculateMidasAge(dateOfEvent.toString(), dob_str));
    }
  }

  /** this function transforms the state dictionary to return the state abbreviated value as the name */
  stateChanged() {
    const stateAbbrObj = this.utils.stateAbbreviator(this.theForm.get('NonPTState').value);
    if (stateAbbrObj) {
      this.theForm.get('NonPTState').setValue(stateAbbrObj);
    }
  }

  /** sets the flag for showing the invalid zip code message */
  checkForValidZip() {
    const zipCode = this.theForm.get('NonPTZIP');
    if (zipCode) {
      this.invalidZip = zipCode.invalid;
    }
  }
  updatedValue(event) {
    if (this.theForm.get('NonPTSex').value !== event?.detail) {
      const fa = this.theForm?.controls?.NonPTSex;
      fa?.setValue(event?.detail);
      fa?.markAsTouched();
      fa?.markAsDirty();
    }
  }
}
