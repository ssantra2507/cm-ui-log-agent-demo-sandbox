import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, HCMService, HCMStaffWorkReassign } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
} from 'src/cm-core/modal/message/message.component';
import { SubSink } from 'subsink';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

interface ReviewerBatchRow {
  reviewer: DictTerm | null;
  evaluated: number;
  reassigned?: number;
  notReassigned?: number;
}

/** Column the reassignment batch grid is sorted by. */
type ReassignSortColumn = 'reviewer' | 'evaluated' | 'reassigned' | 'notReassigned';

/** Format the cm-date control reads and writes. */
const DATE_FORMAT = 'MM/DD/YYYY';

// Seeded case counts for demo/prototype purposes
const SEED_CASE_COUNTS: Record<string, { evaluated: number; reassigned: number; notReassigned: number }> = {
  'Adams, Jennifer': { evaluated: 12, reassigned: 8, notReassigned: 4 },
  'Brown, Michael': { evaluated: 9, reassigned: 6, notReassigned: 3 },
  'Chen, Lisa': { evaluated: 15, reassigned: 11, notReassigned: 4 },
};

const getSeededEvaluated = (name: string): number => {
  const seed = SEED_CASE_COUNTS[name];
  if (seed) return seed.evaluated;
  return (name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 10) + 8;
};

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorklistReassignmentProcessingComponent
  extends MidasTabComponent<unknown>
  implements OnInit, OnDestroy
{
  @Output() closeRequested = new EventEmitter<void>();

  override theForm: FormGroup;

  batchRows: ReviewerBatchRow[] = [];

  sortColumn: ReassignSortColumn = 'reviewer';

  sortAscending = true;

  readonly sortableColumns: { key: ReassignSortColumn; label: string }[] = [
    { key: 'reviewer', label: 'Reviewer' },
    { key: 'evaluated', label: 'Evaluated' },
    { key: 'reassigned', label: 'Reassigned' },
    { key: 'notReassigned', label: 'Not Reassigned' },
  ];

  private reassignSubSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    modalService: BsModalService,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService
  ) {
    super(modalService);
  }

  override ngOnInit(): void {
    // Start Date defaults to today so the reviewer is the only thing the user has to pick before reassigning.
    this.theForm = this.fb.group({
      StartDate: [moment().format(DATE_FORMAT), Validators.required],
      ReviewerLookup: [null],
    });
  }

  override ngOnDestroy(): void {
    this.reassignSubSink.unsubscribe();
    super.ngOnDestroy();
  }

  /** Start Date as entered, for the confirmation prompt. */
  get formattedDate(): string {
    const startDate = this.theForm.get('StartDate')?.value as string;
    if (!startDate) {
      return '—';
    }
    const parsed = moment(startDate, DATE_FORMAT, true);
    return parsed.isValid() ? parsed.format(DATE_FORMAT) : startDate;
  }

  /** Rows still awaiting a reassignment run — reviewers can be added after an earlier batch has completed. */
  get pendingRows(): ReviewerBatchRow[] {
    return this.batchRows.filter((row) => !this.isProcessed(row));
  }

  /** True once at least one row carries results, which is what the Clear action resets. */
  get hasResults(): boolean {
    return this.batchRows.some((row) => this.isProcessed(row));
  }

  /** Names of the reviewers the next run will process. */
  get reviewerNames(): string[] {
    return this.pendingRows.map((r) => this.reviewerName(r.reviewer)).filter((n) => !!n);
  }

  isProcessed(row: ReviewerBatchRow): boolean {
    return row.reassigned !== undefined;
  }

  /** Batch rows under the active column sort. */
  get sortedBatchRows(): ReviewerBatchRow[] {
    const direction = this.sortAscending ? 1 : -1;
    return [...this.batchRows].sort((a, b) => {
      // Rows without a result yet sort below the counted ones, then stay alphabetical so every sort is stable.
      const comparison =
        this.sortColumn === 'reviewer'
          ? this.reviewerName(a.reviewer).localeCompare(this.reviewerName(b.reviewer))
          : this.sortValue(a) - this.sortValue(b) || this.reviewerName(a.reviewer).localeCompare(this.reviewerName(b.reviewer));
      return comparison * direction;
    });
  }

  /** Display name for a reviewer. */
  reviewerName(reviewer: DictTerm | null): string {
    return (reviewer?.Name ?? reviewer?.Code ?? '') as string;
  }

  /** Numeric value the active column sorts on; unset counts sort first ascending. */
  private sortValue(row: ReviewerBatchRow): number {
    if (this.sortColumn === 'evaluated') {
      return row.evaluated;
    }
    const value = this.sortColumn === 'reassigned' ? row.reassigned : row.notReassigned;
    return value ?? -1;
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: ReassignSortColumn): string {
    if (this.sortColumn !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: ReassignSortColumn): string {
    if (this.sortColumn !== column) {
      return 'none';
    }
    return this.sortAscending ? 'ascending' : 'descending';
  }

  /** Direction a click on this header would apply, announced to screen readers. */
  nextSortDirection(column: ReassignSortColumn): string {
    if (this.sortColumn !== column) {
      return 'ascending';
    }
    return this.sortAscending ? 'descending' : 'ascending';
  }

  toggleSort(column: ReassignSortColumn): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
  }

  /** onReviewerSelected adds the picked employee to the reviewers list and resets the lookup */
  onReviewerSelected(reviewer: DictTerm): void {
    if (!reviewer?.OID) {
      return;
    }
    // Check if already added
    const alreadyAdded = this.batchRows.some((r) => r.reviewer?.OID === reviewer.OID);
    if (alreadyAdded) {
      return;
    }

    this.batchRows.push({
      reviewer,
      evaluated: getSeededEvaluated(this.reviewerName(reviewer)),
    });
    this.theForm.markAsDirty();
    this.theForm.get('ReviewerLookup')?.reset(null, { emitEvent: false });
  }

  /** Removes by row reference — the grid renders the sorted copy, so its index is not the batch index. */
  removeReviewer(row: ReviewerBatchRow): void {
    const index = this.batchRows.indexOf(row);
    if (index === -1) {
      return;
    }
    this.batchRows.splice(index, 1);
    this.theForm.markAsDirty();
  }

  handleClear(): void {
    this.batchRows = [];
    this.theForm.markAsPristine();
  }

  handleConfirmReassign(): void {
    this.theForm.markAllAsTouched();
    if (!this.theForm.get('StartDate')?.value || this.theForm.get('StartDate')?.invalid) {
      this.toastService.ErrorToast('Invalid Date', 'Please select a valid start date before reassigning.');
      return;
    }

    // Original Reviewer is required — the lookup clears after each pick, so the batch rows are what we check.
    if (this.pendingRows.length === 0) {
      this.toastService.ErrorToast(
        'Original Reviewer Required',
        'Please select at least one original reviewer before reassigning.'
      );
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Reassign Cases',
        message: `We will reassign cases for ${this.reviewerNames.join(', ')}.\n\nAll pending cases assigned to ${
          this.reviewerNames.length === 1 ? 'this reviewer' : 'these reviewers'
        } will be re-routed to the staff now covering their locations as of ${
          this.formattedDate
        }.\n\nDo you want to continue?`,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes, Reassign', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      if (modalRef?.content?.value === 'OK') {
        this.executeReassign();
      }
    });
  }

  private executeReassign(): void {
    const startDate = this.theForm.get('StartDate').value as string;
    // Only the reviewers that have not run yet — rows from an earlier batch keep their existing results.
    const rowsToProcess = this.pendingRows;
    const request: HCMStaffWorkReassign = {
      // The API takes MM-DD-YYYY, matching how the Pending Reviews tab sends its date.
      StartDate: startDate.replace(/\//g, '-'),
      Reviewers: rowsToProcess.map((row) => ({ Reviewer: row.reviewer })),
    };

    this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: () => {
        // Update rows with results
        this.batchRows = this.batchRows.map((row) => {
          if (!rowsToProcess.includes(row)) {
            return row;
          }
          const seed = SEED_CASE_COUNTS[this.reviewerName(row.reviewer)];
          const reassigned = seed ? seed.reassigned : Math.round(row.evaluated * 0.67);
          return {
            ...row,
            reassigned,
            notReassigned: row.evaluated - reassigned,
          };
        });
        this.theForm.markAsPristine();
        this.toastService.genericToast('Reassignment Complete', 'Cases have been successfully reassigned.', 'success');
      },
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }
}
