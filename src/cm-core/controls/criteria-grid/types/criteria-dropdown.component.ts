import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { CriteriaCell } from './criteria-cell';

/** `cm-staticdropdown` is not a value accessor, so the selection is bridged onto the row control by
 *  hand. A change also runs the blur/validation path, which is where legacy validates a combo.
 *
 *  The invalid border comes from overriding `sympl-dropdown`'s own `--alloy-alias-color-border-default`
 *  custom property — CSS variables cross its Shadow DOM boundary, unlike a plain class — same technique
 *  `user-report-processing`/`standard-report-tab` already use for a required `sympl-dropdown`. Its
 *  `errorMessage` prop was tried instead and reverted: it renders its own `<sympl-error>` internally,
 *  which always carries an alert icon and fixed padding neither prop nor CSS can suppress (sealed
 *  behind that same Shadow DOM), so the message here stays the plain span every other cell uses. */
@Component({
  standalone: true,
  selector: 'cm-criteria-dropdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CmCoreModule],
  template: `
    <!-- No [Isdisabled]: sympl-dropdown already refuses to open under readOnly alone, and layering
         its "disabled" opacity on top of its "read-only" grey background is what made this field's
         inquiry-mode shade darker than every other, non-doubled field. -->
    <cm-staticdropdown
      [Id]="'criteriaList' + cell.index"
      [className]="cmClass()"
      [optionList]="optionList"
      [value]="control?.value"
      [readonly]="isReadonly"
      [showClear]="true"
      (dropdownValueChanged)="onChanged($event)"></cm-staticdropdown>
    @if (showMessage && hasError()) {
      <span class="criteria-validation-message text-invalid">{{ message() }}</span>
    }
  `,
  styles: `
    /* Only the custom property is real: it crosses sympl-dropdown's Shadow DOM to redraw ITS OWN
       internal border in red. The rest of the global \`.form-icon-field-invalid\`/\`.select-field-invalid\`
       classes (border-color, border-radius, padding-right) is written for bare <input>-shaped
       controls; applied to this custom element's own (normally borderless) box, it drew a second,
       offset border on the host itself — the gap and faint red sliver between the dropdown and its
       message. \`.form-icon-field-invalid\` still has to stay on the element for
       SelectFirstInvalidDirective to find it, so its side effects are cancelled here instead. */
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
