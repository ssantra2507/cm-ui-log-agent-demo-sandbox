import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { canDeleteFormula, resultTypeLabel, sortFormulas } from '../../services/formula-rules';

/** Which formulas the library lists — legacy `GroupFormulaMode` (Details band → detail, any other band → group). */
export type FormulaLibraryKind = 'Detail' | 'Group';

/** `data-testid` constants for the Formula library panel. */
export const FormulaLibraryPanelTestIds = {
  panel: 'rde-formula-library-panel',
  close: 'rde-formula-library-close',
  kind: 'rde-formula-library-kind',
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
 * Rows show the name and type; expanded, the details legacy shows (`SetFormulaDetails`, `:1205-1265`): Description,
 * Result data type, the sources it uses, the formula code, and Used by. **D-32 (user decision): Used by is present but
 * left blank.** Delete follows legacy regardless: it is disabled while any report uses the formula (the server's
 * `FormulaUsedBy` or this definition, `:1257-1263`).
 *
 * `+ Collection` (legacy Column Collections, `SQLCC_*`) has no WebAPI surface yet — the host states it as a stub.
 */
@Component({
  selector: 'cm-app-rde-formula-library-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './formula-library-panel.component.html',
  styleUrl: './formula-library-panel.component.scss',
})
export class FormulaLibraryPanelComponent {
  readonly formulas = input<ReporTrackFormula[]>([]);
  readonly kind = input<FormulaLibraryKind>('Detail');
  readonly loading = input<boolean>(false);
  readonly readOnly = input<boolean>(false);
  /** Formula OIDs this definition references (cards and criteria). */
  readonly usedOids = input<ReadonlySet<number>>(new Set());
  /** `SCHEMA.TABLE` (upper-case) → the source's display name, for "Uses". */
  readonly sourceNames = input<ReadonlyMap<string, string>>(new Map());

  readonly kindChanged = output<FormulaLibraryKind>();
  readonly create = output<void>();
  readonly createCollection = output<void>();
  readonly edit = output<ReporTrackFormula>();
  readonly remove = output<ReporTrackFormula>();
  readonly closed = output<void>();

  readonly testIds = FormulaLibraryPanelTestIds;
  readonly ascending = signal(true);
  readonly expanded = signal<ReadonlySet<number>>(new Set());
  readonly sorted = computed(() => sortFormulas(this.formulas() ?? [], this.ascending()));
  readonly kindOptions = [
    { key: 'Detail', text: 'Detail' },
    { key: 'Group', text: 'Group' },
  ];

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

  onKind(event: Event): void {
    const value = (event as CustomEvent<string>).detail === 'Group' ? 'Group' : 'Detail';
    if (value !== this.kind()) {
      this.kindChanged.emit(value);
    }
  }

  typeLabel(formula: ReporTrackFormula): string {
    return resultTypeLabel(formula.ResultDataType ?? '');
  }

  uses(formula: ReporTrackFormula): string[] {
    return (formula.DataSources ?? []).map((st) => this.sourceNames().get((st ?? '').toUpperCase()) ?? st);
  }

  deletable(formula: ReporTrackFormula): boolean {
    return canDeleteFormula(formula, this.usedOids().has(formula.OID ?? 0));
  }
}
