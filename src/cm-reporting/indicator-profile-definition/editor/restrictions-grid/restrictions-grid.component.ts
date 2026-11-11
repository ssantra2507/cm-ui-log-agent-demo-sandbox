import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { revalidateRow } from 'src/cm-core/classes/grid-messages';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * **Profile Restrictions** — legacy `grdRestrictions` (`IndicatorProfileDefn.vb:170-200`), dictionary
 * `IndicatorRestriction_605`. Rendered in the Settings panel (`D-4`).
 *
 * **Multi-row** (`D-29`): `IndicatorProfiles.IndicatorRestrictions()` is an array in legacy, not the single
 * value the prototype shows. This is **data scoping** — which indicator set the profile draws from — not an
 * access control.
 */
@Component({
  selector: 'cm-restrictions-grid',
  standalone: true,
  templateUrl: './restrictions-grid.component.html',
  styleUrls: ['./restrictions-grid.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, TooltipModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RestrictionsGridComponent {
  @Input() rows: UntypedFormArray;
  @Input() isInquiry = false;

  @Output() readonly addRow = new EventEmitter<void>();
  @Output() readonly removeRow = new EventEmitter<number>();

  protected asGroup(row: AbstractControl): UntypedFormGroup {
    return row as UntypedFormGroup;
  }

  /** The browse field's own text when restrictions exist — comma-joined names, truncated by the field's CSS. */
  protected summaryText(): string {
    return (this.rows?.controls ?? [])
      .map((row) => `${row.get('IndicatorRestrictions')?.value?.Name ?? ''}`)
      .filter((name) => !!name)
      .join(', ');
  }

  protected duplicateMessage(): string {
    return this.rows?.hasError('duplicates')
      ? 'You may only enter one of each value in the Profile Restriction column.'
      : '';
  }

  protected onAdd(): void {
    if (this.isInquiry) {
      return;
    }
    const invalidRow = (this.rows?.controls ?? []).find((row) => row.invalid);
    if (invalidRow || this.rows?.invalid) {
      if (invalidRow) {
        revalidateRow(invalidRow);
      }
      return;
    }
    this.addRow.emit();
  }

  protected onRemove(index: number): void {
    if (!this.isInquiry) {
      this.removeRow.emit(index);
    }
  }
}
