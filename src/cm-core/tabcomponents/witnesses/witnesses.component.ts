import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { UntypedFormGroup, UntypedFormArray } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RiskEvent } from 'src/cm-model/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { UiFaControlComponent } from 'src/cm-core/classes/ui-fa-control-component';

/** component declaration for the Witnesses Component */
@Component({
  standalone: false,
  selector: 'cm-tab-witnesses',
  templateUrl: './witnesses.component.html',
  styleUrls: ['./witnesses.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Witnesses Component class which is the component used to describe the witnesses tab on the form. */
export class WitnessesComponent extends UiFaControlComponent {
  /** theForm is the responsive form group for the overall Form */
  @Input() theForm: UntypedFormGroup;
  /** theModel is the data model for the overall Form */
  @Input() theModel: RiskEvent;
  /** boolean variable to determine if the form has been submitted with validation errors */
  @Input() submittedInvalid: boolean;
  /** Used to determine inquiry mode. */
  @Input() isInquiry: boolean;
  /** Used for disabling the witness form by user permissions. */
  @Input() disableWitnessesForm: boolean;
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** Employee Witness Template is the empty data object needed by the dictionary multiple control */
  employeeWitnessTemplate = { EmployeeWitness: [''], EmployeeWitnessName: '' };
  /** Physician Witness Template is the empty data object needed by the dictionary multiple control */
  physicianWitnessTemplate = { PhysicianWitness: [''], PhysicianWitnessName: '' };
  /** Other Witness Template is the empty data object needed by the multiple textbox control */
  otherWitnessTemplate = { OtherWitness: ['', this.customValidators.noInvalidCacheCharacters()] };
  /** Error Message for the otherWitness multitext */
  otherWitnessError = ' ';
  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;
  /** reusable class from utils */
  public onKeyPress = Utilities.onKeyPress;

  /** constructor method for the Witnesses Component */
  constructor(protected uiControlComponentService?: UIControlComponentService) {
    super(uiControlComponentService);
  }

  /** getOtherWitnessError - Calculates the witness error message and returns a boolean indicating whether or not there's an error
   * @param errorName - String indicating the name of the validation error to search for
   * @return boolean indicating whether or not there is an error.
   */
  getOtherWitnessError(errorName: string): boolean {
    const fa = this.theForm.get('OtherWitnesses') as UntypedFormArray;
    this.theForm.setControl('OtherWitnesses', fa);
    // nothing to validate until the user has entered another witness
    if (this.theModel?.OtherWitnesses?.length === 0) {
      return false;
    }
    if (fa.hasError(errorName)) {
      this.otherWitnessError = fa.getError(errorName);
      return true;
    } else {
      for (const control of fa.controls) {
        if (control.hasError(errorName)) {
          this.otherWitnessError = fa.getError(errorName);
          return true;
        } else {
          const fg = control as UntypedFormGroup;
          const key = 'OtherWitness';
          if (fg.controls[key].errors) {
            this.otherWitnessError = fg.controls[key].getError(errorName);
            return true;
          }
        }
      }
    }
    return false;
  }
}
