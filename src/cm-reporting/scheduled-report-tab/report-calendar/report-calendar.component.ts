import { ChangeDetectorRef, Component, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, signal, computed, OnDestroy, ElementRef, ViewChild, inject, input, output, effect, untracked, Output, EventEmitter } from '@angular/core';
import { DxSchedulerModule, DxSchedulerComponent, DxTemplateModule } from 'devextreme-angular';
import { AppointmentClickEvent, AppointmentDblClickEvent, CellClickEvent, ContentReadyEvent } from 'devextreme/ui/scheduler';
import { animationFrameScheduler } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReportItem, SidebarReportDetail, DateRange, CalendarStateSnapshot } from 'src/cm-model/scheduled-reports';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { ScheduledReportsSidebarComponent } from '../scheduled-reports-sidebar/scheduled-reports-sidebar.component';

export interface CalendarAppointment {
  text: string;
  startDate: Date;
  endDate: Date;
  scheduledTime: string;
  reportType: string;
  recipients: number;
  recipientName?: string;
}

export interface FilterOption {
  name: string;
  checked: boolean;
  count: number;
}

@Component({
  selector: 'app-report-calendar',
  imports: [DxSchedulerModule, DxTemplateModule, ScheduledReportsSidebarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-calendar.component.html',
  styleUrls: ['./report-calendar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.schedule-report-maintenance]': 'isMaintenanceMode()'
  }
})
export class ReportCalendarComponent implements OnDestroy {
  @ViewChild('sidebarRef') sidebar!: ScheduledReportsSidebarComponent;
  @ViewChild(DxSchedulerComponent) scheduler!: DxSchedulerComponent;

  readonly isMaintenanceMode = input<boolean>(false);
  readonly reportData = input<ReportItem[]>([]);
  readonly dateRange = input<DateRange | null>(null);
  readonly externalSidebarOpen = input<boolean>(false);
  readonly reportDeleted = output<SidebarReportDetail>();
  readonly reportsDeleted = output<string[]>();
  readonly editReportClicked = output<{ report: SidebarReportDetail; editMode: RecurrenceScopeMode; recurrenceData: RecurrencePatternDefn | null; recipientList: RecipientDetail[]; selectedOids: string[] }>();
  readonly closeEditRequest = output<void>();
  @Output() stateChanged = new EventEmitter<CalendarStateSnapshot>();

  private el = inject(ElementRef);
  private cdRef = inject(ChangeDetectorRef);
  private authService = inject(AuthenticationService);

  currentDate = signal(new Date());
  today = new Date();
  private schedulerElement: HTMLElement | null = null;
  private selectedDate: Date | null = null;
  private isDestroying = false;
  private firstContentReadyHandled = false;
  private layoutResizeObserver: ResizeObserver | null = null;
  private layoutSettledTimer: number | null = null;
  private containerResizeObserver: ResizeObserver | null = null;
  private lastContainerWidth: number | null = null;
  private appSidebarOpen = false;
  private appSidebarCloseTimer: number | null = null;
  private sidebarChangeGen = 0;
  private collectorObserver: MutationObserver | null = null;
  private collectorRepositionScheduled = false;
  calendarMinWidth: string | null = null;
  private readonly MS_PER_MINUTE = 60000;
  private monthFilterState = new Map<string, { recipientFilters: FilterOption[]; reportTypeFilters: FilterOption[] }>();

  reports = signal<ReportItem[]>([]);
  appointments = signal<CalendarAppointment[]>([]);
  recipientFilters = signal<FilterOption[]>([]);
  reportTypeFilters = signal<FilterOption[]>([]);
  sidebarVisible = signal<boolean>(false);

  /** Draft copies mutated while the filter popup is open — discarded on hide, committed on Apply. */
  draftRecipientFilters = signal<FilterOption[]>([]);
  draftReportTypeFilters = signal<FilterOption[]>([]);

  private reportDataEffect = effect(() => {
    const data = this.reportData();
    this.reports.set(data);
    this.appointments.set(this.transformReports(data));
  });

  constructor() {
    this.authService.sideBarVisibilityChanged
      .pipe(takeUntilDestroyed())
      .subscribe(isOpen => this.onAppSidebarVisibilityChanged(isOpen));
  }

  /** Reset the visible month when the date range changes — land on the end month if today is outside the range. */
  private dateRangeEffect = effect(() => {
    const range = this.dateRange();
    if (!range) return;
    untracked(() => {
      this.monthFilterState.clear();
      this.recipientFilters.set([]);
      this.reportTypeFilters.set([]);
      this.draftRecipientFilters.set([]);
      this.draftReportTypeFilters.set([]);
      this.resetFilterScroll();
    });
    if (this.isTodayWithin(range)) {
      this.currentDate.set(new Date());
    } else {
      this.currentDate.set(new Date(range.end.getFullYear(), range.end.getMonth(), 1));
    }
  });

  /** Rebuild filter options when visible month or data changes, without creating a cycle. */
  private currentDateEffect = effect(() => {
    this.currentDate();
    this.reportData();
    untracked(() => this.buildFilterOptions());
  });

  private externalSidebarEffect = effect(() => {
    const isOpen = this.externalSidebarOpen();
    untracked(() => this.onExternalSidebarChanged(isOpen));
  });

  get isSidebarVisible(): boolean {
    return this.sidebarVisible();
  }

  currentMonthYear = computed(() => {
    const date = this.currentDate();
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  });

  isPrevDisabled = computed(() => {
    const range = this.dateRange();
    if (!range) return true;
    const current = this.currentDate();
    const rangeStartMonth = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
    const currentMonth = new Date(current.getFullYear(), current.getMonth(), 1);
    return currentMonth <= rangeStartMonth;
  });

  isNextDisabled = computed(() => {
    const range = this.dateRange();
    if (!range) return true;
    const current = this.currentDate();
    const rangeEndMonth = new Date(range.end.getFullYear(), range.end.getMonth(), 1);
    const currentMonth = new Date(current.getFullYear(), current.getMonth(), 1);
    return currentMonth >= rangeEndMonth;
  });

  isTodayDisabled = computed(() => {
    const range = this.dateRange();
    if (!range) return false;
    return !this.isTodayWithin(range);
  });

  isFilterDisabled = computed(() => {
    const { visibleStart, visibleEnd } = this.getVisibleDateRange(this.currentDate());
    return !this.reportData().some(r => r.date >= visibleStart && r.date < visibleEnd);
  });

  getStateForStorage(): CalendarStateSnapshot {
    return {
      currentDate: this.currentDate(),
      selectedDate: this.selectedDate,
      sidebar: this.sidebar?.getStateForStorage() ?? null,
      filter: {
        showFilterPopup: false,
        recipientFilters: this.recipientFilters(),
        reportTypeFilters: this.reportTypeFilters(),
      },
    };
  }

  restoreState(state: CalendarStateSnapshot | null): void {
    if (!state) return;
    this.currentDate.set(state.currentDate ? new Date(state.currentDate) : new Date());
    this.selectedDate = state.selectedDate ? new Date(state.selectedDate) : null;

    if (state.filter) {
      if (state.filter.recipientFilters?.length) {
        this.recipientFilters.set(state.filter.recipientFilters);
      }
      if (state.filter.reportTypeFilters?.length) {
        this.reportTypeFilters.set(state.filter.reportTypeFilters);
      }
      const allReports = this.reportData();
      if (state.filter.recipientFilters?.length || state.filter.reportTypeFilters?.length) {
        const selectedRecipients = new Set(
          (state.filter.recipientFilters ?? []).filter(f => f.checked).map(f => f.name)
        );
        const selectedTypes = new Set(
          (state.filter.reportTypeFilters ?? []).filter(f => f.checked).map(f => f.name)
        );
        const filtered = allReports.filter(
          r => selectedTypes.has(r.reportType) && selectedRecipients.has(r.recipientName)
        );
        this.reports.set(filtered);
        this.appointments.set(this.transformReports(filtered));
      }
    }

    setTimeout(() => {
      if (state.sidebar?.showSidebar) {
        if (!this.calendarMinWidth) {
          this.appSidebarOpen = document.body.classList.contains('sidebar-is-open') && window.innerWidth > 1024;
          this.calendarMinWidth = `${this.resolveFullContainerWidth()}px`;
        }
        this.sidebar?.restoreState(state.sidebar, this.reports());
        this.sidebarVisible.set(this.sidebar?.showSidebar ?? false);
        this.pendingRepaintAfterRestore = true;
        this.cdRef.detectChanges();
      }
    }, 0);
  }

  private emitStateChanged(): void {
    if (this.isDestroying) return;
    this.stateChanged.emit(this.getStateForStorage());
  }

  ngOnDestroy(): void {
    this.isDestroying = true;
    if (this.appSidebarCloseTimer !== null) {
      window.clearTimeout(this.appSidebarCloseTimer);
      this.appSidebarCloseTimer = null;
    }
    this.layoutResizeObserver?.disconnect();
    this.layoutResizeObserver = null;
    this.containerResizeObserver?.disconnect();
    this.containerResizeObserver = null;
    if (this.layoutSettledTimer !== null) {
      window.clearTimeout(this.layoutSettledTimer);
      this.layoutSettledTimer = null;
    }
    this.collectorObserver?.disconnect();
    this.collectorObserver = null;
  }

  private onAppSidebarVisibilityChanged(isOpen: boolean): void {
    this.appSidebarOpen = isOpen;
    const gen = ++this.sidebarChangeGen;
    if (isOpen) {
      if (this.appSidebarCloseTimer !== null) {
        window.clearTimeout(this.appSidebarCloseTimer);
        this.appSidebarCloseTimer = null;
      }
      // If the report sidebar already holds the width lock, preserve it — reading
      // offsetWidth now would give a reduced value (30% report sidebar is open) and
      // would override calendarMinWidth with a smaller number, causing cell reflow.
      if (this.calendarMinWidth) {
        // Width lock already held — no DOM change needed, just repaint DX.
        this.scheduler?.instance?.repaint();
        requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
        return;
      }
      // Use lastContainerWidth (tracked by containerResizeObserver while nav was closed)
      // as the authoritative pre-nav width. resolveFullContainerWidth() reads offsetWidth
      // mid-transition and back-computes via /0.75, which is slightly inaccurate.
      const lockWidth = this.lastContainerWidth ?? this.resolveFullContainerWidth();
      if (lockWidth > 0) {
        this.calendarMinWidth = `${lockWidth}px`;
        this.cdRef.detectChanges();
        requestAnimationFrame(() => {
          if (gen !== this.sidebarChangeGen) return;
          this.scheduler?.instance?.repaint();
          requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
        });
      }
    } else {
      this.appSidebarCloseTimer = window.setTimeout(() => {
        this.appSidebarCloseTimer = null;
        if (gen !== this.sidebarChangeGen) return;
        if (!this.sidebarVisible()) {
          this.calendarMinWidth = null;
          this.cdRef.detectChanges();
          requestAnimationFrame(() => {
            if (gen !== this.sidebarChangeGen) return;
            this.scheduler?.instance?.repaint();
            requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
          });
        }
      });
    }
  }


  private resolveFullContainerWidth(): number {
    const containerEl = this.el.nativeElement.querySelector('.report-calendar-container');
    const currentWidth: number = containerEl?.offsetWidth ?? 0;
    // If the app sidebar is open on desktop, the container is already at 75% — back-compute the full width.
    const appOpen = document.body.classList.contains('sidebar-is-open') && window.innerWidth > 1024;
    return appOpen ? Math.round(currentWidth / 0.75) : currentWidth;
  }

  private observeContainerWidth(): void {
    if (this.containerResizeObserver) return;
    const containerEl = this.el.nativeElement.querySelector('.report-calendar-container');
    if (!containerEl || typeof ResizeObserver === 'undefined') return;

    this.appSidebarOpen = document.body.classList.contains('sidebar-is-open') && window.innerWidth > 1024;
    this.lastContainerWidth = this.resolveFullContainerWidth();

    if (this.appSidebarOpen) {
      this.calendarMinWidth = `${this.lastContainerWidth}px`;
      this.cdRef.detectChanges();
    }

    this.containerResizeObserver = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width;
      // Only record as the reference full width when nothing has locked it yet
      // AND the app sidebar is not open (otherwise this is the shrunken 75% value).
      if (width && width > 0 && !this.calendarMinWidth && !this.appSidebarOpen) {
        this.lastContainerWidth = width;
      }
    });
    this.containerResizeObserver.observe(containerEl);
  }

  goToToday(): void {
    if (this.isTodayDisabled()) return;
    this.closeSidebar();
    this.currentDate.set(new Date());
    this.selectedDate = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    this.clearFilterState();
    this.emitStateChanged();
  }

  private getVisibleDateRange(monthDate: Date): { visibleStart: Date; visibleEnd: Date } {
    const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const lastOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
    // Grid starts on the Sunday on or before the 1st
    const visibleStart = new Date(firstOfMonth);
    visibleStart.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());
    // Grid ends on the Saturday on or after the last day (exclusive: day after)
    const daysUntilSaturday = (6 - lastOfMonth.getDay() + 7) % 7;
    const visibleEnd = new Date(lastOfMonth);
    visibleEnd.setDate(lastOfMonth.getDate() + daysUntilSaturday + 1);
    return { visibleStart, visibleEnd };
  }

  private isTodayWithin(range: DateRange): boolean {
    const t = new Date();
    const todayStart = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
    const startDay = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate()).getTime();
    const endDay = new Date(range.end.getFullYear(), range.end.getMonth(), range.end.getDate()).getTime();
    return todayStart >= startDay && todayStart <= endDay;
  }

  navigatePrevious(): void {
    if (this.isPrevDisabled()) return;
    this.closeSidebar();
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
    this.clearFilterState();
    this.emitStateChanged();
  }

  navigateNext(): void {
    if (this.isNextDisabled()) return;
    this.closeSidebar();
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
    this.clearFilterState();
    this.emitStateChanged();
  }

  private clearFilterState(): void {
    const saved = this.monthFilterState.get(this.monthKey(this.currentDate()));

    if (saved) {
      this.recipientFilters.set([...saved.recipientFilters]);
      this.reportTypeFilters.set([...saved.reportTypeFilters]);
      this.draftRecipientFilters.set([...saved.recipientFilters]);
      this.draftReportTypeFilters.set([...saved.reportTypeFilters]);

      const selectedRecipients = new Set(saved.recipientFilters.filter(f => f.checked).map(f => f.name));
      const selectedTypes = new Set(saved.reportTypeFilters.filter(f => f.checked).map(f => f.name));
      const filtered = this.reportData().filter(r =>
        selectedTypes.has(r.reportType) && selectedRecipients.has(r.recipientName)
      );
      this.reports.set(filtered);
      this.appointments.set(this.transformReports(filtered));
    } else {
      this.recipientFilters.set([]);
      this.reportTypeFilters.set([]);
      this.draftRecipientFilters.set([]);
      this.draftReportTypeFilters.set([]);
      const allReports = this.reportData();
      this.reports.set(allReports);
      this.appointments.set(this.transformReports(allReports));
    }

    animationFrameScheduler.schedule(() => this.scheduler?.instance?.repaint());
  }

  onAppointmentClick(e: AppointmentClickEvent): void {
    e.cancel = true;
    const appointmentDate = e.appointmentData?.startDate as Date;
    if (appointmentDate) {
      this.selectedDate = new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate());
      this.openSidebarForDate(this.selectedDate);
      this.emitStateChanged();
    }
  }

  onAppointmentDblClick(e: AppointmentDblClickEvent): void {
    e.cancel = true;
  }

  onCellClick(e: CellClickEvent): void {
    const cellDate = e.cellData?.startDate;
    if (!cellDate || cellDate > this.today) {
      e.cancel = true;
      requestAnimationFrame(() => { if (!this.isDestroying) this.applyCellStyling(); });
      return;
    }
    // In maintenance mode, block clicks on dates outside the current real-world month
    if (this.isMaintenanceMode()) {
      const todayMonth = this.today.getMonth();
      const todayYear = this.today.getFullYear();
      if (cellDate.getMonth() !== todayMonth || cellDate.getFullYear() !== todayYear) {
        e.cancel = true;
        requestAnimationFrame(() => { if (!this.isDestroying) this.applyCellStyling(); });
        return;
      }
    }
    this.selectedDate = cellDate as Date;
    this.openSidebarForDate(cellDate as Date);
    this.emitStateChanged();
  }

  private pendingRepaintAfterRestore = false;

  onContentReady(e: ContentReadyEvent): void {
    this.schedulerElement = e.element;
    this.applyCellStyling();
    this.repositionCollectors();
    this.ensureCollectorObserver();
    if (!this.firstContentReadyHandled) {
      this.firstContentReadyHandled = true;
      this.observeLayoutAndRepaintOnce();
      this.observeContainerWidth();
    } else if (this.pendingRepaintAfterRestore) {
      this.pendingRepaintAfterRestore = false;
      this.scheduler?.instance?.repaint();
    }
  }

  private ensureCollectorObserver(): void {
    if (!this.schedulerElement || this.collectorObserver) return;
    const overlay = this.schedulerElement.querySelector('.dx-scheduler-appointments') as HTMLElement | null;
    if (!overlay) return;

    this.collectorObserver = new MutationObserver(mutations => {
      const dxChanged = mutations.some(m => {
        if (m.type === 'childList') return true;
        const target = m.target as HTMLElement;
        if (!target.classList?.contains('dx-scheduler-appointment-collector')) return false;
        return target.style.top !== target.dataset.lastAppliedTop;
      });
      if (dxChanged) this.scheduleCollectorReposition();
    });
    this.collectorObserver.observe(overlay, { attributes: true, subtree: true, attributeFilter: ['style'], childList: true });
  }

  private scheduleCollectorReposition(): void {
    if (this.collectorRepositionScheduled) return;
    this.collectorRepositionScheduled = true;
    requestAnimationFrame(() => {
      this.collectorRepositionScheduled = false;
      this.repositionCollectors();
    });
  }

  private repositionCollectors(): void {
    if (!this.schedulerElement) return;
    const collectors = this.schedulerElement.querySelectorAll<HTMLElement>('.dx-scheduler-appointment-collector');
    if (!collectors.length) return;

    const firstCell = this.schedulerElement.querySelector<HTMLElement>('.dx-scheduler-date-table-cell');
    if (!firstCell) return;
    const rowHeight = firstCell.getBoundingClientRect().height;
    if (rowHeight <= 0) return;
    const bottomPadding = 6;

    collectors.forEach(c => {
      // Capture DX's natural top whenever it differs from what we last wrote.
      const currentTop = c.style.top || '0px';
      if (currentTop !== c.dataset.lastAppliedTop) {
        c.dataset.dxNaturalTop = currentTop;
      }
      const naturalTop = parseFloat(c.dataset.dxNaturalTop || '0');
      const row = Math.floor(naturalTop / rowHeight);
      const newTop = (row + 1) * rowHeight - c.offsetHeight - bottomPadding;
      const newTopStr = `${newTop}px`;
      c.style.top = newTopStr;
      c.dataset.lastAppliedTop = newTopStr;
    });
  }

  private observeLayoutAndRepaintOnce(): void {
    if (!this.schedulerElement || this.layoutResizeObserver) return;
    if (typeof ResizeObserver === 'undefined') {
      animationFrameScheduler.schedule(() => this.scheduler?.instance?.repaint());
      return;
    }

    const debounceMs = 100;
    this.layoutResizeObserver = new ResizeObserver(() => {
      if (this.layoutSettledTimer !== null) {
        window.clearTimeout(this.layoutSettledTimer);
      }
      this.layoutSettledTimer = window.setTimeout(() => {
        this.layoutResizeObserver?.disconnect();
        this.layoutResizeObserver = null;
        this.layoutSettledTimer = null;
        this.scheduler?.instance?.repaint();
      }, debounceMs);
    });
    this.layoutResizeObserver.observe(this.schedulerElement);
  }

  private externalSidebarOpen_ = false;

  private onExternalSidebarChanged(isOpen: boolean): void {
    const gen = ++this.sidebarChangeGen;
    this.externalSidebarOpen_ = isOpen;
    if (isOpen) {
      if (this.calendarMinWidth) {
        this.scheduler?.instance?.repaint();
        requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
        return;
      }
      const lockWidth = this.lastContainerWidth ?? this.resolveFullContainerWidth();
      if (lockWidth > 0) {
        this.calendarMinWidth = `${lockWidth}px`;
        this.cdRef.detectChanges();
        requestAnimationFrame(() => {
          if (gen !== this.sidebarChangeGen) return;
          this.scheduler?.instance?.repaint();
          requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
        });
      }
    } else {
      // Wait for the flex transition (300ms) to complete before releasing the width lock.
      // Clearing calendarMinWidth immediately causes the scheduler to repaint at an
      // intermediate width during the transition, producing a visible shrink artefact.
      window.setTimeout(() => {
        if (gen !== this.sidebarChangeGen) return;
        if (!this.appSidebarOpen && !this.sidebarVisible()) {
          this.calendarMinWidth = null;
          this.cdRef.detectChanges();
          requestAnimationFrame(() => {
            if (gen !== this.sidebarChangeGen) return;
            this.scheduler?.instance?.repaint();
            requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
          });
        }
      }, 320);
    }
  }

  closeSidebar(): void {
    this.sidebar?.closeSidebar();
    this.sidebarVisible.set(false);
    if (!this.appSidebarOpen && !this.externalSidebarOpen_) {
      this.calendarMinWidth = null;
    }
    this.cdRef.detectChanges();
    requestAnimationFrame(() => {
      this.scheduler?.instance?.repaint();
      requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
    });
    this.emitStateChanged();
  }

  onReportDeleted(report: SidebarReportDetail): void {
    this.reports.update(current => current.filter(r => r.oid !== report.oid));
    this.appointments.set(this.transformReports(this.reports()));
    animationFrameScheduler.schedule(() => this.scheduler?.instance?.repaint());
    this.reportDeleted.emit(report);
    this.emitStateChanged();
  }

  onReportsDeleted(deletedOids: string[]): void {
    // Do NOT filter reports by oid here: for future/maintenance occurrences r.oid is the SHARED
    // series OID (every recipient of an occurrence carries the identical oid), so filtering would
    // drop ALL recipients of the occurrence — not just the deleted one. Mirror the table view
    // instead: bubble the delete up so the parent refetches from the server (source of truth) and
    // re-feeds reportData, which rebuilds the calendar via the reportDataEffect.
    this.reportsDeleted.emit(deletedOids);
  }

  @ViewChild('filterOverlay') filterOverlay!: ElementRef<HTMLElement>;
  @ViewChild('filterPanelContent') filterPanelContent!: ElementRef<HTMLElement>;

  toggleFilterPopup(): void {
    this.buildFilterOptions();
    const panel = this.filterOverlay?.nativeElement as unknown as { visible: boolean; show(): void; hide(): void };
    if (panel) {
      if (panel.visible) {
        // Discard unapplied changes
        this.draftRecipientFilters.set([...this.recipientFilters()]);
        this.draftReportTypeFilters.set([...this.reportTypeFilters()]);
        panel.hide();
      } else {
        // Initialise draft from committed state
        this.draftRecipientFilters.set([...this.recipientFilters()]);
        this.draftReportTypeFilters.set([...this.reportTypeFilters()]);
        this.updateDraftFilterCounts();
        this.resetFilterScroll();
        panel.show();
      }
    }
  }

  onRecipientCheckChange(name: string): void {
    this.draftRecipientFilters.update(filters =>
      filters.map(f => f.name === name ? { ...f, checked: !f.checked } : f)
    );
  }

  onReportTypeCheckChange(name: string): void {
    this.draftReportTypeFilters.update(filters =>
      filters.map(f => f.name === name ? { ...f, checked: !f.checked } : f)
    );
    this.updateDraftFilterCounts();
  }

  allFiltersSelected = computed(() =>
    this.draftRecipientFilters().every(f => f.checked) && this.draftReportTypeFilters().every(f => f.checked)
  );

  private monthKey(date: Date): string {
    return `${date.getFullYear()}-${date.getMonth()}`;
  }

  applyFilters(): void {
    // Commit draft to the real filter state
    this.recipientFilters.set([...this.draftRecipientFilters()]);
    this.reportTypeFilters.set([...this.draftReportTypeFilters()]);

    // Persist applied filter state for this month so it survives navigation
    this.monthFilterState.set(this.monthKey(this.currentDate()), {
      recipientFilters: [...this.draftRecipientFilters()],
      reportTypeFilters: [...this.draftReportTypeFilters()],
    });

    const selectedRecipients = new Set(this.recipientFilters().filter(f => f.checked).map(f => f.name));
    const selectedTypes = new Set(this.reportTypeFilters().filter(f => f.checked).map(f => f.name));

    const filtered = this.reportData().filter(r =>
      selectedTypes.has(r.reportType) && selectedRecipients.has(r.recipientName)
    );

    this.reports.set(filtered);
    this.appointments.set(this.transformReports(filtered));
    animationFrameScheduler.schedule(() => this.scheduler?.instance?.repaint());

    if (this.isSidebarVisible && this.selectedDate) {
      const selected = this.selectedDate;
      const dateReports = filtered.filter(r =>
        r.date.getFullYear() === selected.getFullYear() &&
        r.date.getMonth() === selected.getMonth() &&
        r.date.getDate() === selected.getDate()
      );
      if (dateReports.length) {
        this.sidebar.openSidebar(selected, filtered);
      } else {
        this.closeSidebar();
      }
    }

    const panel = this.filterOverlay?.nativeElement as unknown as { hide(): void };
    if (panel) {
      panel.hide();
    }
    this.emitStateChanged();
  }

  selectAllFilters(): void {
    this.draftRecipientFilters.set(this.recipientFilters().map(f => ({ ...f, checked: true })));
    this.draftReportTypeFilters.set(this.reportTypeFilters().map(f => ({ ...f, checked: true })));
  }

  private resetFilterScroll(): void {
    setTimeout(() => {
      if (this.filterPanelContent?.nativeElement) {
        this.filterPanelContent.nativeElement.scrollTop = 0;
      }
    }, 0);
  }

  private getTileKey(report: ReportItem): string {
    const compiledKey = Math.floor(report.scheduledStart.getTime() / this.MS_PER_MINUTE);
    const serverKey = report.processingStarted ? Math.floor(report.processingStarted.getTime() / this.MS_PER_MINUTE) : 0;
    return `${report.reportName}|${report.reportType}|${compiledKey}|${serverKey}`;
  }

  private buildFilterOptions(): void {
    const { visibleStart, visibleEnd } = this.getVisibleDateRange(this.currentDate());

    const reports = this.reportData().filter(r =>
      r.date >= visibleStart && r.date < visibleEnd
    );

    const recipientTileKeys = new Map<string, Set<string>>();
    const typeTileKeys = new Map<string, Set<string>>();

    for (const r of reports) {
      const tileKey = this.getTileKey(r);

      if (!recipientTileKeys.has(r.recipientName)) recipientTileKeys.set(r.recipientName, new Set());
      (recipientTileKeys.get(r.recipientName) as Set<string>).add(tileKey);

      if (!typeTileKeys.has(r.reportType)) typeTileKeys.set(r.reportType, new Set());
      (typeTileKeys.get(r.reportType) as Set<string>).add(tileKey);
    }

    const recipientMap = new Map<string, number>(
      Array.from(recipientTileKeys.entries()).map(([name, keys]) => [name, keys.size])
    );
    const typeMap = new Map<string, number>(
      Array.from(typeTileKeys.entries()).map(([type, keys]) => [type, keys.size])
    );

    const currentRecipients = this.recipientFilters();
    const currentTypes = this.reportTypeFilters();

    this.recipientFilters.set(
      Array.from(recipientMap.entries()).map(([name, count]) => ({
        name,
        count,
        checked: currentRecipients.find(f => f.name === name)?.checked ?? true,
      }))
    );

    this.reportTypeFilters.set(
      Array.from(typeMap.entries()).map(([name, count]) => ({
        name,
        count,
        checked: currentTypes.find(f => f.name === name)?.checked ?? true,
      }))
    );
  }

  private updateDraftFilterCounts(): void {
    const { visibleStart, visibleEnd } = this.getVisibleDateRange(this.currentDate());
    const allVisibleReports = this.reportData().filter(r =>
      r.date >= visibleStart && r.date < visibleEnd
    );

    // Filter only by checked types — recipients cascade from type selection.
    const checkedTypes = new Set(this.draftReportTypeFilters().filter(f => f.checked).map(f => f.name));
    const reportsForCheckedTypes = allVisibleReports.filter(r => checkedTypes.has(r.reportType));

    // Count unique tiles per recipient for the checked types.
    const recipientTileKeys = new Map<string, Set<string>>();
    for (const r of reportsForCheckedTypes) {
      const tileKey = this.getTileKey(r);
      if (!recipientTileKeys.has(r.recipientName)) recipientTileKeys.set(r.recipientName, new Set());
      (recipientTileKeys.get(r.recipientName) as Set<string>).add(tileKey);
    }

    // Force uncheck when count drops to 0.
    // Restore to checked when count recovers from 0 (cascade-forced uncheck).
    // Preserve user's manual uncheck when count was already > 0.
    this.draftRecipientFilters.update(filters =>
      filters.map(f => {
        const count = recipientTileKeys.get(f.name)?.size ?? 0;
        const checked = count === 0 ? false : f.count === 0 ? true : f.checked;
        return { name: f.name, checked, count };
      })
    );
  }

  private transformReports(reports: ReportItem[]): CalendarAppointment[] {
    const grouped = new Map<string, CalendarAppointment>();
    const uniqueRecipients = new Map<string, Set<string>>();

    for (const report of reports) {
      // date is the local compiled datetime — bucket by local day and show local time.
      const startDate = new Date(report.date.getFullYear(), report.date.getMonth(), report.date.getDate());
      const time = report.date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const key = this.getTileKey(report);

      const existingAppointment = grouped.get(key);
      if (existingAppointment) {
        const recipientSet = uniqueRecipients.get(key);
        if (recipientSet) {
          recipientSet.add(report.recipientOID);
          existingAppointment.recipients = recipientSet.size;
        }
      } else {
        uniqueRecipients.set(key, new Set([report.recipientOID]));
        grouped.set(key, {
          text: report.reportName,
          startDate,
          endDate: startDate,
          scheduledTime: time,
          reportType: report.reportType,
          recipients: 1,
          recipientName: report.recipientName,
        });
      }
    }

    return Array.from(grouped.values());
  }

  private openSidebarForDate(date: Date): void {
    if (!this.calendarMinWidth && this.lastContainerWidth) {
      this.calendarMinWidth = `${this.lastContainerWidth}px`;
    }
    this.sidebar.openSidebar(date, this.reports());
    this.sidebarVisible.set(this.sidebar?.showSidebar ?? false);
    this.cdRef.detectChanges();
    requestAnimationFrame(() => { this.applyCellStyling(); this.repositionCollectors(); });
  }

  private applyCellStyling(): void {
    if (!this.schedulerElement) return;
    const cells = this.schedulerElement.querySelectorAll('.dx-scheduler-date-table-cell');
    const todayStart = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    const currentMonth = this.currentDate();
    const firstOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startDay = firstOfMonth.getDay();
    const isMaintenanceMode = this.isMaintenanceMode();

    cells.forEach((cell: HTMLElement, index: number) => {
      cell.classList.remove('future-date-disabled', 'selected-date');

      const row = Math.floor(index / 7);
      const col = index % 7;
      const dayOffset = (row * 7 + col) - startDay;
      const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

      // Apply future-date-disabled logic based on mode
      if (isMaintenanceMode) {
        // In maintenance mode: Only today's real-world month dates are interactive.
        // All other months (previous or future) must be greyed out regardless of
        // the viewed month or selected range.
        const cellMonth = cellDate.getMonth();
        const cellYear = cellDate.getFullYear();
        if (cellMonth !== todayStart.getMonth() || cellYear !== todayStart.getFullYear()) {
          cell.classList.add('future-date-disabled');
        }
      } else {
        // Default mode: disable all dates after today
        if (cellDate > todayStart) {
          cell.classList.add('future-date-disabled');
        }
      }

      if (this.selectedDate && cellDate.getTime() === this.selectedDate.getTime()) {
        cell.classList.add('selected-date');
      }
    });
  }
}
