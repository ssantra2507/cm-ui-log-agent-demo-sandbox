import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

@Component({
  standalone: true,
  selector: 'cm-criteria-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  template: `
    <cm-text
      [formControl]="control"
      [id]="'criteriaText' + cell.index"
      [readonly]="isReadonly"
      [disabled]="isReadonly"
      [maxlength]="cell.maxlength ?? 60"
      [cmclass]="cmClass()"
      (onblur)="emitBlur()"></cm-text>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaTextComponent extends CriteriaCell {}
