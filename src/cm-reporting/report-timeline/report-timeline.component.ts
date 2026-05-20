import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxTreeListModule, DxTreeListComponent } from 'devextreme-angular';
import mockScheduledReports from './mock-scheduled-reports.json';

interface SchedReportApi {
  OID: string;
  ProcessingStarted: string;
  Recipient: { OID: string; Name: string };
  RecurrencePatternOID: string;
  ReportName: string;
  ReportType: string;
  ScheduledStart: string;
  UserReportName: string;
}

interface TimelineRow {
  id: number;
  recipientName: string;
  reportName?: string;
  reportCount?: number;
  parentId?: number;
  isRecipient: boolean;
  [key: string]: number | string | boolean | null | undefined;
}

interface ReportItem {
  recipientId: number;
  recipientName: string;
  reportName: string;
  date: Date;
}

interface TimelineColumn {
  dataField: string;
  caption: string;
  minWidth?: number;
  width?: number;
  alignment: string;
  cssClass?: string;
  monthName?: string;
  weekStartDate?: Date;
}

interface RowPreparedEvent {
  rowType: string;
  data?: TimelineRow;
  rowElement: HTMLElement;
}

interface CellTemplateOptions {
  value: number | null;
  data: TimelineRow;
}

@Component({
  selector: 'cm-report-timeline',
  standalone: true,
  imports: [CommonModule, DxTreeListModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-timeline.component.html',
  styleUrl: './report-timeline.component.scss'
})
export class ReportTimelineComponent implements OnInit {
  @ViewChild(DxTreeListComponent) treeList!: DxTreeListComponent;

  dataSource: TimelineRow[] = [];
  columns: TimelineColumn[] = [];
  viewMode: 'week' | 'month' | 'quarter' = 'month';
  currentDate: Date = new Date();
  headerLabel: string = '';
  activeTab: 'user' | 'scheduled' = 'scheduled';

  ngOnInit(): void {
    this.loadMockData();
    this.generateColumns();
    this.generateDataSource();
  }

  getTotalReportCount(): number {
    return this.mockReports.length;
  }

  getRecipientCellValue = (rowData: TimelineRow): string => {
    if (rowData.isRecipient) {
      return rowData.recipientName;
    }
    return `  ${rowData.reportName}`;
  }

  onRowPrepared(e: RowPreparedEvent): void {
    if (e.rowType === 'data' && e.data && e.data.isRecipient) {
      e.rowElement.classList.add('recipient-row-highlight');
    }
  }

  onViewModeChange(mode: 'week' | 'month' | 'quarter'): void {
    this.viewMode = mode;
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

  navigateToday(): void {
    this.currentDate = new Date();
    this.generateColumns();
    this.generateDataSource();
  }

  navigatePrevious(): void {
    const newDate = new Date(this.currentDate);
    if (this.viewMode === 'week') {
      newDate.setDate(newDate.getDate() - 7);
    } else if (this.viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else if (this.viewMode === 'quarter') {
      newDate.setMonth(newDate.getMonth() - 3);
    }
    this.currentDate = newDate;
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
    const newDate = new Date(this.currentDate);
    if (this.viewMode === 'week') {
      newDate.setDate(newDate.getDate() + 7);
    } else if (this.viewMode === 'month') {
      newDate.setMonth(newDate.getMonth() + 1);
    } else if (this.viewMode === 'quarter') {
      newDate.setMonth(newDate.getMonth() + 3);
    }
    this.currentDate = newDate;
    this.generateColumns();
    this.generateDataSource();

    // Force TreeList refresh
    setTimeout(() => {
      if (this.treeList && this.treeList.instance) {
        this.treeList.instance.refresh();
      }
    }, 0);
  }

  private mockReports: ReportItem[] = [];

  private loadMockData(): void {
    // Replace this with API call later: e.g. this.reportingService.getScheduledReports().subscribe(data => this.mockReports = this.mapApiResponse(data));
    const apiResponse = mockScheduledReports as { SchedReportsGet?: { ReturnType?: { SchedReport?: SchedReportApi[] } } };
    const schedReports: SchedReportApi[] = apiResponse?.SchedReportsGet?.ReturnType?.SchedReport || [];
    this.mockReports = this.mapApiResponse(schedReports);
  }

  private mapApiResponse(schedReports: SchedReportApi[]): ReportItem[] {
    return schedReports.map(r => ({
      recipientId: parseInt(r.Recipient.OID, 10),
      recipientName: r.Recipient.Name,
      reportName: r.UserReportName || r.ReportName,
      date: this.parseApiDate(r.ScheduledStart)
    }));
  }

  private parseApiDate(dateStr: string): Date {
    // Format: "4/24/2026,3:54 PM" -> Date
    const [datePart, timePart] = dateStr.split(',');
    const [month, day, year] = datePart.split('/').map(s => parseInt(s, 10));
    let hours = 0;
    let minutes = 0;
    if (timePart) {
      const trimmed = timePart.trim();
      const isPm = trimmed.toUpperCase().includes('PM');
      const cleanTime = trimmed.replace(/\s*(AM|PM)/i, '');
      const [h, m] = cleanTime.split(':').map(s => parseInt(s, 10));
      hours = h % 12;
      if (isPm) hours += 12;
      minutes = m || 0;
    }
    return new Date(year, month - 1, day, hours, minutes);
  }

  private generateColumns(): void {
    this.columns = [];

    if (this.viewMode === 'month') {
      const daysInMonth = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 0).getDate();
      const today = new Date();

      for (let day = 1; day <= daysInMonth; day++) {
        const isToday = day === today.getDate() &&
                       this.currentDate.getMonth() === today.getMonth() &&
                       this.currentDate.getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${day}`,
          caption: day.toString(),
          minWidth: 35,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : ''
        });
      }

      this.headerLabel = this.currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    } else if (this.viewMode === 'week') {
      const monday = this.getMonday(this.currentDate);
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const today = new Date();

      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);

        const isToday = colDate.getDate() === today.getDate() &&
                       colDate.getMonth() === today.getMonth() &&
                       colDate.getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${i}`,
          caption: `${dayNames[i]} ${colDate.getDate()}`,
          minWidth: 50,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : ''
        });
      }

      const weekEnd = new Date(monday);
      weekEnd.setDate(monday.getDate() + 6);
      this.headerLabel = `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    } else if (this.viewMode === 'quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate);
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
          minWidth: 35,
          alignment: 'center',
          cssClass: isCurrentWeek ? 'today-column' : '',
          monthName: weekStart.toLocaleString('default', { month: 'long' }),
          weekStartDate: new Date(weekStart)
        });

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }

      const quarter = Math.floor(quarterStart.getMonth() / 3) + 1;
      this.headerLabel = `Q${quarter} ${quarterStart.getFullYear()}`;
    }
  }

  private generateDataSource(): void {
    const recipients = [...new Set(this.mockReports.map(r => r.recipientId))];
    const rows: TimelineRow[] = [];
    let rowId = 1;

    recipients.forEach(recipientId => {
      const recipientReports = this.mockReports.filter(r => r.recipientId === recipientId);
      const recipientName = recipientReports[0].recipientName;

      // Recipient row
      const recipientRow: TimelineRow = {
        id: rowId,
        recipientName,
        reportCount: 0,
        isRecipient: true
      };

      // Add counts for each day
      this.addDayCounts(recipientRow, recipientReports);

      // Count total pills (cells with reports) in current view
      let totalPills = 0;
      Object.keys(recipientRow).forEach(key => {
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
      reportGroups.forEach(reportGroup => {
        const reportRow: TimelineRow = {
          id: rowId++,
          recipientName: '',
          reportName: reportGroup.reportName,
          parentId: parentRowId,
          isRecipient: false
        };
        this.addDayCounts(reportRow, reportGroup.reports);
        rows.push(reportRow);
      });
    });

    this.dataSource = rows;
  }

  private addDayCounts(row: TimelineRow, reports: ReportItem[]): void {
    if (this.viewMode === 'month') {
      const daysInMonth = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const count = reports.filter(r => {
          return r.date.getDate() === day &&
                 r.date.getMonth() === this.currentDate.getMonth() &&
                 r.date.getFullYear() === this.currentDate.getFullYear();
        }).length;
        row[`day_${day}`] = count > 0 ? count : null;
      }
    } else if (this.viewMode === 'week') {
      const monday = this.getMonday(this.currentDate);
      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);
        const count = reports.filter(r => this.isSameDay(r.date, colDate)).length;
        row[`day_${i}`] = count > 0 ? count : null;
      }
    } else if (this.viewMode === 'quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate);
      const quarterEnd = new Date(quarterStart);
      quarterEnd.setMonth(quarterEnd.getMonth() + 3);
      quarterEnd.setDate(quarterEnd.getDate() - 1);

      let weekCounter = 1;
      const currentWeek = new Date(quarterStart);

      while (currentWeek < quarterEnd) {
        const weekStart = this.getMonday(new Date(currentWeek));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const count = reports.filter(r => r.date >= weekStart && r.date <= weekEnd).length;
        row[`week_${weekCounter}`] = count > 0 ? count : null;

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }
    }
  }

  private groupByReport(reports: ReportItem[]): { reportName: string; reports: ReportItem[] }[] {
    const groups = new Map<string, ReportItem[]>();
    reports.forEach(report => {
      const existing = groups.get(report.reportName);
      if (existing) {
        existing.push(report);
      } else {
        groups.set(report.reportName, [report]);
      }
    });

    return Array.from(groups.entries()).map(([reportName, groupReports]) => ({ reportName, reports: groupReports }));
  }

  private getMonday(date: Date): Date {
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.getFullYear(), date.getMonth(), diff);
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate();
  }

  private getQuarterStart(date: Date): Date {
    const quarter = Math.floor(date.getMonth() / 3);
    return new Date(date.getFullYear(), quarter * 3, 1);
  }

  getMonthColumns(): { month: string; columns: TimelineColumn[] }[] {
    if (this.viewMode !== 'quarter') return [];

    const grouped = new Map<string, TimelineColumn[]>();
    this.columns.forEach(col => {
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
