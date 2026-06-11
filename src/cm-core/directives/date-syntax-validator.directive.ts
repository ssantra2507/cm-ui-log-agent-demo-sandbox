import { Directive } from '@angular/core';
import { NG_VALIDATORS } from '@angular/forms';
import { CMValidators } from '../classes/validators';

/** Creates a directive to use the Date Syntax Validator in template driven forms */
@Directive({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/directive-selector
  selector: '[appDateSyntaxValidator]',
  providers: [{ provide: NG_VALIDATORS, useExisting: DateSyntaxValidatorDirective, multi: true }],
})
/** Creates a directive to use the Date Syntax Validator in template driven forms */
export class DateSyntaxValidatorDirective {
  /** custom validators object for use in class */
  customValidators = new CMValidators();
  /** reference to the date validation function in the validate.ts file */
  validate = this.customValidators.dateSyntaxValidator();
}
