import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

import { CriteriaCell } from './criteria-cell';

@Component({
  standalone: true,
  selector: 'cm-criteria-checkbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <sympl-check-box
      [attr.name]="'criteriaCheck' + cell.index"
      class="mirror-sympl-check-box"
      [value]="$safeNavigationMigration(control?.value)"
      [disabled]="isReadonly"
      (symplvalue)="onChanged($event)"></sympl-check-box>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
})
export class CriteriaCheckboxComponent extends CriteriaCell {
  onChanged(event: CustomEvent<boolean | string>): void {
    const detail = event?.detail;
    const value = typeof detail === 'string' ? detail === 'true' || detail.toUpperCase() === 'Y' : !!detail;
    if (this.formControl?.value === value) {
      return;
    }
    this.formControl.setValue(value);
    this.formControl.markAsDirty();
  }
}
