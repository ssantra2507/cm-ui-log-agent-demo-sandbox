import { Component } from '@angular/core';
import { FormlyBaseComponent } from '../formly-base.component';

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
export class FormlyDictionaryComponent extends FormlyBaseComponent {}

