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
import { NgxSpinnerModule } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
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

interface QuickMenuItem {
  text: string;
  icon?: string;
  key: string;
  disabled: boolean;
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
  imports: [CommonModule, TableModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './listing-page.component.html',
  styleUrl: './listing-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListingPageComponent {
  private readonly destroyRef = inject(DestroyRef);

  // ---- inputs ----
  public title = input.required<string>();
  public subtitle = input<string>();

  public columns = input.required<ListingColumn[]>();
  public rows = input.required<readonly unknown[]>();
  public rowKey = input<string>('OID');

  public search = input<ListingSearch | null>(null);
  public actions = input<ListingAction[]>([]);
  public rowMenu = input<ListingRowMenuItem[]>([]);
  public rowActionMode = input<'menu' | 'button' | 'none'>('menu');

  public paging = input<ListingPaging | null>(null);
  public loading = input<boolean>(false);
  public emptyMessage = input<string>('No items to display');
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

  /** Bound to the p-table's single-row selection so the global `.p-highlight` rule applies. */
  public selected: unknown = null;

  private readonly searchTerm$ = new Subject<string>();
  private readonly debounceMs = computed(() => this.search()?.debounceMs ?? 300);

  /** Grid-scoped spinner name — unique per instance so two listings can coexist. */
  public readonly spinnerName = `listing-page-${ListingPageComponent.instanceCounter++}`;
  private static instanceCounter = 0;

  public readonly titleActions = computed(() => this.actions().filter((a) => a.slot === 'title'));
  public readonly toolbarActions = computed(() => this.actions().filter((a) => (a.slot ?? 'toolbar') === 'toolbar'));

  /** Column that activates a row — the first `type: 'link'` column (spec-01 §5). */
  public readonly primaryField = computed(() => this.columns().find((c) => c.type === 'link')?.field ?? null);

  public readonly pageSizeOptions = computed(() => this.paging()?.pageSizeOptions ?? [10, 25, 50, 100]);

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

    this.searchTerm$
      .pipe(debounceTime(this.debounceMs()), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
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

  public onPaginate(event: unknown): void {
    const detail = (event as { detail?: { current?: number; pageSize?: number } })?.detail ?? {};
    const paging = this.paging();
    const pageSize = detail.pageSize ?? paging?.pageSize ?? this.pageSizeOptions()[0];
    const pageSizeChanged = !!paging && pageSize !== paging.pageSize;
    this.pageChange.emit({ page: pageSizeChanged ? 1 : (detail.current ?? 1), pageSize });
  }

  public onRowActivate(row: unknown): void {
    this.selected = row;
    this.rowActivate.emit(row);
  }

  public onAction(action: ListingAction): void {
    if (action.disabled) {
      return;
    }
    this.actionInvoke.emit(action.id);
  }

  /** Row-menu items resolved for one row — labels, visibility and enablement are per row. */
  public menuItems(row: unknown): QuickMenuItem[] {
    return this.rowMenu()
      .filter((item) => !item.hidden?.(row))
      .map((item) => ({
        text: typeof item.text === 'function' ? item.text(row) : item.text,
        icon: item.icon,
        key: item.id,
        disabled: !!item.disabled?.(row),
      }));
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
