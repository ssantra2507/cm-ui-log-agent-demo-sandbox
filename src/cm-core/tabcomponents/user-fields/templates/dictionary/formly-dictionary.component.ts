import { Component, OnInit } from '@angular/core';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly dictionary field component declaration */
@Component({
  standalone: false,
  selector: 'formly-field-custom-dictionary',
  template: `
    <cm-dictionary
      [formControl]="formControl"
      [dictionary]="props.dictionary || to.dictionary"
      [fieldLabelText]="props.label || to.label"
    ></cm-dictionary>
    @if (props.description || to.description) {
      <small class="form-text text-muted">{{ props.description || to.description }}</small>
    }
  `
})

/** Export Class for FormlyDictionaryComponent */
export class FormlyDictionaryComponent extends FormlyBaseComponent implements OnInit {
  /** OnInit */
  ngOnInit() {
    // Additional initialization if needed
  }
}
