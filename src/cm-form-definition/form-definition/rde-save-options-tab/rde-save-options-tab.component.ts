import { Component, ViewEncapsulation, OnInit, Input } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class RdeSaveOptionsTabComponent implements OnInit {
  rDESaveButtonDisplay: string;
  InvalidUrl: boolean;
  enableCheck: boolean = true;
  showError: boolean;
  @Input() rdeSaveForm: FormGroup;
  @Input() theModel;

  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  public saveOptionForm = this.getDefaultFormDefinition();
  public validationError = Utilities.validationError;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;
  searchSelectors = [];
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}

  ngOnInit(): void {
    this.searchSelectors = [
      {
        label: 'Close RDE',
        value: 'Close RDE',
      },
      {
        label: 'Make Another Entry',
        value: 'MakeAnotherEntry',
      },
      {
        label: 'Make Another Entry & Close RDE',
        value: 'MakeAnotherEntryCloseRDE',
      },
    ];
    this.rdeSaveOptions.addControl('rdeSaveOptions', new FormGroup(this.saveOptionForm.controls));
    this.saveOptionForm.controls?.RDESaveButtonDisplay.setValue(this.searchSelectors[1]?.value);
  }

  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      URLinput: new FormControl(''),
      Label: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
      RDESaveButtonDisplay: new FormControl(null),
      textareaCharGroup: this.fb.group({
        textareaChar: ['', [this.customValidators.noInvalidCacheCharacters()]],
      }),
    });
  }
  get rdeSaveOptions() {
    return this.rdeSaveForm.get('rdeSaveOptions') as FormGroup;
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
}
