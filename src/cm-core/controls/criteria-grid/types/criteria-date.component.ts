import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

/** `(onblur)`, not `(changed)`: `changed` only fires once a value COMMITS (Enter / calendar pick), so
 *  tabbing away from typed-but-uncommitted text would silently skip the criterion's server validation. */
@Component({
  standalone: true,
  selector: 'cm-criteria-date',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  template: `
    <cm-date
      [formControl]="control"
      [readonly]="isReadonly"
      [disabled]="isReadonly"
      [cmclass]="cmClass()"
      (onblur)="emitBlur()"></cm-date>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaDateComponent extends CriteriaCell {}
