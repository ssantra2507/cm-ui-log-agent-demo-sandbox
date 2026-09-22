import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportGroupItem } from 'projects/cm-midas-api/model/schedReportGroupItem';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
import { ReportItem, SidebarReportDetail, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { ReportQuickMenuComponent } from 'src/cm-app/app/ui/report-quick-menu/report-quick-menu.component';
import { RecipientSelectionModalComponent } from '../recipient-selection-modal/recipient-selection-modal.component';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule, ReportQuickMenuComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [ScheduleReportingService, ApiCoreService],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent implements OnDestroy {
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Input() isMaintenanceMode: boolean = false;
  @Input() allReports: ReportItem[] = [];
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<SidebarReportDetail>();
  @Output() reportsDeleted = new EventEmitter<string[]>();
  @Output() selectionCleared = new EventEmitter<void>();
  @Output() editReportClicked = new EventEmitter<{ report: SidebarReportDetail; editMode: RecurrenceScopeMode; recurrenceData: RecurrencePatternDefn | null; recipientList: RecipientDetail[]; selectedOids: string[] }>();
  @Output() sidebarOpened = new EventEmitter<void>();
  @ViewChild('sidebarBody') sidebarBody: ElementRef<HTMLDivElement> | undefined;

  showSidebar = false;
  sidebarDate: Date | null = null;
  sidebarReports: SidebarReportDetail[] = [];
  totalRecipientsCount = 0;
  groupReportLoadingOid: string | null = null;
  private groupInfoCache = new Map<string, SchedReportGroupItem[]>();
  private activeRecipientName: string | null = null;
  private lastFilterRecipientName: string | undefined;
  private lastFilterReportName: string | undefined;
  /** OIDs of the reports contained by the clicked cell — only tracked for the custom-grouping
   * openSidebarWithReports() path, so a restore can replay the exact narrow list. */
  private lastCellReportOids: string[] | undefined;

  reportMenuItemsCache = new Map<string, Array<{ text: string; icon: string; key: string }>>();

  private buildMenuItems(report: SidebarReportDetail): Array<{ text: string; icon: string; key: string }> {
    const items: Array<{ text: string; icon: string; key: string }> = [
      { text: 'Open', icon: 'si-external-link', key: 'Open' },
    ];
    // Show export options for all ReporTrack reports with reportStyle < 2 (PDF-viewable tabular data)
    // reportStyle >= 2 are Word documents/envelopes/labels which cannot be exported to Excel/text
    if (report.reportType === 'ReporTrack' && report.reportStyle < 2) {
      items.push(
        { text: 'Export to excel', icon: 'si-file-spreadsheet', key: 'ExportExcel' },
        { text: 'Save as text file', icon: 'si-file-text', key: 'ExportText' }
      );
    }
    items.push({ text: 'Delete', icon: 'si-trash-2', key: 'Delete' });
    return items;
  }

  private rebuildMenuCache(): void {
    this.reportMenuItemsCache = new Map(this.sidebarReports.map((r) => [r.oid, this.buildMenuItems(r)]));
  }

  activeDelimiterReport: SidebarReportDetail | null = null;

  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;
  private messageRef: BsModalRef<MessageComponent> | null = null;
  private closeRequestSub: Subscription;
  /**
   * The in-flight recurrence lookup that gates the recipient-selection modal. Held so a rapid
   * second editReport() cancels the previous lookup before starting its own — otherwise both
   * would resolve and each open a modal.
   */
  private editRecurrenceSub?: Subscription;
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private openItemsService = inject(OpenitemsService);
  private dashboardService = inject(DashboardService);

  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private scheduledReportService: ScheduledReportService,
    private modalService: BsModalService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private cdr: ChangeDetectorRef
  ) {
    this.closeRequestSub = this.sidebarCommentsService.scheduleCloseRequest$.subscribe(() => {
      if (this.showSidebar) {
        this.closeSidebar();
      }
    });
  }

  ngOnDestroy(): void {
    this.closeRequestSub.unsubscribe();
    this.editRecurrenceSub?.unsubscribe();
    document.body.classList.remove('timeline-sidebar-open');
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }

  trackByReportOid(index: number, report: SidebarReportDetail): string {
    return `${report.oid}_${report.items.map((i) => i.oid).join('_')}`;
  }

  openSidebar(date: Date, allReports: ReportItem[], recipientName?: string, reportName?: string): void {
    this.sidebarOpened.emit();
    this.lastFilterRecipientName = recipientName;
    this.lastFilterReportName = reportName;
    // openSidebar drives the default-grouping path; the custom-grouping OID list does not apply here.
    this.lastCellReportOids = undefined;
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
    this.rebuildMenuCache();
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
    this.prefetchGroupInfo();
    this.scrollSidebarToTop();
  }

  private scrollSidebarToTop(): void {
    if (this.sidebarBody?.nativeElement) {
      this.sidebarBody.nativeElement.scrollTop = 0;
    }
  }

  openSidebarWithReports(date: Date, reports: ReportItem[], allReports: ReportItem[]): void {
    this.lastCellReportOids = reports.map((r) => r.oid);
    this.lastFilterRecipientName = undefined;
    this.lastFilterReportName = undefined;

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
    this.rebuildMenuCache();
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
    this.prefetchGroupInfo();
  }

  closeSidebar(): void {
    if (!this.showSidebar) return;
    this.showSidebar = false;
    this.sidebarReports = [];
    this.reportMenuItemsCache.clear();
    this.totalRecipientsCount = 0;
    this.sidebarDate = null;
    this.groupInfoCache.clear();
    this.lastFilterRecipientName = undefined;
    this.lastFilterReportName = undefined;
    this.lastCellReportOids = undefined;
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(false);
    this.closed.emit();
  }


  editReport(report: SidebarReportDetail): void {
    if (report.items && report.items.length > 1) {
      this.openRecipientSelectionForEdit(report);
    } else {
      this.proceedWithEdit(report, [report.items?.[0]?.oid || report.oid]);
    }
  }

  private openRecipientSelectionForEdit(report: SidebarReportDetail): void {
    // The "Unselected recipients will be overridden" note is only relevant when the report
    // has future/recurring occurrences — resolve that first, then open the modal. Cancel any
    // in-flight lookup so a rapid re-invocation can't open two modals.
    this.editRecurrenceSub?.unsubscribe();
    this.editRecurrenceSub = this.scheduledReportService
      .hasFutureOccurrences(report.recurrencePatternOID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((hasFutureOccurrences) => {
        this.showRecipientSelectionModal(report, hasFutureOccurrences);
      });
  }

  private showRecipientSelectionModal(report: SidebarReportDetail, hasFutureOccurrences: boolean): void {
    const reportName = report.userReportName || report.reportName;
    const recipients = report.items.map((item) => ({
      oid: item.oid,
      recipientName: item.recipientName,
      selected: false,
    }));

    const modalOptions = {
      class: 'recipient-selection-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          title: `Edit scheduled report for ${reportName}`,
          description: 'Select the recipient(s) whose report you want to edit.',
          descriptionNote: hasFutureOccurrences
            ? 'Warning: Changes apply only to the recipients you select. Unselected recipients will be overridden.'
            : undefined,
          submitLabel: 'Edit',
          reportName,
          reportDate: report.compiledLocalDate ?? report.scheduledStart,
          recipients,
        },
      },
    };

    const modalRef = this.modalService.show(RecipientSelectionModalComponent, modalOptions);
    modalRef.content?.submitClicked
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((selectedOids: string[]) => {
        if (selectedOids.length > 0) {
          this.proceedWithEdit(report, selectedOids);
        }
      });
  }

  private proceedWithEdit(report: SidebarReportDetail, selectedOids: string[]): void {
    const reportName = report.userReportName || report.reportName;
    this.scheduledReportService
      .initiateEditFlow(selectedOids[0], reportName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result) {
          const recipientList: RecipientDetail[] = selectedOids.map((oid) => {
            const item = report.items.find((i) => i.oid === oid);
            // item.oid is now the per-recipient SchedReportID (see buildRecipientItems), so locate the
            // source record by the recipientList entry that owns that SchedReportID — not by r.oid,
            // which is the shared series OID and would match every recipient of the occurrence.
            const sourceReport =
              this.allReports.find((r) => (r.recipientList ?? []).some((rd) => rd.SchedReportID === oid)) ??
              this.allReports.find((r) => r.oid === oid);
            const detail = (sourceReport?.recipientList ?? []).find((r) => r.SchedReportID === oid);
            const recipientOID = detail?.Recipient?.OID ?? (sourceReport?.recipientOID ? parseInt(sourceReport.recipientOID, 10) : 0);
            const fallbackFromApi = result.recipientList?.find((r) => r.Recipient?.OID === recipientOID);
            return {
              Recipient: {
                OID: recipientOID,
                Name: detail?.Recipient?.Name ?? item?.recipientName ?? sourceReport?.recipientName ?? '',
              },
              MailAlert: detail?.MailAlert ?? fallbackFromApi?.MailAlert ?? false,
            };
          });
          this.editReportClicked.emit({ report: { ...report, lockID: result.lockID }, editMode: result.mode, recurrenceData: result.recurrencePattern, recipientList, selectedOids });
        }
      });
  }

  private prefetchGroupInfo(): void {
    for (const report of this.sidebarReports) {
      if (report.reportGroupIdentifier !== 'Owner') continue;
      if (this.groupInfoCache.has(report.oid)) continue;
      this.scheduledReportService
        .getSchedReportGroupInfo(report.oid)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (info) => {
            this.groupInfoCache.set(report.oid, info.Items || []);
          },
          error: (err: unknown) => {
            console.error('Failed to prefetch group report info:', err);
          },
        });
    }
  }

  onReportMenu(event: { detail: string }, report: SidebarReportDetail): void {
    if (!event || !report) {
      console.error('onReportMenu called with invalid parameters:', { event, report });
      return;
    }

    const key = event?.detail;
    if (!key) {
      console.error('onReportMenu: No key found in event', event);
      return;
    }

    const reportName = report?.userReportName || report?.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];

    if (key === 'Open') {
      this.openReport(report);
    } else if (key === 'Delete') {
      this.confirmDelete(report);
    } else if (key === 'ExportExcel') {
      const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
        report.oid
      )}&format=excel&name=${encodeURIComponent(reportName)}`;
      window.open(url, '_blank');
    } else if (key === 'ExportText') {
      this.activeDelimiterReport = report;
    }
  }

  cancelDelimiter(): void {
    this.activeDelimiterReport = null;
  }

  downloadTextWithDelimiter(delimiter: string, report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
    const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
      report.oid
    )}&format=text&delimiter=${encodeURIComponent(delimiter)}&name=${encodeURIComponent(reportName)}`;
    window.open(url, '_blank');
    this.activeDelimiterReport = null;
  }

  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      if (this.activePortal) {
        this.activePortal.host.appendChild(this.activePortal.menu);
      }
      this.activePortal = { host, menu };
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    if (!host || !this.activePortal) return;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  openReport(report: SidebarReportDetail): void {
    if (report.reportGroupIdentifier === 'Owner') {
      this.openGroupReport(report);
      return;
    }
    // Note: Indicator reports (IndGraph/IndProfile) are now handled by cm-report-quick-menu component
    const reportName = report?.reportName || report?.userReportName;
    const baseHref = window.location.href.split('#')[0];
    // Only ReporTrack reports with style >= 2 (Word Document/Envelope/Labels/Listing)
    // open in the document viewer. All other types (tabular, worksheet, CSQL, Standard, Crystal)
    // render to PDF and open in the pdf-viewer.
    const isWordDocument = report.reportType === 'ReporTrack' && report.reportStyle >= 2;
    if (isWordDocument) {
      const url = `${baseHref}#/document-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(
        reportName
      )}&type=scheduled`;
      window.open(url, '_blank');
    } else {
      const url = `${baseHref}#/pdf-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(
        reportName
      )}`;
      window.open(url, '_blank');
    }
  }

  private openGroupReport(report: SidebarReportDetail): void {
    const cached = this.groupInfoCache.get(report.oid);
    if (cached) {
      this.openGroupReportTabs(report, cached);
      return;
    }
    if (this.groupReportLoadingOid) return;
    this.groupReportLoadingOid = report.oid;
    this.scheduledReportService
      .getSchedReportGroupInfo(report.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => {
          this.groupReportLoadingOid = null;
          const items = info.Items || [];
          this.groupInfoCache.set(report.oid, items);
          this.openGroupReportTabs(report, items);
        },
        error: (err: unknown) => {
          this.groupReportLoadingOid = null;
          console.error('Failed to get group report info:', err);
          this.toastService.genericToast('Open Failed', 'Failed to open group report', 'error');
        },
      });
  }

  private openGroupReportTabs(report: SidebarReportDetail, items: SchedReportGroupItem[]): void {
    if (!items.length) {
      this.toastService.genericToast('No Reports', 'No report files found in this group', 'warning');
      return;
    }
    const baseHref = window.location.href.split('#')[0];
    for (const item of items) {
      const name = encodeURIComponent(item.Name || 'Report');
      if (item.Type === 'document') {
        const url = `${baseHref}#/document-viewer?schedOid=${encodeURIComponent(
          report.oid
        )}&name=${name}&type=scheduled&index=${item.Index}`;
        window.open(url, '_blank');
      } else {
        const url = `${baseHref}#/pdf-viewer?schedGroupOid=${encodeURIComponent(report.oid)}&index=${
          item.Index
        }&name=${name}`;
        window.open(url, '_blank');
      }
    }
  }

  confirmDelete(report: SidebarReportDetail): void {
    // Check if multiple recipients
    if (report.items && report.items.length > 1) {
      // Show recipient selection modal, then continue for the chosen recipients.
      this.openRecipientSelectionModal(report);
    } else {
      // Single recipient - continue directly for that instance.
      this.continueDeleteForRecipients(report, [report.items?.[0]?.oid || report.oid]);
    }
  }

  /**
   * Continue a delete after the recipient(s) have been resolved. Maintenance mode
   * routes into the future-occurrence lookup (schedReportsInFuture → scope modal →
   * schedReportMaint); otherwise the standard delete confirmation.
   */
  private continueDeleteForRecipients(report: SidebarReportDetail, oidsToDelete: string[]): void {
    if (this.isMaintenanceMode) {
      const recipients = (report.items ?? []).map((item) => ({
        oid: item.oid,
        recipientName: item.recipientName,
      }));
      this.scheduledReportService
        .startMaintenanceDelete(report, oidsToDelete, recipients)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((successfulOids) => {
          if (successfulOids.length > 0) {
            this.onMaintenanceDeleteSuccess(report, successfulOids, oidsToDelete);
          }
        });
    } else {
      this.showDeleteConfirmation(report, oidsToDelete);
    }
  }

  /**
   * View-specific cleanup after a maintenance-mode delete succeeds: refresh the calendar/
   * timeline via reportsDeleted, then update the sidebar card — remove it if all of its
   * instances were deleted, or strip the deleted recipient(s) if only some were. The
   * success/failure toast itself is raised inside the shared service flow.
   *
   * Mirrors the non-maintenance deleteMultipleReportInstances() card handling: without the
   * partial branch a multi-recipient card would keep showing a recipient that was already
   * deleted (the table view is immune because its parent refetches the page).
   */
  private onMaintenanceDeleteSuccess(
    report: SidebarReportDetail,
    successfulOids: string[],
    selectedOids: string[]
  ): void {
    // Emit the successfully deleted OIDs so timeline/calendar can refresh from the server.
    this.reportsDeleted.emit(successfulOids);

    // Strip the card by the SELECTED per-recipient OIDs (report.items[].oid === recipientList
    // SchedReportID), NOT successfulOids. In the all-future case successfulOids are the shared
    // future *series* OIDs returned by schedReportsInFuture — they never match the current
    // occurrence's per-recipient item OIDs, so matching against them would leave every deleted
    // recipient still showing on the card. A non-empty successfulOids means the delete succeeded
    // for the selected recipients, so those items are the ones to remove.
    const remainingItems = report.items.filter((item) => !selectedOids.includes(item.oid));
    if (remainingItems.length === 0) {
      // All instances deleted → remove the card entirely.
      this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
      this.rebuildMenuCache();
      this.recalculateTotalRecipientsCount();
      this.deleted.emit(report);
      if (this.sidebarReports.length === 0) {
        this.closeSidebar();
      }
    } else {
      // Partial deletion → update the card's items/recipient list in place so the deleted
      // recipient no longer shows.
      // Use the SAME separator groupReportsByName uses when it first builds recipientName,
      // otherwise the display format silently changes (comma-separated) after a partial delete.
      const updatedRecipientName = remainingItems.map((i) => i.recipientName).join('   ');
      const reportIndex = this.sidebarReports.findIndex((r) => r === report);
      if (reportIndex !== -1) {
        this.sidebarReports[reportIndex] = {
          ...this.sidebarReports[reportIndex],
          items: remainingItems,
          recipientName: updatedRecipientName,
        };
        // New array reference so change detection picks up the mutation.
        this.sidebarReports = [...this.sidebarReports];
        this.rebuildMenuCache();
        this.cdr.detectChanges();
      }

      // If the originally-clicked recipient was among those deleted, clear the selection.
      if (
        this.activeRecipientName &&
        !remainingItems.find((item) => item.recipientName === this.activeRecipientName)
      ) {
        this.activeRecipientName = null;
        this.selectionCleared.emit();
      }

      this.recalculateTotalRecipientsCount();
    }
  }

  private openRecipientSelectionModal(report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName;
    const recipients = report.items.map((item) => ({
      oid: item.oid,
      recipientName: item.recipientName,
      selected: false,
    }));

    const modalOptions = {
      class: 'recipient-selection-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          reportName,
          reportDate: report.compiledLocalDate ?? report.scheduledStart,
          recipients,
        },
      },
    };

    const recipientModalRef = this.modalService.show(RecipientSelectionModalComponent, modalOptions);

    // Subscribe immediately, unsubscribe after first emission, call continuation synchronously
    const subscription = recipientModalRef.content.submitClicked.subscribe((selectedOids: string[]) => {
      subscription.unsubscribe();
      if (selectedOids.length > 0) {
        this.continueDeleteForRecipients(report, selectedOids);
      }
    });
  }

  private showDeleteConfirmation(report: SidebarReportDetail, oidsToDelete: string[]): void {
    const reportName = report?.userReportName || report?.reportName;
    const compiledDate = report.compiledLocalDate ?? report.scheduledStart;
    const reportDate = compiledDate
      ? new Date(compiledDate).toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }).replace(',', '')
      : '';

    const recipientCount = oidsToDelete.length;
    const totalRecipientCount = report.items?.length || 0;
    const isDeletingAll = recipientCount === totalRecipientCount;

    let confirmationMessage: string;

    if (totalRecipientCount <= 1) {
      confirmationMessage = 'Are you sure you want to delete this scheduled report?';
    } else if (isDeletingAll) {
      confirmationMessage = 'Are you sure you want to delete report instances for all recipients?';
    } else {
      confirmationMessage = 'Are you sure you want to delete report instances for the selected recipient(s)?';
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `${confirmationMessage}<br><span class="sidebar-delete-label">Report Name :</span> ${reportName} &nbsp;&nbsp; <span class="sidebar-delete-label">Date :</span> ${reportDate}<br>This action cannot be undone.`,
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
    // Create a map of OID to recipient name for tracking results
    const oidToRecipientMap = new Map<string, string>();
    oidsToDelete.forEach((oid) => {
      const item = report.items.find((i) => i.oid === oid);
      if (item) {
        oidToRecipientMap.set(oid, item.recipientName);
      }
    });

    // Build payload with all OIDs in a single request
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: oidsToDelete.map((oid) => ({
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: oid,
            ProcessingStarted: report.processingStarted ? this.formatApiDate(report.processingStarted) : null,
            RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
            ReportName: report.reportName,
            ReportStyle: report.reportStyle,
            ScheduledStart: this.formatApiDate(report.scheduledStart),
            UserReportName: report.userReportName || report.reportName,
            ReportGroupComplete: report.reportGroupComplete,
            IsSchedReportInFuture: report.isSchedReportInFuture,
          },
        ],
      })),
    };

    this.scheduleReportingService.schedReportMaint(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        // Track successful and failed deletions with recipient names
        const successfulRecipients: string[] = [];
        const failedRecipients: string[] = [];
        const successfulOids: string[] = [];
        const failedOids: string[] = [];

        response?.Items?.forEach((item, index) => {
          const oid = oidsToDelete[index];
          const recipientName = oidToRecipientMap.get(oid);

          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            failedOids.push(oid);
            failedRecipients.push(recipientName);
          } else {
            successfulOids.push(oid);
            successfulRecipients.push(recipientName);
          }
        });

        // Update card and UI immediately for successful deletions
        if (successfulOids.length > 0) {
          // Emit the successfully deleted OIDs so timeline can refresh
          this.reportsDeleted.emit(successfulOids);

          // Remove card from sidebar if all instances deleted
          if (successfulOids.length === report.items.length) {
            this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
            this.rebuildMenuCache();
            this.recalculateTotalRecipientsCount();
            this.deleted.emit(report);
            if (this.sidebarReports.length === 0) {
              this.closeSidebar();
            }
          } else {
            // Partial deletion - update card's items array (only remove successful ones)
            const updatedItems = report.items.filter((item) => !successfulOids.includes(item.oid));
            const updatedRecipientName = updatedItems.map((i) => i.recipientName).join(', ');

            // Find the report in the array by matching the report reference
            const reportIndex = this.sidebarReports.findIndex((r) => r === report);
            if (reportIndex !== -1) {
              // Update the report object in place
              this.sidebarReports[reportIndex] = {
                ...this.sidebarReports[reportIndex],
                items: updatedItems,
                recipientName: updatedRecipientName,
              };
              // Create new array reference to ensure change detection
              this.sidebarReports = [...this.sidebarReports];
              this.rebuildMenuCache();
              // Manually trigger change detection
              this.cdr.detectChanges();
            }

            // If the originally-clicked recipient was deleted, clear the selection
            if (
              this.activeRecipientName &&
              !updatedItems.find((item) => item.recipientName === this.activeRecipientName)
            ) {
              this.activeRecipientName = null;
              this.selectionCleared.emit();
            }

            this.recalculateTotalRecipientsCount();
          }
        }

        // Show appropriate toast messages based on results (after UI updates). Sidebar instance
        // delete → single scheduled occurrence scope. Wording/count centralized in the service.
        const reportName = report.userReportName || report.reportName;
        const distinctSuccessfulRecipients = [...new Set(successfulRecipients.filter(Boolean))];

        if (successfulRecipients.length > 0) {
          const message = this.scheduledReportService.buildDeleteSuccessMessage(
            reportName,
            false,
            distinctSuccessfulRecipients.length
          );
          this.toastService.genericToast('Deleted successfully', message, 'success');
        }

        if (failedRecipients.length > 0) {
          console.error('Some deletions failed:', failedRecipients);
          this.toastService.genericToast(
            'Delete failed',
            this.scheduledReportService.buildDeleteFailedMessage(reportName, failedRecipients),
            'error'
          );
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete report instances:', err);
        // Show all recipient names in error
        const allRecipientNames = oidsToDelete
          .map((oid) => oidToRecipientMap.get(oid))
          .filter(Boolean);
        this.toastService.genericToast(
          'Delete failed',
          this.scheduledReportService.buildDeleteFailedMessage(
            report.userReportName || report.reportName,
            allRecipientNames
          ),
          'error'
        );
      },
    });
  }

  private deleteReport(report: SidebarReportDetail): void {
    const targetItem = this.activeRecipientName
      ? report.items.find((item) => item.recipientName === this.activeRecipientName)
      : report.items[0];
    const deleteOid = targetItem?.oid || report.oid;

    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: [
        {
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
      ],
    };

    this.scheduleReportingService.schedReportMaint(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        // Emit the deleted OIDs so timeline can refresh
        this.reportsDeleted.emit([deleteOid]);

        const deletedReport = { ...report, oid: deleteOid };
        this.sidebarReports = this.sidebarReports.filter((r) => r !== report);
        this.rebuildMenuCache();
        this.recalculateTotalRecipientsCount();
        this.deleted.emit(deletedReport);
        this.toastService.genericToast(
          'Deleted successfully',
          this.scheduledReportService.buildDeleteSuccessMessage(
            report.userReportName || report.reportName,
            false,
            1
          ),
          'success'
        );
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
      cellReportOids: this.lastCellReportOids ? [...this.lastCellReportOids] : undefined,
    };
  }

  restoreState(state: SidebarStateSnapshot | null, allReports: ReportItem[]): void {
    if (!state || !state.showSidebar || !state.sidebarDate) return;
    const date = new Date(state.sidebarDate);
    this.viewMode = state.viewMode;

    if (state.cellReportOids && state.cellReportOids.length > 0) {
      // Custom-grouping cell: replay the exact narrow list via the OID set the cell captured.
      const oidSet = new Set(state.cellReportOids);
      const cellReports = allReports.filter((r) => oidSet.has(r.oid));
      this.openSidebarWithReports(date, cellReports, allReports);
    } else {
      // Default-grouping cell (or recipient/report-row click): recipient + report-name filters.
      this.openSidebar(date, allReports, state.filterRecipientName, state.filterReportName);
    }

    // Ensure sidebar UI is visible even if filtering initially returns empty
    if (this.sidebarReports.length > 0) {
      this.showSidebar = true;
      document.body.classList.add('timeline-sidebar-open');
      this.sidebarCommentsService.setScheduleSidebarStatus(true);
      this.cdr.markForCheck();
    }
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

  formatRecipientNames(names: string | undefined): string {
    if (!names) return '';
    return names.replace(/,(?! )/g, ', ');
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
    // Get unique recipient names across all sidebar reports (single pass)
    this.totalRecipientsCount = new Set(
      this.sidebarReports.flatMap((r) => r.items?.map((i) => i.recipientName) ?? []).filter(Boolean)
    ).size;
  }

  /**
   * Build the per-recipient delete items for a feed record — the OIDs that schedReportMaint must
   * delete. Mirrors the working table view (report-table.buildRecipientItems): the deletable key is
   * recipientList[].SchedReportID, NOT the record's own OID.
   *
   * In maintenance mode (future occurrences) the record's own OID (r.oid) is the SHARED series OID —
   * every recipient of the occurrence carries the identical r.oid — while the distinct per-recipient
   * key lives in recipientList[].SchedReportID. Emitting one item per recipientList entry keeps those
   * keys distinct; resolving a single OID per record and falling back to list[0] instead collapsed
   * multiple recipients onto ONE SchedReportID, which (a) deleted the wrong recipient server-side and
   * (b) made onMaintenanceDeleteSuccess strip every same-OID item, vanishing the whole card.
   *
   * Fall back to the record's own OID + name when no recipientList is present (completed/non-maintenance
   * reports, where r.oid already is the per-recipient OID) so that flow is unchanged.
   */
  private buildRecipientItems(r: ReportItem): Array<{ oid: string; recipientName: string }> {
    const list = (r.recipientList ?? [])
      .map((rd) => ({
        oid: rd.SchedReportID ?? '',
        recipientName: rd.Recipient?.Name?.trim() ?? '',
      }))
      .filter((rd) => rd.oid && rd.recipientName);
    if (list.length === 0) {
      return [{ oid: r.oid, recipientName: r.recipientName }];
    }
    return list;
  }

  private groupReportsByName(reports: ReportItem[]): SidebarReportDetail[] {
    const grouped = new Map<string, SidebarReportDetail>();
    for (const r of reports) {
      const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
      const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
      const key = `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
      // Expand this record's recipientList into distinct per-recipient items (SchedReportID), not the
      // shared series OID (r.oid). Mirrors the working table view. See buildRecipientItems.
      const recipientItems = this.buildRecipientItems(r);
      const existing = grouped.get(key);
      if (existing) {
        // Union across records, deduped by delete OID: the unpaged feed can return one record per
        // recipient (each carrying either its own or the full recipientList), so the same SchedReportID
        // may appear on more than one grouped record — never push it twice.
        for (const item of recipientItems) {
          if (existing.items.some((i) => i.oid === item.oid)) continue;
          existing.items.push(item);
          if (!existing.recipientName.includes(item.recipientName)) {
            existing.recipientName += '   ' + item.recipientName;
          }
        }
      } else {
        grouped.set(key, {
          oid: r.oid,
          items: recipientItems,
          reportName: r.reportName,
          userReportName: r.userReportName,
          recipientName: recipientItems.map((i) => i.recipientName).join('   '),
          recipientOID: r.recipientOID,
          scheduledStart: r.scheduledStart,
          processingStarted: r.processingStarted,
          compiledServerDate: r.compiledServerDate,
          compiledLocalDate: r.compiledLocalDate,
          reportType: r.reportType,
          recurrencePatternOID: r.recurrencePatternOID,
          reportStyle: r.reportStyle,
          compress: r.compress,
          lockID: r.lockID,
          reportGroupComplete: r.reportGroupComplete,
          reportGroupIdentifier: r.reportGroupIdentifier,
          isSchedReportInFuture: r.isSchedReportInFuture,
          resultDataFile: r.resultDataFile,
        });
      }
    }
    return Array.from(grouped.values());
  }
}
