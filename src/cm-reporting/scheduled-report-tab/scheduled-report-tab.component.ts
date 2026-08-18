import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  signal,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { switchMap, tap } from 'rxjs/operators';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ScheduledReportService, ScheduledReport } from 'src/cm-services/reporting/scheduled-report.service';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import {
  ReportItem,
  DateRange,
  ScheduledReportsState,
  TimelineStateSnapshot,
  CalendarStateSnapshot,
  TableStateSnapshot,
  SidebarReportDetail,
} from 'src/cm-model/scheduled-reports';
import { SubSink } from 'subsink';
import { ReportTimelineComponent } from './report-timeline/report-timeline.component';
import { ReportCalendarComponent } from './report-calendar/report-calendar.component';
import { ReportTableComponent } from './report-table/report-table.component';

@Component({
  selector: 'cm-scheduled-report-tab',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    ReportTimelineComponent,
    ReportCalendarComponent,
    ReportTableComponent,
  ],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-report-tab.component.html',
  styleUrl: './scheduled-report-tab.component.scss',
})
export class ScheduledReportTabComponent implements OnInit, OnDestroy {
  @ViewChild('reportTimeline') reportTimeline!: ReportTimelineComponent;
  @ViewChild('reportCalendar') reportCalendar!: ReportCalendarComponent;
  @ViewChild('reportTable') reportTable!: ReportTableComponent;
  public subSink = new SubSink();
  @Input() mode: 'user' | 'maintenance' = 'user';
  @Input() isMaintenanceMode: boolean = false;
  @Input() externalSidebarOpen: boolean = false;

  @Output() stateChanged = new EventEmitter<ScheduledReportsState>();
  @Output() editReportClicked = new EventEmitter<{
    report: SidebarReportDetail;
    editMode: RecurrenceScopeMode;
    recurrenceData: RecurrencePatternDefn | null;
    recipientList: RecipientDetail[];
    selectedOids: string[];
  }>();
  @Output() closeEditRequest = new EventEmitter<void>();

  private cachedTimelineState: TimelineStateSnapshot | null = null;
  private cachedCalendarState: CalendarStateSnapshot | null = null;
  private cachedTableState: TableStateSnapshot | null = null;
  private fromStorage = false;

  private fb = inject(FormBuilder);
  private scheduledReportService = inject(ScheduledReportService);
  private customValidators = inject(CMValidators);
  private cdRef = inject(ChangeDetectorRef);
  private authService = inject(AuthenticationService);

  onTimelineStateChanged(state: TimelineStateSnapshot): void {
    this.cachedTimelineState = state;
    this.emitStateChanged();
  }

  onCalendarStateChanged(state: CalendarStateSnapshot): void {
    this.cachedCalendarState = state;
    this.emitStateChanged();
  }

  onTableStateChanged(state: TableStateSnapshot): void {
    this.cachedTableState = state;
    this.emitStateChanged();
  }

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }

  reports = signal<ReportItem[]>([]);
  reportCount = signal<number>(0);

  // Table view state — owned by parent, passed as inputs to cm-report-table
  tableReports = signal<ReportItem[]>([]);
  tableTotalCount = signal<number>(0);
  tablePageCount = signal<number>(0);
  tableCurrentPage = signal<number>(1);
  tablePageSize = 4;

  scheduledForm: FormGroup = this.fb.group({
    dateRange: [''],
    includeAllReports: [false],
    fromDate: [''],
    toDate: [''],
  });

  scheduledDateRange = signal<string>('');
  includeAllReports = signal<boolean>(false);
  isCustomRange = computed(() => this.scheduledDateRange() === 'Custom range');
  reportsLoaded = signal<boolean>(false);

  /** Control "Include all reports" checkbox visibility based on RSMGR function code access */
  canIncludeAllReports = signal<boolean>(false);

  /** Custom From/To range, captured on "Load reports" since form-control values aren't reactive signals. */
  private customRange = signal<DateRange | null>(null);

  /** Date range committed on "Load reports" — drives calendar/timeline nav. Stays frozen until next load. */
  loadedDateRange = signal<DateRange | null>(null);

  dateRangeDates = computed<DateRange | null>(() => {
    const range = this.scheduledDateRange();
    if (!range) return null;
    if (range === 'Custom range') return this.customRange();
    return this.computeDateRangeFromKey(range);
  });

  dateRangeLabel = signal<string>('');

  private defaultDateRangeOptions: ISymplDropdownOption[] = [
    { key: 'Last 7 days', text: 'Last 7 days' },
    { key: 'Last 15 days', text: 'Last 15 days' },
    { key: 'Last 30 days', text: 'Last 30 days' },
    { key: 'Custom range', text: 'Custom range' },
  ];

  @Input() dateRangeOptions: ISymplDropdownOption[] = this.defaultDateRangeOptions;

  fromDateDpConfig: Partial<BsDatepickerConfig> = {};

  viewMode: 'table' | 'calendar' | 'timeline' | '' = '';

  /** Server UTC offset (hours) used to convert server compiled times to local. Null until resolved. */
  private serverUtcOffset: number | null = null;

  ngOnInit(): void {
    // Sync mode and isMaintenanceMode - if mode is set, it takes precedence
    if (this.mode === 'maintenance') {
      this.isMaintenanceMode = true;
    }

    this.checkIncludeAllReportsAccess();
    if (this.mode === 'maintenance') {
      this.fromDateDpConfig = { minDate: new Date() };
    } else {
      const min = new Date();
      min.setDate(min.getDate() - 30);
      this.fromDateDpConfig = { minDate: min };
    }
  }

  /**
   * Check if user has access to "Include all reports" functionality.
   * Checks AuthFunctionsObj for RSMGR function code in both modes:
   *   - maintenance (RSMAI): RSMGR grants access to view all users' scheduled reports
   *   - user (RSPRE/GRPT): RSMGR grants same elevated access in the User Reports screen
   */
  private checkIncludeAllReportsAccess(): void {
    const hasAccess = this.authService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.RSMGR,
      true, // checkAuth - check AuthFunctionsObj
      false, // checkWorklist
      false, // checkEditFromView
      false // moduleFunction
    );

    this.canIncludeAllReports.set(hasAccess);
    if (!hasAccess) {
      this.includeAllReports.set(false);
      this.scheduledForm.get('includeAllReports')?.disable();
    }
  }

  onViewModeChange(mode: 'table' | 'calendar' | 'timeline'): void {
    this.closeEditRequest.emit();
    const liveCalendar = this.reportCalendar?.getStateForStorage() ?? null;
    if (liveCalendar) this.cachedCalendarState = liveCalendar;
    const liveTimeline = this.reportTimeline?.getStateForStorage() ?? null;
    if (liveTimeline) this.cachedTimelineState = liveTimeline;
    this.viewMode = mode;
    this.tryRestoreChildState(); // no lazy fetch needed — both APIs fire on Load Reports
  }

  onScheduledDateRangeChange(value: string): void {
    this.scheduledDateRange.set(value);
    this.scheduledForm.patchValue({ dateRange: value });

    if (value === 'Custom range') {
      this.scheduledForm
        .get('fromDate')
        ?.setValidators([
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('toDate', 'to date'),
        ]);
      this.scheduledForm
        .get('toDate')
        ?.setValidators([
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('fromDate', 'from date'),
        ]);
      if (!this.fromStorage) {
        this.scheduledForm.get('fromDate')?.markAsUntouched();
        this.scheduledForm.get('toDate')?.markAsUntouched();
      }
    } else if (!this.fromStorage) {
      this.scheduledForm.get('fromDate')?.clearValidators();
      this.scheduledForm.get('toDate')?.clearValidators();
      this.scheduledForm.patchValue({ fromDate: '', toDate: '' });
      this.customRange.set(null);
      this.scheduledForm.get('fromDate')?.markAsUntouched();
      this.scheduledForm.get('toDate')?.markAsUntouched();
    }
    this.scheduledForm.get('fromDate')?.updateValueAndValidity();
    this.scheduledForm.get('toDate')?.updateValueAndValidity();
  }

  validationOfDate(): void {
    const fromCtrl = this.scheduledForm.get('fromDate');
    const fromVal: string = fromCtrl?.value ?? '';
    if (fromVal) {
      const entered = new Date(fromVal);
      entered.setHours(0, 0, 0, 0);
      const minDate = new Date();
      if (this.mode === 'maintenance') {
        minDate.setHours(0, 0, 0, 0);
      } else {
        minDate.setDate(minDate.getDate() - 30);
        minDate.setHours(0, 0, 0, 0);
      }
      if (entered < minDate) {
        const m = String(minDate.getMonth() + 1).padStart(2, '0');
        const d = String(minDate.getDate()).padStart(2, '0');
        const y = minDate.getFullYear();
        fromCtrl?.setValue(`${m}/${d}/${y}`);
      }
    }
    this.scheduledForm.get('fromDate')?.updateValueAndValidity();
    this.scheduledForm.get('toDate')?.updateValueAndValidity();
  }

  validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  isLoadDisabled(): boolean {
    if (!this.scheduledDateRange()) return true;
    if (this.isCustomRange()) {
      const fromCtrl = this.scheduledForm.get('fromDate');
      const toCtrl = this.scheduledForm.get('toDate');
      return !fromCtrl?.value || !toCtrl?.value || fromCtrl?.invalid || toCtrl?.invalid;
    }
    return false;
  }

  onIncludeAllReportsChange(checked: boolean): void {
    this.scheduledForm.patchValue({ includeAllReports: checked });
  }

  onReportDeleted(report: { oid: string }): void {
    this.reports.update((list) => list.filter((r) => r.oid !== report.oid));
    this.reportCount.set(this.reports().length);
  }

  /**
   * Calendar/timeline maintenance delete. Refetch from the server (source of truth) exactly like
   * the table's onTableReportsDeleted, rather than filtering the in-memory list by oid. For
   * future/maintenance occurrences r.oid is the SHARED series OID — every recipient of an
   * occurrence carries the identical oid — so a client-side filter would wipe every recipient of
   * the occurrence, not just the deleted one. Re-loading both the unpaged (calendar/timeline) and
   * paged (table count/badge) datasets rebuilds the views with the correct remaining recipients.
   */
  onViewReportsDeleted(): void {
    this.loadAllReports();
    this.loadPagedReports(this.tableCurrentPage());
  }

  getTotalReportCount(): number {
    return this.reportTimeline?.getTotalReportCount() ?? 0;
  }

  /** True when the active view's sidebar is currently open. */
  isSidebarOpen(): boolean {
    if (this.viewMode === 'calendar') return this.reportCalendar?.isSidebarVisible ?? false;
    if (this.viewMode === 'timeline') return this.reportTimeline?.isSidebarVisible ?? false;
    return false;
  }

  onEditReport(event: {
    report: SidebarReportDetail;
    editMode: RecurrenceScopeMode;
    recurrenceData: RecurrencePatternDefn | null;
    recipientList: RecipientDetail[];
    selectedOids: string[];
  }): void {
    this.reportTimeline?.closeSidebar();
    this.reportCalendar?.closeSidebar();
    this.editReportClicked.emit(event);
  }

  onLoadReport(): void {
    this.closeEditRequest.emit();
    this.reportTimeline?.closeSidebar();
    this.reportCalendar?.closeSidebar();
    this.includeAllReports.set(!!this.scheduledForm.get('includeAllReports')?.value);
    if (this.isCustomRange()) {
      this.scheduledForm.get('fromDate')?.markAsTouched();
      this.scheduledForm.get('toDate')?.markAsTouched();
      if (this.scheduledForm.get('fromDate')?.invalid || this.scheduledForm.get('toDate')?.invalid) {
        return;
      }
      const from = this.scheduledForm.get('fromDate')?.value;
      const to = this.scheduledForm.get('toDate')?.value;
      this.customRange.set(from && to ? { start: new Date(from), end: new Date(to) } : null);
    }
    this.reportsLoaded.set(true);
    if (!this.viewMode) {
      this.viewMode = 'table';
    }
    this.dateRangeLabel.set(this.computeDateRangeLabel());
    this.loadedDateRange.set(this.dateRangeDates());
    this.loadPagedReports();
    this.loadAllReports();
  }

  private computeDateRangeLabel(): string {
    const range = this.scheduledDateRange();
    if (!range) return '';
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });

    if (range === 'Custom range') {
      const from = this.scheduledForm.get('fromDate')?.value;
      const to = this.scheduledForm.get('toDate')?.value;
      if (from && to) {
        return `${fmt(new Date(from))} – ${fmt(new Date(to))}`;
      }
      return '';
    }

    const dates = this.computeDateRangeFromKey(range);
    if (!dates) return '';
    return `${fmt(dates.start)} – ${fmt(dates.end)}`;
  }

  private getDateRange(): { start: Date; end: Date } | null {
    const range = this.scheduledDateRange();
    if (range === 'Custom range') {
      const from = this.scheduledForm.get('fromDate')?.value;
      const to = this.scheduledForm.get('toDate')?.value;
      if (from && to) {
        return { start: new Date(from), end: new Date(to) };
      }
      return null;
    }
    return this.computeDateRangeFromKey(range);
  }

  private computeDateRangeFromKey(range: string): DateRange | null {
    const today = new Date();
    const start = new Date(today);
    const end = new Date(today);
    switch (range) {
      case 'Last 7 days':
        start.setDate(today.getDate() - 7);
        break;
      case 'Last 15 days':
        start.setDate(today.getDate() - 15);
        break;
      case 'Last 30 days':
        start.setDate(today.getDate() - 30);
        break;
      case 'Next 7 days':
        end.setDate(today.getDate() + 7);
        break;
      case 'Next 15 days':
        end.setDate(today.getDate() + 15);
        break;
      case 'Next 30 days':
        end.setDate(today.getDate() + 30);
        break;
      case 'Next 90 days':
        end.setDate(today.getDate() + 90);
        break;
      case 'Next 6 months':
        end.setMonth(today.getMonth() + 6);
        break;
      case 'Next year':
        end.setFullYear(today.getFullYear() + 1);
        break;
      default:
        return null;
    }
    return { start, end };
  }

  getStateForStorage(): ScheduledReportsState {
    // Try live state from children; fall back to cached state if children
    // are unavailable (e.g., view not active or already destroyed).
    const liveTimeline = this.reportTimeline?.getStateForStorage() ?? null;
    const liveCalendar = this.reportCalendar?.getStateForStorage() ?? null;
    const liveTable = this.reportTable?.getStateForStorage() ?? null;
    if (liveTimeline) this.cachedTimelineState = liveTimeline;
    if (liveCalendar) this.cachedCalendarState = liveCalendar;
    if (liveTable) this.cachedTableState = liveTable;

    // currentPage/pageSize are owned by THIS parent (tableCurrentPage signal, kept current by
    // onTablePageChange/loadPagedReports) — always source them from here so the page survives
    // even when the table view isn't the active child (child snapshot would be stale/null and
    // reset currentPage to 1). Only the sort state belongs to the child snapshot.
    const tableSort = liveTable ?? this.cachedTableState;
    const table: TableStateSnapshot = {
      currentPage: this.tableCurrentPage(),
      pageSize: this.tablePageSize,
      sortColumn: tableSort?.sortColumn ?? '',
      sortAsc: tableSort?.sortAsc ?? true,
    };
    this.cachedTableState = table;

    return {
      formValues: {
        dateRange: this.scheduledForm.get('dateRange')?.value || '',
        includeAllReports: this.scheduledForm.get('includeAllReports')?.value || false,
        fromDate: this.scheduledForm.get('fromDate')?.value || '',
        toDate: this.scheduledForm.get('toDate')?.value || '',
        fromDateTouched: this.scheduledForm.get('fromDate')?.touched || false,
        fromDateDirty: this.scheduledForm.get('fromDate')?.dirty || false,
        toDateTouched: this.scheduledForm.get('toDate')?.touched || false,
        toDateDirty: this.scheduledForm.get('toDate')?.dirty || false,
      },
      scheduledDateRange: this.scheduledDateRange(),
      includeAllReports: this.includeAllReports(),
      customRange: this.customRange(),
      loadedDateRange: this.loadedDateRange(),
      reportsLoaded: this.reportsLoaded(),
      dateRangeLabel: this.dateRangeLabel(),
      viewMode: this.viewMode,
      reports: this.reports(),
      reportCount: this.reportCount(),
      timeline: liveTimeline ?? this.cachedTimelineState,
      calendar: liveCalendar ?? this.cachedCalendarState,
      table,
    };
  }

  restoreState(state: ScheduledReportsState | null): void {
    if (!state) return;

    this.fromStorage = true;

    // Re-check access on restore to prevent security bypass
    // Only restore includeAllReports=true if user has RSMGR access.
    // The checkbox reflects the LIVE user choice (formValues.includeAllReports);
    // the committed signal reflects only what was applied on the last "Load reports".
    // Restoring these independently keeps the checkbox state on tab switch even when
    // the box was toggled without clicking Load.
    const canIncludeAll = this.canIncludeAllReports();
    const checkboxValue = canIncludeAll ? state.formValues.includeAllReports : false;
    const committedIncludeAll = canIncludeAll ? state.includeAllReports : false;

    this.scheduledForm.patchValue(
      {
        dateRange: state.formValues.dateRange,
        includeAllReports: checkboxValue,
        fromDate: state.formValues.fromDate,
        toDate: state.formValues.toDate,
      },
      { emitEvent: false }
    );

    if (state.formValues.dateRange === 'Custom range') {
      if (state.formValues.fromDateTouched && state.formValues.fromDateDirty) {
        this.scheduledForm.get('fromDate')?.markAsTouched();
        this.scheduledForm.get('fromDate')?.markAsDirty();
      }
      if (state.formValues.toDateTouched && state.formValues.toDateDirty) {
        this.scheduledForm.get('toDate')?.markAsTouched();
        this.scheduledForm.get('toDate')?.markAsDirty();
      }
    }

    this.scheduledDateRange.set(state.scheduledDateRange);
    this.includeAllReports.set(committedIncludeAll);
    this.customRange.set(
      state.customRange ? { start: new Date(state.customRange.start), end: new Date(state.customRange.end) } : null
    );
    this.reportsLoaded.set(state.reportsLoaded);
    this.dateRangeLabel.set(state.dateRangeLabel);
    this.viewMode = state.viewMode;
    // Restore the COMMITTED range from state, not this.dateRangeDates() (which reads the live
    // dropdown). Recomputing from the live dropdown would refetch under a changed-but-not-loaded
    // selection and refresh the displayed data on tab return.
    this.loadedDateRange.set(
      state.loadedDateRange
        ? { start: new Date(state.loadedDateRange.start), end: new Date(state.loadedDateRange.end) }
        : this.dateRangeDates() // fallback for older cached state without a committed range
    );
    this.reportCount.set(state.reportCount);

    const restoredReports = (state.reports || []).map((r) => ({
      ...r,
      date: new Date(r.date),
      scheduledStart: new Date(r.scheduledStart),
      processingStarted: r.processingStarted ? new Date(r.processingStarted) : null,
      compiledServerDate: r.compiledServerDate ? new Date(r.compiledServerDate) : null,
      compiledLocalDate: r.compiledLocalDate ? new Date(r.compiledLocalDate) : null,
    }));
    this.reports.set(restoredReports);

    // state.reports is the full unpaged dataset written by loadAllReports (calendar/timeline).
    // tableReports holds only the current page slice from the paged API — never a subset of
    // state.reports. Re-fetch the correct page from the API to populate the table on restore;
    // loadPagedReports sets tableCurrentPage/tableTotalCount/tablePageCount from the response.
    // Fire this regardless of which view was last active: onViewModeChange does no lazy fetch,
    // so a session that only ever visited calendar/timeline (state.table === null) would leave
    // the table empty when the user later switches to it. Gate only on reportsLoaded so we have
    // a committed range to page against.
    if (state.reportsLoaded) {
      this.loadPagedReports(state.table?.currentPage ?? 1);
    }

    this.cachedTimelineState = state.timeline;
    this.cachedCalendarState = state.calendar;
    this.cachedTableState = state.table ?? null;

    // Force CD so the @if (reportsLoaded()) gated view-controls-header row
    // (with the Table/Calendar/Timeline buttons) re-renders after restore.
    this.cdRef.detectChanges();

    this.fromStorage = false;

    this.tryRestoreChildState();
  }

  private tryRestoreChildState(attempt = 0): void {
    setTimeout(() => {
      if (this.viewMode === 'timeline' && this.reportTimeline) {
        this.reportTimeline.restoreState(this.cachedTimelineState);
      } else if (this.viewMode === 'calendar' && this.reportCalendar) {
        this.reportCalendar.restoreState(this.cachedCalendarState);
      } else if (this.viewMode === 'table' && this.reportTable) {
        this.reportTable.restoreState(this.cachedTableState);
      } else if (attempt < 10 && this.viewMode) {
        // Child component not yet rendered (Angular may still be processing the
        // @if branch switch). Retry up to 10 times (~500ms).
        this.tryRestoreChildState(attempt + 1);
      }
    }, 50);
  }

  onTablePageChange(page: number): void {
    this.tableCurrentPage.set(page);
    this.loadPagedReports(page);
  }

  /**
   * Refresh the current table page after a delete. If deleting emptied the last page
   * (current page > new page count), drop back to the previous page.
   */
  onTableReportsDeleted(deletedOids: string[]): void {
    if (deletedOids.length) {
      this.reports.update((list) => list.filter((r) => !deletedOids.includes(r.oid)));
    }
    const currentPage = this.tableCurrentPage();
    const remainingOnPage = this.tableReports().filter((r) => !deletedOids.includes(r.oid)).length;
    const targetPage = remainingOnPage === 0 && currentPage > 1 ? currentPage - 1 : currentPage;
    this.tableCurrentPage.set(targetPage);
    this.loadPagedReports(targetPage);
  }

  /** Fetches a single page of reports for the table view. */
  public reloadCurrentPage(): void {
    this.loadPagedReports(this.tableCurrentPage());
  }

  /** Reloads both the paged table data and the full dataset used by calendar/timeline after a save. */
  public reloadAfterEdit(): void {
    this.loadPagedReports(this.tableCurrentPage());
    this.loadAllReports();
  }

  private loadPagedReports(page = 1): void {
    // Use the committed range (frozen on "Load reports"), NOT the live dropdown — so a
    // dropdown change without clicking Load doesn't alter the data fetched on tab return.
    const range = this.loadedDateRange();
    const comp = this.mode === 'maintenance' ? 'No' : 'Yes';
    this.tablePageSize = this.mode === 'maintenance' ? 5 : this.tablePageSize ;
    // Resolve the server UTC offset first (cached after the initial fetch) so the
    // compiled-datetime conversion in mapReports always uses a settled offset.
    this.subSink.sink = this.scheduledReportService
      .getServerUtcOffset()
      .pipe(
        tap((offset) => {
          this.serverUtcOffset = offset;
        }),
        switchMap(() =>
          this.scheduledReportService.getScheduledReportsPaged(
            this.includeAllReports(),
            range?.start,
            range?.end,
            page,
            this.tablePageSize,
            comp
          )
        )
      )
      .subscribe({
        next: ({ reports, totalCount, pageCount }) => {
          const mapped = this.mapReports(reports);
          this.reportCount.set(totalCount);
          this.tableReports.set(mapped);
          this.tableTotalCount.set(totalCount);
          this.tablePageCount.set(pageCount);
          this.tableCurrentPage.set(page);
        },
        error: (err) => {
          console.error('Failed to load scheduled reports (paged):', err);
        },
      });
  }

  /** Fetches all reports (no pagination) for calendar and timeline views. */
  private loadAllReports(): void {
    // Committed range only (see loadPagedReports) — keeps calendar/timeline data stable across tab switches.
    const range = this.loadedDateRange();
    const comp = this.mode === 'maintenance' ? 'No' : 'Yes';
    // Resolve the server UTC offset first (cached after the initial fetch) so the
    // compiled-datetime conversion in mapReports always uses a settled offset.
    this.subSink.sink = this.scheduledReportService
      .getServerUtcOffset()
      .pipe(
        tap((offset) => {
          this.serverUtcOffset = offset;
        }),
        switchMap(() =>
          this.scheduledReportService.getScheduledReports(this.includeAllReports(), range?.start, range?.end, comp)
        )
      )
      .subscribe({
        next: (reports) => {
          this.reports.set(this.mapReports(reports));
        },
        error: (err) => {
          console.error('Failed to load scheduled reports (all):', err);
        },
      });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  private mapReports(reports: ScheduledReport[]): ReportItem[] {
    const recipientIdMap = new Map<string, number>();
    let nextId = 1;
    return reports.map((r) => {
      if (!recipientIdMap.has(r.recipientOID)) recipientIdMap.set(r.recipientOID, nextId++);
      // Compiled datetime source is server time: processingStarted for user reports,
      // scheduledStart for maintenance (future) reports. Convert to local for display/grouping.
      const compiledServerDate = this.mode === 'maintenance' ? r.scheduledStart : r.processingStarted;
      const compiledLocalDate = this.scheduledReportService.convertServerTimeToLocal(
        compiledServerDate,
        this.serverUtcOffset
      );
      return {
        oid: r.oid,
        recipientId: recipientIdMap.get(r.recipientOID) ?? 0,
        recipientName: r.recipientName,
        recipientOID: r.recipientOID,
        reportName: r.reportName,
        userReportName: r.userReportName,
        // date drives calendar/timeline day-bucketing — use the local compiled datetime.
        date: compiledLocalDate ?? r.scheduledStart,
        scheduledStart: r.scheduledStart,
        processingStarted: r.processingStarted,
        compiledServerDate,
        compiledLocalDate,
        reportType: r.reportType,
        recurrencePatternOID: r.recurrencePatternOID,
        reportStyle: r.reportStyle,
        compress: r.compress,
        lockID: r.lockID,
        reportGroupComplete: r.reportGroupComplete,
        reportGroupIdentifier: r.reportGroupIdentifier,
        isSchedReportInFuture: r.isSchedReportInFuture,
        resultDataFile: r.resultDataFile,
        recipientList: r.recipientList,
        message: r.message,
      };
    });
  }
}
