import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { UserReportDefnRow } from 'src/cm-services/reporting/reporting.service';
import { UserReportDefinitionTestIds } from '../user-report-definition.testids';

/** Fixed page size — the design shows "1-10 of 20" (3.2c). */
const PAGE_SIZE = 10;

/** Sortable list columns. */
interface ListColumn {
  field: keyof UserReportDefnRow;
  header: string;
  width: string;
}

/** Search / page / sort position, pushed up to the host so it survives a pill switch. */
export interface DefinitionListViewState {
  searchTerm: string;
  pageNumber: number;
  sortField: string;
  sortOrder: number;
}

/**
 * Surface 1 — the User Report Definition landing list.
 *
 * Presentational: it owns search, sort and paging (all client-side, 3.2c) and nothing else. Loading,
 * locking, deleting and the swap to the detail surface all belong to the host, because they are the
 * things that need the pill and the record lock.
 *
 * **`p-table`, not `cm-app-grid`** (3.2b): this list is read-only, and `cm-app-grid` is the editable
 * grid pattern with a `CmCaseManagementService` coupling. Mirrors 17.15's list exactly.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-definition-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // TooltipModule is the CF-022 tooltip half — the ngx-bootstrap directive, not a sympl-tooltip element.
  imports: [CommonModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './definition-list.component.html',
  styleUrl: './definition-list.component.scss',
})
export class DefinitionListComponent {
  /** The full fetched set. The host re-fetches and re-supplies it after every save or delete. */
  readonly rows = input<UserReportDefnRow[]>([]);
  /**
   * True once a fetch has failed. Drives the error copy in the empty slot (D-17) — distinct from
   * "fetched successfully and there is nothing", which is a different message and not an error.
   */
  readonly loadFailed = input<boolean>(false);
  /** Restored from the pill's session state so a re-open lands where the user left the list. */
  readonly initialSearchTerm = input<string>('');
  readonly initialPage = input<number>(1);
  readonly initialSortField = input<string>('');
  readonly initialSortOrder = input<number>(1);

  readonly rowSelected = output<UserReportDefnRow>();
  readonly newDefinition = output<void>();
  readonly deleteRequested = output<UserReportDefnRow>();
  /** Pushed up so the host can persist it for pill restore without reaching into this component. */
  readonly viewStateChanged = output<DefinitionListViewState>();

  readonly testIds = UserReportDefinitionTestIds;

  readonly searchTerm = signal('');
  readonly currentPage = signal(1);
  readonly pageSize = signal(PAGE_SIZE);

  sortField = '';
  sortOrder = 1;

  /**
   * Filtered + sorted full set, and the visible page.
   *
   * Kept as writable signals rather than `computed()` for the same reason 17.15's list does: they are
   * written synchronously from the sort/search/page handlers, and a `computed()` re-evaluates after the
   * current change-detection cycle — so the table would render the previous slice first.
   */
  readonly filteredRows = signal<UserReportDefnRow[]>([]);
  readonly pagedRows = signal<UserReportDefnRow[]>([]);
  /** The FILTERED total, per 3.2c — not the fetched total. */
  readonly totalCount = signal(0);

  readonly columns = signal<ListColumn[]>([
    { field: 'name', header: 'Name', width: '38%' },
    { field: 'code', header: 'Code', width: '17%' },
    { field: 'reportType', header: 'Report Type', width: '27%' },
  ]);

  readonly pageCount = computed(() => Math.ceil(this.totalCount() / this.pageSize()));

  /** D-6 — Delete lives ONLY here, in the list row kebab. The detail surface offers none. */
  readonly rowMenuItems = signal([{ text: 'Delete', icon: 'si-trash', key: 'delete' }]);

  /** Live reference to a menu moved to `document.body` while open (see `portalMenu`). */
  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  constructor() {
    // Seed from the restored pill state once, then re-project on every new `rows()` the host supplies.
    // `effect` rather than `ngOnChanges` because the inputs are signal inputs.
    effect(() => {
      const incoming = this.rows() ?? [];
      // Read the restore inputs inside the same effect so the very first projection already honours
      // them; on later runs they are unchanged, so re-reading them is a no-op.
      if (!this.seeded) {
        this.seeded = true;
        this.searchTerm.set(this.initialSearchTerm() ?? '');
        this.currentPage.set(this.initialPage() || 1);
        this.sortField = this.initialSortField() ?? '';
        this.sortOrder = this.initialSortOrder() || 1;
      }
      this.project(incoming);
    });

    inject(DestroyRef).onDestroy(() => this.returnPortalledMenu());
  }

  private seeded = false;

  /** Apply the active filter + sort to `source` and refresh the visible page. */
  private project(source: UserReportDefnRow[]): void {
    const term = this.searchTerm().toLowerCase().trim();
    // 3.2c — search is NAME-ONLY. It deliberately does not match Code or Report Type.
    const filtered = term ? source.filter((row) => (row.name ?? '').toLowerCase().includes(term)) : [...source];
    const sorted = this.applySort(filtered);
    this.filteredRows.set(sorted);
    this.totalCount.set(sorted.length);
    // Clamp: a filter or a delete can leave the current page past the end of the result set. Skipped
    // while nothing has been fetched yet — on pill restore the first projection runs against `[]` before
    // `loadDefinitions` returns, and clamping there would throw the restored page away.
    if (source.length > 0) {
      const lastPage = Math.max(1, Math.ceil(sorted.length / this.pageSize()));
      if (this.currentPage() > lastPage) {
        this.currentPage.set(lastPage);
      }
    }
    this.updatePageView();
  }

  private updatePageView(): void {
    const start = (this.currentPage() - 1) * this.pageSize();
    this.pagedRows.set(this.filteredRows().slice(start, start + this.pageSize()));
    this.publishViewState();
  }

  private publishViewState(): void {
    this.viewStateChanged.emit({
      searchTerm: this.searchTerm(),
      pageNumber: this.currentPage(),
      sortField: this.sortField,
      sortOrder: this.sortOrder,
    });
  }

  private applySort(rows: UserReportDefnRow[]): UserReportDefnRow[] {
    if (!this.sortField) {
      return [...rows];
    }
    const field = this.sortField as keyof UserReportDefnRow;
    return [...rows].sort((a, b) => {
      const va = String(a[field] ?? '').toLowerCase();
      const vb = String(b[field] ?? '').toLowerCase();
      return va === vb ? 0 : (va < vb ? -1 : 1) * this.sortOrder;
    });
  }

  /**
   * `sympl-search-box` emits `symplvalue` as a `CustomEvent`, but the same handler is reachable with a
   * plain string or a native input event, so all three shapes are normalised before filtering.
   */
  onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail as string;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchTerm.set(value ?? '');
    this.onSearch();
  }

  /** 3.2c — filter resets to page 1. */
  onSearch(): void {
    this.currentPage.set(1);
    this.project(this.rows() ?? []);
  }

  /**
   * `x` inside the search box. `sympl-search-box` emits `clear` but does NOT emit `search`, so without
   * this handler the table would keep showing the filtered rows.
   */
  onSearchCleared(): void {
    this.searchTerm.set('');
    this.currentPage.set(1);
    this.project(this.rows() ?? []);
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
    this.updatePageView();
  }

  onHeaderClick(field: keyof UserReportDefnRow): void {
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

  onRowClick(row: UserReportDefnRow): void {
    this.rowSelected.emit(row);
  }

  onNew(): void {
    this.newDefinition.emit();
  }

  onRowMenu(event: { detail?: string } | CustomEvent<string>, row: UserReportDefnRow): void {
    if ((event as { detail?: string })?.detail === 'delete') {
      this.deleteRequested.emit(row);
    }
  }

  /**
   * D-17 — the empty slot's copy, reusing 17.15's wording rather than inventing new text. The two
   * cases are deliberately different messages: a failed fetch is not "there is nothing here".
   */
  readonly emptyMessage = computed(() =>
    this.loadFailed()
      ? 'Unable to load user report definitions.'
      : 'No user report definitions found.'
  );

  /**
   * `sympl-quick-menu` renders its `sympl-contextual-menu` inside the table cell, where the table's own
   * overflow clips it. Move it to `document.body` while open and put it back on close.
   */
  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      // Set on the menu, which owns the property — `sympl-quick-menu` exposes no `directionalHint` and
      // forwards none, so `directional-hint` on the host is inert and CUSTOM_ELEMENTS_SCHEMA hides that
      // from the compiler. Assigned as a PROPERTY (Stencil reflects the attribute only at load) and
      // before the re-parent, so the floating-UI setup reads it on this same open. The default
      // 'bottom-start' anchors the flyout's left edge to the kebab and grows it out of the column.
      (menu as unknown as { directionalHint: string }).directionalHint = 'bottom-end';
      if (this.activePortal) {
        this.activePortal.host.appendChild(this.activePortal.menu);
      }
      this.activePortal = { host, menu };
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    if (!this.activePortal) {
      return;
    }
    // Once on document.body the menu is no longer a descendant of its `sympl-quick-menu`, so a close
    // event targeting the menu makes `closest(...)` null. Without the recorded-host fallback the menu
    // is orphaned on body and every later row reuses a detached node.
    const host =
      ((event?.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement) ??
      this.activePortal.host;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  private returnPortalledMenu(): void {
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }
}
