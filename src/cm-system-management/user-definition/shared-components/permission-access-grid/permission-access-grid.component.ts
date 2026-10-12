import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { TableModule } from 'primeng/table';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

/** One permission column — Entry / Inquiry / Reporting. */
export interface PermissionAccessColumn {
  /**
   * Stable key used in {@link PermissionAccessSelection}. It is NOT the server field name: the caller
   * maps key -> `EntryFacilities` / `InquiryPayers` / … so this component stays dictionary-agnostic.
   */
  key: string;
  label: string;
  /**
   * Whether this column has a legacy "All" flag to persist. Every Facilities and Payers column does
   * (`AllEntryFacilities`, `AllInquiryPayers`, …), so this defaults on — but it is explicit so a future
   * column without one cannot get a header checkbox that saves nowhere.
   */
  hasAllFlag?: boolean;
}

/** Per-column selected OIDs, keyed by {@link PermissionAccessColumn.key}. */
export type PermissionAccessSelection = Record<string, number[]>;

/** Per-column "All" flag, keyed by {@link PermissionAccessColumn.key}. */
export type PermissionAccessAllFlags = Record<string, boolean>;

/**
 * Normalises Alloy's heterogeneous `(symplvalue)` payload to a string.
 *
 * Declared as an arrow const, not a `function`, because the repo's ESLint config enables
 * `prefer-arrow/prefer-arrow-functions` — an exported named function declaration fails lint.
 */
export const readScalarDetail = (event: Event | CustomEvent): string => {
  const detail = (event as CustomEvent)?.detail as unknown;
  if (typeof detail === 'string') {
    return detail;
  }
  if (detail && typeof detail === 'object' && 'value' in detail) {
    return `${(detail as { value: unknown }).value ?? ''}`;
  }
  return `${(event?.target as HTMLInputElement)?.value ?? ''}`;
};

/** Normalises Alloy's heterogeneous `(symplvalue)` payload to a boolean. */
export const readCheckedDetail = (event: Event | CustomEvent): boolean => {
  const detail = (event as CustomEvent)?.detail as unknown;
  if (typeof detail === 'boolean') {
    return detail;
  }
  if (detail && typeof detail === 'object' && 'value' in detail) {
    return (detail as { value: unknown }).value === true;
  }
  return (event?.target as HTMLInputElement)?.checked === true;
};

/**
 * One row per available item, with **N independent permission checkboxes** per row and an "All" toggle
 * per column.
 *
 * Internal to `cm-core/system-security` — consumers use {@link FacilityAccessGridComponent} (Entry /
 * Inquiry / Reporting) or {@link PayerAccessGridComponent} (Entry / Inquiry), which are the two shapes
 * legacy actually has. Kept as one implementation because the only difference between those two is the
 * column list, and two copies of the All-toggle interaction would drift.
 *
 * ### The legacy shape this replaces
 * Legacy has a **separate add-a-row grid per permission** — `grdEntryFacility`, `grdInquiryFacility`,
 * `grdReportingFacility`, all three bound to `Dictionary.Facility_501` (UserDefinition.resx
 * `ColumnProperties`). The target pivots them into one grid with three columns, which is the same
 * information in one place. What persists is unchanged: each column's checked OIDs become that column's
 * own child collection, and each column's header flag becomes its own `All*` boolean.
 *
 * Virtual scrolling is on for the same reason as {@link AccessGridComponent} — a site's facility and
 * payer lists are unbounded (CF-036).
 */
@Component({
  selector: 'cm-permission-access-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './permission-access-grid.component.html',
  styleUrls: ['./permission-access-grid.component.scss'],
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PermissionAccessGridComponent {
  @Input() label = '';
  @Input() itemLabel = '';
  @Input() searchPlaceholder = 'Search';
  @Input() columns: PermissionAccessColumn[] = [];
  @Input() disabled = false;
  @Input() testId = '';
  /**
   * Whether to use virtual scroll. Defaults to true for backward compatibility.
   * Set to false for grids with small datasets (< 50 items) that need to flex-fill available space.
   */
  @Input() useVirtualScroll = true;

  @Input() set items(value: UserDefinitionLookupItem[]) {
    this.allItems.set(value ?? []);
  }

  @Input() set selection(value: PermissionAccessSelection) {
    const next: Record<string, Set<number>> = {};
    for (const [key, oids] of Object.entries(value ?? {})) {
      next[key] = new Set(oids ?? []);
    }
    this.selectionSets.set(next);
  }

  @Input() set allFlags(value: PermissionAccessAllFlags) {
    this.flags.set({ ...(value ?? {}) });
  }

  /**
   * Emits the whole selection and the whole flag map together on every change. One output rather than
   * per-column outputs because the two halves are a single piece of state — unchecking a row clears its
   * column's flag, and a consumer that received those as two events could persist an inconsistent pair.
   */
  @Output() accessChange = new EventEmitter<{
    selection: PermissionAccessSelection;
    allFlags: PermissionAccessAllFlags;
  }>();

  protected readonly allItems = signal<UserDefinitionLookupItem[]>([]);
  protected readonly selectionSets = signal<Record<string, Set<number>>>({});
  protected readonly flags = signal<PermissionAccessAllFlags>({});
  protected readonly search = signal('');

  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const items = this.allItems();
    if (!term) {
      return items;
    }
    return items.filter(
      (item) => (item.Name ?? '').toLowerCase().includes(term) || (item.Code ?? '').toLowerCase().includes(term)
    );
  });

  /**
   * The flag is the source of truth when set: a duplicated/restored record can carry `AllEntryFacilities
   * = true` with an empty OID list (legacy never persists per-row OIDs once the flag covers the column —
   * same reason {@link AccessGridComponent.headerChecked} exists), so a row check that only consulted
   * {@link selectionSets} would show the header "All" ticked above every row unticked.
   */
  protected isChecked(columnKey: string, oid: number): boolean {
    if (this.isAllChecked(columnKey)) {
      return true;
    }
    return this.selectionSets()[columnKey]?.has(oid) === true;
  }

  protected isAllChecked(columnKey: string): boolean {
    return this.flags()[columnKey] === true;
  }

  protected onSearch(event: Event | CustomEvent): void {
    this.search.set(readScalarDetail(event));
  }

  protected toggleRow(columnKey: string, oid: number, event: Event | CustomEvent): void {
    if (this.disabled) {
      return;
    }
    const checked = readCheckedDetail(event);
    const sets = { ...this.selectionSets() };
    const flags = { ...this.flags() };
    // The flag can be covering the column with no OIDs behind it (see isChecked) — materialize the real
    // set from every current item before mutating, or the rows left out of this edit would lose their
    // "checked" look the instant the flag below drops to false.
    const set = this.isAllChecked(columnKey) ? new Set(this.allItems().map((item) => item.OID)) : new Set(sets[columnKey] ?? []);

    if (checked) {
      set.add(oid);
    } else {
      set.delete(oid);
      // Same rule as the single-column grid: any row unchecked means this column is no longer "all".
      flags[columnKey] = false;
    }

    sets[columnKey] = set;
    this.selectionSets.set(sets);
    this.flags.set(flags);
    this.emit();
  }

  protected toggleAll(columnKey: string, event: Event | CustomEvent): void {
    if (this.disabled) {
      return;
    }
    const checked = readCheckedDetail(event);
    const sets = { ...this.selectionSets() };
    sets[columnKey] = checked ? new Set(this.allItems().map((item) => item.OID)) : new Set<number>();
    this.selectionSets.set(sets);
    this.flags.set({ ...this.flags(), [columnKey]: checked });
    this.emit();
  }

  private emit(): void {
    const selection: PermissionAccessSelection = {};
    for (const [key, set] of Object.entries(this.selectionSets())) {
      selection[key] = Array.from(set);
    }
    this.accessChange.emit({ selection, allFlags: { ...this.flags() } });
  }
}
