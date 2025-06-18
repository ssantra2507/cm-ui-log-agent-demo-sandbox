import { Component, OnInit } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';
import { filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly text field component delaration */
@Component({
  selector: 'formly-field-custom-text',
  template: `
    <div class="col">
      <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col form-icon-wrapper" [ngClass]="{ 'pe-1': !fieldData.inGrid }">
          <cm-text
            [formControl]="formControl"
            [cmclass]="
              ((rulesService.validationDisplayStatus$ | async) || formControl.value) && formControl.status === 'INVALID'
                ? 'form-icon-field-invalid'
                : ''
            "
            [name]="fieldID"
            [attr.grid-field-name]="fieldID"
            [attr.grid-name]="gridName"
            [type]="to.type"
            (onblur)="onChange()"
            (cleared)="onChange()"
            (changed)="onChange()"
            [maxlength]="
              gridName.length > 0 || this.fieldData?.fieldType === 'TextSingle'
                ? 60
                : this.fieldData?.field?.MaxLength > 0
                ? this.fieldData?.field?.MaxLength
                : ''
            "
            [disabled]="to.disabled"
            [currency]="this.fieldData && this.fieldData.isCurrency ? true : false"
          ></cm-text>
          <span
            *ngIf="
              formControl?.invalid &&
              !this.fieldData?.inGrid &&
              formControl?.touched &&
              !formControl?.errors?.required &&
              !(clikedsaveForm && rulesService.validationDisplayStatus$.value)
            "
            class="text-invalid"
          >
            {{ validationError(formControl, '', false) }}
          </span>
        </div>
        <div *ngIf="!fieldData.inGrid" class="col-3 pt-2 ps-3">
          <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .required {
        display: none;
      }
      .not-required {
        padding-top: 8px;
      }
    `,
  ],
})

/** Export Class for FormlyTextComponent */
export class FormlyTextComponent extends FormlyBaseComponent implements OnInit {
  /** validation error */
  public validationError = Utilities.validationError;
  /** name of grid */
  gridName: string = '';
  clikedsaveForm: boolean = false;
  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   */
  constructor(public rulesService: RulesService) {
    super();
  }
  /** OnInit  */
  ngOnInit() {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((data) => {
      this.clikedsaveForm = data;
      if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });

    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }
}
