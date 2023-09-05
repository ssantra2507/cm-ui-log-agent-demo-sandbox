import { Component } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
})
export class RdeSaveOptionsTabComponent {
  InvalidUrl: boolean;
  enableCheck: boolean = true;
  showError: boolean;
  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  public saveOptionForm = this.getDefaultFormDefinition();
  public validationError = Utilities.validationError;

  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}

  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      URLinput: new FormControl(''),
      Label: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
      textareaCharGroup: this.fb.group({
        textareaChar: ['', [this.customValidators.noInvalidCacheCharacters()]],
      }),
    });
  }

  get textareaCharGroup() {
    return this.saveOptionForm.get('textareaCharGroup') as FormGroup;
  }
  updateCharCount($event) {
    this.charCounter = $event;
  }

  handleUrlValidation() {
    const enteredValue = this?.saveOptionForm?.get('URLinput')?.value;

    const URL = Utilities?.isValidURL(enteredValue);
    this.enableCheck = !URL;
    if (URL === false && enteredValue) {
      this.InvalidUrl = true;
    } else {
      this.InvalidUrl = false;
    }
  }
  Items = [
    {
      id: 'CR',
      text: 'Close RDE',
    },
    {
      id: 'MAE',
      text: 'Make Another Entry',
    },
    {
      id: 'MAEC',
      text: 'Make Another Entry & Close RDE',
    },
  ];
}
