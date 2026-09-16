import { ChangeDetectionStrategy, Component } from '@angular/core';

import { DictFilter, DictTerm } from 'projects/cm-midas-api';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { multiTermsFrom } from '../criteria-field-options';
import { CriteriaCell } from './criteria-cell';

/** `cm-dictionarymultr` is NOT bound by a form directive — it registers its own FormArray on the ROOT
 *  form under `fgName` and reports the selection back through `(changed)`. */
@Component({
  standalone: true,
  selector: 'cm-criteria-multi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CmCoreModule],
  template: `
    <div class="criteria-multi-frame">
      <cm-dictionarymultr
        [fgName]="cell.multiArrayName ?? ''"
        [dictionary]="cell.dictionary ?? ''"
        [dictLookupID]="cell.dictLookupID ?? ''"
        [filter]="cell.dictFilter ?? defaultFilter"
        [filterParameter]="cell.filterParameter ?? ''"
        [parentArray]="cell.parentArray"
        [templateItem]="cell.templateItem"
        [fieldLabelText]="cell.label"
        [applyInvalidClass]="hasError()"
        [disabled]="isReadonly"
        (changed)="onChanged($event)"></cm-dictionarymultr>
    </div>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
  styles: `
    /* A multi criterion holds an unbounded list, so the cell scrolls its own list instead of letting one
       criterion push the rest of the grid out of view. The typeahead panel is appended to body by the
       control, so this scroll never clips it. The validation message stays OUTSIDE the frame. */
    .criteria-multi-frame {
      position: relative;
      height: 8rem;
      overflow-x: hidden;
      overflow-y: auto;
    }

    :host ::ng-deep .multi-dict-item:first-child {
      margin-top: 0;
    }
  `,
})
export class CriteriaMultiComponent extends CriteriaCell {
  readonly defaultFilter: DictFilter = DictFilter.DefaultValue;

  /** The control re-emits on every internal rebuild too, so an unchanged selection must be a no-op —
   *  re-filing it would dirty the form on load. */
  onChanged(rows: Array<Record<string, DictTerm | string>>): void {
    const terms = multiTermsFrom(rows);
    const current = (this.formControl?.value as Array<DictTerm>) ?? [];
    if (current.length === terms.length && current.every((term, i) => term?.OID === terms[i]?.OID)) {
      return;
    }
    this.formControl.setValue(terms, { emitEvent: false });
    this.formControl.markAsDirty();
  }
}
