import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormlyBaseComponent } from '../formly-base.component';

/** Component declaration */
@Component({
  standalone: false,
  selector: 'cm-formly-categorical',
  template: ' <input type="text" [formControl]="formControl" class="form-control" disabled (change)="onChange()" /> ',
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [],
})
export class FormlyCategoricalComponent extends FormlyBaseComponent {}
