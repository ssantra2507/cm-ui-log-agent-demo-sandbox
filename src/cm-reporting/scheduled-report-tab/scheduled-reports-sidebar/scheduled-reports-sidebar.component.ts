import { Component, Input, Output, EventEmitter, CUSTOM_ELEMENTS_SCHEMA, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ReportItem, SidebarReportDetail, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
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
import { RecipientSelectionModalComponent } from '../recipient-selection-modal/recipient-selection-modal.component';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule, RecipientSelectionModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [ScheduleReportingService],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent implements OnDestroy {
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<SidebarReportDetail>();
  @Output() reportsDeleted = new EventEmitter<string[]>();

  showSidebar = false;
  sidebarDate: Date | null = null;
  sidebarReports: SidebarReportDetail[] = [];
  totalRecipientsCount = 0;
  private activeRecipientName: string | null = null;
  private lastFilterRecipientName: string | undefined;
  private lastFilterReportName: string | undefined;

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
    this.lastFilterRecipientName = recipientName;
    this.lastFilterReportName = reportName;
    let dateReports: ReportItem[];
    if (this.viewMode === 'quarter') {
      const weekStart = this.getMonday(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r) => this.isSameDay(r.date, date));
    }

    // Strict filtering: only show reports that match the clicked context.
    // - recipientName clicked: only that recipient's reports.
    // - reportName clicked (report sub-row): only that report's reports.
    // - both: intersection.
    // - neither: all reports for the date (calendar cell click).
    let matchingReports: ReportItem[];
    if (recipientName && reportName) {
      matchingReports = dateReports.filter(
        (r) => r.recipientName === recipientName && (r.userReportName || r.reportName) === reportName
      );
      const timeKeys = new Set(
        matchingReports.map((r) => {
          const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
          const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
          return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
        })
      );
      matchingReports = dateReports.filter((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
      });
    } else if (recipientName) {
      const recipientReports = dateReports.filter((r) => r.recipientName === recipientName);
      const timeKeys = new Set(
        recipientReports.map((r) => {
          const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
          const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
          return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
        })
      );
      matchingReports = dateReports.filter((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
      });
    } else if (reportName) {
      matchingReports = dateReports.filter((r) => (r.userReportName || r.reportName) === reportName);
    } else {
      matchingReports = dateReports;
    }

    if (matchingReports.length === 0) return;

    this.sidebarDate = date;
    this.activeRecipientName = recipientName || null;
    this.sidebarReports = this.groupReportsByName(matchingReports).sort((a, b) =>
      (a.userReportName || a.reportName).localeCompare(b.userReportName || b.reportName)
    );
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
  }

  openSidebarWithReports(date: Date, reports: ReportItem[], allReports: ReportItem[]): void {
    // Get date-filtered reports based on view mode
    let dateReports: ReportItem[];
    if (this.viewMode === 'quarter') {
      const weekStart = this.getMonday(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r) => this.isSameDay(r.date, date));
    }

    // Build time keys from the reports in the clicked cell
    const timeKeys = new Set(
      reports.map((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
      })
    );

    // Find all reports (across all recipients) that match any of the time keys
    const matchingReports = dateReports.filter((r) => {
      const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
      const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
      return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
    });

    if (matchingReports.length === 0) return;

    this.sidebarDate = date;
    this.activeRecipientName = null;
    this.sidebarReports = this.groupReportsByName(matchingReports).sort((a, b) =>
      (a.userReportName || a.reportName).localeCompare(b.userReportName || b.reportName)
    );
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
  }

  closeSidebar(): void {
    if (!this.showSidebar) return;
    this.showSidebar = false;
    this.sidebarReports = [];
    this.totalRecipientsCount = 0;
    this.sidebarDate = null;
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(false);
    this.closed.emit();
  }

  openReport(report: SidebarReportDetail): void {
    const reportName = report.userReportName || report.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
    if (report.reportStyle >= 2) {
      const url = `${baseHref}#/document-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(reportName)}&type=scheduled`;
      window.open(url, '_blank');
    } else {
      const url = `${baseHref}#/pdf-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(reportName)}`;
      window.open(url, '_blank');
    }
  }

  confirmDelete(report: SidebarReportDetail): void {
    // Check if multiple recipients
    if (report.items && report.items.length > 1) {
      // Show recipient selection modal
      this.openRecipientSelectionModal(report);
    } else {
      // Single recipient - show confirmation directly
      this.showDeleteConfirmation(report, [report.items?.[0]?.oid || report.oid]);
    }
  }

  private openRecipientSelectionModal(report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName;
    const recipients = report.items.map(item => ({
      oid: item.oid,
      recipientName: item.recipientName,
      selected: false
    }));

    const modalOptions = {
      class: 'recipient-selection-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          reportName,
          reportDate: report.scheduledStart,
          recipients
        }
      }
    };

    const recipientModalRef = this.modalService.show(
      RecipientSelectionModalComponent,
      modalOptions
    );

    // Subscribe immediately, unsubscribe after first emission, call confirmation synchronously
    const subscription = recipientModalRef.content.submitClicked.subscribe((selectedOids: string[]) => {
      subscription.unsubscribe();
      if (selectedOids.length > 0) {
        this.showDeleteConfirmation(report, selectedOids);
      }
    });
  }

  private showDeleteConfirmation(report: SidebarReportDetail, oidsToDelete: string[]): void {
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

    const recipientCount = oidsToDelete.length;
    let recipientText: string;

    if (recipientCount === 1) {
      // Find the recipient name for single deletion
      const recipientOid = oidsToDelete[0];
      const recipientItem = report.items?.find(item => item.oid === recipientOid);
      const recipientName = recipientItem?.recipientName || 'this recipient';
      recipientText = recipientName;
    } else {
      recipientText = `${recipientCount} recipients`;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `Are you sure you want to delete report instances for ${recipientText}?<br><span class="sidebar-delete-label">Report Name :</span> ${reportName} &nbsp;&nbsp; <span class="sidebar-delete-label">Date :</span> ${reportDate}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    // Subscribe to THIS modal's onHidden event, not the global modalService.onHidden
    const subscription = this.messageRef.onHidden?.subscribe(() => {
      if (this.messageRef?.content?.value === 'Delete') {
        this.deleteMultipleReportInstances(report, oidsToDelete);
      }
      subscription.unsubscribe();
    });
  }

  private deleteMultipleReportInstances(report: SidebarReportDetail, oidsToDelete: string[]): void {
   console.log('Deleting report OIDs:', report,oidsToDelete);
    const deletionPromises = oidsToDelete.map(oid => {
      return this.deleteReportByOid(report, oid);
    });

    Promise.all(deletionPromises).then(() => {
      // Emit the deleted OIDs so timeline can refresh
      this.reportsDeleted.emit(oidsToDelete);

      // Remove card from sidebar if all instances deleted
      if (oidsToDelete.length === report.items.length) {
        this.sidebarReports = this.sidebarReports.filter(r => r.oid !== report.oid);
        this.recalculateTotalRecipientsCount();
        this.deleted.emit(report);
        if (this.sidebarReports.length === 0) {
          this.closeSidebar();
        }
      } else {
        // Partial deletion - update card's items array
        report.items = report.items.filter(item => !oidsToDelete.includes(item.oid));
        report.recipientName = report.items.map(i => i.recipientName).join(', ');
        this.recalculateTotalRecipientsCount();
      }

      // Show success toast
      const recipientCount = oidsToDelete.length;
      this.toastService.genericToast(
        'Delete Success',
        `Report instance${recipientCount > 1 ? 's' : ''} deleted successfully`,
        'success'
      );
    }).catch((err: unknown) => {
      console.error('Failed to delete some report instances:', err);
      this.toastService.genericToast(
        'Delete Failed',
        'Failed to delete some report instances',
        'error'
      );
    });
  }

  private deleteReportByOid(report: SidebarReportDetail, oid: string): Promise<unknown> {
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      Schobj: {
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: oid,
            ProcessingStarted: report.processingStarted
              ? this.formatApiDate(report.processingStarted)
              : null,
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

    return this.scheduleReportingService.schedReportMaint(payload).toPromise().catch(error => {
      console.error('API call failed for OID:', oid, 'Error:', error);
      throw error;
    });
  }

  private deleteReport(report: SidebarReportDetail): void {
    const targetItem = this.activeRecipientName
      ? report.items.find((item) => item.recipientName === this.activeRecipientName)
      : report.items[0];
    const deleteOid = targetItem?.oid || report.oid;

    const payload: SchedReportMaintRequest = {
      MOption: 2,
      Schobj: {
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: deleteOid,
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
        // Emit the deleted OIDs so timeline can refresh
        this.reportsDeleted.emit([deleteOid]);

        const deletedReport = { ...report, oid: deleteOid };
        this.sidebarReports = this.sidebarReports.filter((r) => r !== report);
        this.recalculateTotalRecipientsCount();
        this.deleted.emit(deletedReport);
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

  getStateForStorage(): SidebarStateSnapshot {
    return {
      showSidebar: this.showSidebar,
      sidebarDate: this.sidebarDate,
      viewMode: this.viewMode,
      activeRecipientName: this.activeRecipientName,
      filterRecipientName: this.lastFilterRecipientName,
      filterReportName: this.lastFilterReportName,
    };
  }

  restoreState(state: SidebarStateSnapshot | null, allReports: ReportItem[]): void {
    if (!state || !state.showSidebar || !state.sidebarDate) return;
    const date = new Date(state.sidebarDate);
    this.viewMode = state.viewMode;
    this.openSidebar(date, allReports, state.filterRecipientName, state.filterReportName);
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

  /**
   * Build one sidebar card per report instance — no merging by recipient.
   * Keeping cards 1:1 with reports guarantees the delete API always has the
   * correct OID, and works identically across timeline and calendar views.
   */
  private recalculateTotalRecipientsCount(): void {
    // Get unique recipient names across all sidebar reports
    const uniqueRecipients = new Set<string>();
    this.sidebarReports.forEach(report => {
      report.items?.forEach(item => {
        if (item.recipientName) {
          uniqueRecipients.add(item.recipientName);
        }
      });
    });
    this.totalRecipientsCount = uniqueRecipients.size;
  }

  private groupReportsByName(reports: ReportItem[]): SidebarReportDetail[] {
    const grouped = new Map<string, SidebarReportDetail>();
    for (const r of reports) {
      const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
      const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
      const key = `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.items.push({ oid: r.oid, recipientName: r.recipientName });
        if (!existing.recipientName.includes(r.recipientName)) {
          existing.recipientName += ', ' + r.recipientName;
        }
      } else {
        grouped.set(key, {
          oid: r.oid,
          items: [{ oid: r.oid, recipientName: r.recipientName }],
          reportName: r.reportName,
          userReportName: r.userReportName,
          recipientName: r.recipientName,
          recipientOID: r.recipientOID,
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
        });
      }
    }
    return Array.from(grouped.values());
  }
}
