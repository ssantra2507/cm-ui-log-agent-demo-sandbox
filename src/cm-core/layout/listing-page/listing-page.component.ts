import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DxDataGridModule } from 'devextreme-angular/ui/data-grid';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subject, debounce, distinctUntilChanged, timer } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  ListingAction,
  ListingColumn,
  ListingPageEvent,
  ListingPaging,
  ListingRowMenuItem,
  ListingSearch,
  ListingSort,
  ListingTagSeverity,
} from './listing-page.types';
import { ListingPageTestIds } from './listing-page.testids';

interface QuickMenuItem {
  text: string;
  icon?: string;
  key: string;
  disabled: boolean;
}

/**
 * The slice of DevExtreme's row/selection event payloads this component reads. Typed locally rather
 * than imported so the template stays the only place that knows it is a `dx-data-grid` — matching
 * `fields-tab-v2.component.ts:48-58`, the app's reference grid.
 */
interface DxRowPreparedEvent {
  rowType?: string;
  rowIndex?: number;
  rowElement?: HTMLElement;
}

interface DxSelectionChangedEvent {
  selectedRowsData?: unknown[];
}

/**
 * Shared "list the things, search, sort, page, act on a row" page shell (spec-01).
 *
 * Presentation + interaction only: it never calls an API, never owns a `FormGroup`, never reads
 * `AuthenticationService`, never touches `OpenitemsService`, `Navigation` or a record lock. The
 * host owns rows, fetching, permissions, locking, pill lifecycle, toasts and modals — this
 * component only raises outputs (spec-01 §8, §8a).
 *
 * There is deliberately **no** `breadcrumb` input (spec-01 §3, decision 5): every listing screen
 * is a single self-referential crumb, so the input would have zero call sites. `h1.page-title` is
 * the first element in the header.
 */
@Component({
  selector: 'cm-listing-page',
  standalone: true,
  // TooltipModule: CF-022, the link cell shows its full value on hover when the column clips it.
  imports: [CommonModule, DxDataGridModule, NgxSpinnerModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './listing-page.component.html',
  styleUrl: './listing-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListingPageComponent {
  readonly testIds: Readonly<Record<string, string>> = ListingPageTestIds;


  private readonly destroyRef = inject(DestroyRef);

  // ---- inputs ----
  /**
   * Deliberately **not** named `title`: `title` is a global HTML attribute, so Angular leaves it on
   * the `<cm-listing-page>` host element in the DOM as well as binding the signal input. The host
   * spans the whole page (`:host { height: 100% }`), and a native `title` is inherited by every
   * descendant without one of its own — so the page title showed up as a browser tooltip over every
   * grid row, toolbar button, the search box and the pager (AB#1760328). Renaming the input is the
   * fix; `[title]="…"` would put the attribute in the DOM just the same.
   */
  public pageTitle = input.required<string>();
  public subtitle = input<string>();
  /** Optional count line under the toolbar (e.g. "12 results"); nothing renders when empty. */
  public resultCount = input<string>();

  public columns = input.required<ListingColumn[]>();
  public rows = input.required<readonly unknown[]>();
  public rowKey = input<string>('OID');

  public search = input<ListingSearch | null>(null);
  public actions = input<ListingAction[]>([]);
  public rowMenu = input<ListingRowMenuItem[]>([]);
  public rowActionMode = input<'menu' | 'button' | 'icons' | 'none'>('menu');

  public paging = input<ListingPaging | null>(null);
  public loading = input<boolean>(false);
  /** Opt-in: double-clicking a data row emits `rowActivate`, like clicking the primary link cell. */
  public rowDblClickActivate = input<boolean>(false);
  public sort = input<ListingSort | null>(null);

  // ---- outputs ----
  public searchChange = output<string>();
  public sortChange = output<ListingSort>();
  public pageChange = output<ListingPageEvent>();
  public rowActivate = output<unknown>();
  public actionInvoke = output<string>();
  public rowMenuInvoke = output<{ id: string; row: unknown }>();

  /**
   * Sort state actually rendered. Seeded from the `sort` input so a host restoring persisted
   * state (a pill re-open) gets its sort back, then owned locally as the user clicks headers.
   */
  public readonly activeSort = signal<ListingSort | null>(null);

  /**
   * The single selected row. Kept in sync with the grid's own `dxo-selection mode="single"` so the
   * row-highlight rule in the stylesheet has something to key off, and so a host reading it after
   * `rowActivate` sees the activated row.
   */
  public selected: unknown = null;

  private readonly searchTerm$ = new Subject<string>();
  private readonly debounceMs = computed(() => this.search()?.debounceMs ?? 300);

  /** Spinner name — unique per instance so two listings can coexist. */
  public readonly spinnerName = `listing-page-${ListingPageComponent.instanceCounter++}`;
  private static instanceCounter = 0;
  private readonly spinner = inject(NgxSpinnerService);

  public readonly titleActions = computed(() => this.actions().filter((a) => a.slot === 'title'));
  public readonly toolbarActions = computed(() => this.actions().filter((a) => (a.slot ?? 'toolbar') === 'toolbar'));

  /** Column that activates a row — the first `type: 'link'` column (spec-01 §5). */
  public readonly primaryField = computed(() => this.columns().find((c) => c.type === 'link')?.field ?? null);

  public readonly pageSizeOptions = computed(() => this.paging()?.pageSizeOptions ?? [10, 25, 50, 100]);

  /** No rows to render — the table body shows dx's no-data panel instead. */
  public readonly isEmpty = computed(() => this.displayRows().length === 0);

  /**
   * Rows in render order. Sorting is client-side and scoped to the rows currently bound (spec-01
   * §5) — it is never a server round-trip. `sortChange` is emitted regardless so a host can
   * persist the state.
   */
  public readonly displayRows = computed<readonly unknown[]>(() => {
    const rows = this.rows() ?? [];
    const sort = this.activeSort();
    const column = sort ? this.columns().find((c) => c.field === sort.field) : null;
    if (!sort?.order || !column) {
      return rows;
    }
    const direction = sort.order;
    return [...rows].sort((a, b) => direction * this.compare(a, b, column));
  });

  constructor() {
    effect(() => {
      const hostSort = this.sort();
      if (hostSort) {
        this.activeSort.set(hostSort);
      }
    });

    // `loading()` is pushed to `NgxSpinnerService` here rather than bound to the element's
    // `[showSpinner]` input, because that input **cannot show a spinner that is already true on the
    // first change-detection pass**: `NgxSpinnerComponent.ngOnChanges` opens with
    // `if (changedProp.isFirstChange()) { return; }`, so the initial `true` is dropped and only a
    // later `false → true` transition reaches `show()`. Hosts set `loading` in their own `ngOnInit`
    // (`focus-study-definition-list.component.ts:519` via `loadList()`), i.e. before this child
    // exists — so the first-load spinner never appeared, while a search keystroke (a real
    // transition) worked. Calling the service is also the app's existing idiom
    // (`fields-tab-v2.component.ts:1828`). AB#1767910.
    effect(() => {
      if (this.loading()) {
        void this.spinner.show(this.spinnerName);
      } else {
        void this.spinner.hide(this.spinnerName);
      }
    });

    // `debounce` (not `debounceTime`) so the duration is re-read from the signal on every emission —
    // `debounceTime` would freeze whatever `debounceMs()` returned when this pipe was constructed,
    // ignoring a host that binds `search` later or changes its `debounceMs`.
    this.searchTerm$
      .pipe(
        debounce(() => timer(this.debounceMs())),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((term) => this.searchChange.emit(term));
  }

  public isSortable(column: ListingColumn): boolean {
    return column.sortable !== false && column.type !== 'template';
  }

  public onSortClick(column: ListingColumn): void {
    if (!this.isSortable(column)) {
      return;
    }
    const current = this.activeSort();
    // Two-state toggle: asc <-> desc. A third click does not clear the sort.
    const order: 1 | -1 = current?.field === column.field && current?.order === 1 ? -1 : 1;
    const next: ListingSort = { field: column.field, order };
    this.activeSort.set(next);
    this.sortChange.emit(next);
  }

  public sortIcon(column: ListingColumn): string {
    const current = this.activeSort();
    if (current?.field !== column.field || !current?.order) {
      return 'si-arrow-up-down';
    }
    return current.order === 1 ? 'si-arrow-up' : 'si-arrow-down';
  }

  public onSearch(term: string | null | undefined): void {
    this.searchTerm$.next((term ?? '').trim());
  }

  /**
   * `sympl-paginator` emits `SymplPaginationEvent` — `{ page, pageSize, total, totalPages, previous }`.
   * The page number is `detail.page`, **not** `detail.current` (`current` is the element's *input*
   * property, not part of the event payload), and the paginator has already reset itself to page 1
   * when the page size changed, so `detail.page` is authoritative for both interactions.
   *
   * Leaving the page **resets the sort direction to ascending while keeping the sort field**, and
   * drops the row selection — parity with the document list, the app's other client-sorted +
   * server-paged grid (`document-list.component.ts:552-564`: `currentIndex = -1`, `sortOrder = 1`,
   * then the field is re-applied to the incoming page). Because sorting here is a `computed` over
   * `rows()`, the reset needs no re-sort call: the new page renders ascending on the same field as
   * soon as the host swaps `rows`.
   */
  public onPaginate(event: unknown): void {
    const detail = (event as { detail?: { page?: number; pageSize?: number } })?.detail ?? {};
    const pageSize = detail.pageSize ?? this.paging()?.pageSize ?? this.pageSizeOptions()[0];
    this.resetSortDirectionForNewPage();
    this.selected = null;
    this.pageChange.emit({ page: detail.page ?? 1, pageSize });
  }

  /**
   * Re-seats the active sort at ascending on the same field. `sortChange` is emitted so a host
   * persisting sort state (the pill restore) records the direction the user will actually see —
   * a silent reset would leave the host holding `desc` for an ascending grid.
   */
  private resetSortDirectionForNewPage(): void {
    const current = this.activeSort();
    if (!current?.field || current.order === 1) {
      return;
    }
    const next: ListingSort = { field: current.field, order: 1 };
    this.activeSort.set(next);
    this.sortChange.emit(next);
  }

  public onRowActivate(row: unknown): void {
    this.selected = row;
    this.rowActivate.emit(row);
  }

  /**
   * DevExtreme `onRowDblClick` — emits `rowActivate` so double-clicking anywhere on a data row
   * opens the record, identical to clicking the primary (link-type) cell.
   *
   * The link cell already fires `rowActivate` on single-click, so if the double-click lands on
   * that cell the first click has already started the action; we suppress the redundant emission
   * by checking whether the event target is inside a `.listing-link` button.
   *
   * Opt-in via `rowDblClickActivate`; a no-op otherwise, so other hosts of this page are unaffected.
   */
  public onDblClickRow(event: { data?: unknown; rowType?: string; event?: Event }): void {
    if (!this.rowDblClickActivate() || event?.rowType !== 'data') {
      return;
    }
    const target = event?.event?.target as HTMLElement | null;
    // Ignore interactive controls: the link cell (first click already activated), row menu/action buttons, tags.
    if (target?.closest('.listing-link, .actions-column, .dx-command-edit, sympl-quick-menu, sympl-tertiary-button, sympl-tag, button, a, input')) {
      return;
    }
    this.onRowActivate(event.data);
  }

  /**
   * Resolves the `ListingColumn` behind a DevExtreme column. The grid's own column objects carry
   * only `dataField`/`caption`, so every cell and header template maps back through here rather than
   * duplicating the host's column config.
   */
  public columnFor(dataField: string | undefined): ListingColumn | null {
    return this.columns().find((c) => c.field === dataField) ?? null;
  }

  public onSelectionChanged(event: DxSelectionChangedEvent): void {
    this.selected = event?.selectedRowsData?.[0] ?? null;
  }

  /**
   * Row-level `data-testid`. DevExtreme builds its `<tr>` itself, so there is no template element to
   * put an `[attr.data-testid]` on — the hook has to be stamped on the prepared row, the same way
   * `fields-tab-v2` stamps its invalid-row class.
   */
  public onRowPrepared(event: DxRowPreparedEvent): void {
    if (event?.rowType === 'data' && event.rowElement) {
      event.rowElement.setAttribute('data-testid', `listing-row-${event.rowIndex}`);
    }
  }

  public onAction(action: ListingAction): void {
    if (action.disabled) {
      return;
    }
    this.actionInvoke.emit(action.id);
  }

  /** Last resolved items per row object, so an unchanged row hands `sympl-quick-menu` the same array reference
   * and the web component doesn't re-render on every change-detection pass. */
  private readonly menuItemsCache = new WeakMap<object, QuickMenuItem[]>();

  /** Row-menu items resolved for one row — labels, visibility and enablement are per row. Re-resolved on each call
   * (rows can be mutated in place), but the previous array is returned when nothing in it changed. */
  public menuItems(row: unknown): QuickMenuItem[] {
    const items = this.rowMenu()
      .filter((item) => !item.hidden?.(row))
      .map((item) => ({
        text: typeof item.text === 'function' ? item.text(row) : item.text,
        icon: typeof item.icon === 'function' ? item.icon(row) : item.icon,
        key: item.id,
        disabled: !!item.disabled?.(row),
      }));
    if (row === null || typeof row !== 'object') {
      return items;
    }
    const previous = this.menuItemsCache.get(row);
    if (previous && ListingPageComponent.sameMenuItems(previous, items)) {
      return previous;
    }
    this.menuItemsCache.set(row, items);
    return items;
  }

  private static sameMenuItems(a: QuickMenuItem[], b: QuickMenuItem[]): boolean {
    return (
      a.length === b.length &&
      a.every(
        (x, i) => x.key === b[i].key && x.text === b[i].text && x.icon === b[i].icon && x.disabled === b[i].disabled
      )
    );
  }

  public onRowMenuSelect(key: string | number, row: unknown): void {
    const id = String(key ?? '');
    if (!id) {
      return;
    }
    this.rowMenuInvoke.emit({ id, row });
  }

  public cellValue(row: unknown, column: ListingColumn): string {
    if (column.value) {
      return column.value(row) ?? '';
    }
    const raw = this.rawValue(row, column.field);
    return raw === null || raw === undefined ? '' : String(raw);
  }

  public rawValue(row: unknown, field: string): unknown {
    return (row as Record<string, unknown>)?.[field];
  }

  public tagSeverity(row: unknown, column: ListingColumn): ListingTagSeverity {
    return column.tagSeverity?.(this.rawValue(row, column.field), row) ?? 'info';
  }

  public rowId(row: unknown): unknown {
    return this.rawValue(row, this.rowKey());
  }

  private compare(a: unknown, b: unknown, column: ListingColumn): number {
    const first = column.value ? column.value(a) : this.rawValue(a, column.field);
    const second = column.value ? column.value(b) : this.rawValue(b, column.field);
    switch (column.dataType) {
      case 'number':
        return Utilities.compareNumbers(first as number, second as number);
      case 'date':
        return Utilities.compareDates(first as string, second as string);
      default:
        return Utilities.compareStrings((first ?? '') as string, (second ?? '') as string);
    }
  }
}
