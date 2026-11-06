/* File not used or referenced anywhere Can be removed, residual from consolidation
Marked for deletion */
import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { ReferralsGridTestIds } from './referrals-grid.testids';

/** Master-detail grid for the Claims Management Referrals tab.
 * Parent grid: Department Referred To, Referral Date, Action, Disposition.
 * Selecting a row reveals the "Details for [dept]" panel: Person, Response Expected,
 * Response Date, Reason, Comments.
 * Mirrors WinForms grdReferrals DependentFields / DependentControls setup (ClaimsMgmt.vb lines 4360-4399).
 */
@Component({
  standalone: false,
  selector: 'cm-claims-referrals-grid',
  templateUrl: './referrals-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./grids.scss'],
})
export class ClaimsReferralsGridComponent {
  readonly testIds: Readonly<Record<string, string>> = ReferralsGridTestIds;

  @Input() rows: UntypedFormArray;
  @Input() isInquiry: boolean;
  /** Secure flags for this grid's two comment fields — each has its own Secure Comment Maintenance entry. */
  @Input() secureReason = false;
  @Input() secureComments = false;
  /** Whether the current user holds the ESCM (secure-comment override) permission. */
  @Input() secureOverride = false;

  @Output() addRow = new EventEmitter<void>();
  @Output() removeRow = new EventEmitter<number>();

  selectedIndex = -1;

  /** Whether the detail panel below the grid is expanded or collapsed. */
  detailExpanded = true;

  asGroup(control: unknown): UntypedFormGroup {
    return control as UntypedFormGroup;
  }

  selectRow(index: number): void {
    if (this.selectedIndex === index) {
      this.selectedIndex = -1;
    } else {
      this.selectedIndex = index;
      this.detailExpanded = true;
    }
  }

  toggleDetail(): void {
    this.detailExpanded = !this.detailExpanded;
  }

  get selectedDeptName(): string {
    if (this.selectedIndex < 0) return '';
    const dept = (this.rows.at(this.selectedIndex) as UntypedFormGroup)?.get('RefDepartment')?.value as { Name?: string };
    return dept?.Name || '';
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
