import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

/** Component declaration for Fomly Checkbox */
@Component({
  standalone: false,
  selector: 'formly-field-checkbox',
  styleUrls: ['./formly-checkbox.component.scss'],
  template: `
    <ng-container *ngIf="!fieldData.inGrid; else ngCheckboxGridWrapperTemplate">
      <div class="form-check form-check-inline check-input-margin">
        <div class="form-icon-wrapper">
          <div class="row-fluid d-flex">
            <input
              type="checkbox"
              [attr.grid-name]="gridName"
              [attr.grid-field-name]="fieldID"
              class="check-inline"
              [class.is-invalid]="showError"
              [indeterminate]="to.indeterminate && formControl.value === null"
              [formControl]="formControl"
              [formlyAttributes]="field"
              (change)="onChange()"
            />
            <div class="common-icon-padding">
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
export class FormlyCheckboxComponent extends FormlyBaseComponent implements OnInit, OnDestroy {
  gridName: string = '';
  private valueChangesSub?: Subscription;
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

    // Subscribe to value changes to detect both UI and programmatic updates
    this.valueChangesSub = this.formControl.valueChanges.subscribe(() => {
      this.onChange();
    });
  }

  ngOnDestroy() {
    this.valueChangesSub?.unsubscribe();
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }
}
