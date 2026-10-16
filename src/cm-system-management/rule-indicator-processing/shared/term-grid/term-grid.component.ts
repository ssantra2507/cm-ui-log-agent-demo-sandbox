import { CommonModule } from '@angular/common';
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
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { merge } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictRef } from '../../models/rule-indicator-processing-tab';
import {
  MONTHS_BACK_GRID_INVALID,
  REQUIRED_MESSAGE,
  RIP_EMPTY_GRID_MESSAGE,
  TermGridSpec,
} from '../../models/rule-indicator-processing.constants';
import { rowHasVisibleError, TermRowArray, TermRowGroup } from './term-row-form';

type DateCell = 'start' | 'end';

/**
 * One editable processing grid (`cm-rip-term-grid`): a dictionary term picked through `+ Add`, plus Start /
 * End (date or MM/YYYY month) or Months Back, plus a per-row Remove. Local to the feature — a cm-core
 * promotion candidate, not moved without confirmation.
 *
 * A flat, always-editable `p-table` rather than `cm-app-grid`'s expandable rows: each row carries at most two
 * editable cells next to a read-only term, which is the prototype's inline layout (directional) and
 * legacy's flat `MGrid`. `+ Add` is never disabled by row validity (user feedback — a blank just-added row
 * instantly blocked further Adds with no visible per-field cause); each required date/month cell shows its
 * own inline `Required` message once it is touched *and* dirty (see `cellError()`), so a row the user just
 * added and hasn't gotten to yet stays quiet, while a forced sweep (tab switch, Process/Modify) in
 * `tab-actions.ts` still surfaces every unresolved cell at once. `addLookedUpTerms` still raises the shared
 * "Unresolved errors" modal if Add is clicked while a row is invalid. Remove is never disabled except in
 * read-only mode — it is the escape hatch from an unfixable row.
 *
 * The term column is filled only from the lookup and is never typed, so it has no `cm-dictionary` (and no
 * CF-011 header risk); each `cm-date` sits in a `td.form-icon-wrapper` (CF-012). Long term names truncate
 * with a tooltip on the cell value (CF-022). Rows are user-added, so the grid is bounded by a fixed
 * scroll height with no virtual scroll (CF-036).
 */
@Component({
  selector: 'cm-rip-term-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, TableModule, TooltipModule],
  templateUrl: './term-grid.component.html',
  styleUrls: ['./term-grid.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RipTermGridComponent {
  readonly spec = input.required<TermGridSpec>();
  readonly rows = input.required<TermRowArray>();
  /** Read-only (T0.14): no Add, no Remove, rows disabled. */
  readonly readOnly = input<boolean>(false);
  /** Stable hook for specs / e2e. */
  readonly testId = input<string>('rip-term-grid');

  readonly add = output<void>();
  readonly remove = output<number>();
  readonly details = output<DictRef>();

  readonly emptyMessage = RIP_EMPTY_GRID_MESSAGE;
  readonly requiredMessage = REQUIRED_MESSAGE;
  readonly monthsBackInvalid = MONTHS_BACK_GRID_INVALID;

  /** Stable references — an inline object literal would re-create the picker config every cycle. */
  private readonly monthConfig: Partial<BsDatepickerConfig> = { dateInputFormat: 'MM/YYYY', minMode: 'month' };
  private readonly dateConfig: Partial<BsDatepickerConfig> = {};

  /** Bumped on every value/status change of the array, so OnPush re-renders after a push or an edit. */
  private readonly revision = signal(0);

  /** Which date cell of each row the user edited last — legacy shows the order error on that cell only. */
  private readonly lastEdited = new WeakMap<TermRowGroup, DateCell>();

  readonly controls = computed<TermRowGroup[]>(() => {
    this.revision();
    return [...(this.rows()?.controls ?? [])];
  });

  /** `+ Add {grid's first/term column}` — e.g. "Add Worklists", "Add Indicator" (user feedback: a bare
   * "Add" didn't say what the Add actually adds, with several of these grids open on one tab at once). */
  readonly addLabel = computed(() => `Add ${this.spec().termLabel}`);

  readonly dpConfig = computed(() => (this.spec().kind === 'month' ? this.monthConfig : this.dateConfig));

  readonly hasDateColumns = computed(() => this.spec().kind === 'date' || this.spec().kind === 'month');

  readonly columnCount = computed(() => {
    const kind = this.spec().kind;
    const dataColumns = kind === 'date' || kind === 'month' ? 2 : kind === 'monthsBack' ? 1 : 0;
    return 1 + dataColumns + (this.readOnly() ? 0 : 1);
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    toObservable(this.rows)
      .pipe(
        switchMap((array) => merge(array.valueChanges, array.statusChanges)),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe(() => this.revision.update((n) => n + 1));
  }

  /** Re-render after the host mutated the array without emitting (e.g. `{ emitEvent: false }`). */
  refresh(): void {
    this.revision.update((n) => n + 1);
  }

  onAdd(): void {
    if (this.readOnly()) {
      return;
    }
    this.add.emit();
  }

  onRemove(index: number): void {
    if (this.readOnly()) {
      return;
    }
    this.remove.emit(index);
  }

  onDetails(row: TermRowGroup): void {
    this.details.emit(row.controls.term.value);
  }

  markEdited(row: TermRowGroup, cell: DateCell): void {
    this.lastEdited.set(row, cell);
  }

  /** The legacy date-order message for a cell, shown only on the cell edited last (default: End). */
  orderError(row: TermRowGroup, cell: DateCell): string {
    const messages = row.errors?.dateOrder as { start: string; end: string } | undefined;
    if (!messages) {
      return '';
    }
    const edited = this.lastEdited.get(row) ?? 'end';
    return edited === cell ? messages[cell] : '';
  }

  /** Inline `Required` shows only once the cell is both touched and dirty — a row just added via `+ Add`
   * (untouched, pristine) stays quiet until the user actually interacts with it; a forced sweep (switching
   * between Worklist Rules options, an attempted Process/Modify — see `touchAllRows`/`surfaceSelectionFailure`
   * in `tab-actions.ts`) marks both flags so the message surfaces there too. Format errors show at once
   * regardless, since those only exist once a value has been entered. */
  cellError(row: TermRowGroup, cell: DateCell | 'monthsBack'): string {
    const control = row.controls[cell];
    if (!control?.errors) {
      return '';
    }
    if (control.hasError('required')) {
      return control.touched && control.dirty ? this.requiredMessage : '';
    }
    if (cell === 'monthsBack') {
      return this.monthsBackInvalid;
    }
    return this.spec().kind === 'month' ? 'Enter a month as MM/YYYY.' : 'Invalid date';
  }

  cellClass(row: TermRowGroup, cell: DateCell | 'monthsBack'): string {
    const invalid = !!this.cellError(row, cell) || (cell !== 'monthsBack' && !!this.orderError(row, cell));
    return invalid ? 'form-icon-field-invalid' : 'form-icon-field';
  }

  rowInvalid(row: TermRowGroup): boolean {
    return rowHasVisibleError(row);
  }

  trackRow = (index: number): number => index;
}
