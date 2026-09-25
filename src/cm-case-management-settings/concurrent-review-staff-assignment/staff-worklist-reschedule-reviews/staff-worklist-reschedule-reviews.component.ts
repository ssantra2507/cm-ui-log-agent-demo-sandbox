import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Input,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, Observable, filter, map, skip, switchMap, take, takeUntil } from 'rxjs';
import moment from 'moment';
import {
  DictTerm,
  HCMReschReview,
  HCMReschReviewAddCase,
  HCMReschReviewCase,
  HCMReschReviewOptions,
  HCMService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RescheduleReviewSaveRequest, SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Reschedule pool options - map to the legacy HCMReschReviewOptions dialog radios. */
export type RescheduleOption = 'ADD' | 'MD' | 'CE';

/** Columns the Scheduled Reviews grid can be sorted by. */
export type RescheduleSortColumn = 'PatientName' | 'EncounterNumber' | 'AssignedTo' | 'ReviewDate' | 'Status';

/** A stored grid row: the case plus the new date applied from the drawer (empty while Pending). */
type RescheduleCaseState = HCMReschReviewCase & { RescheduleDate: string };

/**
 * Reschedule Reviews tab state, carried in the pill's session storage entity so switching to another
 * pill and back re-opens the grid - and the drawer, when one was open - where the user left it.
 */
export interface RescheduleReviewsStorageEntity {
  option: RescheduleOption;
  cases: RescheduleCaseState[];
  sortColumn: RescheduleSortColumn;
  sortAscending: boolean;
  currentPage: number;
  /** FormArray index of the row whose drawer was open, or null when none was. */
  selectedIndex: number | null;
  /** Drawer values typed but not yet applied with Reschedule, one per row. */
  drafts?: RescheduleReviewSaveRequest[];
}

/** A grid row paired with its position in the Cases FormArray, which the drawer edits by index. */
interface RescheduleRowView {
  index: number;
  group: FormGroup;
}

/** Rows per page. Matches the other tabs of this screen. */
const PAGE_SIZE = 10;

/**
 * Reschedule Reviews tab of the Concurrent Review Staff Assignment (URSD/URPR) screen.
 * Master-detail: an option gate selects the review pool, the Scheduled Reviews grid lists the
 * reviews to reschedule, "Select Reviews" opens an Encounter Lookup, and selecting a row opens the
 * right-side reschedule drawer (via SidebarCommentsService) with the per-case fields. A rescheduled
 * row is marked Rescheduled and can be reopened to change its date; the screen's Save persists the whole pool.
 */
@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StaffWorklistRescheduleReviewsComponent extends MidasTabComponent<HCMReschReview> implements OnInit {
  private fb = inject(FormBuilder);
  private hcm = inject(HCMService);
  private patientService = inject(PatientService);
  private sidebarCommentsService = inject(SidebarCommentsService);
  private authenticationService = inject(AuthenticationService);
  private toastService = inject(ToastNotificationService);
  private cdRef = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  /**
   * Whether this tab is the one currently shown. All tabs in the pill are mounted up front (`sympl-tabs`
   * only toggles which one is visible), so without this the initial load below - and any lock-conflict
   * toast it surfaces via `setLockMessages` - would fire the moment the pill opens, even while some
   * other tab is on screen. Loading is deferred until the tab is actually selected; `onTabActivated`
   * covers the first visit whenever that turns out to be.
   */
  @Input() isActive = false;

  /** Set once the initial options/cases load has been kicked off, so `onTabActivated` only triggers it once. */
  private initialLoadRequested = false;

  /** Set once the grid holds a result set (loaded or restored), so an untouched tab stores nothing. */
  private casesLoaded = false;

  /** Set when the grid came back from session storage, so the initial load does not replace it. */
  private casesRestored = false;

  /**
   * Set while the tab itself hides the drawer (tab switch, pill switch) rather than the user closing it,
   * so the row stays selected and the drawer can be reopened on return.
   */
  private suspendingDrawer = false;

  /** Selected reschedule pool. Defaults to Select Reviews (ADD). */
  readonly option = signal<RescheduleOption>('ADD');

  /** Visibility/enablement of the Missing Data Scan / Interface Events pools. */
  readonly options = signal<HCMReschReviewOptions | null>(null);

  /** Row FormGroups mirroring the Cases FormArray - signal-backed for OnPush rendering. */
  readonly rows = signal<FormGroup[]>([]);

  /** FormArray index of the selected grid row (drawer target), or null when none selected. */
  readonly selectedIndex = signal<number | null>(null);

  /**
   * Drawer values typed but not yet applied with Reschedule, keyed by FormArray index. Reopening a row
   * shows these over its committed values, so leaving the tab or pill does not lose what was entered.
   */
  private readonly drafts = new Map<number, RescheduleReviewSaveRequest>();

  /** Tracks unsaved changes for the parent shell's Save gating. */
  readonly dirty = signal<boolean>(false);

  readonly pageSize = PAGE_SIZE;
  readonly currentPage = signal<number>(1);
  readonly sortColumn = signal<RescheduleSortColumn>('PatientName');
  readonly sortAscending = signal<boolean>(true);

  /** Grid columns rendered as sort buttons, in display order. */
  readonly sortableColumns: { key: RescheduleSortColumn; label: string }[] = [
    { key: 'PatientName', label: 'Patient Name' },
    { key: 'EncounterNumber', label: 'Encounter No.' },
    { key: 'AssignedTo', label: 'Assigned To' },
    { key: 'ReviewDate', label: 'Review Date' },
    { key: 'Status', label: 'Status' },
  ];

  /** There is something to sort. Drives the header's sort affordance, which is hidden on an empty grid. */
  readonly hasRows = computed(() => this.rows().length > 0);

  /** Rows in the active sort order, each carrying its FormArray index. */
  readonly sortedRows = computed<RescheduleRowView[]>(() => {
    const direction = this.sortAscending() ? 1 : -1;
    const views = this.rows().map((group, index) => ({ index, group }));
    return views.sort((a, b) => this.compareRows(a.group, b.group) * direction);
  });

  /** The current page of the sorted grid. */
  readonly pagedRows = computed<RescheduleRowView[]>(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.sortedRows().slice(start, start + this.pageSize);
  });

  /** Disables the parent Save / Save & close until at least one case has been rescheduled. */
  readonly saveDisabled = computed(() => !this.dirty() || this.rows().length === 0);

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  /** isDirty - exposed to the parent shell to mirror the Pending-Reviews wiring. */
  get isDirty(): boolean {
    return this.dirty();
  }

  set isDirty(value: boolean) {
    this.dirty.set(value);
  }

  override ngOnInit(): void {
    this.theForm = this.fb.group({
      Cases: this.fb.array([]),
    });

    this.registerRescheduleApplied();
    this.registerRescheduleDraft();
    this.registerDrawerStatus();
    if (this.isActive) {
      this.loadOptions();
    }
  }

  /**
   * Called by the shell whenever this tab is selected. The first visit kicks off the initial load, so a
   * pill that opened on some other tab still gets it. Later visits bring back the drawer that was open
   * when the tab was left, with whatever had been typed into it - the same as Work Assignment.
   */
  onTabActivated(): void {
    if (!this.initialLoadRequested) {
      this.loadOptions();
      return;
    }
    this.reopenDrawer();
    this.cdRef.markForCheck();
  }

  /**
   * Called by the shell when another tab is selected. The drawer is hidden but its row stays selected,
   * so `onTabActivated` can reopen it on return - the same as Work Assignment.
   */
  onTabDeactivated(): void {
    this.suspendDrawer();
  }

  override ngOnDestroy(): void {
    // Leaving the pill is not the user closing the drawer - the selection is kept for getDataToStore.
    this.suspendDrawer();
    super.ngOnDestroy();
  }

  /**
   * getDataToStore - snapshot of the tab for the pill's session storage. Undefined until the grid has
   * a result set, so an unvisited tab does not overwrite what the pill already holds for it.
   */
  getDataToStore(): RescheduleReviewsStorageEntity | undefined {
    if (!this.casesLoaded) {
      return undefined;
    }
    return {
      option: this.option(),
      cases: (this.cases.controls as FormGroup[]).map((row) => row.getRawValue() as RescheduleCaseState),
      sortColumn: this.sortColumn(),
      sortAscending: this.sortAscending(),
      currentPage: this.currentPage(),
      selectedIndex: this.selectedIndex(),
      drafts: [...this.drafts.values()],
    };
  }

  /**
   * assignDataFromStorage - re-applies a snapshot taken by `getDataToStore()`. The restored grid wins
   * over the initial load (added-but-unrescheduled cases exist only here), and the drawer is reopened
   * when this tab is the one on screen. A drawer can only be open on the active tab, so a selection
   * restored onto an inactive tab is dropped rather than left highlighted without its drawer.
   */
  assignDataFromStorage(state: RescheduleReviewsStorageEntity | undefined): void {
    if (!state) {
      return;
    }
    this.casesRestored = true;
    this.casesLoaded = true;
    this.option.set(state.option ?? this.option());
    this.sortColumn.set(state.sortColumn ?? this.sortColumn());
    this.sortAscending.set(state.sortAscending ?? this.sortAscending());
    this.cases.clear();
    (state.cases ?? []).forEach((c) => this.cases.push(this.createCaseGroup(c, c.RescheduleDate)));
    this.drafts.clear();
    (state.drafts ?? []).forEach((draft) => this.drafts.set(draft.index, draft));
    this.currentPage.set(state.currentPage ?? 1);
    this.syncRows();
    this.selectedIndex.set(this.isActive ? state.selectedIndex ?? null : null);
    this.reopenDrawer();
    this.cdRef.markForCheck();
  }

  /** cases - the Cases FormArray backing the grid + save payload. */
  get cases(): FormArray {
    return this.theForm.get('Cases') as FormArray;
  }

  /** loadOptions - fetch which reschedule pools are available, then load the default pool's cases. */
  private loadOptions(): void {
    this.initialLoadRequested = true;
    this.hcm
      .hCMReschReviewGetOptions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (opts) => {
          this.options.set(opts ?? null);
          if (!this.casesRestored) {
            this.loadCases(this.option());
          }
          this.cdRef.markForCheck();
        },
        error: (err) => this.toastService.ErrorToast('Unable to load options', err?.message),
      });
  }

  /** selectOption - switch the active pool and reload its cases. */
  selectOption(code: RescheduleOption): void {
    if (this.option() === code) {
      return;
    }
    this.option.set(code);
    this.closeDrawer();
    this.loadCases(code);
  }

  /** loadCases - fetch the cases for the given pool and rebuild the grid. */
  private loadCases(optionCode: RescheduleOption): void {
    this.hcm
      .hCMReschReviewGet(optionCode)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: HCMReschReview) => {
          this.setLockMessages(response?.LockMessages);
          this.cases.clear();
          // Drafts are keyed by row index, so a fresh result set leaves them pointing at other rows.
          this.drafts.clear();
          (response?.Cases ?? []).forEach((c) => this.cases.push(this.createCaseGroup(c)));
          // A fresh pool is a different result set, so start the grid back at page one.
          this.currentPage.set(1);
          this.syncRows();
          this.casesLoaded = true;
          this.dirty.set(false);
          this.cdRef.markForCheck();
        },
        error: (err) => {
          this.cases.clear();
          this.drafts.clear();
          this.currentPage.set(1);
          this.syncRows();
          this.toastService.ErrorToast('Unable to load reviews', err?.message);
          this.cdRef.markForCheck();
        },
      });
  }

  /** createCaseGroup - build a row FormGroup from a case. RescheduleDate is the editable new date,
   * only non-empty for a row restored from session storage after it was rescheduled. */
  private createCaseGroup(c: HCMReschReviewCase, rescheduleDate = ''): FormGroup {
    return this.fb.group({
      PatientName: [c?.PatientName ?? ''],
      EncounterNumber: [c?.EncounterNumber ?? ''],
      AssignedTo: [c?.AssignedTo ?? null],
      // Current review date - shown read-only in the drawer.
      ReviewDate: [c?.ReviewDate ?? ''],
      // New (rescheduled) date - set from the drawer. Empty until the user reschedules the row.
      RescheduleDate: [rescheduleDate ?? ''],
      ReschReason: [c?.ReschReason ?? null],
      Comments: [c?.Comments ?? ''],
      ReviewOID: [c?.ReviewOID ?? 0],
      ReviewSubOID: [c?.ReviewSubOID ?? 0],
      EncounterOID: [c?.EncounterOID ?? 0],
      PreviousReviewDate: [c?.PreviousReviewDate ?? ''],
    });
  }

  /** syncRows - refresh the signal-backed row list from the FormArray for OnPush rendering. */
  private syncRows(): void {
    this.rows.set([...(this.cases.controls as FormGroup[])]);
    this.clampPage();
  }

  /** clampPage - keeps the paginator on a page that still has rows. */
  private clampPage(): void {
    const lastPage = Math.max(1, Math.ceil(this.rows().length / this.pageSize));
    if (this.currentPage() > lastPage) {
      this.currentPage.set(lastPage);
    }
  }

  /** setLockMessages - surface any URPR lock conflicts returned by the server. */
  private setLockMessages(messages: string[] | undefined): void {
    (messages ?? []).forEach((msg) => {
      if (msg) {
        this.toastService.ErrorToast('Lock conflict', msg);
      }
    });
  }

  /** assignedToName - display helper for the Assigned To grid column. */
  assignedToName(row: FormGroup): string {
    const term = row.get('AssignedTo')?.value as DictTerm;
    return term?.Name ?? term?.Code ?? '';
  }

  /** patientName - drawer title helper. */
  patientName(row: FormGroup): string {
    return (row.get('PatientName')?.value as string) ?? '';
  }

  /** isRescheduled - a row is Rescheduled once a new date has been applied from the drawer. */
  isRescheduled(row: FormGroup): boolean {
    return !!(row.get('RescheduleDate')?.value as string);
  }

  /** effectiveReviewDate - the rescheduled date once applied, otherwise the loaded review date.
   * A case the server sends with only PreviousReviewDate falls back to that, so the column matches
   * the drawer's read-only Review Date. */
  effectiveReviewDate(row: FormGroup): string {
    return ((row.get('RescheduleDate')?.value ||
      row.get('ReviewDate')?.value ||
      row.get('PreviousReviewDate')?.value) as string) ?? '';
  }

  /** Review Date sorts chronologically, Status by label, every other column as text. */
  private compareRows(a: FormGroup, b: FormGroup): number {
    const column = this.sortColumn();
    if (column === 'ReviewDate') {
      return (
        moment(this.effectiveReviewDate(a), 'MM/DD/YYYY').valueOf() -
        moment(this.effectiveReviewDate(b), 'MM/DD/YYYY').valueOf()
      );
    }
    if (column === 'Status') {
      return Number(this.isRescheduled(a)) - Number(this.isRescheduled(b));
    }
    if (column === 'AssignedTo') {
      return this.assignedToName(a).localeCompare(this.assignedToName(b));
    }
    const aValue = (a.get(column)?.value as string) ?? '';
    const bValue = (b.get(column)?.value as string) ?? '';
    return aValue.localeCompare(bValue);
  }

  /** Sort affordance for a column header: direction when active, the both-ways arrow when not. */
  sortIcon(column: RescheduleSortColumn): string {
    if (this.sortColumn() !== column) {
      return 'si-arrow-up-down';
    }
    return this.sortAscending() ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** Sort state for the header's `aria-sort`. */
  sortDirection(column: RescheduleSortColumn): string {
    if (this.sortColumn() !== column) {
      return 'none';
    }
    return this.sortAscending() ? 'ascending' : 'descending';
  }

  /** The direction a click would apply - announced to screen readers on the header button. */
  nextSortDirection(column: RescheduleSortColumn): string {
    if (this.sortColumn() !== column) {
      return 'ascending';
    }
    return this.sortAscending() ? 'descending' : 'ascending';
  }

  toggleSort(column: RescheduleSortColumn): void {
    // An empty grid shows no sort affordance, so a click on the header changes nothing.
    if (!this.hasRows()) {
      return;
    }
    if (this.sortColumn() === column) {
      this.sortAscending.update((ascending) => !ascending);
    } else {
      this.sortColumn.set(column);
      this.sortAscending.set(true);
    }
    this.currentPage.set(1);
  }

  onPageChange(event: CustomEvent<{ page?: number; current?: number }>): void {
    const detail = event?.detail ?? {};
    this.currentPage.set(detail.page ?? detail.current ?? 1);
  }

  /** selectRow - highlight a row and open the reschedule drawer for it. Clicking the selected row
   * again closes the drawer. A Rescheduled row stays selectable so its date can be changed again. */
  selectRow(index: number): void {
    const row = this.cases.at(index) as FormGroup;
    if (!row) {
      return;
    }
    if (this.selectedIndex() === index) {
      this.closeDrawer();
      return;
    }
    this.selectedIndex.set(index);
    this.openRescheduleDrawer(index);
  }

  /** selectReviews - open the Encounter Lookup; on selection add the case via hCMReschReviewAddCase. */
  selectReviews(): void {
    const cmFunction: CMFunction = {
      FunctionCode: 'URE' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Encounter',
      LookupOptions: {
        LookupTitle: 'Select Reviews',
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!d?.OID && !!d?.SelectedEncounter?.OID),
        takeUntil(this.modalService.onHidden),
        take(1),
        switchMap((details) => {
          if (this.isEncounterRescheduled(details.SelectedEncounter.OID)) {
            this.toastService.ErrorToast('Unable to add review', 'This review has already been rescheduled.');
            return EMPTY;
          }
          return this.hcm.hCMReschReviewAddCase(details.OID, details.SelectedEncounter.OID);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result: HCMReschReviewAddCase) => this.applyAddedCase(result),
        error: (err) => this.toastService.ErrorToast('Unable to add review', err?.message),
      });
  }

  /** isEncounterRescheduled - whether the grid already holds a Rescheduled row for the encounter, so
   * "Select Reviews" does not add the same review a second time. */
  private isEncounterRescheduled(encounterOID: number): boolean {
    return (this.cases.controls as FormGroup[]).some(
      (row) => Number(row.get('EncounterOID')?.value) === Number(encounterOID) && this.isRescheduled(row)
    );
  }

  /** applyAddedCase - push the returned case onto the grid, or surface the server Message on failure.
   * The row is only added here - the reschedule drawer stays closed until the user clicks the row. */
  private applyAddedCase(result: HCMReschReviewAddCase): void {
    if (!result || result.Message) {
      this.toastService.ErrorToast('Unable to add review', result?.Message ?? 'The review could not be added.');
      return;
    }
    this.cases.push(this.createCaseGroup(result));
    this.syncRows();
    this.cdRef.markForCheck();
  }

  /** openRescheduleDrawer - push the selected row's values into the shared right-side drawer. */
  private openRescheduleDrawer(index: number): void {
    const row = this.cases.at(index) as FormGroup;
    if (!row) {
      return;
    }
    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(true);
    // Values typed earlier but not yet applied win over the row's committed ones.
    const draft = this.drafts.get(index);
    this.sidebarCommentsService.setRescheduleReviewDetails({
      title: this.patientName(row) || 'Review Details',
      index,
      PatientName: this.patientName(row),
      EncounterNo: (row.get('EncounterNumber')?.value as string) ?? '',
      AssignedTo: this.assignedToName(row),
      ReviewDate: (row.get('ReviewDate')?.value as string) ?? '',
      // The drawer's read-only Review Date comes from the server's PreviousReviewDate.
      PreviousReviewDate: (row.get('PreviousReviewDate')?.value as string) ?? '',
      RescheduleDate: draft ? draft.rescheduleDate : (row.get('RescheduleDate')?.value as string) ?? '',
      ReschReason: draft ? draft.reschReason : (row.get('ReschReason')?.value as DictTerm) ?? null,
      Comments: draft ? draft.comments : (row.get('Comments')?.value as string) ?? '',
      ReviewOID: (row.get('ReviewOID')?.value as number) ?? 0,
      ReviewSubOID: (row.get('ReviewSubOID')?.value as number) ?? 0,
      EncounterOID: (row.get('EncounterOID')?.value as number) ?? 0,
      Option: this.option(),
    });
  }

  /** closeDrawer - hide the reschedule drawer and drop the row highlight. */
  private closeDrawer(): void {
    this.selectedIndex.set(null);
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
  }

  /** suspendDrawer - hide the drawer but keep the row selected, so it can be reopened on return. */
  private suspendDrawer(): void {
    this.suspendingDrawer = true;
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
    this.suspendingDrawer = false;
  }

  /** reopenDrawer - bring the drawer back for the selected row. */
  private reopenDrawer(): void {
    const index = this.selectedIndex();
    if (index === null) {
      return;
    }
    const row = this.cases.at(index) as FormGroup;
    if (!row) {
      this.selectedIndex.set(null);
      return;
    }
    this.openRescheduleDrawer(index);
  }

  /**
   * registerDrawerStatus - the drawer closed by the user (X, backdrop, Reschedule) drops the row
   * highlight, so a drawer they closed is not brought back on the next visit.
   */
  private registerDrawerStatus(): void {
    this.sidebarCommentsService
      .getRescheduleReviewSidebarStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((open) => {
        if (!open && !this.suspendingDrawer && this.selectedIndex() !== null) {
          this.selectedIndex.set(null);
          this.cdRef.markForCheck();
        }
      });
  }

  /** registerRescheduleDraft - keep what the user types in the drawer against its row until Reschedule. */
  private registerRescheduleDraft(): void {
    this.sidebarCommentsService.rescheduleReviewDraft$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((draft) => {
        if (this.cases.at(draft.index)) {
          this.drafts.set(draft.index, draft);
        }
      });
  }

  /** registerRescheduleApplied - apply a Reschedule from the drawer onto the selected row.
   * The date is optional; when one is entered it is validated for duplicates via
   * hCMReschReviewExists before it is committed. */
  private registerRescheduleApplied(): void {
    this.sidebarCommentsService.rescheduleReviewSave$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        switchMap((update) => {
          const row = this.cases.at(update.index) as FormGroup;
          if (!row) {
            return EMPTY;
          }
          const encOID = row.get('EncounterOID')?.value as number;
          const newDate = update.rescheduleDate ?? '';
          const currentDate = (row.get('RescheduleDate')?.value as string) ?? '';
          if (!newDate || !encOID || newDate === currentDate) {
            // The date is optional, so with no new date there is nothing to duplicate-check against -
            // commit the reason/comments as-is. Same when the case carries no encounter, or when a
            // rescheduled row is reopened and its date left as it was (the check would find the row itself).
            this.commitReschedule(row, update.reschReason, update.comments, newDate);
            return EMPTY;
          }
          // Duplicate-date guard before committing the new reschedule date.
          return this.hcm
            .hCMReschReviewExists(encOID, newDate.replace(/\//g, '-'))
            .pipe(map((exists) => ({ row, update, newDate, exists })));
        })
      )
      .subscribe({
        next: (result) => {
          if (!result) {
            return;
          }
          const { row, update, newDate, exists } = result;
          if (exists) {
            this.toastService.ErrorToast(
              'Duplicate reschedule date',
              'A review already exists for this encounter on the selected date.'
            );
            return;
          }
          this.commitReschedule(row, update.reschReason, update.comments, newDate);
        },
        error: (err) => this.toastService.ErrorToast('Unable to validate date', err?.message),
      });
  }

  /** commitReschedule - write the drawer values onto the row, mark it Rescheduled and persist.
   * The drawer's Reschedule button is the only commit action on this tab - there is no screen-level
   * Save behind it - so the change goes to the server straight away and the row is rolled back if
   * the server rejects it. */
  private commitReschedule(row: FormGroup, reschReason: DictTerm | null, comments: string, newDate: string): void {
    const previous = {
      RescheduleDate: (row.get('RescheduleDate')?.value as string) ?? '',
      ReschReason: (row.get('ReschReason')?.value as DictTerm) ?? null,
      Comments: (row.get('Comments')?.value as string) ?? '',
    };
    row.patchValue({ RescheduleDate: newDate, ReschReason: reschReason, Comments: comments }, { emitEvent: false });
    this.selectedIndex.set(null);
    this.dirty.set(true);
    this.syncRows();
    this.cdRef.markForCheck();

    this.save()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.dirty.set(false);
          // The row now holds what was typed, so there is no longer a draft to show over it. Kept until
          // the save lands, so a rejected save still leaves the typed values for the next open.
          this.drafts.delete(this.cases.controls.indexOf(row));
          if (newDate) {
            this.toastService.genericToast(
              'Review Rescheduled',
              'The review date has been updated successfully.',
              'success'
            );
          }
          this.cdRef.markForCheck();
        },
        error: (err) => {
          row.patchValue(previous, { emitEvent: false });
          this.dirty.set(false);
          this.syncRows();
          this.toastService.ErrorToast('Unable to save reschedule', err?.message);
          this.cdRef.markForCheck();
        },
      });
  }

  /** save - persist the reschedule Cases set for the active pool. Returns an Observable for the parent shell. */
  save(): Observable<number> {
    const payload: HCMReschReview = {
      Option: this.option(),
      Cases: (this.cases.controls as FormGroup[]).map((row) => this.toCase(row)),
    };
    return this.hcm.hCMReschReviewSet(payload);
  }

  /** toCase - map a row FormGroup to the HCMReschReviewCase payload.
   * The applied RescheduleDate becomes the new ReviewDate; the loaded ReviewDate is kept as PreviousReviewDate. */
  private toCase(row: FormGroup): HCMReschReviewCase {
    const loadedReviewDate = (row.get('ReviewDate')?.value as string) ?? '';
    const rescheduleDate = (row.get('RescheduleDate')?.value as string) ?? '';
    return {
      PatientName: row.get('PatientName')?.value,
      EncounterNumber: row.get('EncounterNumber')?.value,
      AssignedTo: row.get('AssignedTo')?.value ?? null,
      ReviewDate: rescheduleDate || loadedReviewDate,
      ReschReason: row.get('ReschReason')?.value ?? null,
      ReviewOID: row.get('ReviewOID')?.value,
      ReviewSubOID: row.get('ReviewSubOID')?.value,
      EncounterOID: row.get('EncounterOID')?.value,
      Comments: row.get('Comments')?.value,
      PreviousReviewDate: row.get('PreviousReviewDate')?.value || loadedReviewDate,
    };
  }
}
