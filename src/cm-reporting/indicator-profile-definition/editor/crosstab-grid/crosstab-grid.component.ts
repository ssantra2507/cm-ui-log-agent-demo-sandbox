import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { revalidateRow } from 'src/cm-core/classes/grid-messages';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * The profile's **Crosstab Variables** grid — legacy `grdCrosstabVariables` (`IndicatorProfileDefn.vb:356-404`),
 * the form's only master grid.
 *
 * Collapsed columns = legacy's one visible column, `Crosstab Variable`. The row's other members are not columns
 * in legacy either:
 * - `DictionaryNumber` — the master/detail discriminator, carried explicitly on the row (`D-28`, CF-019: it is
 *   never user-editable, but it is always written);
 * - `DictionaryValues[]` / `TextValues[]` — the two mutually exclusive detail lists, nested `FormArray`s inside
 *   the row (CF-016), edited in the docked Crosstab values panel opened by a row click (`D-2`). The summary cell
 *   only counts them.
 *
 * The lookup is the session pseudo-dictionary `IndicatorProfileDefnCrosstabs` (legacy :1004): its contents are
 * rebuilt server-side by `IndicatorProfileDefnCTVModify` every time the Indicators grid changes, so this picker
 * only offers variables valid for the profile's current indicators.
 */
@Component({
  selector: 'cm-crosstab-grid',
  standalone: true,
  templateUrl: './crosstab-grid.component.html',
  styleUrls: ['./crosstab-grid.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, TooltipModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CrosstabGridComponent {
  @Input() rows: UntypedFormArray;
  @Input() isInquiry = false;
  @Input() submittedInvalid = false;
  @Input() selectedIndex = -1;

  @Output() readonly addRow = new EventEmitter<void>();
  @Output() readonly removeRow = new EventEmitter<number>();
  @Output() readonly rowSelected = new EventEmitter<number>();

  readonly dictionary = 'IndicatorProfileDefnCrosstabs';

  protected asGroup(row: AbstractControl): UntypedFormGroup {
    return row as UntypedFormGroup;
  }

  /** "Dictionary values" / "Free-text values" plus the count — what the detail panel holds for this row. */
  protected valuesSummary(row: AbstractControl): string {
    if (!row?.get('CrosstabVariable')?.value?.OID) {
      return '';
    }
    const isDictionary = Number(row.get('DictionaryNumber')?.value ?? 0) !== 0;
    const count = isDictionary
      ? (row.get('DictionaryValues') as UntypedFormArray)?.length ?? 0
      : (row.get('TextValues') as UntypedFormArray)?.length ?? 0;
    if (!count) {
      return 'No values selected';
    }
    return `${count} value${count === 1 ? '' : 's'}`;
  }

  /** Legacy's shared duplicate handler (:1519-1527): "You may only enter one <x> in the <caption> column." */
  protected duplicateMessage(): string {
    return this.rows?.hasError('duplicates')
      ? 'You may only enter one of each value in the Crosstab Variable column.'
      : '';
  }

  /** CF-021, flat grid: Add refused while a row is invalid — binding + this guard. */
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

  protected onRemove(index: number, event: Event): void {
    event?.stopPropagation();
    if (!this.isInquiry) {
      this.removeRow.emit(index);
    }
  }

  protected onRowClick(index: number): void {
    this.rowSelected.emit(index);
  }

  protected stop(event: Event): void {
    event?.stopPropagation();
  }
}
