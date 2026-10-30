import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { ReportDocumentRow } from 'src/cm-services/reporting/reporting.service';
import { ReportDocumentListTestIds } from './report-document-list.testids';

/** Fixed page size, matching 17.1's list and the design's "1-10 of N" record range. */
const PAGE_SIZE = 10;

/** The row actions this grid can offer. Which of them render is the host's permission call. */
export type ReportDocumentRowAction = 'open' | 'duplicate' | 'export' | 'delete';

/** One inline row action emitted upward. */
export interface ReportDocumentRowActionEvent {
  action: ReportDocumentRowAction;
  row: ReportDocumentRow;
}

/** Sortable list columns. */
interface ListColumn {
  field: keyof ReportDocumentRow;
  header: string;
  width: string;
}

/**
 * The Report & Document Definition grid surface (17.13).
 *
 * **Decomposition (from the sales-demo walkthrough prototype):** the HOST owns the filter predicate —
 * search text plus the type chip — so the "N results" line and this grid's row set are computed from one
 * source of truth and cannot disagree. This component owns SORTING and PAGING only, and receives rows
 * already filtered.
 *
 * **`p-table`, not a hand-rolled `<table>`:** both prototypes hand-roll `<table>`/`<button>` markup and
 * sanitise inline SVG icon strings through `[innerHTML]`. Neither is copyable here; the structure comes
 * from `user-report-definition/definition-list`, which is the repo's read-only list pattern.
 *
 * **Row actions are four inline buttons, not a `sympl-quick-menu`** (from the React reference, which drops
 * the kebab overlay and Rename entirely) — so there is no `cdkConnectedOverlay` and none of the
 * portal/unportal dance the 17.1 list needs for its clipped flyout.
 */
@Component({
  selector: 'cm-report-document-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // TooltipModule is the CF-022 tooltip half — the ngx-bootstrap directive, not a sympl-tooltip element.
  imports: [CommonModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-document-list.component.html',
  styleUrl: './report-document-list.component.scss',
})
export class ReportDocumentListComponent {
  /** Already filtered by the host. Sorting and paging happen here. */
  readonly rows = input.required<ReportDocumentRow[]>();
  /**
   * Three distinct load states, deliberately not two booleans collapsed into one: a prime that returned
   * 401 for a user without `RPTRK` must never render as "No results found." (the whole point of D-17).
   */
  readonly loading = input<boolean>(false);
  readonly loadFailed = input<boolean>(false);

  /**
   * Per-action permission gates, resolved by the host against the TARGET's function code (CF-026) and
   * passed down rather than re-resolved here — a presentational grid must not inject the auth service.
   * Absent permission HIDES the affordance; it is never rendered disabled.
   */
  readonly canOpen = input<boolean>(false);
  readonly canDuplicate = input<boolean>(false);
  readonly canExport = input<boolean>(false);
  readonly canDelete = input<boolean>(false);

  /** Restored from the pill's session state so a re-open lands where the user left the list. */
  readonly initialPage = input<number>(1);
  readonly initialSortField = input<string>('name');
  readonly initialSortOrder = input<number>(1);

  readonly rowAction = output<ReportDocumentRowActionEvent>();
  /** Pushed up so the host can persist it for pill restore without reaching into this component. */
  readonly viewStateChanged = output<{ pageNumber: number; sortField: string; sortOrder: number }>();

  readonly testIds = ReportDocumentListTestIds;

  readonly currentPage = signal(1);
  readonly pageSize = signal(PAGE_SIZE);

  /**
   * Initial sort is **Name ascending**, per the React reference. The icon triple below reads the same two
   * fields, so asc genuinely renders an up chevron — the walkthrough prototype's `sortIconName()`
   * deliberately inverts that and is rejected.
   */
  sortField = 'name';
  sortOrder = 1;

  /**
   * Sorted full set and the visible page, as writable signals rather than `computed()`: they are written
   * synchronously from the sort/page handlers, and a `computed()` re-evaluates only after the current
   * change-detection cycle — the table would render the previous slice first.
   */
  readonly sortedRows = signal<ReportDocumentRow[]>([]);
  readonly pagedRows = signal<ReportDocumentRow[]>([]);
  readonly totalCount = signal(0);

  readonly columns = signal<ListColumn[]>([
    // Legacy ReporTrack lookup order: Name | Tracer | Type | Last Modified (AB#1779232).
    { field: 'name', header: 'Name', width: '38%' },
    { field: 'tracer', header: 'Tracer', width: '15%' },
    { field: 'reportType', header: 'Type', width: '14%' },
    { field: 'lastModified', header: 'Last Modified', width: '15%' },
  ]);

  readonly pageCount = computed(() => Math.ceil(this.totalCount() / this.pageSize()));

  /** True when any row action is permitted — the Actions column is pointless for a user with none. */
  readonly showActionsColumn = computed(
    () => this.canOpen() || this.canDuplicate() || this.canExport() || this.canDelete()
  );

  /** `colspan` on the empty row has to follow the optional Actions column or the message mis-spans. */
  readonly columnCount = computed(() => this.columns().length + (this.showActionsColumn() ? 1 : 0));

  /**
   * D-17 — the three load states get three different messages. `loading` wins, then failure; only a
   * successful read of an empty set says "No results found."
   */
  readonly emptyMessage = computed(() => {
    if (this.loading()) {
      return 'Loading report & document definitions…';
    }
    return this.loadFailed()
      ? 'Unable to load report & document definitions. You may not have access to this function.'
      : 'No results found.';
  });

  private seeded = false;

  constructor() {
    // `effect` rather than `ngOnChanges` because the inputs are signal inputs.
    effect(() => {
      const incoming = this.rows() ?? [];
      // Read the restore inputs inside the same effect so the FIRST projection already honours them; on
      // later runs they are unchanged, so re-reading them is a no-op.
      if (!this.seeded) {
        this.seeded = true;
        this.currentPage.set(this.initialPage() || 1);
        this.sortField = this.initialSortField() || 'name';
        this.sortOrder = this.initialSortOrder() || 1;
      }
      this.project(incoming);
    });
  }

  /** Apply the active sort to `source` and refresh the visible page. */
  private project(source: ReportDocumentRow[]): void {
    const sorted = this.applySort(source);
    this.sortedRows.set(sorted);
    this.totalCount.set(sorted.length);
    // Clamp: a change to the host's filter can leave the current page past the end of the result set.
    const lastPage = Math.max(1, Math.ceil(sorted.length / this.pageSize()));
    if (this.currentPage() > lastPage) {
      this.currentPage.set(lastPage);
    }
    this.updatePageView();
  }

  private updatePageView(): void {
    const start = (this.currentPage() - 1) * this.pageSize();
    this.pagedRows.set(this.sortedRows().slice(start, start + this.pageSize()));
    this.viewStateChanged.emit({
      pageNumber: this.currentPage(),
      sortField: this.sortField,
      sortOrder: this.sortOrder,
    });
  }

  /**
   * Decorate-sort-undecorate, not a comparator that derives its keys inline: the comparator form ran
   * `String(…).toLowerCase()` on BOTH operands for every one of the ~n·log n comparisons — roughly 75k
   * throwaway strings for a 3k-row list — and it runs again on every emission, filter change and sort
   * click. Lower-casing once per row makes that n instead.
   */
  private applySort(rows: ReportDocumentRow[]): ReportDocumentRow[] {
    if (!this.sortField) {
      return [...rows];
    }
    const field = this.sortField as keyof ReportDocumentRow;
    const order = this.sortOrder;
    const decorated = rows.map((row) => ({ row, key: String(row[field] ?? '').toLowerCase() }));
    decorated.sort((a, b) => (a.key === b.key ? 0 : (a.key < b.key ? -1 : 1) * order));
    return decorated.map((entry) => entry.row);
  }

  onHeaderClick(field: keyof ReportDocumentRow): void {
    // Toggle order on the same column; reset to ascending for a new one.
    if (this.sortField === field) {
      this.sortOrder = this.sortOrder === 1 ? -1 : 1;
    } else {
      this.sortField = field;
      this.sortOrder = 1;
    }
    this.currentPage.set(1);
    this.project(this.rows() ?? []);
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
    this.updatePageView();
  }

  onAction(action: ReportDocumentRowAction, row: ReportDocumentRow): void {
    this.rowAction.emit({ action, row });
  }
}
