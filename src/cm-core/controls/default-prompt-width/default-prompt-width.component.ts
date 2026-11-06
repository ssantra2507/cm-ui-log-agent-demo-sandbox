import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  standalone: false,
  selector: 'cm-app-default-prompt-width',
  templateUrl: './default-prompt-width.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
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
  get defaultPromptWidth() {
    return this.form?.get('defaultPromptWidth');
  }
}
