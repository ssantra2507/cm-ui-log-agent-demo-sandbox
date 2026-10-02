import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, effect, input, output, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { isRootSource } from '../../../../services/data-source-rules';
import { fieldKey, isTraversable, sourceNodeKey } from '../../../../services/field-tree';
import { FieldTreeSelection } from '../../../field-picker/field-picker.component';

/** `data-testid` constants. */
export const SourceFieldPickerTestIds = {
  picker: 'rde-source-field-picker',
  source: 'rde-source-field-picker-source',
  search: 'rde-source-field-picker-search',
  field: 'rde-source-field-picker-field',
  empty: 'rde-source-field-picker-empty',
} as const;

/** One source row in the left pane, with the path from its root (inclusive). */
interface SourceRow {
  ds: ReporTrackDataSource;
  path: ReporTrackDataSource[];
  level: number;
}

/**
 * Two-pane field chooser for the criterion modal (prototype `CriterionModal`, `ReportDefinitionPage.tsx:1008-1076`):
 * sources and subtables on the left, the selected source's searchable fields on the right. Rows are
 * `sympl-tree-list-item`, as `field-picker` (D-36); depth is unbounded (D-37).
 */
@Component({
  selector: 'cm-app-rde-source-field-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './source-field-picker.component.html',
  styleUrl: './source-field-picker.component.scss',
})
export class SourceFieldPickerComponent {
  readonly trees = input<ReporTrackDataSource[]>([]);
  /** `Schema.Table.Field` of the chosen base field, for the selected row. */
  readonly selectedKey = input<string>('');

  readonly picked = output<FieldTreeSelection>();

  readonly testIds = SourceFieldPickerTestIds;
  readonly roots = computed(() => (this.trees() ?? []).filter((ds) => isRootSource(ds)));
  readonly opened = signal<ReadonlySet<string>>(new Set());
  readonly current = signal<SourceRow | null>(null);
  readonly term = signal('');

  readonly fields = computed<ReporTrackDataSourceField[]>(() => {
    const needle = this.term().trim().toLowerCase();
    const all = this.current()?.ds.Fields ?? [];
    return needle ? all.filter((f) => (f.DisplayName ?? '').toLowerCase().includes(needle)) : all;
  });

  constructor() {
    // Roots open and the first one selected, as the prototype (`:783`, `:802`).
    effect(() => {
      const roots = this.roots();
      if (!roots.length || this.current()) {
        return;
      }
      this.opened.set(new Set(roots.map(sourceNodeKey)));
      this.current.set({ ds: roots[0], path: [roots[0]], level: 0 });
    });
  }

  sourceKey(ds: ReporTrackDataSource): string {
    return sourceNodeKey(ds);
  }

  key(field: ReporTrackDataSourceField): string {
    return fieldKey(field);
  }

  traversable(field: ReporTrackDataSourceField): boolean {
    return isTraversable(field);
  }

  isOpen(ds: ReporTrackDataSource): boolean {
    return this.opened().has(sourceNodeKey(ds));
  }

  isCurrent(ds: ReporTrackDataSource): boolean {
    return this.current()?.ds === ds;
  }

  hasChildSources(ds: ReporTrackDataSource): boolean {
    return !!ds.ChildDataSources?.length;
  }

  toggleSource(ds: ReporTrackDataSource, open: boolean): void {
    const next = new Set(this.opened());
    if (open) {
      next.add(sourceNodeKey(ds));
    } else {
      next.delete(sourceNodeKey(ds));
    }
    this.opened.set(next);
  }

  selectSource(ds: ReporTrackDataSource, path: ReporTrackDataSource[], level: number): void {
    this.current.set({ ds, path, level });
    this.term.set('');
  }

  onFieldClicked(field: ReporTrackDataSourceField): void {
    const row = this.current();
    if (row) {
      this.picked.emit({ source: row.ds, sourcePath: row.path, field });
    }
  }

  onSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.term.set(typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? ''));
  }

  onSearchCleared(): void {
    this.term.set('');
  }
}
