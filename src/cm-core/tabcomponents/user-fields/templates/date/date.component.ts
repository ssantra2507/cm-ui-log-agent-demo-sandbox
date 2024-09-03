import { Component, OnInit } from '@angular/core';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';
/** User Fields Date component declaration */
@Component({
  selector: 'app-user-fields-date',
  template: `
    <ng-container *ngIf="!fieldData.inGrid; else ngDateGridWrapperTemplate">
      <div class="col">
        <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
          <div class="col-6 form-icon-wrapper pe-3 cmdatestyles">
            <cm-date
              [formControl]="formControl"
              [cmclass]="
                checkDateValidation(rulesService.validationDisplayStatus$ | async) ? 'form-icon-field-invalid' : ''
              "
              (changed)="onChange()"
              [disabled]="to.disabled || this.fieldData.isInquiry"
            ></cm-date>
            <span
            *ngIf="formControl.status === 'INVALID' && !this.fieldData.inGrid && !clikedsaveForm"
            class="text-invalid"
          >
            {{ validationError(formControl, '', false) }}
          </span>
          </div>
          <div class="col-3 pt-2">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
        </div>
      </div>
    </ng-container>
    <ng-template #ngDateGridWrapperTemplate>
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
    </ng-template>
  `,
  styles: [
    `
      .cmdatestyles {
        min-width: 120px;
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
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe(data => {
      this.clikedsaveForm = data;
      /** Note: this is temporary work around for mandatory validation not working. Please remove when fixed. */
        Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$.pipe(
      filter((fieldID) => fieldID === this.fieldID)
    ).subscribe(() => {
      Utilities.markRequired(this.formControl, this.model, this.fieldID);
    })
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
    if ((validationDisplayStatus || this.formControl?.value) && this.formControl?.status === 'INVALID') {
      isDisplayVaidation = true;
    }

    if (this.fieldData.inGrid && this.formControl?.errors?.yearTooHigh) {
      isDisplayVaidation = true;
    }
    return isDisplayVaidation;
  }
}
