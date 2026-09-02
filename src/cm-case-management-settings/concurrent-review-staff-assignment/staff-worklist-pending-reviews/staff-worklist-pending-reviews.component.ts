import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, Observable, skip, take, takeUntil, tap } from 'rxjs';
import moment from 'moment';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { DictTerm, HCMPendingReview, HCMPendingReviewCase, HCMService, MidasFunctions } from 'projects/cm-midas-api';
import { SubSink } from 'subsink';

export interface PendingReviewRow {
  PatientName: string;
  EncounterNo: string;
  Location: string;
  StartDate: string;
  Reviewer: string;
  ReviewerTerm: DictTerm;
  OriginalReviewerTerm: DictTerm;
  Remove?: boolean;
  PatientOID: number;
  EncounterOID: number;
  ReviewDate: string;
  ReviewOID: number;
  ReviewSubOID: number;
}

/** Columns the pending cases grid can be sorted by. */
export type PendingReviewSortColumn = 'PatientName' | 'EncounterNo' | 'Location' | 'StartDate' | 'Reviewer';

/**
 * Everything the tab has to remember to come back looking the way the user left it. The shell owns
 * the pill's session storage, so this rides along in its pill entity; keeping the loaded grid means
 * switching pills does not silently drop unsaved reviewer edits.
 */
export interface PendingReviewsStorageEntity {
  Date: string;
  Reviewer: DictTerm;
  Cases: PendingReviewRow[];
  PatientEncDetails: { PatientOID: number; EncounterOID: number }[];
  CasesLoaded: boolean;
  IsDirty: boolean;
  CurrentPage: number;
  SortColumn: PendingReviewSortColumn;
  SortAscending: boolean;
}

/** Rows per page. Matches the other tabs of this screen. */
const PAGE_SIZE = 10;

@Component({
  selector: 'cm-staff-worklist-pending-reviews',
  templateUrl: './staff-worklist-pending-reviews.component.html',
  styleUrls: ['./staff-worklist-pending-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
  providers: [CMValidators],
})
export class StaffWorklistPendingReviewsComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);
  private SubSink = new SubSink();

  theForm: FormGroup;
  pendingCases: PendingReviewRow[] = [];
  selectedCase: PendingReviewRow;
  patientEncDetails: { PatientOID: number; EncounterOID: number }[] = [];
  casesLoaded = false;
  isDirty = false;

  readonly pageSize = PAGE_SIZE;
  currentPage = 1;
  sortColumn: PendingReviewSortColumn = 'PatientName';
  sortAscending = true;

  /** Grid columns rendered as sort buttons, in display order. */
  readonly sortableColumns: { key: PendingReviewSortColumn; label: string }[] = [
    { key: 'PatientName', label: 'Patient Name' },
    { key: 'EncounterNo', label: 'Encounter No.' },
    { key: 'Location', label: 'Location' },
    { key: 'StartDate', label: 'Start Date' },
    { key: 'Reviewer', label: 'Reviewer' },
  ];

  /** onReviewerChange - updates the row reviewer, marking dirty only on a real change */
  onReviewerChange(row: PendingReviewRow, term: DictTerm): void {
    const newName = term?.Name ?? '';
    if (row.Reviewer === newName) {
      return;
    }
    row.Reviewer = newName;
    this.markDirty();
  }

  /** markDirty - flags the table as having unsaved row changes */
  markDirty(): void {
    this.isDirty = true;
    this.updatePendingCount();
  }

  /** save - persist pending review cases via hCMPendingReviewSet */
  save(): Observable<number> {
    const rawDate: string = this.theForm.get('Date')?.value;
    const reviewDate = rawDate ? rawDate.replace(/\//g, '-') : '';
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;

    const payload: HCMPendingReview = {
      ReviewDate: reviewDate,
      Reviewer: reviewer ?? null,
      Cases: this.pendingCases.map((c) => ({
        PatientName: c.PatientName,
        EncounterNumber: c.EncounterNo,
        Location: c.Location,
        StartDate: c.StartDate,
        Reviewer: c.ReviewerTerm ?? null,
        OriginalReviewer: c.OriginalReviewerTerm ?? null,
        ReviewOID: c.ReviewOID,
        ReviewSubOID: c.ReviewSubOID,
        EncounterOID: c.EncounterOID,
        Remove: c.Remove ?? false,
        PatientOID: c.PatientOID,
      })),
    };

    return this.hcmApiService.hCMPendingReviewSet(payload).pipe(
      tap({
        next: (response) => {
          if (response === 1) {
            this.toastService.successToast();
            // A case reassigned to someone else now belongs to that reviewer's queue, and removed
            // cases are gone, so re-read the filtered list rather than keeping the pre-save rows.
            this.loadPendingCases();
          } else {
            this.toastService.ErrorToast();
          }
        },
        error: () => this.toastService.ErrorToast(),
      })
    );
  }

  constructor(
    private fb: FormBuilder,
    private hcmApiService: HCMService,
    private toastService: ToastNotificationService,
    private customValidators: CMValidators
  ) {}

  ngOnInit(): void {
    // Date defaults to today so the reviewer is the only thing the user has to pick before loading.
    this.theForm = this.fb.group({
      Date: [moment().format('MM/DD/YYYY'), this.customValidators.dateSyntaxValidator('Date')],
      Reviewer: [null],
    });
  }

  /**
   * getDataToStore - snapshot of the tab for the pill's session storage. Called by the shell when the
   * user navigates away, so the arrays are the live ones: they are not mutated after this point.
   */
  getDataToStore(): PendingReviewsStorageEntity {
    return {
      Date: this.theForm?.get('Date')?.value ?? '',
      Reviewer: this.theForm?.get('Reviewer')?.value ?? null,
      Cases: this.pendingCases,
      PatientEncDetails: this.patientEncDetails,
      CasesLoaded: this.casesLoaded,
      IsDirty: this.isDirty,
      CurrentPage: this.currentPage,
      SortColumn: this.sortColumn,
      SortAscending: this.sortAscending,
    };
  }

  /**
   * assignDataFromStorage - re-applies a snapshot taken by `getDataToStore()`. The filter bar is
   * patched without events so restoring does not read as a user edit, and the derived count/page are
   * recomputed from the restored rows.
   */
  assignDataFromStorage(state: PendingReviewsStorageEntity): void {
    if (!state) {
      return;
    }

    this.theForm.patchValue(
      {
        Date: state.Date || moment().format('MM/DD/YYYY'),
        Reviewer: state.Reviewer ?? null,
      },
      { emitEvent: false }
    );

    this.pendingCases = state.Cases ?? [];
    this.patientEncDetails = state.PatientEncDetails ?? [];
    this.casesLoaded = state.CasesLoaded ?? false;
    this.isDirty = state.IsDirty ?? false;
    this.sortColumn = state.SortColumn ?? 'PatientName';
    this.sortAscending = state.SortAscending ?? true;
    this.currentPage = state.CurrentPage ?? 1;
    this.selectedCase = this.pendingCases.find((c) => !c.Remove) ?? null;
    this.updatePendingCount();
  }

  /** hasError determines if the field has an error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field);
  }

  /** validationError returns the error message for the field in error
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }

  ngOnDestroy(): void {
    this.SubSink.unsubscribe();
  }

  pendingCount = 0;
  visibleCases: PendingReviewRow[] = [];

  /** updatePendingCount - recomputes the active (non-removed) cases and their count */
  private updatePendingCount(): void {
    this.visibleCases = this.pendingCases?.filter((c) => !c.Remove) ?? [];
    this.pendingCount = this.visibleCases.length;
    this.clampPage();
  }

  /** sortedCases - the visible cases in the current sort order */
  get sortedCases(): PendingReviewRow[] {
    const direction = this.sortAscending ? 1 : -1;
    return [...this.visibleCases].sort((a, b) => this.compareRows(a, b) * direction);
  }

  get pagedCases(): PendingReviewRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.sortedCases.slice(start, start + this.pageSize);
  }

  /** Start Date sorts chronologically; every other column sorts as text. */
  private compareRows(a: PendingReviewRow, b: PendingReviewRow): number {
    if (this.sortColumn === 'StartDate') {
      return moment(a.StartDate, 'MM/DD/YYYY').valueOf() - moment(b.StartDate, 'MM/DD/YYYY').valueOf();
    }
    return (a[this.sortColumn] ?? '').localeCompare(b[this.sortColumn] ?? '');
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: PendingReviewSortColumn): string {
    if (this.sortColumn !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: PendingReviewSortColumn): string {
    if (this.sortColumn !== column) {
      return 'none';
    }
    return this.sortAscending ? 'ascending' : 'descending';
  }

  toggleSort(column: PendingReviewSortColumn): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
    this.currentPage = 1;
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.currentPage = detail.page ?? detail.current ?? 1;
  }

  /** clampPage - keeps the paginator on a page that still has rows after rows are removed */
  private clampPage(): void {
    const lastPage = Math.max(1, Math.ceil(this.pendingCount / this.pageSize));
    if (this.currentPage > lastPage) {
      this.currentPage = lastPage;
    }
  }

  loadPendingCases(): void {
    const dateControl = this.theForm.get('Date');
    const rawDate: string = dateControl?.value;
    // A syntactically bad date would be sent to the API verbatim, so stop at the control instead.
    if (!rawDate || dateControl?.invalid) {
      dateControl?.markAsTouched();
      return;
    }
    const reviewDate = rawDate.replace(/\//g, '-');
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;
    const reviewerOID = reviewer?.OID ?? 0;
    // A fresh load is a different result set, so start the grid back at page one.
    this.currentPage = 1;

    this.SubSink.sink = this.hcmApiService.hCMPendingReviewGet(reviewDate, reviewerOID).subscribe({
      next: (response) => {
        // Map unconditionally: an empty or absent result set is a valid answer and must still land
        // in the grid as "no cases", otherwise Load Cases looks like it did nothing.
        this.pendingCases = (response?.Cases ?? [])
          .filter((c: HCMPendingReviewCase) => !c.Remove)
          .map((c: HCMPendingReviewCase) => ({
            PatientName: c.PatientName ?? '',
            EncounterNo: c.EncounterNumber ?? '',
            Location: c.Location ?? '',
            StartDate: c.StartDate ?? '',
            Reviewer: c.Reviewer?.Name ?? '',
            ReviewerTerm: c.Reviewer ?? null,
            OriginalReviewerTerm: c.OriginalReviewer ?? null,
            Remove: c.Remove ?? false,
            PatientOID: c.PatientOID ?? 0,
            EncounterOID: c.EncounterOID ?? 0,
            ReviewDate: response?.ReviewDate ?? '',
            ReviewOID: c.ReviewOID ?? 0,
            ReviewSubOID: c.ReviewSubOID ?? 0,
          }));
        // Preselect the first row on load
        this.selectedCase = this.pendingCases[0] ?? null;
        this.patientEncDetails = (response?.Cases ?? []).map((c: HCMPendingReviewCase) => ({
          PatientOID: c.PatientOID ?? 0,
          EncounterOID: c.EncounterOID ?? 0,
        }));
        this.casesLoaded = true;
        this.isDirty = false;
        this.updatePendingCount();
      },
      error: () => {
        this.pendingCases = [];
        this.selectedCase = null;
        this.casesLoaded = false;
        this.updatePendingCount();
      },
    });
  }

  /** addCases - opens the existing patient/encounter lookup, then adds the selected case via API */
  addCases(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
        LookupTitle: 'Concurrent Review',
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.SubSink.sink = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!d?.SelectedEncounter?.OID),
        takeUntil(this.modalService.onHidden),
        take(1)
      )
      .subscribe((details) => {
        this.addSelectedCaseRow(details);
      });
  }

  /** confirmRemoveCase - asks before dropping the row, echoing back which case is affected */
  confirmRemoveCase(row: PendingReviewRow): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Remove pending review?',
        message: this.buildRemoveMessage(row),
        icon: MessageIcon.warning,
        iconDisplay: false,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          { text: 'Remove', value: 'Confirm', buttonType: MessageButtonType.secondary, action: MessageAction.save },
        ],
      },
      'message-dialog swpr-remove-dialog'
    );
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    const finished = this.modalService.onHidden.subscribe(() => {
      finished.unsubscribe();
      if (modalRef.content?.value === 'Confirm') {
        this.removeCase(row);
      }
    });
  }

  /** buildRemoveMessage - detail block for the confirmation dialog (rendered via innerHTML) */
  private buildRemoveMessage(row: PendingReviewRow): string {
    const detail = [
      ['Patient', row.PatientName],
      ['Encounter', row.EncounterNo],
      ['Location', row.Location],
      ['Reviewer', row.Reviewer],
    ]
      .map(([label, value]) => `<div><strong>${label}:</strong> ${this.escapeHtml(value)}</div>`)
      .join('');

    return (
      `<div class="swpr-remove-detail">${detail}</div>` +
      '<p class="swpr-remove-note">This review will be removed from today&rsquo;s pending list. ' +
      'It can be reloaded next time cases are loaded.</p>'
    );
  }

  /** escapeHtml - the dialog binds `message` with innerHTML, so patient data is escaped first */
  private escapeHtml(value: string): string {
    return (value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** removeCase - marks the selected pending review case as removed (Remove = true) */
  removeCase(row: PendingReviewRow, remove = true): void {
    const target = this.pendingCases.find((c) => c === row);
    if (target) {
      target.Remove = remove;
    }
    this.markDirty();
  }

  /** addSelectedCaseRow - inserts a new row at the top of the table from the lookup selection */
  private addSelectedCaseRow(details: PatientLookupDetails): void {
    const enc = details.SelectedEncounter;
    const newRow: PendingReviewRow = {
      PatientName: details.Name ?? '',
      EncounterNo: String(enc?.OID ?? ''),
      Location: enc?.FacilityName ?? '',
      StartDate: enc?.StartDate ?? '',
      Reviewer: '',
      ReviewerTerm: null,
      OriginalReviewerTerm: null,
      Remove: false,
      PatientOID: details.OID ?? 0,
      EncounterOID: enc?.OID ?? 0,
      ReviewDate: '',
      ReviewOID: 0,
      ReviewSubOID: 0,
    };
    this.pendingCases = [newRow, ...this.pendingCases];
    this.selectedCase = newRow;
    this.casesLoaded = true;
    this.markDirty();
  }

  /**
   * saveDisabled - Save is offered as soon as the grid holds unsaved edits. Removing a row is a
   * saveable change in its own right, so removing the last case leaves Save enabled even though the
   * grid is now empty; only the cases that remain have to carry a reviewer.
   */
  saveDisabled(): boolean {
    return !this.isDirty || !this.allReviewersAssigned() || !!this.theForm?.get('Date')?.invalid;
  }

  /**
   * allReviewersAssigned - returns true if every remaining case has a reviewer assigned. An empty
   * grid has nothing left to assign, so it counts as complete.
   */
  allReviewersAssigned(): boolean {
    return this.visibleCases.every((c) => c.Reviewer && c.Reviewer.trim() !== '');
  }
}
