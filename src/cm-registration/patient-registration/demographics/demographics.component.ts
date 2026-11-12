import { Component, Input, OnChanges, OnInit, SimpleChanges, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { hasValue, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MidasFunctions, PatientPatientIDNumbers, UIUXHasFacility } from 'projects/cm-midas-api';
import { PatReg } from 'src/cm-model/public-api';
import { RegistrationService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

/** Component declarator for the Registration Demographics component */
@Component({
  standalone: false,
  selector: 'cm-rg-demographics',
  templateUrl: './demographics.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./demographics.component.scss'],
})
/** Export class for the Registration Demographics component */
export class RGDemographicsComponent extends MidasTabComponent<PatReg> implements OnInit, OnChanges {
  @Input() facilities: DictLookupAndLookupResults;
  /** idType dictionary array. */
  @Input() idType: string;
  /** Check for whether patient has UNVID */
  @Input() hasUNVID = true;
  /** Check for whether UNVID inputed is a duplicate */
  @Input() isAlreadyExistingUNVID;
  /** Used to determine if a facility is required for a given ID Type */
  @Input() hasFacility: UIUXHasFacility[] = [];
  /** patientIdValidation */
  @Input() patientIdValidation: PatientPatientIDNumbers[];
  /** Used to viewmore or view less Bbutton toggle */
  @Input() isDemographicsTabBtnClicked: boolean;
  /** used to shtore isDemographicsTabBtnClicked status  */
  @Output() viewMoreLessDemographicsBtnClicked = new EventEmitter<Boolean>();
  /** Error message for invalid referral data */
  patientIdErrorMessage = '';
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Empty Dictionary Entry */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  /** patient id Template */
  patientIdTemplate = {
    Facility: [this.emptyDictEntry, this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility)],
    PatientIDNumber: [
      '',
      [this.customValidators.conditionallyRequired(), this.customValidators.noInvalidCacheCharacters()],
    ],
    PatientIDType: [
      this.emptyDictEntry,
      [this.customValidators.conditionallyRequired(), this.customValidators.ptRegIDGridDups()],
    ],
  };
  /** error message for birth date validation */
  birthDateError = '';
  /** error message for date of death validation */
  dateOfDeathError = '';
  /** error message for UNVID validation */
  UNVIDError = '';
  /** error message for name validation */
  nameError = '';
  /** raceTemplate is the empty object type for the race dictionary - required on all multiple dictionary searches */
  raceTemplate = { Race: [''], RaceName: '' };
  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /**variable for length of patientIdNumber's Grid */
  public patientIdNumberGrid: number;
  /** Default no of rows for Grid */
  public intialNumofRows = 3;

  /**
   * Creates an instance of rgdemographics component.
   * @param utils utility helper functions
   * @param registrationService registration service
   * @param modalService modalService instance
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(
    public utils: Utilities,
    private registrationService: RegistrationService,
    protected modalService: BsModalService,
    protected uiControlComponentService: UIControlComponentService
  ) {
    super(modalService, uiControlComponentService);
  }

  /**
   * Initialization Function
   */
  ngOnInit() {}

  /**
   * on changes
   * @param changes changes detection
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.submittedInvalid) {
      this.nameValidationError();
    }

    if (changes?.submittedInvalid) {
      const fa = this.getControls(this.theForm, 'PatientIDNumbers');
      const item = fa[0] as UntypedFormGroup;
      this.errorCheck(item, this.patientIdTemplate);
    }
  }
  /**
   * Function to set the PatientIDNumber value to Readonly if PatientIDType is SSN
   * @param item
   * @returns
   */
  setPatientIDReadOnly(item): boolean {
    if (
      (item?.get('PatientIDType')?.value &&
        item.get('PatientIDType')?.value?.Code === 'SSN' &&
        item.get('PatientIDNumber')?.value === '<Blocked>') ||
      this.functionCode === MidasFunctions.REGI
    ) {
      return true;
    } else {
      return false;
    }
  }
  /** error Check for PatientID Data */
  errorCheck(item: UntypedFormGroup, itemTemplate) {
    this.updateFormValidity(item.parent);

    // update the disabled status of the Facility field.
    item.get('Facility').disable();

    if (item.get('PatientIDType').value && item.get('PatientIDType').value.Code === 'SSN') {
      item
        .get('PatientIDNumber')
        .setValidators([
          this.customValidators.conditionallyRequired(),
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.ssnValidator(),
        ]);
    } else {
      item
        .get('PatientIDNumber')
        .setValidators([
          this.customValidators.conditionallyRequired(),
          this.customValidators.noInvalidCacheCharacters(),
        ]);
    }

    if (item.get('PatientIDType').value?.OID) {
      let facility = this.hasFacility.find((fc) => fc.OID === item.get('PatientIDType').value.OID);
      if (facility?.YN) {
        item.get('Facility').enable();
      }
    }

    if (item.get('Facility').disabled && !this.isEmpty(item.get('Facility').value)) {
      item.get('Facility').setValue(this.emptyDictEntry);
    }

    // This needs to change to investigate the entire array.
    const ref: UntypedFormArray = this.theForm.get('PatientIDNumbers') as UntypedFormArray;
    this.patientIdNumberGrid = ref.length;
    if (this.isDemographicsTabBtnClicked && this.patientIdNumberGrid === this.intialNumofRows) {
      this.isDemographicsTabBtnClicked = false;
      this.viewMoreLessDemographicsBtnClicked.emit(this.isDemographicsTabBtnClicked);
    }
    let refmsg = '';
    for (let i = 0; i < ref.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('PatientIDType').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Patient ID Type is required when the row has data.';
        break;
      }
      const patientIDNumber = ref.controls[i].get('PatientIDNumber');
      if (patientIDNumber.hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Patient ID Number is required when the row has data.';
        break;
      }
      if (patientIDNumber.hasError('invalidCacheCharacters')) {
        const invalidCacheCharacters = 'invalidCacheCharacters';
        refmsg = `Cannot contain  ${patientIDNumber.errors[invalidCacheCharacters]}`;
        break;
      }
      if (patientIDNumber.hasError('invalidSSN') && this.submittedInvalid) {
        refmsg = 'SSN must be valid. Please use the 123-45-6789 format.';
        break;
      }
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('PatientIDType').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Patient ID Type is required when the row has data.';
        break;
      }
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      if (ref.controls[i].get('PatientIDType').hasError('duplicate')) {
        refmsg = 'Each Type can only be associated with one Facility.';
        break;
      }
      if (ref.controls[i].get('Facility').hasError('conditionallyRequired') && this.submittedInvalid) {
        refmsg = 'Facility is required for certain ID Types.';
        break;
      }
    }
    this.patientIdErrorMessage = refmsg;
    this.fillLastItem(item, itemTemplate);
    // check the last item to make sure that its facility validator is right.
    const fac: UntypedFormControl = item.parent.controls[(item.parent as UntypedFormArray).length - 1].get(
      'Facility'
    ) as UntypedFormControl;
    fac.setValidators(this.customValidators.ptRegFacilityConditionallyRequired(this.hasFacility));
  }

  /** dateOfDeathValidationError sets the validation error text for the dateOfDeath field if there is an error
   * @return boolean Return Value indicates whether or not there is an error.
   */
  dateOfDeathValidationError(): boolean {
    // if ((this.theForm.get('DateOfDeath').hasError('required')) && (this.submittedInvalid)) {
    //   this.dateOfDeathError = 'Date of Death is required.';
    //   return true;
    if (this.theForm.get('DateOfDeath').hasError('dateSyntax')) {
      this.dateOfDeathError = 'Invalid Date of Death.';
      return true;
    } else if (this.theForm.get('DateOfDeath').hasError('dateBeforeEvent')) {
      this.dateOfDeathError = 'Cannot be before Birth Date.';
      return true;
    } else if (this.theForm.get('DateOfDeath').hasError('futureDate')) {
      this.dateOfDeathError = 'Date of Death cannot be in the future.';
      return true;
    } else {
      this.dateOfDeathError = '';
      return false;
    }
  }

  /**
   * Determines whether date change on
   * @param Corresponding FormControl date to updateValidity if any
   * @returns nothing to act as a break if invalid date
   */
  onDateChange(itemToUpdate?: AbstractControl) {
    if (!this.isInquiry) {
      if (itemToUpdate) {
        itemToUpdate.updateValueAndValidity();
      }

      if (!this.theForm.get('DOB').valid || !this.theForm.get('DateOfDeath').valid) {
        this.theForm.controls.Age.setValue('');
        return;
      }
      const age = this.utils.calculateAge(this.theForm.get('DOB').value, this.theForm.get('DateOfDeath').value);
      this.theForm.controls.Age.setValue(age);
    }
  }

  /**
   * Checks for duplicate Universal id
   */
  checkDuplicateID() {
    this.isAlreadyExistingUNVID();
    setTimeout(() => this.universalIDValidationError(this.theForm.get('UNVID')), 500);
  }

  /**
   * Universals idvalidation error
   * @returns  whether UNVID is valid or not
   */
  universalIDValidationErrorMoved() {
    if (this.theForm.get('UNVID').hasError('required') && this.submittedInvalid) {
      this.UNVIDError = 'Universal ID is required.';
      return true;
    } else if (this.theForm.get('UNVID').hasError('invalidUniversalID')) {
      this.UNVIDError = 'Enter U- only for auto assignment.';
      return true;
    } else if (this.theForm.get('UNVID').hasError('duplicate')) {
      this.UNVIDError = 'This Universal ID already exists on another patient.';
      return true;
    } else {
      this.UNVIDError = '';
      return false;
    }
  }

  /**
   * name validation error
   * @returns whether name is valid or not
   */
  nameValidationError() {
    if (this.theForm.get('Name').hasError('required') && this.submittedInvalid) {
      this.nameError = 'Name is required.';
      return true;
    } else if (this.theForm.get('Name').hasError('invalidName')) {
      this.nameError = 'Enter in LastName,FirstName format';
      return true;
    } else {
      this.nameError = '';
      return false;
    }
  }

  /** Determine if there is an error message for a Patient ID Number */
  isInvalidPatientID(i: number): boolean {
    return this.patientIdValidation[i] && this.patientIdValidation[i].Valid?.length > 0;
  }

  /** Method for view more and view less button */
  private toggleViewMoreViewLess(): void {
    this.isDemographicsTabBtnClicked = !this.isDemographicsTabBtnClicked;
    this.viewMoreLessDemographicsBtnClicked.emit(this.isDemographicsTabBtnClicked);
  }
}
