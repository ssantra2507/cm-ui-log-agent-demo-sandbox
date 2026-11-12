import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  DictTerm,
  HCMService,
  HCMStaffWorkReassign,
  HCMStaffWorkReassignResults,
  HCMStaffWorkReassignReview,
} from 'projects/cm-midas-api';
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

export interface ReviewerBatchRow {
  reviewer: DictTerm | null;
  /** All three counts come back from the reassignment run, so they are unset while a row is still queued. */
  evaluated?: number;
  reassigned?: number;
  notReassigned?: number;
}

/** Column the reassignment batch grid is sorted by. */
export type ReassignSortColumn = 'reviewer' | 'evaluated' | 'reassigned' | 'notReassigned';

/**
 * Everything the tab has to remember to come back looking the way the user left it. The shell owns the
 * pill's session storage, so this rides along in its pill entity; keeping the batch rows means switching
 * pills does not silently drop reviewers that were queued but not reassigned yet, nor the results of a
 * run the user has not read yet.
 */
export interface ReassignmentProcessingStorageEntity {
  StartDate: string;
  Batch: ReviewerBatchRow[];
  SortColumn: ReassignSortColumn;
  SortAscending: boolean;
  IsDirty: boolean;
}

/** Format the cm-date control reads and writes. */
const DATE_FORMAT = 'MM/DD/YYYY';

/**
 * The API echoes the reviewer back as a display name, not an OID, so results are matched to rows on that
 * name. Comparing loosely keeps the match from turning on punctuation the two sides format differently —
 * "Bell,Jason" from the service against "Bell, Jason" from the employee dictionary.
 */
const nameKey = (name: string): string => name.replace(/[\s,]+/g, '').toLowerCase();

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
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
    // Cases are re-routed from this date forward, so a date in the past has nothing to reassign.
    this.theForm = this.fb.group({
      StartDate: [
        moment().format(DATE_FORMAT),
        [Validators.required, this.customValidators?.dateSyntaxValidator('Start Date'), this.notInThePast()],
      ],
      ReviewerLookup: [null],
    });
  }

  /**
   * Start Date cannot be in the past - the same rule the concurrent review entry puts on its next review
   * date, so it reuses that validator. `noPastDateValidator` compares against the current time rather than
   * whole days, so it also rejects today; the `currentDate` flag it sets is what tells today apart, and
   * today is allowed here because that is what the field defaults to.
   */
  private notInThePast(): ValidatorFn {
    const noPastDate = this.customValidators?.noPastDateValidator(true);
    return (control: AbstractControl): ValidationErrors | null => {
      if (!noPastDate) return null;
      const errors = noPastDate(control);
      return errors?.currentDate ? null : errors;
    };
  }

  override ngOnDestroy(): void {
    this.reassignSubSink.unsubscribe();
    super.ngOnDestroy();
  }

  /**
   * getDataToStore - snapshot of the tab for the pill's session storage. Called by the shell when the user
   * navigates away, so the batch array is the live one: it is not mutated after this point. The reviewer
   * lookup is left out on purpose — it is cleared after every pick, so there is never anything in it to keep.
   */
  getDataToStore(): ReassignmentProcessingStorageEntity {
    return {
      StartDate: this.theForm?.get('StartDate')?.value ?? '',
      Batch: this.batchRows,
      SortColumn: this.sortColumn,
      SortAscending: this.sortAscending,
      IsDirty: this.theForm?.dirty ?? false,
    };
  }

  /**
   * assignDataFromStorage - re-applies a snapshot taken by `getDataToStore()`. Start Date is patched without
   * events so restoring does not read as a user edit, and the form's dirty state is set explicitly instead:
   * `patchValue` never raises it, and it is what tells a queued batch apart from a restored, already-run one.
   */
  assignDataFromStorage(state: ReassignmentProcessingStorageEntity): void {
    if (!state) {
      return;
    }

    this.theForm.patchValue({ StartDate: state.StartDate || moment().format(DATE_FORMAT) }, { emitEvent: false });

    this.batchRows = state.Batch ?? [];
    this.sortColumn = state.SortColumn ?? 'reviewer';
    this.sortAscending = state.SortAscending ?? true;
    if (state.IsDirty) {
      this.theForm.markAsDirty();
    } else {
      this.theForm.markAsPristine();
    }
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

  /** There is something to sort. Drives the header's sort affordance, which is hidden on an empty grid. */
  get hasRows(): boolean {
    return this.batchRows.length > 0;
  }

  /** True once at least one row carries results, which is what the Clear action resets. */
  get hasResults(): boolean {
    return this.batchRows.some((row) => this.isProcessed(row));
  }

  /**
   * Whether the Reassign button is enabled: a Start Date that clears every validator — present, parseable,
   * not in the past — and at least one reviewer still queued. Gating the button on the date as well as the
   * reviewers means a bad date never reaches the confirmation prompt, so the user cannot agree to a run that
   * is only going to be rejected. `cm-date` reverts text it cannot parse, so the control's own validity is
   * the whole picture here.
   */
  get canReassign(): boolean {
    return this.pendingRows.length > 0 && this.theForm?.get('StartDate')?.valid === true;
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
      return row.evaluated ?? -1;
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
    // An empty grid shows no sort affordance, so a click on the header changes nothing.
    if (!this.hasRows) {
      return;
    }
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

    this.batchRows.push({ reviewer });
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
    const startDate = this.theForm.get('StartDate');
    if (startDate?.invalid) {
      // submittedInvalid lets the shared helpers surface the required message alongside the date errors.
      this.submittedInvalid = true;
      this.toastService.ErrorToast('Invalid Date', this.validationError(startDate, 'Start Date') as string);
      return;
    }
    this.submittedInvalid = false;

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

    this.reassignSubSink.sink = this.hcmApiService.hCMStaffWorkReassignSet(request).subscribe({
      next: (results: HCMStaffWorkReassignResults) => {
        this.applyResults(rowsToProcess, results?.Reviews ?? []);
        this.theForm.markAsPristine();
        this.toastService.genericToast('Reassignment Complete', 'Cases have been successfully reassigned.', 'success');
      },
      error: (err) => this.toastService.ErrorToast('Unable to reassign', err?.message ?? 'An error occurred'),
    });
  }

  /**
   * applyResults - writes the counts the service returned onto the rows that were just submitted. Rows are
   * replaced rather than mutated so the grid picks the new values up, and rows from an earlier batch keep the
   * results they already have. A submitted reviewer the response does not mention stays queued: the run said
   * nothing about it, so showing zeros would claim it was processed with nothing to reassign.
   */
  private applyResults(submitted: ReviewerBatchRow[], reviews: HCMStaffWorkReassignReview[]): void {
    const byReviewer = new Map<string, HCMStaffWorkReassignReview>(
      reviews.filter((review) => !!review?.Reviewer).map((review) => [nameKey(review.Reviewer), review])
    );

    this.batchRows = this.batchRows.map((row) => {
      if (!submitted.includes(row)) {
        return row;
      }
      const review = byReviewer.get(nameKey(this.reviewerName(row.reviewer)));
      if (!review) {
        return row;
      }
      return {
        ...row,
        evaluated: review.Evaluated ?? 0,
        reassigned: review.Reassigned ?? 0,
        notReassigned: review.NotReassigned ?? 0,
      };
    });
  }
}
