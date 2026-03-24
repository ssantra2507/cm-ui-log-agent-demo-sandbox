import { Component, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import { UIControlComponent } from '../uicontrol.component';

/** component declaration for the password custom control */
@Component({
  standalone: false,
  selector: 'cm-password',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PasswordComponent),
      multi: true,
    },
  ],
  templateUrl: './password.component.html',
  styleUrls: ['./password.component.scss'],
})

/** PasswordComponent class - this is used as a standard control for managing passwords within the application.
 * It is needed because of the clear button in the control and the custom styling for the control in the application.
 */
export class PasswordComponent extends UIControlComponent<string> {
  /** on Change event sets the value of the element
   * @param event is the change event.
   */
  public onChange(event) {
    this.value = event.srcElement.value;
  }

  /** value getter */
  get value() {
    return this._value;
  }

  /** value setter */
  set value(val) {
    this._value = val;
    this.onChangeFn(val);
    this.onTouchedFn();
  }

  /** Change Password constructor empty currently */
  constructor() {
    super();
  }
}
