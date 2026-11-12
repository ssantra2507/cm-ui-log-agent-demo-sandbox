import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CriteriaCell } from './criteria-cell';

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
      [value]="$safeNavigationMigration(control?.value)"
      [readonly]="isReadonly"
      [showClear]="true"
      (dropdownValueChanged)="onChanged($event)"></cm-staticdropdown>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
  styles: `
    :host ::ng-deep sympl-dropdown.form-icon-field-invalid {
      --alloy-alias-color-border-default: var(--alloy-alias-color-status-critical-strong);
      border-color: transparent;
      border-radius: 0;
      padding-right: 0;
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
