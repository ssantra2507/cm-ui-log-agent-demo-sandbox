import { Component, ElementRef, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';
import { filter } from 'rxjs/operators';
import { FormlyBaseComponent } from '../formly-base.component';
interface fieldObject {
  label?: string;
  value?: string;
  disabled?: boolean;
  requried?: boolean;
}
/**
 * component declarator for the Formly radio group input
 */
@Component({
  standalone: false,
  selector: 'formly-field-radio',
  template: `
    @if (to.options | formlySelectOptions : field | async; as list) {
    <div class="col">
      <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col pe-0 d-flex flex-wrap">
          <div class="dynamicRadioControl">
            @for ( option of to.options | formlySelectOptions : field | async; track uniqueIdentifer(i, option); let i =
            $index) {
            <div class="mirror-sympl-radio-group">
              <input
                class="p-2"
                type="radio"
                [class.ng-dirty]="showError"
                [name]="field.name || id + uid"
                [formControl]="formControl"
                [value]="option.value"
                [(ngModel)]="selectedValue"
                (ngModelChange)="onChange()"
                [ngClass]="getFormlyRadioCss(this.rulesService.validationDisplayStatus$ | async, i)"
              />
              <label class="pt-0">{{ option?.label }}</label>
            </div>
            }
          </div>
          @if (!fieldData.inGrid) {
          <div style="display: inline-block;">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
          }
        </div>
      </div>
    </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .dynamicRadioControl {
        display: flex;
        gap: 1rem;
        white-space: normal;
      }
    `,
  ],
})

/**
 * Export Class for Radio Group Template Component
 */
export class RadioGroupTemplateComponent extends FormlyBaseComponent implements OnInit {
  /** Selected Value used to check the default box */
  selectedValue;

  /** uid of radio group template component. Assigned to Date.now */
  uid: number;
  /** Debounce timer to prevent rapid recursion */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private changeTimeout: any;

  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   */
  constructor(public rulesService: RulesService, private elemRef: ElementRef) {
    super();
  }

  /** Initialization routine for the RADIO GROUP component. It just checks for a pre-selected value and assigns it to a local variable.
   */
  ngOnInit() {
    if (this.isInitialValueApplied) {
      // Re-created after a parent tab was hidden/shown: keep the live value, since templateOptions.selectedValue
      // is the load-time value and ngModel would push it back into the formControl.
      this.selectedValue = this.formControl.value;
    } else if (this.field.templateOptions.selectedValue) {
      this.selectedValue = this.field.templateOptions.selectedValue;
    } else if (this.form.value[this.field.id] || this.form.value[this.field.id] === 0) {
      this.selectedValue = this.field.templateOptions.selectedValue || this.form.value[this.field.id];
    } else if (
      this.fieldData.fieldType === BaseFieldTypes.YesNoBlank ||
      this.fieldData.fieldType === BaseFieldTypes.YesNoNABlank ||
      this.fieldData.fieldType === BaseFieldTypes.YesNoUnknownBlank
    ) {
      this.selectedValue = '';
    } else {
      this.selectedValue = null;
    }
    this.markInitialValueApplied();
    this.uid = Date.now();
    /** Note: this is temporary work around for mandatory validation not working. Please remove when fixed. */
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe(() => {
      Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });

    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });

    /** Note: this is temporary work around for mandatory validation not working. Please remove when fixed. */
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe(() => {
      if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });
    this.subSink.sink = this.options?.fieldChanges
      .pipe(filter(({ field, type }) => field?.id === this.field?.id && type === 'hidden'))
      .subscribe(({ value }) => {
        //true means hidden, false means not hidden
        if (!value) {
          this.onChange();
        }
      });
  }
  public uniqueIdentifer(option: fieldObject) {
    return option?.label;
  }

  public onChange(): void {
    if (this.fieldData?.onChange) {
      // Clear existing timeout to debounce rapid changes
      if (this.changeTimeout) {
        clearTimeout(this.changeTimeout);
      }

      // Set a short delay to allow the rule to execute but prevent infinite loops
      this.changeTimeout = setTimeout(() => {
        this.fieldData.onChange(this.field.key);
        this.changeTimeout = null;
      }, 10);
    }
  }

  protected getFormlyRadioCss(ruleServiceCheck: boolean, index: number): string {
    let cssStyleRadio = '';
    let checkRadioGroupMandatory = this.field?.data?.field?.Mandatory;
    if (ruleServiceCheck && checkRadioGroupMandatory) {
      if (
        (this.formControl?.value?.length === 0 || !this.formControl?.value) &&
        this.formControl?.status === 'INVALID' &&
        index === 0
      ) {
        cssStyleRadio = 'radio-invalid form-icon-field-invalid';
      }
    }
    return cssStyleRadio;
  }
}
