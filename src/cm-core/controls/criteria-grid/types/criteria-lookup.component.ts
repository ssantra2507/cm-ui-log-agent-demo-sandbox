import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';

import { DictFilter } from 'projects/cm-midas-api';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

/** `[fieldLabelText]` is per lookup so the popup never inherits a sibling's label (CF-011). */
@Component({
  standalone: true,
  selector: 'cm-criteria-lookup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  template: `
    <cm-dictionary
      [formControl]="control"
      [dictionary]="cell.dictionary ?? ''"
      [dictLookupID]="cell.dictLookupID ?? ''"
      [filter]="cell.dictFilter ?? defaultFilter"
      [filterParameter]="cell.filterParameter ?? ''"
      [fieldLabelText]="cell.label"
      container="body"
      [readonly]="isReadonly"
      [cmclass]="cmClass()"></cm-dictionary>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaLookupComponent extends CriteriaCell {
  readonly defaultFilter: DictFilter = DictFilter.DefaultValue;
}
