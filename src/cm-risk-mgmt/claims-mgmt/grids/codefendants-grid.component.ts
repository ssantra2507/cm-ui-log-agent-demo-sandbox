/* File not used or referenced anywhere Can be removed, residual from consolidation
Marked for deletion */
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CodefendantsGridTestIds } from './codefendants-grid.testids';

/** Column definition for the co-defendants grid. */
export interface CoDefendantsColumn {
  prop: string;
  name: string;
  type: 'text' | 'dictionary';
  dictionary?: string;
}

/** Master-detail grid for Claims Management Co-Defendants (Providers and Others).
 * Parent grid columns: defendant, insurer, attorney, law firm, client relationship.
 * Selecting a row reveals the "Details for [defendant]" panel with the Notes cm-comment.
 * Mirrors WinForms grdProviders / grdOthers DependentFields / DependentControls setup
 * (ClaimsMgmt.vb lines 4328-4340, 4393-4399).
 */
@Component({
  standalone: false,
  selector: 'cm-claims-codefendants-grid',
  templateUrl: './codefendants-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./grids.scss'],
})
export class ClaimsCoDefendantsGridComponent {
  readonly testIds: Readonly<Record<string, string>> = CodefendantsGridTestIds;

  @Input() title: string;
  @Input() arrayName: string;
  @Input() rows: UntypedFormArray;
  @Input() columns: CoDefendantsColumn[] = [];
  /** Form control name that holds the Notes text on each row. */
  @Input() notesProp = 'Notes';
  @Input() isInquiry: boolean;
  /** Whether this grid's Notes comment is secured in Secure Comment Maintenance. */
  @Input() secureNotes = false;
  /** Whether the current user holds the ESCM (secure-comment override) permission. */
  @Input() secureOverride = false;

  @Output() addRow = new EventEmitter<void>();
  @Output() removeRow = new EventEmitter<number>();

  selectedIndex = -1;

  asGroup(control: unknown): UntypedFormGroup {
    return control as UntypedFormGroup;
  }

  selectRow(index: number): void {
    this.selectedIndex = this.selectedIndex === index ? -1 : index;
  }

  get selectedDefendantName(): string {
    if (this.selectedIndex < 0) return '';
    const row = this.rows.at(this.selectedIndex) as UntypedFormGroup;
    const first = this.columns[0];
    if (!first) return '';
    const val = row?.get(first.prop)?.value as { Name?: string } | string;
    return typeof val === 'string' ? val : (val?.Name || '');
  }

  onRemoveRow(index: number): void {
    this.removeRow.emit(index);
    if (this.selectedIndex === index) {
      this.selectedIndex = -1;
    } else if (this.selectedIndex > index) {
      this.selectedIndex--;
    }
  }
}
