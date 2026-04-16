import { Component, OnInit } from '@angular/core';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly dictionary field component declaration */
@Component({
  standalone: false,
  selector: 'formly-field-custom-dictionary',
  template: `
    <div class="col">
      <div class="row flex-nowrap">
        <div class="col form-icon-wrapper">
          <label *ngIf="props.label || to.label" class="form-label">
            {{ props.label || to.label }}
            <span *ngIf="props.required || to.required" class="text-danger">*</span>
          </label>
          <cm-dictionary
            [formControl]="formControl"
            [dictionary]="props.dictionary || to.dictionary"
            [fieldLabelText]="props.label || to.label"
            container="body"
          ></cm-dictionary>
          <small *ngIf="props.description || to.description" class="form-text text-muted">
            {{ props.description || to.description }}
          </small>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .form-label {
        font-weight: 500;
        margin-bottom: 0.5rem;
      }
    `,
  ],
})

/** Export Class for FormlyDictionaryComponent */
export class FormlyDictionaryComponent extends FormlyBaseComponent implements OnInit {
  /** OnInit */
  ngOnInit() {
    // Additional initialization if needed
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key);
    }
  }
}
