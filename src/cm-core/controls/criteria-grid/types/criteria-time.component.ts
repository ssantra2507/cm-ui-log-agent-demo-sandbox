import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

@Component({
  standalone: true,
  selector: 'cm-criteria-time',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  template: `
    <cm-time
      [formControl]="control"
      [readonly]="isReadonly"
      [disabled]="isReadonly"
      [cmclass]="cmClass()"
      (onblur)="emitBlur()"></cm-time>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaTimeComponent extends CriteriaCell {}
