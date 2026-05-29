import { Component, Input, Output, EventEmitter, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { SidebarReportDetail } from 'src/cm-model/report-timeline';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent {
  @Input() showSidebar = false;
  @Input() sidebarDate: Date | null = null;
  @Input() sidebarReports: SidebarReportDetail[] = [];
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<SidebarReportDetail>();

  private messageRef: BsModalRef<MessageComponent> | null = null;

  constructor(private scheduledReportService: ScheduledReportService, private modalService: BsModalService) {}

  closeSidebar(): void {
    this.closed.emit();
  }

  confirmDelete(report: SidebarReportDetail): void {
    const reportName = report.userReportName || report.reportName;
    const reportDate = report.scheduledStart
      ? new Date(report.scheduledStart).toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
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
    this.scheduledReportService.deleteScheduledReport(report).subscribe({
      next: () => {
        this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
        this.deleted.emit(report);
        if (this.sidebarReports.length === 0) {
          this.closeSidebar();
        }
      },
      error: (err) => {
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
}
