import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';
/** User Fields Date component declaration */
@Component({
  standalone: false,
  selector: 'app-user-fields-date',
  template: `
    @if (!fieldData.inGrid) {
    <div class="col">
      <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col-6 form-icon-wrapper pe-3 cmdatestyles w-100">
          <cm-date
            [formControl]="formControl"
            [cmclass]="
              checkDateValidation(rulesService.validationDisplayStatus$ | async) ? 'form-icon-field-invalid' : ''
            "
            (changed)="onChange()"
            [disabled]="to.disabled || this.fieldData.isInquiry"
            [dpConfig]="props.dpConfig || to.dpConfig || {}"
          ></cm-date>
          <!-- required is left to the wrapper (shown on Save); format errors show as soon as invalid.
               AB#1737699: no save-click gate here — clikedsaveForm and validationDisplayStatus$.value
               are set true together by every Save handler, so gating on both suppressed every error
               type (not just required) right after Save, the exact bug this exclusion was meant to fix. -->
          @if (formControl.status === 'INVALID' && !this.fieldData.inGrid && !formControl.errors?.required) {
          <span class="text-invalid">
            {{ validationError(formControl, '', false) }}
          </span>
          }
          <div class="field-icons-overlay">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
        </div>
      </div>
    </div>
    } @else {
    <div class="row">
      <div class="form-icon-wrapper col p-0 my-0 mx-3">
        <cm-date
          [formControl]="formControl"
          (changed)="onChange()"
          [name]="fieldID"
          [attr.grid-name]="gridName"
          [attr.grid-field-name]="fieldID"
          [disabled]="(to.disabled || this.fieldData.isInquiry) && !to.multiple"
          [cmclass]="
            checkDateValidation(rulesService.validationDisplayStatus$ | async) ? 'form-icon-field-invalid' : ''
          "
        ></cm-date>
      </div>
    </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .cmdatestyles {
        min-width: 120px;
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
export class FormlyDateComponent extends FormlyBaseComponent implements OnInit {
  /** validation error */
  public validationError = Utilities.validationError;
  clikedsaveForm: boolean = false;
  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   */ gridName: string = '';
  constructor(public rulesService: RulesService) {
    super();
  }
  ngOnInit() {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    if (
      this.fieldData?.parentFieldID === this.rulesService?.gridNewRowFields?.GridName &&
      this.rulesService?.gridNewRowFields?.GridFields.indexOf(this.fieldID) > 0 &&
      this.fieldData?.onChange
    ) {
      setTimeout(() => {
        this.onChange();
      }, 1000);
    }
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
  onChange() {
    if (this.model && this.field?.key) {
      this.model[this.fieldID] = this.form.value[this.fieldID];
    }
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.fieldData?.parentFieldID);
    }
  }
  /* Checking date validations
   * @param validationDisplayStatus
   * @returns boolean
   */
  public checkDateValidation(validationDisplayStatus: boolean): boolean {
    let isDisplayVaidation = false;
    const isMandatoryAndEmpty = Utilities.checkMandatoryAndEmpty(
      this.formControl,
      this.model,
      this.fieldID,
      this.fieldData?.inGrid,
      this.clikedsaveForm,
      validationDisplayStatus
    );

    if (
      (validationDisplayStatus || this.formControl?.value) &&
      (this.formControl?.status === 'INVALID' || isMandatoryAndEmpty)
    ) {
      isDisplayVaidation = true;
    }

    if (this.fieldData.inGrid) {
      isDisplayVaidation = true;
    }
    return isDisplayVaidation;
  }
}
