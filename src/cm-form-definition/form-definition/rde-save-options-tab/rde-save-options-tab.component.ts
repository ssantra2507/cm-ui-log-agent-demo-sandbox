import { Component } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

// import { handleSymplValidation } from 'src/cm-form-definition/form-definition/formdefinition/form-definition.component.ts';

@Component({
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
})
export class RdeSaveOptionsTabComponent {
  InvalidUrl: boolean;
  enableCheck: boolean = true;
  showError: boolean;
  public saveOptionForm = this.getDefaultFormDefinition();
  public validationError = Utilities.validationError;

  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}

  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      URLinput: new FormControl(''),
      Label: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
    });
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
