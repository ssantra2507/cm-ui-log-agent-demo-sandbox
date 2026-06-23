import { ChangeDetectorRef, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, OnInit, Output, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ReportItem, DateRange, ScheduledReportsState, TimelineStateSnapshot, CalendarStateSnapshot } from 'src/cm-model/scheduled-reports';
import { ReportTimelineComponent } from './report-timeline/report-timeline.component';
import { ReportCalendarComponent } from './report-calendar/report-calendar.component';

@Component({
  selector: 'cm-scheduled-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, ReportTimelineComponent, ReportCalendarComponent],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-report-tab.component.html',
  styleUrl: './scheduled-report-tab.component.scss',
})
export class ScheduledReportTabComponent implements OnInit {
  @ViewChild('reportTimeline') reportTimeline!: ReportTimelineComponent;
  @ViewChild('reportCalendar') reportCalendar!: ReportCalendarComponent;

  @Output() stateChanged = new EventEmitter<ScheduledReportsState>();

  private cachedTimelineState: TimelineStateSnapshot | null = null;
  private cachedCalendarState: CalendarStateSnapshot | null = null;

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

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }

  reports = signal<ReportItem[]>([]);
  reportCount = signal<number>(0);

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

  /** Committed values - only updated when "Load reports" button is clicked */
  private committedDateRange = signal<string>('');
  private committedIncludeAllReports = signal<boolean>(false);
  private committedFromDate = signal<string>('');
  private committedToDate = signal<string>('');

  dateRangeDates = computed<DateRange | null>(() => {
    const range = this.scheduledDateRange();
    if (!range) return null;
    if (range === 'Custom range') return this.customRange();
    const today = new Date();
    const end = new Date(today);
    const start = new Date(today);
    switch (range) {
      case 'Last 7 days':   start.setDate(today.getDate() - 7); break;
      case 'Last 15 days':  start.setDate(today.getDate() - 15); break;
      case 'Last 30 days':  start.setDate(today.getDate() - 30); break;
      case 'Last 90 days':  start.setDate(today.getDate() - 90); break;
      case 'Last 6 months': start.setMonth(today.getMonth() - 6); break;
      case 'Last year':     start.setFullYear(today.getFullYear() - 1); break;
      default: return null;
    }
    return { start, end };
  });

  dateRangeLabel = signal<string>('');

  dateRangeOptions: ISymplDropdownOption[] = [
    { key: 'Last 7 days', text: 'Last 7 days' },
    { key: 'Last 15 days', text: 'Last 15 days' },
    { key: 'Last 30 days', text: 'Last 30 days' },
    { key: 'Last 90 days', text: 'Last 90 days' },
    { key: 'Last 6 months', text: 'Last 6 months' },
    { key: 'Last year', text: 'Last year' },
    { key: 'Custom range', text: 'Custom range' },
  ];

  viewMode: 'table' | 'calendar' | 'timeline' | '' = '';

  ngOnInit(): void {
    this.checkIncludeAllReportsAccess();
  }

  /**
   * Check if user has access to "Include all reports" functionality.
   * Only checks AuthFunctionsObj for RSMGR function code.
   * Users with RSMGR in AuthFunctionsObj have elevated access to view all users' reports.
   */
  private checkIncludeAllReportsAccess(): void {
    // Only check AuthFunctions
    // RSMGR in AuthFunctionsObj = has access to include all reports
    const hasAccess = this.authService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.RSMGR,
      true,   // checkAuth - check AuthFunctionsObj
      false,  // checkWorklist
      false,  // checkEditFromView
      false   // moduleFunction
    );

    this.canIncludeAllReports.set(hasAccess);
    // If user doesn't have access, ensure checkbox is unchecked and disabled
    if (!hasAccess) {
      this.includeAllReports.set(false);
      this.scheduledForm.get('includeAllReports')?.disable();
    }
  }

  onViewModeChange(mode: 'table' | 'calendar' | 'timeline'): void {
    const liveCalendar = this.reportCalendar?.getStateForStorage() ?? null;
    if (liveCalendar) this.cachedCalendarState = liveCalendar;
    const liveTimeline = this.reportTimeline?.getStateForStorage() ?? null;
    if (liveTimeline) this.cachedTimelineState = liveTimeline;
    this.viewMode = mode;
    this.tryRestoreChildState();
  }

  onScheduledDateRangeChange(value: string): void {
    this.scheduledDateRange.set(value);
    this.scheduledForm.patchValue({ dateRange: value });

    if (value === 'Custom range') {
      this.scheduledForm.get('fromDate')?.setValidators([
        Validators.required,
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notAfterOtherDateValidator('toDate', 'to date'),
      ]);
      this.scheduledForm.get('toDate')?.setValidators([
        Validators.required,
        this.customValidators.dateSyntaxValidator(),
        this.customValidators.notBeforeOtherDateValidator('fromDate', 'from date'),
      ]);
      this.scheduledForm.get('fromDate')?.markAsUntouched();
      this.scheduledForm.get('toDate')?.markAsUntouched();
    } else {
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
    this.includeAllReports.set(checked);
    this.scheduledForm.patchValue({ includeAllReports: checked });
  }

  onReportDeleted(report: { oid: string }): void {
    this.reports.update((list) => list.filter((r) => r.oid !== report.oid));
    this.reportCount.set(this.reports().length);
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

  onLoadReport(): void {
    this.reportTimeline?.closeSidebar();
    this.reportCalendar?.closeSidebar();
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

    // Commit the current form values - these are the values that will be saved to state
    this.committedDateRange.set(this.scheduledDateRange());
    this.committedIncludeAllReports.set(this.includeAllReports());
    this.committedFromDate.set(this.scheduledForm.get('fromDate')?.value || '');
    this.committedToDate.set(this.scheduledForm.get('toDate')?.value || '');

    this.reportsLoaded.set(true);
    if (!this.viewMode) {
      this.viewMode = 'table';
    }
    this.dateRangeLabel.set(this.computeDateRangeLabel());
    this.loadedDateRange.set(this.dateRangeDates());
    this.loadScheduledReports();
    // Emit state change after "Load reports" is clicked to save date range and includeAllReports
    this.emitStateChanged();
  }

  private computeDateRangeLabel(): string {
    const range = this.scheduledDateRange();
    if (!range) return '';
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });

    if (range === 'Custom range') {
      const from = this.scheduledForm.get('fromDate')?.value;
      const to = this.scheduledForm.get('toDate')?.value;
      if (from && to) {
        return `${fmt(new Date(from))} – ${fmt(new Date(to))}`;
      }
      return '';
    }

    const today = new Date();
    const end = fmt(today);
    const start = new Date(today);
    switch (range) {
      case 'Last 7 days':   start.setDate(today.getDate() - 7); break;
      case 'Last 15 days':  start.setDate(today.getDate() - 15); break;
      case 'Last 30 days':  start.setDate(today.getDate() - 30); break;
      case 'Last 90 days':  start.setDate(today.getDate() - 90); break;
      case 'Last 6 months': start.setMonth(today.getMonth() - 6); break;
      case 'Last year':     start.setFullYear(today.getFullYear() - 1); break;
      default: return '';
    }
    return `${fmt(start)} – ${end}`;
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
    const today = new Date();
    const start = new Date(today);
    switch (range) {
      case 'Last 7 days':   start.setDate(today.getDate() - 7); break;
      case 'Last 15 days':  start.setDate(today.getDate() - 15); break;
      case 'Last 30 days':  start.setDate(today.getDate() - 30); break;
      case 'Last 90 days':  start.setDate(today.getDate() - 90); break;
      case 'Last 6 months': start.setMonth(today.getMonth() - 6); break;
      case 'Last year':     start.setFullYear(today.getFullYear() - 1); break;
      default: return null;
    }
    return { start, end: today };
  }

  getStateForStorage(): ScheduledReportsState {
    // Try live state from children; fall back to cached state if children
    // are unavailable (e.g., view not active or already destroyed).
    const liveTimeline = this.reportTimeline?.getStateForStorage() ?? null;
    const liveCalendar = this.reportCalendar?.getStateForStorage() ?? null;
    if (liveTimeline) this.cachedTimelineState = liveTimeline;
    if (liveCalendar) this.cachedCalendarState = liveCalendar;

    return {
      formValues: {
        // Use committed values, not current form values
        // These only update when "Load reports" is clicked
        dateRange: this.committedDateRange() || '',
        includeAllReports: this.committedIncludeAllReports() || false,
        fromDate: this.committedFromDate() || '',
        toDate: this.committedToDate() || '',
      },
      // Use committed values for signals too
      scheduledDateRange: this.committedDateRange(),
      includeAllReports: this.committedIncludeAllReports(),
      customRange: this.customRange(),
      reportsLoaded: this.reportsLoaded(),
      dateRangeLabel: this.dateRangeLabel(),
      viewMode: this.viewMode,
      reports: this.reports(),
      reportCount: this.reportCount(),
      timeline: liveTimeline ?? this.cachedTimelineState,
      calendar: liveCalendar ?? this.cachedCalendarState,
    };
  }

  restoreState(state: ScheduledReportsState | null): void {
    if (!state) return;

    // Re-check access on restore to prevent security bypass
    // Only restore includeAllReports=true if user has RSMGR access
    const canIncludeAll = this.canIncludeAllReports();
    const includeAllReportsValue = canIncludeAll ? state.includeAllReports : false;

    // Restore both form values AND committed values
    this.scheduledForm.patchValue(
      {
        dateRange: state.formValues.dateRange,
        includeAllReports: includeAllReportsValue,
        fromDate: state.formValues.fromDate,
        toDate: state.formValues.toDate,
      },
      { emitEvent: false }
    );

    // Restore current working values (what user sees in UI)
    this.scheduledDateRange.set(state.scheduledDateRange);
    this.includeAllReports.set(includeAllReportsValue);

    // Restore committed values (what was last saved when "Load reports" was clicked)
    this.committedDateRange.set(state.scheduledDateRange);
    this.committedIncludeAllReports.set(includeAllReportsValue);
    this.committedFromDate.set(state.formValues.fromDate);
    this.committedToDate.set(state.formValues.toDate);
    this.customRange.set(
      state.customRange
        ? { start: new Date(state.customRange.start), end: new Date(state.customRange.end) }
        : null
    );
    this.reportsLoaded.set(state.reportsLoaded);
    this.dateRangeLabel.set(state.dateRangeLabel);
    this.viewMode = state.viewMode;
    this.loadedDateRange.set(this.dateRangeDates());
    this.reportCount.set(state.reportCount);

    const restoredReports = (state.reports || []).map((r) => ({
      ...r,
      date: new Date(r.date),
      scheduledStart: new Date(r.scheduledStart),
      processingStarted: r.processingStarted ? new Date(r.processingStarted) : null,
    }));
    this.reports.set(restoredReports);

    this.cachedTimelineState = state.timeline;
    this.cachedCalendarState = state.calendar;

    // Force CD so the @if (reportsLoaded()) gated view-controls-header row
    // (with the Table/Calendar/Timeline buttons) re-renders after restore.
    this.cdRef.detectChanges();

    this.tryRestoreChildState();
  }

  private tryRestoreChildState(attempt = 0): void {
    setTimeout(() => {
      if (this.viewMode === 'timeline' && this.reportTimeline) {
        this.reportTimeline.restoreState(this.cachedTimelineState);
      } else if (this.viewMode === 'calendar' && this.reportCalendar) {
        this.reportCalendar.restoreState(this.cachedCalendarState);
      } else if (attempt < 10 && this.viewMode) {
        // Child component not yet rendered (Angular may still be processing the
        // @if branch switch). Retry up to 10 times (~500ms).
        this.tryRestoreChildState(attempt + 1);
      }
    }, 50);
  }

  private loadScheduledReports(): void {
    const range = this.getDateRange();
    this.scheduledReportService.getScheduledReports(this.includeAllReports(), range?.start, range?.end).subscribe({
      next: (reports) => {
        const recipientIdMap = new Map<string, number>();
        let nextId = 1;

        const sorted = [...reports].sort((a, b) => a.recipientName.localeCompare(b.recipientName));
        this.reportCount.set(reports.length);
        this.reports.set(sorted.map((r) => {
          const recipientKey = r.recipientOID;
          if (!recipientIdMap.has(recipientKey)) {
            recipientIdMap.set(recipientKey, nextId++);
          }
          return {
            oid: r.oid,
            recipientId: recipientIdMap.get(recipientKey) || 0,
            recipientName: r.recipientName,
            recipientOID: r.recipientOID,
            reportName: r.reportName,
            userReportName: r.userReportName,
            date: r.scheduledStart,
            scheduledStart: r.scheduledStart,
            processingStarted: r.processingStarted,
            reportType: r.reportType,
            recurrencePatternOID: r.recurrencePatternOID,
            reportStyle: r.reportStyle,
            compress: r.compress,
            lockID: r.lockID,
            reportGroupComplete: r.reportGroupComplete,
            isSchedReportInFuture: r.isSchedReportInFuture,
            resultDataFile: r.resultDataFile,
          };
        }));
      },
      error: (err) => {
        console.error('Failed to load scheduled reports:', err);
      },
    });
  }
}
