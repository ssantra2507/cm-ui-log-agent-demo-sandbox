import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { Utilities } from 'src/cm-core/classes/utilities';
import { isRootSource } from '../../../../services/data-source-rules';
import {
  fieldKey,
  FieldSearchResult,
  isTraversable,
  pickDisplayName,
  searchFields,
  sortAttributes,
  sortSources,
  sourceNodeKey,
} from '../../../../services/field-tree';
import { SpecialFieldOption } from '../../../../services/report-canvas-data';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** What the navigator hands back to the canvas — one per click; the drawer stays open. */
export type AddFieldChoice =
  | {
      kind: 'field';
      sourceData: string[];
      displayName: string;
      lastField: ReporTrackDataSourceField;
      hasMethod: boolean;
      sourcePath: ReporTrackDataSource[];
    }
  | { kind: 'formula'; formula: ReporTrackFormula }
  | { kind: 'text' }
  | { kind: 'special'; option: SpecialFieldOption };

/** The left-pane node whose contents fill the right pane. */
type NavSelection =
  | { kind: 'source'; key: string; source: ReporTrackDataSource; path: ReporTrackDataSource[] }
  | { kind: 'formulas' }
  | { kind: 'regular' };

/** `data-testid` constants. */
export const FieldNavigatorTestIds = {
  drawer: 'rde-field-navigator',
  close: 'rde-field-navigator-close',
  source: 'rde-field-navigator-source',
  formulas: 'rde-field-navigator-formulas',
  regular: 'rde-field-navigator-regular',
  search: 'rde-field-navigator-search',
  field: 'rde-field-navigator-field',
  result: 'rde-field-navigator-result',
  formula: 'rde-field-navigator-formula',
  text: 'rde-field-navigator-text',
  special: 'rde-field-navigator-special',
  empty: 'rde-field-navigator-empty',
} as const;

/**
 * "+ Add field" as an in-canvas drawer (prototype `ReportCanvas.tsx` DetailsFieldNavigator) — replaces the former
 * add-field dialog. Left pane: the source tree (roots open by default, subtables collapsed), then Formulas, then — free-form
 * bands only — Text & special fields. Right pane: "Search all fields…" across every source, or the selected node's
 * contents. A click adds and the drawer stays open, so several fields can be placed in a row.
 *
 * Behaviour carried unchanged from the dialog (§6 Phases 6/7): fields already in THIS band are really disabled (D-36),
 * traversal fields stay pickable and go through the traversal dialog, Details takes detail formulas and the other bands
 * group formulas (`ReporTrack.vb:8727-8731`), and Text / special fields exist on free-form bands only
 * (`ReporTrack.vb:5963-5967`, §0a R-12).
 */
@Component({
  selector: 'cm-app-rde-field-navigator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './field-navigator.component.html',
  styleUrl: './field-navigator.component.scss',
})
export class FieldNavigatorComponent {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly trees = input<ReporTrackDataSource[]>([]);
  /** `Schema.Table.Field` keys already placed in the active band. */
  readonly placedKeys = input<ReadonlySet<string>>(new Set());
  readonly formulas = input<ReporTrackFormula[]>([]);
  readonly formulasLoading = input<boolean>(false);
  readonly allowText = input<boolean>(false);
  readonly specialFields = input<SpecialFieldOption[]>([]);

  readonly chosen = output<AddFieldChoice>();
  readonly closed = output<void>();

  readonly testIds = FieldNavigatorTestIds;
  readonly selection = signal<NavSelection | null>(null);
  readonly term = signal('');
  /** Nodes whose open state was toggled away from the default (roots open, subtables closed). */
  private readonly toggled = signal<ReadonlySet<string>>(new Set());

  readonly roots = computed(() => (this.trees() ?? []).filter((ds) => isRootSource(ds)));
  /** Legacy's tree and field list are both `Sorted = True` (`FieldPicker.vb:137`, `:176`). */
  readonly sortedRoots = computed(() => sortSources(this.roots()));
  readonly sortSources = sortSources;
  sortedFields(ds: ReporTrackDataSource): ReporTrackDataSourceField[] {
    return sortAttributes(ds.Fields ?? []);
  }
  readonly searching = computed(() => !!this.term().trim());
  readonly results = computed<FieldSearchResult[]>(() => searchFields(this.roots(), this.term()));
  readonly showRegular = computed(() => this.allowText() || !!this.specialFields()?.length);
  /** The picker disables by single-hop key; a placed multi-hop field keys on its first hop only when it is one hop. */
  private readonly placedSingleHop = computed(
    () => new Set([...(this.placedKeys() ?? [])].filter((key) => !key.includes('|')))
  );

  readonly selectedKey = computed(() => {
    const sel = this.selection();
    return sel?.kind === 'source' ? sel.key : (sel?.kind ?? '');
  });

  sourceKey(ds: ReporTrackDataSource): string {
    return sourceNodeKey(ds);
  }

  key(field: ReporTrackDataSourceField): string {
    return fieldKey(field);
  }

  isOpen(ds: ReporTrackDataSource, level: number): boolean {
    const flipped = this.toggled().has(sourceNodeKey(ds));
    return level === 0 ? !flipped : flipped;
  }

  hasSubtables(ds: ReporTrackDataSource): boolean {
    return !!ds.ChildDataSources?.length;
  }

  isDisabled(field: ReporTrackDataSourceField): boolean {
    return this.placedSingleHop().has(fieldKey(field)) && !isTraversable(field);
  }

  traversable(field: ReporTrackDataSourceField): boolean {
    return isTraversable(field);
  }

  setOpen(ds: ReporTrackDataSource, level: number, open: boolean): void {
    if (this.isOpen(ds, level) === open) {
      return;
    }
    const next = new Set(this.toggled());
    const key = sourceNodeKey(ds);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.toggled.set(next);
  }

  selectSource(ds: ReporTrackDataSource, path: ReporTrackDataSource[]): void {
    this.selection.set({ kind: 'source', key: sourceNodeKey(ds), source: ds, path: path.concat([ds]) });
    this.term.set('');
  }

  selectFormulas(): void {
    this.selection.set({ kind: 'formulas' });
    this.term.set('');
  }

  selectRegular(): void {
    this.selection.set({ kind: 'regular' });
    this.term.set('');
  }

  onSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.term.set(typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? ''));
  }

  onSearchCleared(): void {
    this.term.set('');
  }

  pickField(source: ReporTrackDataSource, sourcePath: ReporTrackDataSource[], field: ReporTrackDataSourceField): void {
    if (this.isDisabled(field)) {
      return;
    }
    if (!isTraversable(field)) {
      this.emitField(source, sourcePath, [field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: source.DisplayName ?? '', baseField: field },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => this.emitField(source, sourcePath, [field, ...chain]));
  }

  private emitField(
    source: ReporTrackDataSource,
    sourcePath: ReporTrackDataSource[],
    fields: ReporTrackDataSourceField[]
  ): void {
    this.chosen.emit({
      kind: 'field',
      sourceData: fields.map(fieldKey),
      displayName: pickDisplayName({ source, sourcePath, fields }),
      lastField: fields[fields.length - 1],
      hasMethod: fields.some((f) => !!f.HasMethod),
      sourcePath,
    });
  }

  addFormula(formula: ReporTrackFormula): void {
    this.chosen.emit({ kind: 'formula', formula });
  }

  addText(): void {
    this.chosen.emit({ kind: 'text' });
  }

  addSpecial(option: SpecialFieldOption): void {
    this.chosen.emit({ kind: 'special', option });
  }
}
