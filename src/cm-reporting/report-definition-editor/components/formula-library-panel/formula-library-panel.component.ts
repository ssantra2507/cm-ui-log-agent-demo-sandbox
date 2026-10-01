import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { canDeleteFormula, resultTypeLabel, sortFormulas } from '../../services/formula-rules';

/** Which formulas the library lists — legacy `GroupFormulaMode` (Details band → detail, any other band → group). */
export type FormulaLibraryKind = 'Detail' | 'Group';

/** `data-testid` constants for the Formula library panel. */
export const FormulaLibraryPanelTestIds = {
  panel: 'rde-formula-library-panel',
  close: 'rde-formula-library-close',
  add: 'rde-formula-library-add',
  addCollection: 'rde-formula-library-add-collection',
  sort: 'rde-formula-library-sort',
  row: 'rde-formula-library-row',
  toggle: 'rde-formula-library-toggle',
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
  /** Formula OIDs this definition references (cards and criteria). */
  readonly usedOids = input<ReadonlySet<number>>(new Set());

  readonly create = output<void>();
  readonly createCollection = output<void>();
  readonly edit = output<ReporTrackFormula>();
  readonly remove = output<ReporTrackFormula>();
  readonly closed = output<void>();

  readonly testIds = FormulaLibraryPanelTestIds;
  readonly ascending = signal(true);
  readonly expanded = signal<ReadonlySet<number>>(new Set());
  readonly sorted = computed(() => sortFormulas(this.formulas() ?? [], this.ascending()));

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

  isExpanded(formula: ReporTrackFormula): boolean {
    return this.expanded().has(formula.OID ?? 0);
  }

  toggleRow(formula: ReporTrackFormula): void {
    const next = new Set(this.expanded());
    const oid = formula.OID ?? 0;
    if (next.has(oid)) {
      next.delete(oid);
    } else {
      next.add(oid);
    }
    this.expanded.set(next);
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
}
