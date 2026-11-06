import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';
import { filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

/** User fields timepicker component delaration */
@Component({
  standalone: false,
  selector: 'app-user-fields-time',
  template: `
    <div class="col">
      <div class="row flex-nowrap ps-2" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col ps-1 form-icon-wrapper" [ngClass]="{ 'pe-0': !fieldData.inGrid }">
          <cm-time
            [formControl]="formControl"
            [attr.grid-name]="gridName"
            [attr.grid-field-name]="fieldID"
            [cmclass]="
              ((rulesService.validationDisplayStatus$ | async) || formControl.value) && formControl.status === 'INVALID'
                ? 'form-icon-field-invalid'
                : ''
            "
            (onblur)="onChange()"
          ></cm-time>
          @if (formControl.status === 'INVALID' && !this.fieldData.inGrid) {
          <span
            class="text-invalid"
            [ngClass]="this.field?.formControl?.errors?.required ? 'required' : 'not-required'"
          >
            {{ validationError(formControl, '', false) }}
          </span>
          } @if (!this.fieldData.inGrid) {
          <div class="field-icons-overlay ps-3">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
          }
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .required {
        display: none;
      }
      .not-required {
        padding-top: 8px;
      }
      .form-icon-wrapper {
        position: relative;
        contain: layout;
      }
      .field-icons-overlay {
        position: absolute;
        left: 100%;
        top: 0;
        display: flex;
        align-items: flex-start;
        white-space: nowrap;
      }
    `,
  ],
})
export class FormlyTimePickerComponent extends FormlyBaseComponent implements OnInit {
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
      this.fieldData.onChange(this.field.key, this.fieldData?.parentFieldID);
    }
  }
}
