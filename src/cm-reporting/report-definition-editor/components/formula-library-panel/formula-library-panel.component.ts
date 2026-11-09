import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReportingService, SqlccCollSummary } from 'src/cm-services/reporting/reporting.service';
import { canDeleteCollection } from '../../services/collection-rules';
import { canDeleteFormula, resultTypeLabel, sortFormulas } from '../../services/formula-rules';
import { schemaTableOf } from '../../services/data-source-rules';

/** Which formulas the library lists — legacy `GroupFormulaMode` (Details band → detail, any other band → group). */
export type FormulaLibraryKind = 'Detail' | 'Group';

/**
 * One row of the library. Legacy keeps formulas and column collections in a single sorted `ListBox` and tells
 * them apart by the `_COL` name suffix (`FormulaLibrary.vb:1049`, `:1059`, `:1093`, `:1575`); here the kind is
 * explicit, because the two come from different calls and resolve to different records.
 */
export interface FormulaLibraryItem {
  kind: 'formula' | 'collection';
  /** Stable across both kinds — an OID alone could collide between a formula and a collection. */
  key: string;
  name: string;
  formula?: ReporTrackFormula;
  collection?: SqlccCollSummary;
}

/** `data-testid` constants for the Formula library panel. */
export const FormulaLibraryPanelTestIds = {
  panel: 'rde-formula-library-panel',
  close: 'rde-formula-library-close',
  add: 'rde-formula-library-add',
  addCollection: 'rde-formula-library-add-collection',
  sort: 'rde-formula-library-sort',
  row: 'rde-formula-library-row',
  toggle: 'rde-formula-library-toggle',
  use: 'rde-formula-library-use',
  useCollection: 'rde-formula-library-use-collection',
  edit: 'rde-formula-library-edit',
  remove: 'rde-formula-library-remove',
  details: 'rde-formula-library-details',
  usedBy: 'rde-formula-library-used-by',
  empty: 'rde-formula-library-empty',
  loading: 'rde-formula-library-loading',
} as const;

/**
 * Formula library right-rail panel (§6 Phase 10) — legacy `SQLReporting/FormulaLibrary.vb`. Presentational: the host
 * loads the formulas (`ReporTrackAvailableFormulasGet` for the report's sources), opens the builder, deletes, and
 * owns the one-panel rail gate (common-layout-pattern §3b, CF-033).
 *
 * Rows show the name and type; expanded, the details are the DESIGN's four — Description, Result type, Expression,
 * Used by. Legacy's `SetFormulaDetails` (`:1205-1265`) renders a fifth, "Uses:" (the formula's data sources); the
 * design drops it, so it is not rendered. Used by is populated from the server's `FormulaUsedBy` (supersedes D-32,
 * which left it blank). Delete follows legacy: disabled while any report uses the formula (`FormulaUsedBy` or this
 * definition, `:1257-1263`).
 *
 * `+ Collection` (legacy Column Collections, `SQLCC_*`) has no WebAPI surface yet — the host states it as a stub.
 */
@Component({
  selector: 'cm-app-rde-formula-library-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './formula-library-panel.component.html',
  styleUrl: './formula-library-panel.component.scss',
})
export class FormulaLibraryPanelComponent {
  readonly formulas = input<ReporTrackFormula[]>([]);
  readonly loading = input<boolean>(false);
  readonly readOnly = input<boolean>(false);
  /** Column collections for the same sources — legacy lists them in the SAME list as the formulas. */
  readonly collections = input<SqlccCollSummary[]>([]);
  /** The document/report's loaded data sources — used to resolve a formula's `DataSources` schema.table
   *  keys (`FormulaLibrary.vb:SetFormulaDetails` "Uses:" block) to human-readable display names. */
  readonly sources = input<ReporTrackDataSource[]>([]);
  /** Formula OIDs this definition references (cards and criteria). */
  readonly usedOids = input<ReadonlySet<number>>(new Set());
  /** Collection names (upper-cased) already placed in this definition — same "used here" gate as `usedOids`. */
  readonly usedCollectionNames = input<ReadonlySet<string>>(new Set());

  readonly create = output<void>();
  readonly createCollection = output<void>();
  /** Legacy `lstFormula_DoubleClick` → `UseFormula()` → `UseFormulaLibraryData` (`FormulaLibrary.vb:1571-1634`,
   *  `:1267-1295`): picking a formula places it on the canvas's active band, the same way "+ Add field"'s own
   *  formula picker does. Collections have no such path here — legacy's `UseFormulaLibraryData` overload for a
   *  collection goes through the Fields tree, not this list, so there is nothing to wire for `collection` rows. */
  readonly addFormula = output<ReporTrackFormula>();
  readonly edit = output<ReporTrackFormula>();
  /** The same action for a collection row — legacy's `UseFormulaLibraryData` overload for a
   *  `SQLCC_CollSummary` (`ReporTrack.vb:4387-4389`, `:4445-4467`) places it as a `_COL` data field, the
   *  same item a Fields-tree pick of that collection produces. The host resolves the matching field by
   *  name in the report's already-loaded source tree — the library only lists collections scoped to the
   *  report's current sources, so that field is always present. */
  readonly addCollection = output<SqlccCollSummary>();
  readonly remove = output<ReporTrackFormula>();
  readonly closed = output<void>();

  readonly editCollection = output<SqlccCollSummary>();
  readonly removeCollection = output<SqlccCollSummary>();

  readonly testIds = FormulaLibraryPanelTestIds;
  readonly ascending = signal(true);
  /**
   * Accordion, not multi-expand: at most one row is open at a time, so opening a row closes whichever one
   * was open before it. `null` when none is open. Holds a `FormulaLibraryItem.key`, so a formula and a
   * collection sharing an OID cannot collide.
   */
  readonly expanded = signal<string | null>(null);
  readonly sorted = computed(() => sortFormulas(this.formulas() ?? [], this.ascending()));
  /** schema.table → display name, derived from the host's loaded data sources.
   *  Resolves a formula's `DataSources` keys to the names shown in the "Uses" row
   *  (`FormulaLibrary.vb:SetFormulaDetails` `:1215-1218`, `DisplayNameFromSchemaTable`). */
  readonly sourceNameMap = computed<ReadonlyMap<string, string>>(() => {
    const map = new Map<string, string>();
    for (const ds of this.sources()) {
      const key = schemaTableOf(ds);
      if (key) map.set(key, ds.DisplayName || key);
    }
    return map;
  });

  /**
   * The ONE list legacy shows: formulas and collections merged, then sorted together
   * (`FormulaLibrary.vb:593-635 BuildListBox` with `lstFormula.Sorted = True`, so they interleave
   * alphabetically rather than sitting in two blocks).
   */
  readonly items = computed<FormulaLibraryItem[]>(() => {
    const formulas: FormulaLibraryItem[] = (this.formulas() ?? []).map((formula) => ({
      kind: 'formula' as const,
      key: `f-${formula.OID ?? 0}`,
      name: formula.DisplayName ?? '',
      formula,
    }));
    const collections: FormulaLibraryItem[] = (this.collections() ?? []).map((collection) => ({
      kind: 'collection' as const,
      key: `c-${collection.CollectionOID ?? 0}`,
      name: collection.CollectionName ?? '',
      collection,
    }));
    const direction = this.ascending() ? 1 : -1;
    return [...formulas, ...collections].sort(
      (left, right) => direction * left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
    );
  });

  /** Sort control's visible label and hover text — derived once so the two never disagree. */
  readonly sortLabel = computed(() => (this.ascending() ? 'A→Z' : 'Z→A'));
  /** States the current order AND what a click does; the icon alone said neither. */
  readonly sortTooltip = computed(() => (this.ascending() ? 'Sorted A→Z (click for Z→A)' : 'Sorted Z→A (click for A→Z)'));
  /**
   * Same sentence spelled out for assistive tech — a screen reader announces `→` as "right arrow" (or
   * skips it), so the visible arrows would read as gibberish.
   */
  readonly sortAriaLabel = computed(() =>
    this.ascending() ? 'Sorted A to Z, click to sort Z to A' : 'Sorted Z to A, click to sort A to Z',
  );


  toggleSort(): void {
    this.ascending.update((value) => !value);
  }

  isExpanded(item: FormulaLibraryItem): boolean {
    return this.expanded() === item.key;
  }

  /** Opening a row closes whichever one was already open; opening the same row again closes it. */
  toggleRow(item: FormulaLibraryItem): void {
    this.expanded.set(this.expanded() === item.key ? null : item.key);
  }

  /**
   * Parent / Child table for a collection row. Both arrive `^`-delimited (`TABLE^DISPLAYNAME`). Legacy's
   * display helper `CCTableGet` (`FormulaLibrary.vb:1156-1175`) prefers the DISPLAY name and falls back to the
   * raw table — which is why the design can show "Risk Management" for a parent and the qualified
   * `CSQL_RiskManagement.ReferralReason` for a child that has no display name.
   */
  parentTable(collection: SqlccCollSummary): string {
    return ReportingService.splitSourceData(collection?.ParentSourceData, true) || '—';
  }

  childTable(collection: SqlccCollSummary): string {
    return ReportingService.splitSourceData(collection?.ChildSourceData, true) || '—';
  }

  /**
   * The collection's columns and fields. The server sends one flat string; legacy renders it through
   * `CCFieldsGet` (`FormulaLibrary.vb:1176-1204`). A link column arrives as `Name...` followed by its
   * indirect field, so the parts are joined with commas rather than shown as one run-on string.
   */
  collectionFields(collection: SqlccCollSummary): string {
    const parts = (collection?.ColumnsAndFields ?? '')
      .split(/[~\s]+/)
      .map((part) => part.trim())
      .filter((part) => !!part);
    return parts.length ? parts.join(', ') : '—';
  }

  /** Reports using a collection — `CollectionUsedBy`, the same comma-separated shape as `FormulaUsedBy`. */
  collectionUsedBy(collection: SqlccCollSummary): string[] {
    return (collection?.CollectionUsedBy ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter((name) => !!name);
  }

  typeLabel(formula: ReporTrackFormula): string {
    return resultTypeLabel(formula.ResultDataType ?? '');
  }

  /**
   * Formula vs. Column Collection — the axis the design's row tag shows (prototype: `ABSTRACT_COL` → `Collection`,
   * everything else → `Formula`).
   *
   * The `_COL` suffix is legacy's OWN discriminator, not an inference: `FormulaLibrary.vb:1455-1456` appends `_COL`
   * on save when it is absent, and every type decision in that form reads it back with `.EndsWith("_COL")`
   * (`:1049`, `:1059`, `:1093`, `:1575`) to resolve a row to a formula or a collection. The convention is repo-wide
   * in legacy (`ReporTrack.vb:2947, 3563, 4246, 4304, …`). Upper-cased because `ReporTrack.vb` compares with
   * `.ToUpper.EndsWith("_COL")`.
   *
   * Note the list holds formulas ONLY today: `ReporTrackAvailableFormulasGet` returns no collections, and the
   * server's `SQLCCCollectionsGet` has no WebAPI endpoint. So every row reads `Formula` for now, and the tag starts
   * distinguishing the moment that second fetch lands — legacy merges both into one list
   * (`FormulaLibrary.vb:593-635 BuildListBox`).
   */
  isCollection(formula: ReporTrackFormula): boolean {
    return (formula?.DisplayName ?? '').toUpperCase().endsWith('_COL');
  }

  /**
   * Data sources the formula accesses — `FormulaLibrary.vb:SetFormulaDetails` "Uses:" block
   * (`:1215-1218`). Each element of `DataSources` is a `SCHEMA.TABLE` key resolved to a display name
   * via `sourceNameMap`; falls back to the raw key when the source isn't in the loaded list.
   */
  uses(formula: ReporTrackFormula): string[] {
    const nameMap = this.sourceNameMap();
    return (formula?.DataSources ?? [])
      .map((key) => nameMap.get(key) ?? key)
      .filter((name) => !!name);
  }

  /**
   * The reports using this formula. `FormulaUsedBy` is the server's comma-separated list
   * (`GetReportsForFormulas^mmReporTrackFormula`); legacy splits it on `,` the same way
   * (`FormulaLibrary.vb:762`).
   */
  usedBy(formula: ReporTrackFormula): string[] {
    return (formula?.FormulaUsedBy ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter((name) => !!name);
  }

  deletable(formula: ReporTrackFormula): boolean {
    return canDeleteFormula(formula, this.usedOids().has(formula.OID ?? 0));
  }

  deletableCollection(collection: SqlccCollSummary): boolean {
    const name = (collection?.CollectionName ?? '').toUpperCase();
    return canDeleteCollection(collection, this.usedCollectionNames().has(name));
  }
}
