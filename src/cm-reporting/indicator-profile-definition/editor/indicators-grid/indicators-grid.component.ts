import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { HIDDEN_INVALID_ROW_MESSAGE, hasInvalidRow, revalidateRow } from 'src/cm-core/classes/grid-messages';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { decodeLegacyColor, isBold, parseFontSize } from '../indicator-profile-format';

/**
 * The profile's **Indicators** grid — legacy `grdIndicators` (`IndicatorProfileDefn.vb:440-490`).
 *
 * ### Collapsed-column contract (common-grid-pattern.md §1)
 * The grid renders exactly legacy's two visible columns — `Indicator` and `No. of lines to skip` — plus the
 * drag handle (row order **is** the print order, `D-26`) and the row Delete. Legacy's other six columns are
 * hidden persistence channels; in this target they are not columns at all:
 * - `LabelText`, `FontName`, `FontStyle`, `FontSize`, `Color`, `FontScript` — edited in the Display-properties
 *   panel (row click), each `setValue`'d onto the row control the payload reads (CF-018);
 * - `SubHeading` — echo-only, never rendered or changed (`D-27`).
 * That 2-vs-8 gap is legacy's own design, not a defect.
 *
 * ### Why a flat `p-table` and not `cm-app-grid`
 * `cm-app-grid` is an accordion (row click = expand an edit form). This grid's row click opens a **docked side
 * panel** (`D-5`) and its rows are drag-reordered (`D-26`), neither of which the accordion supports. With only two
 * editable columns, inline editing is within the grid pattern's own guidance. The drag mechanics copy
 * `fields-tab.component.html:96-98`. The CF-021 containment that applies to a flat always-editable grid — the
 * Add-only half — is implemented here (whole-array predicate + TS guard + force-surfaced errors).
 */
@Component({
  selector: 'cm-indicators-grid',
  standalone: true,
  templateUrl: './indicators-grid.component.html',
  styleUrls: ['./indicators-grid.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, TooltipModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorsGridComponent {
  @Input() rows: UntypedFormArray;
  @Input() isInquiry = false;
  @Input() submittedInvalid = false;
  /** Row whose Display-properties panel is open (highlighted). */
  @Input() selectedIndex = -1;
  /** Which of the array-level hand-rolled rules failed on the last save attempt. */
  @Input() arrayError: '' | 'noIndicators' | 'labelsOnly' = '';

  @Output() readonly addIndicator = new EventEmitter<void>();
  @Output() readonly addLabel = new EventEmitter<void>();
  @Output() readonly removeRow = new EventEmitter<number>();
  @Output() readonly rowSelected = new EventEmitter<number>();
  @Output() readonly reordered = new EventEmitter<{ dragIndex: number; dropIndex: number }>();

  readonly hiddenInvalidRowMessage = HIDDEN_INVALID_ROW_MESSAGE;

  /** CF-021: set when Add is refused, so a lone `required` error renders without a save attempt. */
  protected blockedRowErrors = false;

  protected asGroup(row: AbstractControl): UntypedFormGroup {
    return row as UntypedFormGroup;
  }

  protected isLabel(row: AbstractControl): boolean {
    return row?.get('__isLabel')?.value === true;
  }

  protected showError(control: AbstractControl): boolean {
    return !!Utilities.hasError(control, this.submittedInvalid || this.blockedRowErrors);
  }

  protected errorText(control: AbstractControl, label: string): string {
    return `${Utilities.validationError(control, label, this.submittedInvalid || this.blockedRowErrors) || ''}`;
  }

  /** True when the row carries any print formatting — shown as a small marker so it is discoverable. */
  protected hasFormatting(row: AbstractControl): boolean {
    return !!(row?.get('Color')?.value || row?.get('FontName')?.value);
  }

  /**
   * Decodes the row's hidden `Color`/`FontStyle`/`FontSize` columns (CF-018, `indicator-profile-format.ts`) into
   * the inline style its text cell renders with — the Display-properties panel writes those columns live, so the
   * grid cell changes as the panel's own preview does, with no separate "apply to grid" step.
   */
  protected rowStyle(row: AbstractControl): Record<string, string> {
    return {
      color: decodeLegacyColor(row?.get('Color')?.value as string),
      'font-weight': isBold(row?.get('FontStyle')?.value as string) ? '700' : '400',
      'font-size': `${parseFontSize(row?.get('FontSize')?.value as string) * (4 / 3)}px`,
    };
  }

  protected hasHiddenInvalidRow(): boolean {
    return hasInvalidRow(this.rows?.controls ?? []);
  }

  /**
   * CF-021, flat grid: Add is refused while any row is invalid — the binding disables the button, and this guard
   * covers the live `(click)` a disabled Alloy element still has. The offending row is revalidated (marked
   * touched) and `blockedRowErrors` force-surfaces its `required` message so the refusal is explainable.
   */
  protected onAdd(kind: 'indicator' | 'label'): void {
    if (this.isInquiry) {
      return;
    }
    const invalidRow = (this.rows?.controls ?? []).find((row) => row.invalid);
    if (invalidRow) {
      revalidateRow(invalidRow);
      this.blockedRowErrors = true;
      return;
    }
    this.blockedRowErrors = false;
    if (kind === 'label') {
      this.addLabel.emit();
    } else {
      this.addIndicator.emit();
    }
  }

  /** Delete is never disabled by invalidity — it is the escape hatch from an unfixable row. */
  protected onRemove(index: number, event: Event): void {
    event?.stopPropagation();
    if (!this.isInquiry) {
      this.removeRow.emit(index);
      if (!this.hasHiddenInvalidRow()) {
        this.blockedRowErrors = false;
      }
    }
  }

  protected onRowClick(index: number): void {
    this.rowSelected.emit(index);
  }

  /** PrimeNG has already reordered `rows.controls` in place (the table's value IS that array). */
  protected onRowReorder(event: { dragIndex: number; dropIndex: number }): void {
    this.reordered.emit(event);
  }

  /** Clicks inside an editable cell must not also open the Display-properties panel. */
  protected stop(event: Event): void {
    event?.stopPropagation();
  }
}
