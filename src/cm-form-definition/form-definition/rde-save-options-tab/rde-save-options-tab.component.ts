import {
  Component,
  ViewEncapsulation,
  OnInit,
  Input,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { NgSelectComponent } from '@ng-select/ng-select';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';

@Component({
  standalone: false,
  selector: 'cm-app-rde-save-options-tab',
  templateUrl: './rde-save-options-tab.component.html',
  styleUrls: ['./rde-save-options-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RdeSaveOptionsTabComponent implements OnInit, OnChanges {
  rDESaveButtonDisplay: string;
  enableCheck: boolean = false;
  PasteEvent: boolean = false;
  checkboxContainer: string = '';
  customLinkURL: string = '';
  showError: boolean = false;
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
  urlTooltip: boolean = true;
  labelTooltip: boolean = true;
  constructor(protected fb: FormBuilder, protected customValidators: CMValidators, private elementRef: ElementRef) {}
  isIOSDevice = isIOSDevice;

  ngOnInit(): void {
    this.searchSelectors = [
      {
        text: 'Close RDE',
        key: 'CloseRDE',
      },
      {
        text: 'Make Another Entry',
        key: 'MakeAnotherEntry',
      },
      {
        text: 'Make Another Entry & Close RDE',
        key: 'MakeAnotherEntryCloseRDE',
      },
    ];
    this.rdeSaveOptions?.addControl('rdeSaveOptions', new FormGroup(this.saveOptionForm.controls));
    this.classToggleRDE(this.isIOSDevice());
  }
  Closedropdown(select: NgSelectComponent) {
    select.close();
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

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel) {
      this.saveOptionForm?.patchValue(this.theModel);
      this.checkedCheckbox = this.theModel?.RDESaveLinkPtName;
      if (this.theModel === undefined) {
        /*Set Default value*/
        this.saveOptionForm?.get('RDESaveButtonDisplay')?.setValue('MakeAnotherEntry');
      }
      this.rdeSaveForm?.markAsPristine();
    }
    this.showError = true;
  }
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      RDESaveLinkUrl: new FormControl('', [this.customValidators.validateURL()]),
      RDESaveLinkLabel: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
      RDESaveButtonDisplay: new FormControl(null),
      RDESaveText: ['', [this.customValidators.noInvalidCacheCharacters()]],
      RDESaveLinkPtName: new FormControl(false),
    });
  }
  get rdeSaveOptions() {
    return this.rdeSaveForm?.get('rdeSaveOptions') as FormGroup;
  }

  checkbox(event) {
    this.saveOptionForm?.get('RDESaveLinkPtName').setValue(event.currentTarget.checked);
  }
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }

  disableTooltip(type, selector) {
    let cm_TooltipElement = this.elementRef?.nativeElement?.querySelector('.' + selector);
    if (type === 'url') {
      this.urlTooltip = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
    } else {
      this.labelTooltip = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
    }
  }

  public saveOptionsSelected(event, controlLabel) {
    if (this.saveOptionForm?.controls[controlLabel]?.value !== event?.detail) {
      const fa = this.saveOptionForm?.controls?.[controlLabel];
      fa?.setValue(event?.detail);
      fa?.markAsTouched();
      fa?.markAsDirty();
    }
  }
}
