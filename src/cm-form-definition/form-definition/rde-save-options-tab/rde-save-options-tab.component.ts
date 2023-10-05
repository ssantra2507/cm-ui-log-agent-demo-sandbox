import { Component, ViewEncapsulation, OnInit, Input, OnChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { NgSelectComponent } from '@ng-select/ng-select';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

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
  checkedCheckbox: boolean;
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators) {}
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
    this.classToggleRDE(this.isIOSDevice());
    this?.saveOptionForm?.get('URLinput')?.valueChanges.subscribe(() => this.handleUrlValidation());
  }
  Closedropdown(select: NgSelectComponent) {
    select.close();
  }
  onResize(orentation, select) {
    select.close();
    console.log(orentation);
  }
  capturePotrait() {
    if (window.innerWidth < window.innerHeight) {
      return true;
    } else {
      return false;
    }
  }
  classToggleRDE(tabdevice) {
    this.checkboxContainer = tabdevice ? '' : 'checkbox-text-web';
    this.customLinkURL = tabdevice ? '' : 'customLinkWidth-web';
  }
  ngOnChanges(): void {
    if (this.theModel) {
      this.saveOptionForm.patchValue(this.theModel?.rdeSaveOptions);
      this.checkedCheckbox = this.theModel?.rdeSaveOptions.appendCheckbox;
    }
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
      appendCheckbox: new FormControl(false),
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

  checkbox(event) {
    this.saveOptionForm.get('appendCheckbox').setValue(event.currentTarget.checked);
  }
}
