import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

/** `cm-staticdropdown` is not a value accessor, so the selection is bridged onto the row control by
 *  hand. A change also runs the blur/validation path, which is where legacy validates a combo. */
@Component({
  standalone: true,
  selector: 'cm-criteria-dropdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CmCoreModule],
  template: `
    <cm-staticdropdown
      [Id]="'criteriaList' + cell.index"
      [className]="cmClass()"
      [optionList]="optionList"
      [value]="control?.value"
      [Isdisabled]="isReadonly"
      [showClear]="true"
      (dropdownValueChanged)="onChanged($event)"></cm-staticdropdown>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaDropdownComponent extends CriteriaCell {
  get optionList(): Array<[]> {
    return (this.cell.choices ?? []) as unknown as Array<[]>;
  }

  onChanged(event: CustomEvent<string>): void {
    const value = event?.detail ?? '';
    if (this.formControl?.value === value) {
      return;
    }
    this.formControl.setValue(value);
    this.formControl.markAsDirty();
    this.emitBlur();
  }
}
