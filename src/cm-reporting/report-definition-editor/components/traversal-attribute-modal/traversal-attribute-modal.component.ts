import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import {
  fieldKey,
  isTraversable,
  MAX_TRAVERSAL_LEVELS,
  sortAttributes,
  THIRD_LEVEL_TRAVERSAL_WARNING,
} from '../../services/field-tree';

/** `data-testid` constants. */
export const TraversalAttributeModalTestIds = {
  dialog: 'rde-traversal-dialog',
  close: 'rde-traversal-close',
  back: 'rde-traversal-back',
  search: 'rde-traversal-search',
  attribute: 'rde-traversal-attribute',
  descend: 'rde-traversal-descend',
  warning: 'rde-traversal-warning',
  error: 'rde-traversal-error',
  cancel: 'rde-traversal-cancel',
} as const;

/**
 * "Select field attribute" — legacy `SQLReporting/FieldSelectionDialog.vb` for a pointer field (`ForeignKeyTo` set, not
 * a primary key — `FieldPicker.vb:655-667`).
 *
 * Each level calls `ReporTrackIndirectFieldDictCreate(ForeignKeyTo, level)` (`FieldSelectionDialog.vb:453`; the
 * "field number" argument is the level index 0-2), which returns the pointed-at table with its fields. At most three
 * levels ("Select From:" / "Field:" / "Field 2:"); the default is the table's `DefaultField` (`PopulateDefaultField`,
 * `:497-514`). Picking a traversable field at the third level shows legacy's warning (`:559-563`) and still confirms.
 *
 * Emits the chain AFTER the base field (the host prepends it): one field per level. Cancel emits nothing.
 */
@Component({
  selector: 'cm-app-rde-traversal-attribute-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './traversal-attribute-modal.component.html',
  styleUrl: './traversal-attribute-modal.component.scss',
})
export class TraversalAttributeModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = TraversalAttributeModalTestIds;

  // ---- initialState
  /** "Ordered By" when it picks a field option's order field (`FieldSelectionDialog.vb`, `mbOrderBy`, `:408`). */
  title = 'Select field attribute';
  sourceName = '';
  baseField: ReporTrackDataSourceField = null;
  /** Levels already chosen outside this dialog (criterion modal's inline Attribute = 1); keeps the total at three. */
  startLevel = 0;

  readonly confirmed = new EventEmitter<ReporTrackDataSourceField[]>();

  /** One entry per level: the pointed-at source and the field chosen from it (when descending). */
  readonly levels = signal<{ source: ReporTrackDataSource; via: ReporTrackDataSourceField }[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly warning = signal('');
  readonly term = signal('');

  readonly current = computed(() => this.levels()[this.levels().length - 1]?.source ?? null);
  readonly breadcrumb = computed(() =>
    [this.baseField?.DisplayName ?? '', ...this.levels().slice(0, -1).map((level) => level.via?.DisplayName ?? '')]
      .filter((name) => !!name)
      .join(' › ')
  );
  readonly attributes = computed<ReporTrackDataSourceField[]>(() => {
    const needle = this.term().trim().toLowerCase();
    const fields = sortAttributes(this.current()?.Fields ?? []);
    return needle ? fields.filter((f) => (f.DisplayName ?? '').toLowerCase().includes(needle)) : fields;
  });

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.load(this.baseField?.ForeignKeyTo ?? '', this.startLevel, this.baseField);
  }

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  key(field: ReporTrackDataSourceField): string {
    return fieldKey(field);
  }

  /** A field may be descended into while another level remains. */
  canDescend(field: ReporTrackDataSourceField): boolean {
    return isTraversable(field) && this.startLevel + this.levels().length < MAX_TRAVERSAL_LEVELS;
  }

  private load(foreignKeyTo: string, level: number, via: ReporTrackDataSourceField): void {
    if (!foreignKeyTo) {
      this.errorMessage.set('This field does not point at another table.');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set('');
    this.reportingService
      .getTraversalSource(foreignKeyTo, level)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (source) => {
          this.loading.set(false);
          if (!source?.Fields?.length) {
            // Legacy `ServerCall.vb:91`.
            this.errorMessage.set(`Unable to locate the data source (${foreignKeyTo}) referenced by the currently selected field.`);
            return;
          }
          this.term.set('');
          this.levels.update((levels) => [...levels, { source, via }]);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set(`Unable to locate the data source (${foreignKeyTo}) referenced by the currently selected field.`);
        },
      });
  }

  descend(field: ReporTrackDataSourceField): void {
    if (!this.canDescend(field) || this.loading()) {
      return;
    }
    this.warning.set('');
    this.load(field.ForeignKeyTo, this.startLevel + this.levels().length, field);
  }

  back(): void {
    this.warning.set('');
    this.levels.update((levels) => (levels.length > 1 ? levels.slice(0, -1) : levels));
  }

  /** Confirm the chain ending at `field`: the `via` field of every deeper level, then `field`. */
  pick(field: ReporTrackDataSourceField): void {
    const chain = [...this.levels().slice(1).map((level) => level.via), field];
    if (isTraversable(field) && this.startLevel + this.levels().length >= MAX_TRAVERSAL_LEVELS && !this.warning()) {
      // Third-level traverse: legacy warns, then proceeds on the user's say-so.
      this.warning.set(THIRD_LEVEL_TRAVERSAL_WARNING);
      return;
    }
    this.confirmed.emit(chain);
    this.bsModalRef.hide();
  }

  onSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.term.set(typeof detail === 'string' ? detail : '');
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
