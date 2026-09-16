import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { FormlyModule } from '@ngx-formly/core';

import { CriteriaFieldConfig } from '../criteria-grid.types';
import { CriteriaCell } from './criteria-cell';

/** A CombinedDateTime is TWO row controls (`Values[0]` date, `Values[1]` time) that legacy validates
 *  independently (FieldProcessingBaseForm.vb:4027-4130). The halves sit side by side but their messages
 *  stack beneath both, which is what the row's reserved height is sized for. */
@Component({
  standalone: true,
  selector: 'cm-criteria-datetime',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormlyModule],
  template: `
    <div class="d-flex gap-1">
      @for (half of halves; track half) {
        <formly-field [field]="half"></formly-field>
      }
    </div>
    @if (hasError(dateControl)) {
      <span class="criteria-validation-message text-invalid">{{ message(dateControl) }}</span>
    }
    @if (hasError(timeControl)) {
      <span class="criteria-validation-message text-invalid">{{ message(timeControl) }}</span>
    }
  `,
})
export class CriteriaDateTimeComponent extends CriteriaCell {
  get halves(): Array<CriteriaFieldConfig> {
    return (this.field.fieldGroup ?? []) as Array<CriteriaFieldConfig>;
  }

  get dateControl(): AbstractControl {
    return this.halves[0]?.formControl;
  }

  get timeControl(): AbstractControl {
    return this.halves[1]?.formControl;
  }
}
