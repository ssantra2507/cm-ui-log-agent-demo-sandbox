import { Component, OnInit } from '@angular/core';
import { FormlyBaseComponent } from '../formly-base.component';

/** Component declaration for Fomly Checkbox */
@Component({
  selector: 'formly-field-checkbox',
  styleUrls: ['./formly-checkbox.component.scss'],
  template: `
    <ng-container *ngIf="!fieldData.inGrid; else ngCheckboxGridWrapperTemplate">
      <div class="form-check form-check-inline">
        <div class="col form-icon-wrapper pl-0">
          <div class="row flex-nowrap">
            <div class="col">
              <input
                type="checkbox"
                [attr.grid-name]="gridName"
                [attr.grid-field-name]="fieldID"
                class="form-check-input check-inline"
                [class.is-invalid]="showError"
                [indeterminate]="to.indeterminate && formControl.value === null"
                [formControl]="formControl"
                [formlyAttributes]="field"
                (change)="onChange()"
              />
            </div>
            <div class="col-3 pl-1" style="padding-top: 0.4rem !important;">
              <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
            </div>
          </div>
        </div>
      </div>
    </ng-container>
    <ng-template #ngCheckboxGridWrapperTemplate>
      <div class="row m-0 p-0" style="height:30px">
        <div class="col m-auto p-0 align-middle text-center">
          <input
            type="checkbox"
            [attr.grid-field-name]="fieldID"
            [class.is-invalid]="showError"
            [formControl]="formControl"
            [formlyAttributes]="field"
            [indeterminate]="to.indeterminate && formControl.value === null"
            (change)="onChange()"
            class="align-middle"
          />
        </div>
      </div>
    </ng-template>
  `,
})

/** Export Class for FormlyCheckbox Component */
export class FormlyCheckboxComponent extends FormlyBaseComponent implements OnInit {
  gridName: string = '';
  /** defaultOptions - A JSON object of options to provide to the checkbox */
  defaultOptions = {
    templateOptions: {
      indeterminate: true,
      hideLabel: true,
      options: [],
    },
  };

  /** OnInit  */
  ngOnInit() {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }
}
