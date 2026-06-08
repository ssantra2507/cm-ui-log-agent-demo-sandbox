import { Component, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, signal, computed, OnDestroy, ElementRef, ViewChild, inject, input, output, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxSchedulerModule, DxSchedulerComponent, DxTemplateModule } from 'devextreme-angular';
import { AppointmentClickEvent, CellClickEvent, ContentReadyEvent } from 'devextreme/ui/scheduler';
import { animationFrameScheduler } from 'rxjs';
import { ReportItem, SidebarReportDetail, DateRange } from 'src/cm-model/report-timeline';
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
  imports: [CommonModule, DxSchedulerModule, DxTemplateModule, ScheduledReportsSidebarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-calendar.component.html',
  styleUrls: ['./report-calendar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportCalendarComponent implements OnDestroy {
  @ViewChild('sidebarRef') sidebar!: ScheduledReportsSidebarComponent;
  @ViewChild(DxSchedulerComponent) scheduler!: DxSchedulerComponent;

  readonly reportData = input<ReportItem[]>([]);
  readonly dateRange = input<DateRange | null>(null);
  readonly reportDeleted = output<SidebarReportDetail>();

  private el = inject(ElementRef);

  currentDate = signal(new Date());
  today = new Date();
  private schedulerElement: HTMLElement | null = null;
  private selectedDate: Date | null = null;
  private firstContentReadyHandled = false;
  private layoutResizeObserver: ResizeObserver | null = null;
  private layoutSettledTimer: number | null = null;
  private collectorObserver: MutationObserver | null = null;
  private collectorRepositionScheduled = false;
  calendarMinWidth: string | null = null;

  reports = signal<ReportItem[]>([]);
  appointments = signal<CalendarAppointment[]>([]);
  recipientFilters = signal<FilterOption[]>([]);
  reportTypeFilters = signal<FilterOption[]>([]);

  private reportDataEffect = effect(() => {
    const data = this.reportData();
    this.reports.set(data);
    this.appointments.set(this.transformReports(data));
  });

  /** Reset the visible month when the date range changes — land on the end month if today is outside the range. */
  private dateRangeEffect = effect(() => {
    const range = this.dateRange();
    if (!range) return;
    if (this.isTodayWithin(range)) {
      this.currentDate.set(new Date());
    } else {
      this.currentDate.set(new Date(range.end.getFullYear(), range.end.getMonth(), 1));
    }
  });

  get isSidebarVisible(): boolean {
    return this.sidebar?.showSidebar ?? false;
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

  ngOnDestroy(): void {
    this.sidebar?.closeSidebar();
    this.layoutResizeObserver?.disconnect();
    this.layoutResizeObserver = null;
    if (this.layoutSettledTimer !== null) {
      window.clearTimeout(this.layoutSettledTimer);
      this.layoutSettledTimer = null;
    }
    this.collectorObserver?.disconnect();
    this.collectorObserver = null;
  }

  goToToday(): void {
    if (this.isTodayDisabled()) return;
    this.currentDate.set(new Date());
    this.selectedDate = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    setTimeout(() => this.applyCellStyling());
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
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
  }

  navigateNext(): void {
    if (this.isNextDisabled()) return;
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }

  onAppointmentClick(e: AppointmentClickEvent): void {
    e.cancel = true;
    const appointmentDate = e.appointmentData?.startDate as Date;
    if (appointmentDate) {
      this.selectedDate = new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate());
      setTimeout(() => this.applyCellStyling());
      this.openSidebarForDate(this.selectedDate);
    }
  }

  onCellClick(e: CellClickEvent): void {
    const cellDate = e.cellData?.startDate;
    if (!cellDate || cellDate > this.today) {
      e.cancel = true;
      return;
    }
    this.selectedDate = cellDate as Date;
    setTimeout(() => this.applyCellStyling());
    this.openSidebarForDate(cellDate as Date);
  }

  onContentReady(e: ContentReadyEvent): void {
    this.schedulerElement = e.element;
    setTimeout(() => this.applyCellStyling());
    this.scheduleCollectorReposition();
    this.ensureCollectorObserver();
    // 140vh container means DX's first measurement happens before the page-level scroll/layout
    // settles, leaving row-2 appointments overlapping the date number. Watch the scheduler element
    // and trigger a single repaint once its size has stopped changing.
    if (!this.firstContentReadyHandled) {
      this.firstContentReadyHandled = true;
      this.observeLayoutAndRepaintOnce();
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
        return target.style.top !== target.dataset['lastAppliedTop'];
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
      if (currentTop !== c.dataset['lastAppliedTop']) {
        c.dataset['dxNaturalTop'] = currentTop;
      }
      const naturalTop = parseFloat(c.dataset['dxNaturalTop'] || '0');
      const row = Math.floor(naturalTop / rowHeight);
      const newTop = (row + 1) * rowHeight - c.offsetHeight - bottomPadding;
      const newTopStr = `${newTop}px`;
      c.style.top = newTopStr;
      c.dataset['lastAppliedTop'] = newTopStr;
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

  closeSidebar(): void {
    this.sidebar?.closeSidebar();
    this.calendarMinWidth = null;
  }

  onReportDeleted(report: SidebarReportDetail): void {
    this.reports.update(current => current.filter(r => r.oid !== report.oid));
    this.appointments.set(this.transformReports(this.reports()));
    animationFrameScheduler.schedule(() => this.scheduler?.instance?.repaint());
    this.reportDeleted.emit(report);
  }

  @ViewChild('filterOverlay') filterOverlay!: ElementRef<HTMLElement>;

  toggleFilterPopup(): void {
    this.buildFilterOptions();
    const panel = this.filterOverlay?.nativeElement as unknown as { visible: boolean; show(): void; hide(): void };
    if (panel) {
      if (panel.visible) {
        panel.hide();
      } else {
        panel.show();
      }
    }
  }

  onRecipientCheckChange(name: string): void {
    this.recipientFilters.update(filters =>
      filters.map(f => f.name === name ? { ...f, checked: !f.checked } : f)
    );
  }

  onReportTypeCheckChange(name: string): void {
    this.reportTypeFilters.update(filters =>
      filters.map(f => f.name === name ? { ...f, checked: !f.checked } : f)
    );
  }

  allFiltersSelected = computed(() =>
    this.recipientFilters().every(f => f.checked) && this.reportTypeFilters().every(f => f.checked)
  );

  applyFilters(): void {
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
        r.scheduledStart.getFullYear() === selected.getFullYear() &&
        r.scheduledStart.getMonth() === selected.getMonth() &&
        r.scheduledStart.getDate() === selected.getDate()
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
  }

  clearFilters(): void {
    this.recipientFilters.update(filters => filters.map(f => ({ ...f, checked: true })));
    this.reportTypeFilters.update(filters => filters.map(f => ({ ...f, checked: true })));
  }

  private buildFilterOptions(): void {
    const currentMonth = this.currentDate();
    const monthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);

    const reports = this.reportData().filter(r =>
      r.scheduledStart >= monthStart && r.scheduledStart < monthEnd
    );

    const recipientMap = new Map<string, number>();
    const typeMap = new Map<string, number>();

    for (const r of reports) {
      recipientMap.set(r.recipientName, (recipientMap.get(r.recipientName) || 0) + 1);
      typeMap.set(r.reportType, (typeMap.get(r.reportType) || 0) + 1);
    }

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

  private transformReports(reports: ReportItem[]): CalendarAppointment[] {
    const grouped = new Map<string, CalendarAppointment>();

    for (const report of reports) {
      const startDate = new Date(report.scheduledStart.getFullYear(), report.scheduledStart.getMonth(), report.scheduledStart.getDate());
      const time = report.scheduledStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const key = `${report.reportName}|${report.scheduledStart.getTime()}|${report.reportType}`;

      const existing = grouped.get(key);
      if (existing) {
        existing.recipients++;
      } else {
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
    const containerEl = this.el.nativeElement.querySelector('.report-calendar-container');
    if (containerEl) {
      this.calendarMinWidth = `${containerEl.offsetWidth}px`;
    }
    this.sidebar.openSidebar(date, this.reports());
  }

  private applyCellStyling(): void {
    if (!this.schedulerElement) return;
    const cells = this.schedulerElement.querySelectorAll('.dx-scheduler-date-table-cell');
    const todayStart = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    const currentMonth = this.currentDate();
    const firstOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startDay = firstOfMonth.getDay();

    cells.forEach((cell: HTMLElement, index: number) => {
      cell.classList.remove('future-date-disabled', 'selected-date');

      const row = Math.floor(index / 7);
      const col = index % 7;
      const dayOffset = (row * 7 + col) - startDay;
      const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

      if (cellDate > todayStart) {
        cell.classList.add('future-date-disabled');
      }

      if (this.selectedDate && cellDate.getTime() === this.selectedDate.getTime()) {
        cell.classList.add('selected-date');
      }
    });
  }
}
