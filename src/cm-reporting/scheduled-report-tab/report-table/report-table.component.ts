import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  HostListener,
  inject,
  input,
  OnDestroy,
  Output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Table, TableModule } from 'primeng/table';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { ReportItem, SidebarReportDetail, TableStateSnapshot } from 'src/cm-model/scheduled-reports';
import {
  RecurrenceScopeMode,
  RecurrenceScopeModalComponent,
} from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RecipientSelectionModalComponent } from '../recipient-selection-modal/recipient-selection-modal.component';
import { DELIMITER_OPTIONS } from '../report-quick-menu/report-quick-menu.component';

type DelimiterKey = 'comma' | 'tab' | 'space' | 'other';

@Component({
  selector: 'cm-report-table',
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [ScheduleReportingService],
  templateUrl: './report-table.component.html',
  styleUrl: './report-table.component.scss',
})
export class ReportTableComponent implements OnDestroy {
  /** Page of report data to display — provided by parent after each API call. */
  readonly reports = input<ReportItem[]>([]);
  /** Total record count from API — drives paginator. */
  readonly totalCount = input<number>(0);
  /** Total page count from API — drives paginator. */
  readonly pageCount = input<number>(0);
  /** Current page number — controlled by parent. */
  readonly currentPage = input<number>(1);
  /** Page size — controlled by parent. */
  readonly pageSize = input<number>(10);
  /** Show the Recipient column only when "Include all reports" is checked. */
  readonly includeAllReports = input<boolean>(false);
  /** Show edit/delete buttons instead of quick-menu when in maintenance mode. */
  readonly isMaintenanceMode = input<boolean>(false);
  readonly allReports = input<ReportItem[]>([]);

  @Output() pageChange = new EventEmitter<number>();
  @Output() stateChanged = new EventEmitter<TableStateSnapshot>();
  @Output() reportsDeleted = new EventEmitter<string[]>();
  @Output() editReportClicked = new EventEmitter<{ report: SidebarReportDetail; editMode: RecurrenceScopeMode; recurrenceData: RecurrencePatternDefn | null; recipientList: RecipientDetail[] }>();

  private scheduleReportingService = inject(ScheduleReportingService);
  private scheduledReportService = inject(ScheduledReportService);
  private modalService = inject(BsModalService);
  private toastService = inject(ToastNotificationService);
  private destroyRef = inject(DestroyRef);

  /** Reference to the PrimeNG table so its internal sort state can be reset on page change. */
  private readonly primeTable = viewChild(Table);

  // Sort state
  sortField = '';
  sortOrder: number = 1;

  // Quick-menu state
  reportMenuItemsCache = new Map<string, Array<{ text: string; icon: string; key: string }>>();
  activeDelimiterReport: ReportItem | null = null;
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  // Delimiter state
  readonly delimiterOptions = DELIMITER_OPTIONS;
  selectedDelimiter = signal<DelimiterKey>('tab');
  customDelimiter = signal('');

  isOtherDelimiter = computed(() => this.selectedDelimiter() === 'other');

  isDelimiterValid = computed(() =>
    this.selectedDelimiter() !== 'other' || this.customDelimiter().trim().length > 0
  );

  readonly columns = computed(() => {
    const cols: Array<{ field: string; header: string; width: string }> = [
      { field: 'reportName', header: 'Report Name', width: '22%' },
      { field: 'sourceReport', header: 'Source Report', width: '18%' },
      { field: 'compiledDate', header: 'Compiled Date / Time', width: '20%' },
      { field: 'type', header: 'Type', width: '12%' },
    ];
    if (this.includeAllReports()) {
      cols.push({ field: 'recipient', header: 'Recipient', width: '18%' });
    }
    return cols;
  });

  /** OID of the row whose recipient overlay is currently hovered (null = none). */
  hoveredRecipientOid = signal<string | null>(null);
  /** Screen-anchored coordinates for the hovered overlay (fixed positioning). */
  overlayAnchor = signal<{ top: number; left: number } | null>(null);

  get tableData(): ReportItem[] {
    const data = this.applySortToReports(this.reports());
    this.rebuildMenuCache(data);
    return data;
  }

  ngOnDestroy(): void {
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }

  customSort(event: { field?: string; order?: number }): void {
    if (event?.field) {
      this.sortField = event.field;
      this.sortOrder = event.order ?? 1;
    }
    this.emitStateChanged();
  }

  private rebuildMenuCache(reports: ReportItem[]): void {
    this.reportMenuItemsCache = new Map(reports.map((r) => [r.oid, this.buildMenuItems(r)]));
  }

  private buildMenuItems(report: ReportItem): Array<{ text: string; icon: string; key: string }> {
    const items: Array<{ text: string; icon: string; key: string }> = [
      { text: 'Open', icon: 'si-external-link', key: 'Open' },
    ];
    if (report.reportType === 'ReporTrack' && report.reportGroupIdentifier !== 'Owner' && report.reportStyle < 2) {
      items.push(
        { text: 'Export to excel', icon: 'si-file-spreadsheet', key: 'ExportExcel' },
        { text: 'Save as text file', icon: 'si-file-text', key: 'ExportText' }
      );
    }
    items.push({ text: 'Delete', icon: 'si-trash-2', key: 'Delete' });
    return items;
  }

  onReportMenu(event: { detail: string }, report: ReportItem): void {
    const key = event?.detail;
    const reportName = report?.userReportName || report?.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
    if (key === 'Open') {
      this.openReport(report);
    } else if (key === 'Delete') {
      this.onDeleteReport(report);
    } else if (key === 'ExportExcel') {
      const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
        report.oid
      )}&format=excel&name=${encodeURIComponent(reportName)}`;
      window.open(url, '_blank');
    } else if (key === 'ExportText') {
      this.activeDelimiterReport = report;
      this.selectedDelimiter.set('tab');
      this.customDelimiter.set('');
    }
  }

  onDelimiterChange(event: CustomEvent<string>): void {
    this.selectedDelimiter.set(event.detail as DelimiterKey);
    if (this.selectedDelimiter() !== 'other') this.customDelimiter.set('');
  }

  cancelDelimiter(): void {
    this.activeDelimiterReport = null;
    this.customDelimiter.set('');
  }

  downloadText(report: ReportItem): void {
    if (!this.isDelimiterValid()) return;
    const reportName = report?.userReportName || report?.reportName || 'Report';
    const delimiter = this.resolvedDelimiter();
    const baseHref = window.location.href.split('#')[0];
    const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
      report.oid
    )}&format=text&delimiter=${encodeURIComponent(delimiter)}&name=${encodeURIComponent(reportName)}`;
    window.open(url, '_blank');
    this.activeDelimiterReport = null;
    this.customDelimiter.set('');
  }

  private resolvedDelimiter(): string {
    switch (this.selectedDelimiter()) {
      case 'comma':
        return ',';
      case 'tab':
        return '\t';
      case 'space':
        return ' ';
      case 'other':
        return this.customDelimiter();
      default:
        return '\t';
    }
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

  openReport(report: ReportItem): void {
    const reportName = report?.reportName || report?.userReportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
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

  private applySortToReports(reports: ReportItem[]): ReportItem[] {
    if (!this.sortField) return reports;
    return [...reports].sort((a, b) => {
      let va: string | Date = '';
      let vb: string | Date = '';
      switch (this.sortField) {
        case 'reportName':  va = a.userReportName || a.reportName; vb = b.userReportName || b.reportName; break;
        case 'sourceReport': va = a.reportName; vb = b.reportName; break;
        case 'compiledDate':
          va = a.compiledLocalDate ?? a.scheduledStart;
          vb = b.compiledLocalDate ?? b.scheduledStart;
          break;
        case 'type':        va = a.reportType; vb = b.reportType; break;
        case 'recipient':   va = this.getRecipientsForRow(a)[0] ?? ''; vb = this.getRecipientsForRow(b)[0] ?? ''; break;
        case 'message':     va = a.message; vb = b.message; break;
        default: return 0;
      }
      if (va instanceof Date && vb instanceof Date) {
        return this.sortOrder * (va.getTime() - vb.getTime());
      }
      return this.sortOrder * String(va).localeCompare(String(vb));
    });
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    // When a sort is active, always reset to ascending on page change so the
    // sorted column starts fresh on the new page rather than carrying over the
    // direction chosen on the previous page. PrimeNG retains its own sortOrder
    // internally and re-fires sortFunction when the new page's value changes,
    // so reset that too — otherwise it overwrites sortOrder back to the
    // previous direction.
    if (this.sortField) {
      this.sortOrder = 1;
      this.syncPrimeTableSort();
    }
    this.pageChange.emit(event.detail.page);
    this.emitStateChanged();
  }

  showRecipientOverlay(oid: string, event: MouseEvent): void {
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    const extrasCount = this.getExtraRecipientsForOid(oid).length;
    const overlayWidth = extrasCount > 3 ? 218 : 220;
    const rowHeight = 28;
    const overlayHeight = Math.min(extrasCount, 3) * rowHeight + 2;
    const gap = 4;

    // Trigger on the last row of the current page → show above the trigger.
    const row = target.closest('tr');
    const isLastRow = !!row && row === row.parentElement?.querySelector('tr:last-child');
    const top = isLastRow ? rect.top - overlayHeight - gap : rect.bottom + gap;
    let left = rect.left - overlayWidth * 0.6;
    left = Math.max(4, Math.min(left, window.innerWidth - overlayWidth - 4));

    this.overlayAnchor.set({ top, left });
    this.hoveredRecipientOid.set(oid);
  }

  hideRecipientOverlay(): void {
    this.hoveredRecipientOid.set(null);
    this.overlayAnchor.set(null);
  }

  @HostListener('document:mousedown', ['$event'])
  onDocumentMousedown(event: MouseEvent): void {
    if (!this.hoveredRecipientOid()) return;
    const target = event.target as HTMLElement;
    if (target.closest('.recipient-overlay') || target.closest('.recipient-more-link')) return;
    this.hideRecipientOverlay();
  }

  isRecipientOverlayOpen(oid: string): boolean {
    return this.hoveredRecipientOid() === oid;
  }

  getRecipientsForRow(report: ReportItem): string[] {
    return (report.recipientList ?? [])
      .map((r) => r.Recipient?.Name?.trim() ?? '')
      .filter((name) => name.length > 0);
  }

  /** Recipients displayed inside the hover overlay for a given row (all but the first). */
  getExtraRecipientsForOid(oid: string): string[] {
    const row = this.reports().find((r) => r.oid === oid);
    if (!row) return [];
    return this.getRecipientsForRow(row).slice(1);
  }

  formatServerDate(d: Date | null): string {
    if (!d) return '';
    return (
      d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    );
  }

  editReport(report: ReportItem): void {
    const sidebarReport = this.toSidebarReportDetail(report);
    const reportName = report.userReportName || report.reportName;
    this.scheduledReportService
      .initiateEditFlow(report.oid, reportName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result) {
          this.editReportClicked.emit({ report: sidebarReport, editMode: result.mode, recurrenceData: result.recurrencePattern, recipientList: result.recipientList });
        }
      });
  }

  private toSidebarReportDetail(report: ReportItem): SidebarReportDetail {
    return {
      oid: report.oid,
      items: [],
      reportName: report.reportName,
      userReportName: report.userReportName,
      recipientName: report.recipientName,
      recipientOID: report.recipientOID,
      scheduledStart: report.scheduledStart,
      processingStarted: report.processingStarted,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: report.reportType,
      recurrencePatternOID: report.recurrencePatternOID,
      reportStyle: report.reportStyle,
      compress: report.compress,
      lockID: report.lockID,
      reportGroupComplete: report.reportGroupComplete,
      reportGroupIdentifier: report.reportGroupIdentifier,
      isSchedReportInFuture: report.isSchedReportInFuture,
      resultDataFile: report.resultDataFile,
    };
  }

  /**
   * Delete entry point — mirrors the calendar sidebar's flow:
   *  - Multiple recipients on the row → open recipient-selection modal, then continue.
   *  - Single recipient → continue directly for that instance.
   *
   * The recipient step is shared by both modes; only the follow-up differs. In
   * maintenance mode the selected instances feed the future-occurrence flow
   * (schedReportsInFuture → scope modal → schedReportMaint); otherwise they feed
   * the standard delete confirmation.
   */
  onDeleteReport(report: ReportItem): void {
    const recipients = this.buildRecipientItems(report);
    if (recipients.length > 1) {
      this.openRecipientSelectionModal(report, recipients);
    } else {
      const oid = recipients[0]?.oid || report.oid;
      this.continueDeleteForRecipients(report, recipients, [oid]);
    }
  }

  /**
   * Continue a delete after the recipient(s) have been resolved. Maintenance mode
   * routes into the future-occurrence lookup; otherwise the standard confirmation.
   */
  private continueDeleteForRecipients(
    report: ReportItem,
    allRecipients: Array<{ oid: string; recipientName: string }>,
    oidsToDelete: string[]
  ): void {
    if (this.isMaintenanceMode()) {
      this.startMaintenanceDelete(report, oidsToDelete);
    } else {
      this.showDeleteConfirmation(report, allRecipients, oidsToDelete);
    }
  }

  /** Build the SchedReport payload describing a row — the input to schedReportsInFuture. */
  private toSchedReport(report: ReportItem, oid: string = report.oid): SchedReport {
    return {
      Compress: report.compress,
      LockID: report.lockID,
      OID: oid,
      ProcessingStarted: report.processingStarted ? this.formatApiDate(report.processingStarted) : undefined,
      RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
      ReportName: report.reportName,
      ReportType: report.reportType,
      ReportStyle: report.reportStyle,
      ScheduledStart: this.formatApiDate(report.scheduledStart),
      UserReportName: report.userReportName || report.reportName,
      ReportGroupComplete: report.reportGroupComplete,
      ReportGroupIdentifier: report.reportGroupIdentifier,
      IsSchedReportInFuture: report.isSchedReportInFuture,
    };
  }

  /**
   * Maintenance-mode delete: look up future occurrences via schedReportsInFuture for each
   * selected recipient instance, aggregate them, then branch on how many came back:
   *  - A single occurrence → skip the scope modal and confirm the delete directly; that lone
   *    occurrence is the schedReportMaint payload.
   *  - Multiple occurrences → open the scope modal so the user can choose this occurrence
   *    only (first index) or all future occurrences (the whole set).
   *
   * @param report the row being deleted.
   * @param selectedOids the recipient-instance OIDs chosen in the recipient-selection step.
   */
  private startMaintenanceDelete(report: ReportItem, selectedOids: string[]): void {
    const lookups = selectedOids.map((oid) =>
      this.scheduledReportService.getSchedReportsInFuture(this.toSchedReport(report, oid)).pipe(
        // Fall back to the instance itself when a lookup returns nothing or fails.
        map((occurrences) => (occurrences.length ? occurrences : [this.toSchedReport(report, oid)])),
        catchError((err: unknown) => {
          console.error('Failed to load future occurrences:', err);
          return of([this.toSchedReport(report, oid)]);
        })
      )
    );

    forkJoin(lookups)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((perInstance) => {
        const resolved = perInstance.flat();
        if (resolved.length === 1) {
          this.confirmSingleMaintenanceDelete(report, resolved[0]);
        } else {
          this.openFutureDeleteOverlay(report, perInstance);
        }
      });
  }

  /**
   * Single future occurrence: confirm via the standard delete dialog, then delete just it.
   */
  private confirmSingleMaintenanceDelete(report: ReportItem, occurrence: SchedReport): void {
    const reportName = report?.reportName || report?.userReportName;
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `Are you sure you want to delete this scheduled report?<br><span class="sidebar-delete-label">Report Name :</span> ${reportName}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
      if (messageRef?.content?.value === 'Delete') {
        this.deleteSchedReports(report, [occurrence]);
      }
    });
  }

  /**
   * Multiple future occurrences: open the recurrence-scope modal. The modal's radio
   * selection decides whether schedReportMaint receives just the current occurrence of
   * each selected instance ('this-occurrence') or every future occurrence ('all-future').
   *
   * @param occurrencesByInstance future occurrences grouped per selected recipient
   *   instance; index 0 within each group is that instance's current occurrence.
   */
  private openFutureDeleteOverlay(report: ReportItem, occurrencesByInstance: SchedReport[][]): void {
    const reportName = report.userReportName || report.reportName;
    const modalRef = this.modalService.show(RecurrenceScopeModalComponent, {
      class: 'recurrence-scope-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          titleLabel: 'Delete Scheduled Report',
          itemName: reportName,
          thisOccurrenceLabel: 'Delete existing occurrence only',
          thisOccurrenceDescription:
            'Delete this single scheduled report. Future occurrences will remain unchanged.',
          allFutureLabel: 'Delete all future occurrences',
          allFutureDescription: 'Delete this and all future occurrences of the scheduled report.',
        },
      },
    });

    const sub = modalRef.content?.continueClicked.subscribe((mode: RecurrenceScopeMode) => {
      sub?.unsubscribe();
      const toDelete =
        mode === 'all-future'
          ? occurrencesByInstance.flat()
          : occurrencesByInstance.map((group) => group[0]);
      this.deleteSchedReports(report, toDelete);
    });
  }

  /** Delete a set of SchedReport occurrences via schedReportMaint and report the outcome. */
  private deleteSchedReports(report: ReportItem, occurrences: SchedReport[]): void {
    // Keep index-aligned with `occurrences` (and therefore `response.Items`) — do NOT
    // filter, or a missing OID would shift subsequent indices and misattribute results.
    const oidsToDelete = occurrences.map((o) => o.OID ?? '');
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: occurrences.map((occurrence) => ({ SchedReport: [occurrence] })),
    };

    this.scheduleReportingService
      .schedReportMaint(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (response) => {
        const successfulOids: string[] = [];
        let hasFailure = false;

        response?.Items?.forEach((item, index) => {
          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            hasFailure = true;
          } else if (oidsToDelete[index]) {
            successfulOids.push(oidsToDelete[index]);
          }
        });

        const reportName = report.userReportName || report.reportName;
        if (!hasFailure && successfulOids.length > 0) {
          this.toastService.genericToast('Delete Success', `Report "${reportName}" deleted successfully`, 'success');
        } else if (hasFailure) {
          this.toastService.genericToast('Delete Failed', `Couldn't delete "${reportName}". Please try again`, 'error');
        }

        if (successfulOids.length > 0) {
          this.reportsDeleted.emit(successfulOids);
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete report occurrences:', err);
        const reportName = report.userReportName || report.reportName;
        this.toastService.genericToast('Delete Failed', `Couldn't delete "${reportName}". Please try again`, 'error');
      },
    });
  }

  private buildRecipientItems(report: ReportItem): Array<{ oid: string; recipientName: string }> {
    const list = (report.recipientList ?? [])
      .map((r) => ({
        oid: r.SchedReportID ?? '',
        recipientName: r.Recipient?.Name?.trim() ?? '',
      }))
      .filter((r) => r.oid && r.recipientName);

    // Fallback: no recipient-list metadata → treat the row itself as a single instance.
    if (list.length === 0) {
      return [{ oid: report.oid, recipientName: report.recipientName }];
    }
    return list;
  }

  private openRecipientSelectionModal(
    report: ReportItem,
    recipients: Array<{ oid: string; recipientName: string }>
  ): void {
    const reportName = report?.userReportName || report?.reportName;
    const modalRecipients = recipients.map((r) => ({
      oid: r.oid,
      recipientName: r.recipientName,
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
          recipients: modalRecipients,
        },
      },
    };

    const modalRef = this.modalService.show(RecipientSelectionModalComponent, modalOptions);
    const sub = modalRef.content?.submitClicked.subscribe((selectedOids: string[]) => {
      sub?.unsubscribe();
      if (selectedOids.length > 0) {
        this.continueDeleteForRecipients(report, recipients, selectedOids);
      }
    });
  }

  private showDeleteConfirmation(
    report: ReportItem,
    allRecipients: Array<{ oid: string; recipientName: string }>,
    oidsToDelete: string[]
  ): void {
    const reportName = report?.reportName || report?.userReportName;
    const compiledDate = report.compiledLocalDate ?? report.scheduledStart;
    const reportDate = compiledDate
      ? new Date(compiledDate).toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      : '';

    const isDeletingAll = oidsToDelete.length === allRecipients.length;
    const confirmationMessage = isDeletingAll
      ? 'Are you sure you want to delete report instances for all recipients?'
      : 'Are you sure you want to delete report instances for the selected recipient(s)?';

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

    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
      if (messageRef?.content?.value === 'Delete') {
        this.deleteReportInstances(report, allRecipients, oidsToDelete);
      }
    });
  }

  private deleteReportInstances(
    report: ReportItem,
    allRecipients: Array<{ oid: string; recipientName: string }>,
    oidsToDelete: string[]
  ): void {
    const oidToRecipientMap = new Map<string, string>();
    oidsToDelete.forEach((oid) => {
      const item = allRecipients.find((r) => r.oid === oid);
      if (item) oidToRecipientMap.set(oid, item.recipientName);
    });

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

    this.scheduleReportingService
      .schedReportMaint(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (response) => {
        const successfulOids: string[] = [];
        const failedRecipients: string[] = [];
        const successfulRecipients: string[] = [];

        response?.Items?.forEach((item, index) => {
          const oid = oidsToDelete[index];
          const recipientName = oidToRecipientMap.get(oid) || 'Unknown';
          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            failedRecipients.push(recipientName);
          } else {
            successfulOids.push(oid);
            successfulRecipients.push(recipientName);
          }
        });

        const wasDirectDeletion = oidsToDelete.length === 1 && allRecipients.length === 1;

        if (failedRecipients.length === 0 && successfulRecipients.length > 0) {
          if (wasDirectDeletion) {
            this.toastService.genericToast('Delete Success', 'Report instance deleted successfully', 'success');
          } else {
            const instanceText = successfulRecipients.length > 1 ? 'instances' : 'instance';
            this.toastService.genericToast(
              'Delete Success',
              `Report ${instanceText} deleted successfully ${successfulRecipients.join(', ')}`,
              'success'
            );
          }
        } else {
          if (successfulRecipients.length > 0) {
            const instanceText = successfulRecipients.length > 1 ? 'instances' : 'instance';
            this.toastService.genericToast(
              'Delete Success',
              `Report ${instanceText} deleted successfully ${successfulRecipients.join(', ')}`,
              'success'
            );
          }
          if (failedRecipients.length > 0) {
            this.toastService.genericToast(
              'Delete Failed',
              `Couldn't delete ${failedRecipients.join(', ')}. Please try again`,
              'error'
            );
          }
        }

        if (successfulOids.length > 0) {
          this.reportsDeleted.emit(successfulOids);
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete report instances:', err);
        const allNames = oidsToDelete.map((oid) => oidToRecipientMap.get(oid)).filter(Boolean).join(', ');
        this.toastService.genericToast(
          'Delete Failed',
          `Couldn't delete ${allNames}. Please try again`,
          'error'
        );
      },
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

  getStateForStorage(): TableStateSnapshot {
    return {
      currentPage: this.currentPage(),
      pageSize: this.pageSize(),
      sortColumn: this.sortField,
      sortAsc: this.sortOrder === 1,
    };
  }

  restoreState(state: TableStateSnapshot | null): void {
    if (!state) return;
    this.sortField = state.sortColumn ?? '';
    this.sortOrder = state.sortAsc ? 1 : -1;
    // Keep PrimeNG's internal sort state in sync so the column-header sort
    // indicator matches the restored direction.
    this.syncPrimeTableSort();
  }

  /** Push the component's sort state into the PrimeNG table instance so its header indicator stays in sync. */
  private syncPrimeTableSort(): void {
    const table = this.primeTable();
    if (table) {
      table.sortField = this.sortField;
      table.sortOrder = this.sortOrder;
    }
  }

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }
}
