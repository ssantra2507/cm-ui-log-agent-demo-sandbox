import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import escapeStringRegexp from 'escape-string-regexp';
import { CPMSMapperGroup, CPMSMapperGroupStandardTerm } from 'projects/cm-midas-api';
import { CpmsTreeGroupVM, CpmsTreeTermVM } from '../cpms-mapping.model';
import { MappingTreeTestIds } from './mapping-tree.testids';

/**
 * Presentational two-level tree (dictionary group ▸ standard term) for CPMS Mapping. Modelled on
 * `cm-app-datavision-tree` (`src/cm-reporting/datavision-navigator/datavision-tree`) — standalone,
 * OnPush, purely presentational, all selection/expansion state owned by the parent.
 *
 * Kept local to the feature (a promotion candidate for Interface Dictionary Mapping later); do not
 * relocate to cm-core without explicit approval.
 */
@Component({
  selector: 'cpms-mapping-tree',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './mapping-tree.component.html',
  styleUrl: './mapping-tree.component.scss',
})
export class MappingTreeComponent {
  readonly testIds: Readonly<Record<string, string>> = MappingTreeTestIds;

  @Input() groups: CpmsTreeGroupVM[] = [];
  @Input() expandedKeys: Set<number> = new Set<number>();
  /** The live standard-term object currently selected (reference equality), or null. */
  @Input() selectedTerm: CPMSMapperGroupStandardTerm | null = null;
  /** Active tree filter text (D-4) — drives the substring highlight (AB#1748437, per the UX
   * prototype reference). Empty = no highlighting. */
  @Input() filterText = '';

  /** Emits the group index whose expand/collapse chevron was toggled. */
  @Output() toggleExpand = new EventEmitter<number>();
  /** Emits when a group node is selected (parent clears the right pane to its empty state). */
  @Output() groupSelected = new EventEmitter<void>();
  /** Emits the selected group + standard term (live model objects) when a term node is clicked. */
  @Output() termSelected = new EventEmitter<{ group: CPMSMapperGroup; term: CPMSMapperGroupStandardTerm }>();

  isExpanded(index: number): boolean {
    return this.expandedKeys.has(index);
  }

  isTermSelected(term: CPMSMapperGroupStandardTerm): boolean {
    return this.selectedTerm === term;
  }

  /** Wraps the first case-insensitive match of `filterText` in `name` with a `<mark>` element
   * (semantic HTML for a search match, styled via `.search-match` in this component's SCSS) so only
   * the matched substring is highlighted — not the whole name (AB#1748437). No match / no filter
   * returns `name` unchanged. */
  highlightMatch(name: string): string {
    const filter = this.filterText.trim();
    const text = name ?? '';
    if (!filter) {
      return text;
    }
    const match = text.match(new RegExp(escapeStringRegexp(filter), 'i'));
    if (!match || match.index === undefined) {
      return text;
    }
    const start = match.index;
    const end = start + match[0].length;
    return `${text.slice(0, start)}<mark class="search-match">${text.slice(start, end)}</mark>${text.slice(end)}`;
  }

  onExpandClick(event: Event, index: number): void {
    event.stopPropagation();
    this.toggleExpand.emit(index);
  }

  onGroupClick(group: CpmsTreeGroupVM): void {
    this.toggleExpand.emit(group.index);
    this.groupSelected.emit();
  }

  onTermClick(group: CpmsTreeGroupVM, term: CpmsTreeTermVM): void {
    this.termSelected.emit({ group: group.group, term: term.term });
  }
}
