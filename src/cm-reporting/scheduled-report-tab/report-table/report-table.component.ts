import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  input,
  Output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { ReportItem, TableStateSnapshot } from 'src/cm-model/scheduled-reports';

@Component({
  selector: 'cm-report-table',
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-table.component.html',
  styleUrl: './report-table.component.scss',
})
export class ReportTableComponent {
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

  @Output() pageChange = new EventEmitter<number>();
  @Output() stateChanged = new EventEmitter<TableStateSnapshot>();

  // Sort state
  sortField = '';
  sortOrder: number = 1;

  expandedRecipients = signal<Set<string>>(new Set());

  get tableData(): ReportItem[] {
    return this.applySortToReports(this.reports());
  }

  customSort(event: { field?: string; order?: number }): void {
    if (event?.field) {
      this.sortField = event.field;
      this.sortOrder = event.order ?? 1;
    }
    this.emitStateChanged();
  }

  private applySortToReports(reports: ReportItem[]): ReportItem[] {
    if (!this.sortField) return reports;
    return [...reports].sort((a, b) => {
      let va: string | Date = '';
      let vb: string | Date = '';
      switch (this.sortField) {
        case 'reportName':  va = a.userReportName || a.reportName; vb = b.userReportName || b.reportName; break;
        case 'sourceReport': va = a.reportName; vb = b.reportName; break;
        case 'compiledDate': va = a.scheduledStart; vb = b.scheduledStart; break;
        case 'type':        va = a.reportType; vb = b.reportType; break;
        case 'recipient':   va = a.recipientName; vb = b.recipientName; break;
        default: return 0;
      }
      if (va instanceof Date && vb instanceof Date) {
        return this.sortOrder * (va.getTime() - vb.getTime());
      }
      return this.sortOrder * String(va).localeCompare(String(vb));
    });
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.pageChange.emit(event.detail.page);
    this.emitStateChanged();
  }

  toggleRecipientExpand(oid: string): void {
    this.expandedRecipients.update((set) => {
      const next = new Set(set);
      if (next.has(oid)) { next.delete(oid); } else { next.add(oid); }
      return next;
    });
  }

  isRecipientExpanded(oid: string): boolean {
    return this.expandedRecipients().has(oid);
  }

  getRecipientsForRow(report: ReportItem): string[] {
    return report.recipientName
      ? report.recipientName.split('  ').filter((r) => r.trim().length > 0)
      : [];
  }

  formatCompiledDate(d: Date): string {
    return (
      d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    );
  }

  formatServerDate(d: Date | null): string {
    if (!d) return '';
    return (
      d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    );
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
  }

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }
}
