import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DictTerm } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TermListTestIds } from './term-list.testids';

/**
 * Presentational right-pane list of the selected group's whole facility dictionary, with a per-row
 * link state. Clicking a row toggles the mapping; the parent owns the mutation on the loaded graph.
 *
 * Uses `p-table` (reached via CmCoreModule, the feature-module convention). The Description cell
 * always clamps to up to two lines (same in rest and hover state, so hovering never changes row
 * height) instead of showing a floating tooltip. The Description is bracket-stripped to its
 * synonym when the dictionary composes `Code Description {Synonym}` (CF-028).
 */
@Component({
  selector: 'cpms-term-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './term-list.component.html',
  styleUrl: './term-list.component.scss',
})
export class TermListComponent {
  readonly testIds: Readonly<Record<string, string>> = TermListTestIds;

  @Input() terms: DictTerm[] = [];
  /** OIDs of the terms currently mapped to the selected standard term. */
  @Input() linkedOIDs: Set<number> = new Set<number>();
  @Input() isInquiry = false;

  /** Emits the row (facility DictTerm) whose link state should toggle. */
  @Output() rowToggled = new EventEmitter<DictTerm>();

   /**
   * Display order: linked rows first, unlinked rows after in their existing dictionary order
   * (D-19). Re-sorts on every input change — including a toggle, since the parent's mutation
   * bumps `linkedOIDs` — so the reorder is immediate and never gated on Save. Display-only: it
   * never touches `MappedTerms` order, which is what actually persists.
   */
  get sortedTerms(): DictTerm[] {
    return [...this.terms].sort((a, b) => Number(this.isLinked(b)) - Number(this.isLinked(a)));
  }

  isLinked(row: DictTerm): boolean {
    // Coerce to Number so a string-vs-number OID mismatch between the mapping graph (parent's
    // linkedOIDs) and the facility dictionary rows doesn't defeat the strict Set.has lookup.
    return this.linkedOIDs.has(Number(row.OID));
  }

  /** CF-028: strip a composed `... {Synonym}` name down to the synonym for display. */
  displayName(row: DictTerm): string {
    const name = row?.Name ?? '';
    const match = /\{([^}]+)\}/.exec(name);
    return match ? match[1] : name;
  }

  onRowClick(row: DictTerm): void {
    // CF-014 (third mechanism): the row click is a template handler, not a form control, so
    // theForm.disable() does not reach it — gate on inquiry mode explicitly.
    if (this.isInquiry) {
      return;
    }
    this.rowToggled.emit(row);
  }

  /**
   * The "Linked" toggle button lives inside a clickable row, so stop the event from bubbling to
   * `onRowClick` — otherwise both handlers fire and the toggle cancels itself out.
   */
  onToggleClick(event: MouseEvent, row: DictTerm): void {
    event.stopPropagation();
    if (this.isInquiry) {
      return;
    }
    this.rowToggled.emit(row);
  }
}
