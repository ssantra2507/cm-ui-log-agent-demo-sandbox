import { Component, Input, Output, EventEmitter, CUSTOM_ELEMENTS_SCHEMA, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ReportItem, SidebarReportDetail } from 'src/cm-model/report-timeline';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [ScheduleReportingService],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent implements OnDestroy {
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<SidebarReportDetail>();

  showSidebar = false;
  sidebarDate: Date | null = null;
  sidebarReports: SidebarReportDetail[] = [];

  private messageRef: BsModalRef<MessageComponent> | null = null;
  private closeRequestSub: Subscription;

  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private modalService: BsModalService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService
  ) {
    this.closeRequestSub = this.sidebarCommentsService.scheduleCloseRequest$.subscribe(() => {
      if (this.showSidebar) {
        this.closeSidebar();
      }
    });
  }

  ngOnDestroy(): void {
    this.closeRequestSub.unsubscribe();
  }

  openSidebar(date: Date, allReports: ReportItem[], recipientName?: string, reportName?: string): void {
    let dateReports: ReportItem[];
    if (this.viewMode === 'quarter') {
      const weekStart = this.getMonday(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r) => this.isSameDay(r.date, date));
    }

    let matchingReports: ReportItem[];
    if (recipientName) {
      const recipientReports = dateReports.filter((r) => r.recipientName === recipientName);
      const reportKeys = new Set(
        recipientReports.map((r) => `${r.userReportName || r.reportName}|${r.scheduledStart.getTime()}|${r.reportType}`)
      );
      matchingReports = dateReports.filter((r) =>
        reportKeys.has(`${r.userReportName || r.reportName}|${r.scheduledStart.getTime()}|${r.reportType}`)
      );
    } else if (reportName) {
      matchingReports = dateReports.filter((r) => (r.userReportName || r.reportName) === reportName);
    } else {
      matchingReports = dateReports;
    }

    if (matchingReports.length === 0) return;

    this.sidebarDate = date;
    this.sidebarReports = this.groupReportsByName(matchingReports);
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
  }

  closeSidebar(): void {
    this.showSidebar = false;
    this.sidebarReports = [];
    this.sidebarDate = null;
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(false);
    this.closed.emit();
  }

  confirmDelete(report: SidebarReportDetail): void {
    const reportName = report?.reportName || report?.userReportName;
    const reportDate = report.scheduledStart
      ? new Date(report.scheduledStart).toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      : '';

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `Are you sure you want to delete this scheduled report?<br> ${reportName}  ${reportDate}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const subscription = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.value === 'Delete') {
        this.deleteReport(report);
      }
      subscription.unsubscribe();
    });
  }

  private deleteReport(report: SidebarReportDetail): void {
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      Schobj: {
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: report.oid,
            ProcessingStarted: this.formatApiDate(report.processingStarted),
            RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
            ReportName: report.reportName,
            ReportStyle: report.reportStyle,
            ScheduledStart: this.formatApiDate(report.scheduledStart),
            UserReportName: report.userReportName || report.reportName,
            ReportGroupComplete: report.reportGroupComplete,
            IsSchedReportInFuture: report.isSchedReportInFuture,
          },
        ],
      },
    };

    this.scheduleReportingService.schedReportMaint(payload).subscribe({
      next: () => {
        this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
        this.deleted.emit(report);
        this.toastService.genericToast('Delete Success', 'The report has been successfully deleted', 'success');
        if (this.sidebarReports.length === 0) {
          this.closeSidebar();
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete scheduled report:', err);
      },
    });
  }

  getSidebarDateLabel(): string {
    if (!this.sidebarDate) return '';
    if (this.viewMode === 'quarter') {
      const weekEnd = new Date(this.sidebarDate);
      weekEnd.setDate(weekEnd.getDate() + 6);
      return `${this.sidebarDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return this.sidebarDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  private formatApiDate(d: Date | null): string {
    if (!d) return '';
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const year = d.getFullYear();
    const hours = d.getHours();
    const minutes = d.getMinutes();
    const isPm = hours >= 12;
    const h12 = hours % 12 || 12;
    return `${month}/${day}/${year},${h12}:${String(minutes).padStart(2, '0')} ${isPm ? 'PM' : 'AM'}`;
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

  private groupReportsByName(reports: ReportItem[]): SidebarReportDetail[] {
    const grouped = new Map<string, SidebarReportDetail>();
    for (const r of reports) {
      const key = `${r.userReportName || r.reportName}|${r.scheduledStart.getTime()}|${r.reportType}`;
      const existing = grouped.get(key);
      if (existing) {
        if (!existing.recipientName.includes(r.recipientName)) {
          existing.recipientName += '  ' + r.recipientName;
        }
      } else {
        grouped.set(key, {
          oid: r.oid,
          reportName: r.reportName,
          userReportName: r.userReportName,
          recipientName: r.recipientName,
          scheduledStart: r.scheduledStart,
          processingStarted: r.processingStarted,
          reportType: r.reportType,
          recurrencePatternOID: r.recurrencePatternOID,
          reportStyle: r.reportStyle,
          compress: r.compress,
          lockID: r.lockID,
          reportGroupComplete: r.reportGroupComplete,
          isSchedReportInFuture: r.isSchedReportInFuture,
        });
      }
    }
    return Array.from(grouped.values());
  }
}
