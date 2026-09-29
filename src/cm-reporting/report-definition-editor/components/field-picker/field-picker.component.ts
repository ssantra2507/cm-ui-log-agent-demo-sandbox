import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { isRootSource } from '../../services/data-source-rules';
import { fieldKey, FieldSearchResult, isTraversable, searchFields, sourceNodeKey } from '../../services/field-tree';

/** A field chosen in the tree or the search — before any traversal. */
export interface FieldTreeSelection {
  source: ReporTrackDataSource;
  sourcePath: ReporTrackDataSource[];
  field: ReporTrackDataSourceField;
}

/** `data-testid` constants. */
export const FieldPickerTestIds = {
  picker: 'rde-field-picker',
  search: 'rde-field-picker-search',
  result: 'rde-field-picker-result',
  empty: 'rde-field-picker-empty',
} as const;

/**
 * The data-source → subtable → field tree (§6 Phase 6 core; also the criterion modal's field chooser, Phase 5).
 *
 * D-36 (user decision): composed from `sympl-tree-list-item` rows directly, NOT driven through `sympl-tree-list`'s
 * `links` array — `ISymplTree` has no `disabled`, and an already-placed field must be REALLY disabled, not greyed by
 * CSS (a greyed-but-clickable row is how a field gets placed twice). The composition mirrors `sympl-tree-list`'s own
 * render: each row is a `sympl-tree-list-item` with a `level`, followed by a `ul role="group"` of its children when
 * opened. Expand state is owned here.
 *
 * D-37 (user decision): depth is unbounded — every `ChildDataSources` level renders; nothing caps it. Only
 * whole-number Fileman files appear at the root (`FieldPicker.vb:552`); sub-files appear under their parent.
 *
 * Traversal fields (a `ForeignKeyTo` that is not a primary key) stay pickable even when placed — the navigator's rule
 * that traversal fields may be added repeatedly (§6 Phase 6) — and the host opens the traversal dialog for them.
 */
@Component({
  selector: 'cm-app-rde-field-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './field-picker.component.html',
  styleUrl: './field-picker.component.scss',
})
export class FieldPickerComponent {
  /** The loaded source trees (with `Fields` and `ChildDataSources`). */
  readonly trees = input<ReporTrackDataSource[]>([]);
  /** `Schema.Table.Field` keys already placed — rendered disabled (unless traversable). */
  readonly placedKeys = input<ReadonlySet<string>>(new Set());
  readonly selectedKey = input<string>('');

  readonly picked = output<FieldTreeSelection>();

  readonly testIds = FieldPickerTestIds;
  readonly opened = signal<ReadonlySet<string>>(new Set());
  readonly term = signal('');

  readonly roots = computed(() => (this.trees() ?? []).filter((ds) => isRootSource(ds)));
  readonly results = computed<FieldSearchResult[]>(() => searchFields(this.roots(), this.term()));

  sourceKey(ds: ReporTrackDataSource): string {
    return sourceNodeKey(ds);
  }

  key(field: ReporTrackDataSourceField): string {
    return fieldKey(field);
  }

  isOpen(ds: ReporTrackDataSource): boolean {
    return this.opened().has(sourceNodeKey(ds));
  }

  hasChildren(ds: ReporTrackDataSource): boolean {
    return !!(ds.ChildDataSources?.length || ds.Fields?.length);
  }

  isDisabled(field: ReporTrackDataSourceField): boolean {
    return this.placedKeys().has(fieldKey(field)) && !isTraversable(field);
  }

  traversable(field: ReporTrackDataSourceField): boolean {
    return isTraversable(field);
  }

  toggleSource(ds: ReporTrackDataSource, open: boolean): void {
    const next = new Set(this.opened());
    const key = sourceNodeKey(ds);
    if (open) {
      next.add(key);
    } else {
      next.delete(key);
    }
    this.opened.set(next);
  }

  /** A source row toggles itself when clicked (it is not selectable). */
  onSourceClicked(ds: ReporTrackDataSource): void {
    this.toggleSource(ds, !this.isOpen(ds));
  }

  onFieldClicked(ds: ReporTrackDataSource, path: ReporTrackDataSource[], field: ReporTrackDataSourceField): void {
    if (this.isDisabled(field)) {
      return;
    }
    this.picked.emit({ source: ds, sourcePath: path, field });
  }

  onSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.term.set(typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? ''));
  }

  onSearchCleared(): void {
    this.term.set('');
  }
}
