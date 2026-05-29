import { Component, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, signal, computed, OnInit, OnDestroy, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxSchedulerModule, DxTemplateModule } from 'devextreme-angular';
import { AppointmentClickEvent, CellClickEvent, ContentReadyEvent } from 'devextreme/ui/scheduler';
import { ReportItem, SidebarReportDetail } from 'src/cm-model/report-timeline';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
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

@Component({
  selector: 'app-report-calendar',
  imports: [CommonModule, DxSchedulerModule, DxTemplateModule, ScheduledReportsSidebarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-calendar.component.html',
  styleUrls: ['./report-calendar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportCalendarComponent implements OnInit, OnDestroy {
  private el = inject(ElementRef);
  private scheduledReportService = inject(ScheduledReportService);

  currentDate = signal(new Date());
  today = new Date();
  private schedulerElement: HTMLElement | null = null;
  private selectedDate: Date | null = null;
  maxAppointmentsPerCell = window.innerHeight >= 800 ? 2 : 1;
  calendarMinWidth: string | null = null;

  reports = signal<ReportItem[]>([]);
  appointments = signal<CalendarAppointment[]>([]);

  showSidebar = signal(false);
  sidebarDate = signal<Date | null>(null);
  sidebarReports = signal<SidebarReportDetail[]>([]);

  currentMonthYear = computed(() => {
    const date = this.currentDate();
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  });

  isPrevDisabled = signal(false);
  isNextDisabled = signal(true);

  ngOnInit(): void {
    this.loadScheduledReports();
  }

  ngOnDestroy(): void {
    document.body.classList.remove('calendar-sidebar-open');
  }

  goToToday(): void {
    this.currentDate.set(new Date());
    this.selectedDate = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    setTimeout(() => this.applyCellStyling());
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
  }

  closeSidebar(): void {
    this.showSidebar.set(false);
    this.sidebarReports.set([]);
    this.sidebarDate.set(null);
    this.calendarMinWidth = null;
    document.body.classList.remove('calendar-sidebar-open');
  }

  onReportDeleted(): void {
    this.appointments.set(this.transformReports(this.reports()));
  }

  private loadScheduledReports(): void {
    this.scheduledReportService.getScheduledReports().subscribe({
      next: (reports) => {
        const recipientIdMap = new Map<string, number>();
        let nextId = 1;

        const sorted = [...reports].sort((a, b) => a.recipientName.localeCompare(b.recipientName));
        const mapped = sorted.map((r) => {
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
          };
        });

        this.reports.set(mapped);
        this.appointments.set(this.transformReports(mapped));
      },
      error: (err) => {
        console.error('Failed to load scheduled reports:', err);
      },
    });
  }

  private transformReports(reports: ReportItem[]): CalendarAppointment[] {
    return reports.map((report) => {
      const startDate = new Date(report.scheduledStart.getFullYear(), report.scheduledStart.getMonth(), report.scheduledStart.getDate());
      const time = report.scheduledStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

      return {
        text: report.reportName,
        startDate,
        endDate: startDate,
        scheduledTime: time,
        reportType: report.reportType,
        recipients: 1,
        recipientName: report.recipientName,
      };
    });
  }

  private openSidebarForDate(date: Date): void {
    const matchingReports = this.reports().filter(
      (r) =>
        r.scheduledStart.getFullYear() === date.getFullYear() &&
        r.scheduledStart.getMonth() === date.getMonth() &&
        r.scheduledStart.getDate() === date.getDate()
    );

    if (matchingReports.length === 0) {
      this.closeSidebar();
      return;
    }

    this.sidebarDate.set(date);
    this.sidebarReports.set(matchingReports.map((r) => ({
      oid: r.oid,
      reportName: r.reportName,
      userReportName: r.userReportName,
      recipientName: r.recipientName,
      scheduledStart: r.scheduledStart,
      processingStarted: r.processingStarted,
      reportType: r.reportType,
      recurrencePatternOID: r.recurrencePatternOID,
    })));
    const containerEl = this.el.nativeElement.querySelector('.report-calendar-container');
    if (containerEl) {
      this.calendarMinWidth = `${containerEl.offsetWidth}px`;
    }
    this.showSidebar.set(true);
    document.body.classList.add('calendar-sidebar-open');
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
