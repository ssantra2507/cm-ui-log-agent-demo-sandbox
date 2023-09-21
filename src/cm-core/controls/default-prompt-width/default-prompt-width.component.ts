import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  selector: 'cm-app-default-prompt-width',
  templateUrl: './default-prompt-width.component.html',
  styleUrls: ['./default-prompt-width.component.scss'],
})
export class DefaultPromptWidthComponent implements OnInit {
  // Define the form group and a default value
  form: FormGroup;
  defaultValue: number = 120;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;

  constructor(private fb: FormBuilder, protected customValidators: CMValidators) {}

  ngOnInit() {
    // Create the form with default value
    this.form = this.fb.group({
      defaultPromptWidth: [
        this.defaultValue,
        [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.required,
          Validators.min(1), // Only positive numbers allowed
          Validators.max(999), // Max length of 3 digits
          Validators.pattern(/^[1-9]\d{0,2}$/),
        ],
      ],
    });
  }

  onInputChange(event) {
    const inputValue = event?.target?.value;
    event.target.value = inputValue?.slice(0, 3);
  }

  get defaultPromptWidth() {
    return this.form.get('defaultPromptWidth');
  }

  onKeyDown(event: KeyboardEvent) {
    const inputElement = event.target as HTMLInputElement;
    const inputValue = inputElement.value;
    const keyCode = event.keyCode;
    if (
      (keyCode >= 48 && keyCode <= 57) || // Numeric keys
      (keyCode >= 96 && keyCode <= 105) || // Numpad keys
      keyCode === 8 || // Backspace
      keyCode === 46 // Delete
    ) {
      // If the input value is already "0", allow entry of any digit except "0"
      if (inputValue === '0' && keyCode >= 48 && keyCode <= 57) {
        return;
      }

      // Ensure the input value does not exceed 3 characters
      if (inputValue.length >= 3) {
        if (keyCode !== 8 && keyCode !== 46) {
          event.preventDefault(); // Prevent input if it's at the maximum length
        }
      }
    } else {
      event.preventDefault(); // Prevent other keys from being entered
    }
  }
}
