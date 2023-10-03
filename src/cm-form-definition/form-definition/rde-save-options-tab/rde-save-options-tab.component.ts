import { Component, ViewEncapsulation, OnInit, Input, OnChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { delay, of } from 'rxjs';

@Component({
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class RdeSaveOptionsTabComponent implements OnInit, OnChanges {
  rDESaveButtonDisplay: string;
  InvalidUrl: boolean;
  enableCheck: boolean = false;
  showError: boolean;
  PasteEvent: boolean = false;
  isTabdevice: boolean;
  checkboxContainer: string = '';
  customLinkURL: string = '';
  @Input() rdeSaveForm: FormGroup;
  @Input() theModel;

  private maxlen: number = 32500;
  public charCounter: string = `0/${this.maxlen} characters`;
  public saveOptionForm = this.getDefaultFormDefinition();
  public validationError = Utilities.validationError;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;
  searchSelectors = [];
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {
    this.isTabdevice = isIOSDevice();
  }
  isIOSDevice = isIOSDevice;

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

    this.handleUrlValidation();
    if (this.isTabdevice) {
      this.checkboxContainer = '';
      this.customLinkURL = '';
    } else {
      this.checkboxContainer = 'checkbox-text-web';
      this.customLinkURL = 'customLinkWidth-web';
    }
  }
  capturePotrait() {
    if (window.innerWidth < window.innerHeight) {
      return true;
    } else {
      return false;
    }
  }
  ngOnChanges(): void {
    if (this.theModel) {
      this.saveOptionForm.patchValue(this.theModel?.rdeSaveOptions);
      this.enableCheck = this.theModel?.rdeSaveOptions.appendCheckbox;
      console.log(this.enableCheck);
    }
    this.handleUrlValidation();
    this.showError = true;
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
      appendCheckbox: new FormControl(''),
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
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    URL ? this.saveOptionForm.get('appendCheckbox').enable() : this.saveOptionForm.get('appendCheckbox').disable();
    if (URL === false && enteredValue) {
      this.InvalidUrl = true;
    } else {
      this.InvalidUrl = false;
    }
  }

  checkbox(event) {
    this.saveOptionForm.get('appendCheckbox').setValue(event.currentTarget.checked);
  }

  handlePaste() {
    of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        this.handleUrlValidation();
      });
  }
}
