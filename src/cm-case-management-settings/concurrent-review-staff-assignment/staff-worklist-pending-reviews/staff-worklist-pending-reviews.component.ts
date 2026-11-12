import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { filter, map, Observable, skip, switchMap, take, takeUntil, tap } from 'rxjs';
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
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import {
  DictTerm,
  EncounterExtendedScreenTuple,
  HCMPendingReview,
  HCMPendingReviewAddCase,
  HCMPendingReviewCase,
  HCMService,
  MidasFunctions,
} from 'projects/cm-midas-api';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CMValidators],
})
export class StaffWorklistPendingReviewsComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private patientService = inject(PatientService);
  private encounterService = inject(EncounterService);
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
    if(this.theForm?.get('Date')?.invalid )  {
      return;
    }
    if(this.isDirty)  {
    if  (!this.allReviewersAssigned()) {
      this.toastService.ErrorToast('Unable to save', 'Reviewer must be assigned for all cases before saving.');
      return;
    } else if (this.theForm?.get('Date')?.invalid) {
      this.toastService.ErrorToast('Unable to save', 'The date is invalid.');
      return;
    } else  {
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
  }} else {
    this.toastService.genericToast('No changes to save', 'There are no unsaved changes to save.');
  }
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
      Date: [
        moment().format('MM/DD/YYYY'),
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator('Date'),
          this.customValidators.noFutureDateValidator(),
        ],
      ],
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
    if (!field) {
      return false;
    }
    // Show required error when field is touched or dirty
    if (field.hasError('required') && (field.touched || field.dirty)) {
      return true;
    }
    return Utilities.hasError(field);
  }

  /** validationError returns the error message for the field in error
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    if (!field) {
      return '';
    }
    // Show required error message when field is touched or dirty
    if (field.hasError('required') && (field.touched || field.dirty)) {
      return fieldLabel ? `${fieldLabel} is required` : 'Required';
    }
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

  get pagedCases(): PendingReviewRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.visibleCases.slice(start, start + this.pageSize);
  }

  /**
   * applySort - materializes the current sort column/direction into `pendingCases`'s order. Sorting is
   * only ever applied here (on an explicit sort click, or once right after a fresh load), rather than
   * on every render, so a case added afterwards keeps its inserted position instead of jumping back
   * into sorted order on its own.
   */
  private applySort(): void {
    const direction = this.sortAscending ? 1 : -1;
    this.pendingCases = [...this.pendingCases].sort((a, b) => this.compareRows(a, b) * direction);
    this.updatePendingCount();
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
    this.applySort();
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
        const lockMessages = (response?.LockMessages ?? []).filter((m) => !!m);
        if (lockMessages.length) {
          this.showLockMessages(lockMessages, () => this.applyPendingCasesResponse(response));
        } else {
          this.applyPendingCasesResponse(response);
        }
      },
      error: () => {
        this.pendingCases = [];
        this.selectedCase = null;
        this.casesLoaded = false;
        this.updatePendingCount();
      },
    });
  }

  /**
   * applyPendingCasesResponse - maps hCMPendingReviewGet's response into the grid. Mapped
   * unconditionally: an empty or absent result set is a valid answer and must still land in the grid
   * as "no cases", otherwise Load Cases looks like it did nothing.
   */
  private applyPendingCasesResponse(response: HCMPendingReview): void {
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
    this.applySort();
  }

  /**
   * showLockMessages - surfaces the "Record(s) currently being processed by:" popup for any cases
   * hCMPendingReviewGet reports as locked. `onOk` (adding the cases to the table) only runs once the
   * user acknowledges the popup, matching the legacy Midas prompt.
   */
  private showLockMessages(lockMessages: string[], onOk: () => void): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: this.buildLockMessage(lockMessages),
        icon: MessageIcon.info,
        responseButtons: [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
    this.modalService.show(MessageComponent, modalOptions);

    const finished = this.modalService.onHidden.subscribe(() => {
      finished.unsubscribe();
      onOk();
    });
  }

  /** buildLockMessage - "Record(s) currently being processed by:" followed by each lock line. */
  private buildLockMessage(lockMessages: string[]): string {
    const lines = lockMessages.map((m) => `<div>${this.escapeHtml(m)}</div>`).join('');
    return `<div>Record(s) currently being processed by:</div>${lines}`;
  }

  /**
   * addCases - opens the patient lookup, followed by the Episode Lookup (via ClickAction
   * 'reportEpisodeLookup', which routes the shared modal through getEpisodes()/openEpisodeSelection())
   * then, once an encounter and episode are selected, adds the case for today's loaded date/reviewer
   * via hCMPendingReviewAddCase. The server is the source of truth for the new row's account number
   * and location, so the row is built from its response rather than the raw lookup selection.
   */
  addCases(): void {
    const dateControl = this.theForm.get('Date');
    const rawDate: string = dateControl?.value;
    if (!rawDate || dateControl?.invalid) {
      dateControl?.markAsTouched();
      return;
    }
    const reviewer: DictTerm = this.theForm.get('Reviewer')?.value;

    const reviewDate = rawDate.replace(/\//g, '-');
    const reviewerOID = reviewer?.OID ?? 0;

    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEpisodeLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
        LookupTitle: 'Concurrent Review',
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
        // hCMPendingReviewAddCase only needs the encounter, not an episode, so an encounter with no
        // episodes yet should still go through instead of being blocked by the "no episode" warning.
        AllowNoEpisode: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    // Scoped to this modal ref rather than the shared BsModalService.onHidden: with the Episode Lookup
    // step, the nested episode modal fires that shared onHidden too, and it fires it *before* the
    // patient/episode selection is emitted - which would tear this subscription down right before the
    // value arrives. This ref's own onHidden only fires when the outer Patient Lookup modal closes.
    this.SubSink.sink = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!d?.SelectedEncounter?.OID),
        takeUntil(modalRef.onHidden),
        take(1),
        switchMap((details) =>
          this.hcmApiService
            .hCMPendingReviewAddCase(details.OID, details.SelectedEncounter.OID, reviewDate, reviewerOID)
            .pipe(map((result) => ({ result, details })))
        )
      )
      .subscribe({
        next: ({ result, details }) => this.applyAddedCase(result, details, reviewer),
        error: (err) => this.toastService.ErrorToast('Unable to add review', err?.message),
      });
  }

  /**
   * applyAddedCase - inserts the case hCMPendingReviewAddCase just created at the top of the grid.
   * The server can reject the add (duplicate case, no permission, etc.) via Error/Message instead of
   * an HTTP error, so that is checked before the row is built. A case added this way has no reviewer
   * of its own yet, so it defaults to the reviewer already selected in the filter bar - the same one
   * every other row in this loaded pool carries - rather than showing up blank.
   */
  private applyAddedCase(result: HCMPendingReviewAddCase, details: PatientLookupDetails, defaultReviewer: DictTerm): void {
    if (!result || result.Error) {
      this.toastService.ErrorToast('Unable to add review', result?.Message ?? 'The review could not be added.');
      return;
    }
    const reviewerTerm = result.Reviewer ?? defaultReviewer ?? null;
    const newRow: PendingReviewRow = {
      PatientName: result.PatientName ?? details.Name ?? '',
      EncounterNo: result.EncounterNumber ?? '',
      Location: result.Location ?? '',
      StartDate: result.StartDate ?? '',
      Reviewer: reviewerTerm?.Name ?? '',
      ReviewerTerm: reviewerTerm,
      OriginalReviewerTerm: result.OriginalReviewer ?? null,
      Remove: result.Remove ?? false,
      PatientOID: details.OID ?? 0,
      EncounterOID: result.EncounterOID ?? details.SelectedEncounter?.OID ?? 0,
      ReviewDate: this.theForm.get('Date')?.value ?? '',
      ReviewOID: result.ReviewOID ?? 0,
      ReviewSubOID: result.ReviewSubOID ?? 0,
    };
    this.pendingCases = [newRow, ...this.pendingCases];
    this.selectedCase = newRow;
    this.casesLoaded = true;
    this.markDirty();
    // hCMPendingReviewAddCase does not reliably return the account number/location for a case it just
    // created, so read the encounter directly and patch the row in place once that lands.
    if (!newRow.EncounterNo || !newRow.Location) {
      this.hydrateEncounterDetails(newRow);
    }
  }

  /**
   * hydrateEncounterDetails - fills in Encounter No. (account number) and Location straight from the
   * encounter record when hCMPendingReviewAddCase's response left them blank. The row is already in the
   * grid, so it is patched in place once the response lands.
   */
  private hydrateEncounterDetails(row: PendingReviewRow): void {
    if (!row.EncounterOID || !row.PatientOID) {
      return;
    }
    this.SubSink.sink = this.encounterService
      .getEncounter(row.EncounterOID, row.PatientOID, 'URE' as MidasFunctions)
      .subscribe({
        next: (response: EncounterExtendedScreenTuple) => {
          const encounter = response?.Data;
          row.EncounterNo = row.EncounterNo || encounter?.AccountNo || '';
          row.Location = row.Location || encounter?.Location?.Name || '';
        },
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

  /**
   * saveDisabled - Save is offered whenever the data on screen is valid, regardless of the
   * `HCM - PRIORITY RULE ASSIGNMENT` site parameter. `isDirty` only drives the pill's unsaved-changes
   * indicator (see `hasUnsavedChanges` on the parent), so it must not also gate this button.
   */
  saveDisabled(): boolean {
    return false;
  }

  /**
   * allReviewersAssigned - returns true if every remaining case has a reviewer assigned. An empty
   * grid has nothing left to assign, so it counts as complete.
   */
  allReviewersAssigned(): boolean {
    return this.visibleCases.every((c) => c.Reviewer && c.Reviewer.trim() !== '');
  }
}
