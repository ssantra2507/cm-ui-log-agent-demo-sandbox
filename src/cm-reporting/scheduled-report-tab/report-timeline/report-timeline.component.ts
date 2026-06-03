import { Component, OnInit, OnDestroy, CUSTOM_ELEMENTS_SCHEMA, ViewChild, input, computed, signal, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxTreeListModule, DxTreeListComponent } from 'devextreme-angular';
import {
  TimelineRow,
  ReportItem,
  TimelineColumn,
  RowPreparedEvent,
  CellTemplateOptions,
  SidebarReportDetail,
  DateRange,
} from 'src/cm-model/report-timeline';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ScheduledReportsSidebarComponent } from '../scheduled-reports-sidebar/scheduled-reports-sidebar.component';

@Component({
  selector: 'cm-report-timeline',
  standalone: true,
  imports: [CommonModule, DxTreeListModule, ScheduledReportsSidebarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-timeline.component.html',
  styleUrl: './report-timeline.component.scss',
})
export class ReportTimelineComponent implements OnInit, OnDestroy {
  @ViewChild(DxTreeListComponent) treeList!: DxTreeListComponent;
  @ViewChild('sidebarRef') sidebar!: ScheduledReportsSidebarComponent;

  dataSource: TimelineRow[] = [];
  columns: TimelineColumn[] = [];
  monthColumns: { month: string; columns: TimelineColumn[] }[] = [];
  readonly viewMode = signal<'week' | 'month' | 'quarter'>('month');
  readonly currentDate = signal<Date>(new Date());
  headerLabel: string = '';
  activeTab: 'user' | 'scheduled' = 'scheduled';

  readonly selectedRange = input<DateRange | null>(null);
  readonly includeAllReports = input<boolean>(false);
  @Output() reportDeleted = new EventEmitter<SidebarReportDetail>();

  private lastClickedCellKey: string | null = null;

  get isSidebarVisible(): boolean {
    return this.sidebar?.showSidebar ?? false;
  }

  readonly isPreviousDisabled = computed<boolean>(() => {
    const range = this.selectedRange();
    if (!range) return true;
    const windowStart = this.startOfDay(this.getWindowStart());
    return this.startOfDay(range.start) >= windowStart;
  });

  readonly isNextDisabled = computed<boolean>(() => {
    const range = this.selectedRange();
    if (!range) return true;
    const windowEnd = this.startOfDay(this.getWindowEnd());
    return this.startOfDay(range.end) <= windowEnd;
  });

  constructor(private scheduledReportService: ScheduledReportService) {}

  ngOnInit(): void {
    this.loadScheduledReports();
  }

  getTotalReportCount(): number {
    return this.reports.length;
  }

  getRecipientCellValue = (rowData: TimelineRow): string => {
    if (rowData.isRecipient) {
      return rowData.recipientName;
    }
    return `  ${rowData.reportName}`;
  };

  onRowPrepared(e: RowPreparedEvent): void {
    if (e.rowType === 'data' && e.data && e.data.isRecipient) {
      e.rowElement.classList.add('recipient-row-highlight');
    }
  }

  onViewModeChange(mode: 'week' | 'month' | 'quarter'): void {
    this.closeSidebar();
    this.viewMode.set(mode);
    this.generateColumns();
    this.generateDataSource();

    // Force TreeList refresh
    setTimeout(() => {
      if (this.treeList && this.treeList.instance) {
        this.treeList.instance.refresh();
        this.treeList.instance.repaint();
      }
    }, 100);
  }

  onCellClick(e: { data?: TimelineRow; column?: { dataField?: string } }): void {
    if (!e.data || !e.column?.dataField) return;
    const field = e.column.dataField;
    if (!field.startsWith('day_') && !field.startsWith('week_')) return;

    const cellValue = e.data[field];
    if (!cellValue || (typeof cellValue === 'number' && cellValue <= 0)) return;

    const cellKey = `${e.data.id}_${field}`;
    if (this.sidebar?.showSidebar && this.lastClickedCellKey === cellKey) {
      this.closeSidebar();
      return;
    }

    const targetDate = this.getDateFromField(field);
    if (!targetDate) return;

    const recipientName = e.data.isRecipient ? e.data.recipientName : undefined;
    const reportName = !e.data.isRecipient ? e.data.reportName : undefined;

    this.lastClickedCellKey = cellKey;
    this.sidebar.openSidebar(targetDate, this.reports, recipientName, reportName);
  }

  ngOnDestroy(): void {
    document.body.classList.remove('timeline-sidebar-open');
  }

  closeSidebar(): void {
    this.lastClickedCellKey = null;
    this.sidebar?.closeSidebar();
  }

  onReportDeleted(report: SidebarReportDetail): void {
    this.reports = this.reports.filter((r) => r.oid !== report.oid);
    this.generateColumns();
    this.generateDataSource();
    this.reportDeleted.emit(report);
  }

  private getDateFromField(field: string): Date | null {
    if (this.viewMode() ==='month') {
      const day = parseInt(field.replace('day_', ''), 10);
      return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth(), day);
    } else if (this.viewMode() ==='week') {
      const index = parseInt(field.replace('day_', ''), 10);
      const monday = this.getMonday(this.currentDate());
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    } else if (this.viewMode() ==='quarter') {
      const weekNum = parseInt(field.replace('week_', ''), 10);
      const col = this.columns.find((c) => c.dataField === field);
      if (col?.weekStartDate) return new Date(col.weekStartDate);
      const quarterStart = this.getQuarterStart(this.currentDate());
      const date = new Date(quarterStart);
      date.setDate(date.getDate() + (weekNum - 1) * 7);
      return this.getMonday(date);
    }
    return null;
  }

  navigateToday(): void {
    this.closeSidebar();
    this.currentDate.set(new Date());
    this.generateColumns();
    this.generateDataSource();
  }

  navigatePrevious(): void {
    this.closeSidebar();
    const newDate = new Date(this.currentDate());
    if (this.viewMode() ==='week') {
      newDate.setDate(newDate.getDate() - 7);
    } else if (this.viewMode() ==='month') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else if (this.viewMode() ==='quarter') {
      newDate.setMonth(newDate.getMonth() - 3);
    }
    this.currentDate.set(newDate);
    this.generateColumns();
    this.generateDataSource();

    // Force TreeList refresh
    setTimeout(() => {
      if (this.treeList && this.treeList.instance) {
        this.treeList.instance.refresh();
      }
    }, 0);
  }

  navigateNext(): void {
    this.closeSidebar();
    const newDate = new Date(this.currentDate());
    if (this.viewMode() ==='week') {
      newDate.setDate(newDate.getDate() + 7);
    } else if (this.viewMode() ==='month') {
      newDate.setMonth(newDate.getMonth() + 1);
    } else if (this.viewMode() ==='quarter') {
      newDate.setMonth(newDate.getMonth() + 3);
    }
    this.currentDate.set(newDate);
    this.generateColumns();
    this.generateDataSource();

    // Force TreeList refresh
    setTimeout(() => {
      if (this.treeList && this.treeList.instance) {
        this.treeList.instance.refresh();
      }
    }, 0);
  }

  private reports: ReportItem[] = [];

  /** Re-fetches reports honoring the given includeAllReports flag. Called by the parent when the toggle changes. */
  reload(includeAllReports: boolean = this.includeAllReports()): void {
    this.closeSidebar();
    this.loadScheduledReports(includeAllReports);
  }

  private loadScheduledReports(includeAllReports: boolean = this.includeAllReports()): void {
    this.scheduledReportService.getScheduledReports(includeAllReports).subscribe({
      next: (reports) => {
        const recipientIdMap = new Map<string, number>();
        let nextId = 1;

        const sorted = [...reports].sort((a, b) => a.recipientName.localeCompare(b.recipientName));
        this.reports = sorted.map((r) => {
          const recipientKey = r.recipientOID;
          if (!recipientIdMap.has(recipientKey)) {
            recipientIdMap.set(recipientKey, nextId++);
          }
          return {
            oid: r.oid,
            recipientId: recipientIdMap.get(recipientKey) || 0,
            recipientName: r.recipientName,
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
          };
        });

        this.generateColumns();
        this.generateDataSource();
      },
      error: (err) => {
        console.error('Failed to load scheduled reports:', err);
      },
    });
  }

  private generateColumns(): void {
    this.columns = [];

    if (this.viewMode() ==='month') {
      const daysInMonth = new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0).getDate();
      const today = new Date();

      for (let day = 1; day <= daysInMonth; day++) {
        const isToday =
          day === today.getDate() &&
          this.currentDate().getMonth() === today.getMonth() &&
          this.currentDate().getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${day}`,
          caption: day.toString(),
          width: 45,
          minWidth: 35,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : '',
        });
      }

      this.headerLabel = this.currentDate().toLocaleString('default', { month: 'long', year: 'numeric' });
    } else if (this.viewMode() ==='week') {
      const monday = this.getMonday(this.currentDate());
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const today = new Date();

      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);

        const isToday =
          colDate.getDate() === today.getDate() &&
          colDate.getMonth() === today.getMonth() &&
          colDate.getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${i}`,
          caption: `${dayNames[i]} ${colDate.getDate()}`,
          width: 80,
          minWidth: 50,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : '',
        });
      }

      const weekEnd = new Date(monday);
      weekEnd.setDate(monday.getDate() + 6);
      this.headerLabel = `${monday.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    } else if (this.viewMode() ==='quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate());
      const quarterEnd = new Date(quarterStart);
      quarterEnd.setMonth(quarterEnd.getMonth() + 3);
      quarterEnd.setDate(quarterEnd.getDate() - 1);

      const today = new Date();
      const currentWeekStart = this.getMonday(today);

      // Generate week columns
      let weekCounter = 1;
      const currentWeek = quarterStart;

      while (currentWeek < quarterEnd) {
        const weekStart = this.getMonday(new Date(currentWeek));
        const isCurrentWeek = this.isSameDay(weekStart, currentWeekStart);

        this.columns.push({
          dataField: `week_${weekCounter}`,
          caption: `W${weekCounter}`,
          width: 45,
          minWidth: 35,
          alignment: 'center',
          cssClass: isCurrentWeek ? 'today-column' : '',
          monthName: weekStart.toLocaleString('default', { month: 'long' }),
          weekStartDate: new Date(weekStart),
        });

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }

      const quarter = Math.floor(quarterStart.getMonth() / 3) + 1;
      this.headerLabel = `Q${quarter} ${quarterStart.getFullYear()}`;
    }

    this.monthColumns = this.buildMonthColumns();
  }

  private generateDataSource(): void {
    const recipients = [...new Set(this.reports.map((r) => r.recipientId))];
    const rows: TimelineRow[] = [];
    let rowId = 1;

    recipients.forEach((recipientId) => {
      const recipientReports = this.reports.filter((r) => r.recipientId === recipientId);
      const recipientName = recipientReports[0].recipientName;

      // Recipient row
      const recipientRow: TimelineRow = {
        id: rowId,
        recipientName,
        reportCount: 0,
        isRecipient: true,
      };

      // Add counts for each day
      this.addDayCounts(recipientRow, recipientReports);

      // Count total pills (cells with reports) in current view
      let totalPills = 0;
      Object.keys(recipientRow).forEach((key) => {
        if (key.startsWith('day_') || key.startsWith('week_')) {
          const value = recipientRow[key];
          if (typeof value === 'number' && value > 0) {
            totalPills++;
          }
        }
      });
      recipientRow.reportCount = totalPills;

      rows.push(recipientRow);
      const parentRowId = rowId;
      rowId++;

      // Report rows (always generate, TreeList will handle expand/collapse)
      const reportGroups = this.groupByReport(recipientReports);
      reportGroups.forEach((reportGroup) => {
        const reportRow: TimelineRow = {
          id: rowId++,
          recipientName: '',
          reportName: reportGroup.reportName,
          parentId: parentRowId,
          isRecipient: false,
        };
        this.addDayCounts(reportRow, reportGroup.reports);
        rows.push(reportRow);
      });
    });

    this.dataSource = rows;
  }

  private addDayCounts(row: TimelineRow, reports: ReportItem[]): void {
    if (this.viewMode() ==='month') {
      const daysInMonth = new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const count = reports.filter((r) => {
          return (
            r.date.getDate() === day &&
            r.date.getMonth() === this.currentDate().getMonth() &&
            r.date.getFullYear() === this.currentDate().getFullYear()
          );
        }).length;
        row[`day_${day}`] = count > 0 ? count : null;
      }
    } else if (this.viewMode() ==='week') {
      const monday = this.getMonday(this.currentDate());
      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);
        const count = reports.filter((r) => this.isSameDay(r.date, colDate)).length;
        row[`day_${i}`] = count > 0 ? count : null;
      }
    } else if (this.viewMode() ==='quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate());
      const quarterEnd = new Date(quarterStart);
      quarterEnd.setMonth(quarterEnd.getMonth() + 3);
      quarterEnd.setDate(quarterEnd.getDate() - 1);

      let weekCounter = 1;
      const currentWeek = new Date(quarterStart);

      while (currentWeek < quarterEnd) {
        const weekStart = this.getMonday(new Date(currentWeek));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const count = reports.filter((r) => r.date >= weekStart && r.date <= weekEnd).length;
        row[`week_${weekCounter}`] = count > 0 ? count : null;

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }
    }
  }

  private groupByReport(reports: ReportItem[]): { reportName: string; reports: ReportItem[] }[] {
    const groups = new Map<string, ReportItem[]>();
    reports.forEach((report) => {
      const key = report.userReportName || report.reportName;
      const existing = groups.get(key);
      if (existing) {
        existing.push(report);
      } else {
        groups.set(key, [report]);
      }
    });

    return Array.from(groups.entries())
      .map(([reportName, groupReports]) => ({ reportName, reports: groupReports }))
      .sort((a, b) => a.reportName.localeCompare(b.reportName));
  }

  private getMonday(date: Date): Date {
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.getFullYear(), date.getMonth(), diff);
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  }

  private getQuarterStart(date: Date): Date {
    const quarter = Math.floor(date.getMonth() / 3);
    return new Date(date.getFullYear(), quarter * 3, 1);
  }

  private startOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  }

  private getWindowStart(): Date {
    if (this.viewMode() ==='week') {
      return this.getMonday(this.currentDate());
    } else if (this.viewMode() ==='quarter') {
      return this.getQuarterStart(this.currentDate());
    }
    return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth(), 1);
  }

  private getWindowEnd(): Date {
    if (this.viewMode() ==='week') {
      const end = this.getMonday(this.currentDate());
      end.setDate(end.getDate() + 6);
      return end;
    } else if (this.viewMode() ==='quarter') {
      const end = this.getQuarterStart(this.currentDate());
      end.setMonth(end.getMonth() + 3);
      end.setDate(end.getDate() - 1);
      return end;
    }
    return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0);
  }

  private buildMonthColumns(): { month: string; columns: TimelineColumn[] }[] {
    if (this.viewMode() !=='quarter') return [];

    const grouped = new Map<string, TimelineColumn[]>();
    this.columns.forEach((col) => {
      const monthName = col.monthName;
      if (monthName) {
        const existing = grouped.get(monthName);
        if (existing) {
          existing.push(col);
        } else {
          grouped.set(monthName, [col]);
        }
      }
    });

    return Array.from(grouped.entries()).map(([month, columns]) => ({ month, columns }));
  }

  getCellTemplate(container: HTMLElement, options: CellTemplateOptions): void {
    const value = options.value;
    if (value && value > 0) {
      const div = document.createElement('div');
      div.className = options.data.isRecipient ? 'day-indicator recipient-indicator' : 'day-indicator report-indicator';
      div.textContent = value.toString();
      container.appendChild(div);
    }
  }
}
