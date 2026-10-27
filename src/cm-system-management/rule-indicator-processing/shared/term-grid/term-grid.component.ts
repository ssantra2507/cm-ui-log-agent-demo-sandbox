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
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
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
 * One editable processing grid (`cm-rip-term-grid`): a dictionary term picked through `+ Add` (and
 * re-picked per row through the term cell's own `cm-dictionarylocal`), plus Start / End (date or
 * MM/YYYY month) or Months Back, plus a per-row Remove. Local to the feature — a cm-core promotion
 * candidate, not moved without confirmation.
 *
 * A flat, always-editable `p-table` rather than `cm-app-grid`'s expandable rows: each row carries at most two
 * editable data cells next to the term, which is the prototype's inline layout (directional) and legacy's
 * flat `MGrid`. `+ Add` is never disabled by row validity (user feedback — a blank just-added row instantly
 * blocked further Adds with no visible per-field cause); each required cell (term included) shows its own
 * inline `Required` message once it is touched *and* dirty (see `cellError()`/`termError()`), so a row the
 * user just added and hasn't gotten to yet stays quiet, while a forced sweep (tab switch, Process/Modify) in
 * `tab-actions.ts` still surfaces every unresolved cell at once. `+ Add` does NOT reveal errors on existing
 * rows (user feedback — showing errors when clicking Add was disruptive). Remove is never disabled except in
 * read-only mode — it is the escape hatch from an unfixable row.
 *
 * The term cell is `cm-dictionarylocal` (user feedback — same control the Encounter ID Numbers grid's
 * `Type` column uses, on every consumer: Process, Modify Job Queue *and* Delete Entries alike), bound
 * `formControlName="term"` like any other reactive-forms control, not `cm-dictionary`: `cm-dictionary`
 * resolves its `[dictionary]` input through this codebase's own `DictionaryEnum` map, whose key names
 * don't line up 1:1 with the `Dictionary` string values `LOOKUP_SPECS` already carries (e.g.
 * `IndicatorProfiles_137` vs the enum key `IndicatorProfiles`) — a CF-015-shaped wrong-term-set risk
 * `cm-dictionarylocal` sidesteps entirely. Each grid's full term list is fetched once
 * (`RuleIndicatorProcessingService.loadTermDictData`, by the host tab) and handed down as `dictData()`,
 * bound with `[forceLocalLookup]="true"` — the control's own typeahead *and* its "deeper search" popup
 * (`openDictionarySearch()`) both then search only that preloaded set, so the numeric `DictNum` it would
 * otherwise escalate to the server with is never actually used (`localDataSearch: true` short-circuits
 * that path) — the same reason this is safe despite the four session-scoped dictionaries
 * (`WorklistRules`/`FocusRules`/`PatientTrackingRules`/`MonitorIndicatorRules`) having no fixed numeric id
 * of their own. Picking a value in the popup closes it and writes straight onto `term` (the control's own
 * `ControlValueAccessor`) — no custom lookup-opening code needed here. Per-row duplicate prevention
 * (D-33) is `[dictionaryFilter]="otherTerms(i)"`: the control's own built-in exclusion list, fed every
 * *other* row's current term, rather than a post-pick rejection. Long term names truncate with a tooltip
 * (CF-022). Rows are user-added, so the grid is bounded by a fixed scroll height with no virtual scroll
 * (CF-036).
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
  /** This grid's full term list (`RuleIndicatorProcessingService.loadTermDictData`), preloaded by the host
   * tab and shared by every row's `cm-dictionarylocal`. */
  readonly dictData = input<DictLookupAndLookupResults | null>(null);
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
    if (!this.hasTerm(row)) {
      return;
    }
    this.details.emit(row.controls.term.value);
  }

  /** `View details` is only meaningful once a term is actually picked — user feedback: clearing the
   * dictionary lookup (e.g. back to blank) used to leave the button clickable, opening the details modal
   * with no OID (it then shows its own "could not be loaded" error instead of just staying disabled). */
  hasTerm(row: TermRowGroup): boolean {
    const term = row.controls.term.value;
    return !!term && term.OID > 0;
  }

  /** Every *other* row's current term (D-33) — bound as this row's `cm-dictionarylocal`'s own
   * `[dictionaryFilter]`, so a term already picked elsewhere in the grid is excluded from both its inline
   * typeahead and its popup search, rather than being pickable and then rejected after the fact. */
  otherTerms(index: number): DictRef[] {
    return this.controls()
      .filter((_, i) => i !== index)
      .map((row) => row.controls.term.value)
      .filter((term): term is DictRef => !!term && term.OID > 0);
  }

  /** Mirrors `cellError()`'s touched-and-dirty gate for the term cell's own `Required` message. */
  termError(row: TermRowGroup): string {
    const control = row.controls.term;
    if (!control?.hasError('required')) {
      return '';
    }
    return control.touched && control.dirty ? this.requiredMessage : '';
  }

  termClass(row: TermRowGroup): string {
    return this.termError(row) ? 'form-icon-field-invalid' : 'form-icon-field';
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
    // AB#1787288: the legacy-specific messages take priority over the generic format text below, for
    // every grid in Worklist Rules (Worklists/Focus/Patient Tracking: `kind: 'date'`, Indicator-based
    // Rules and Indicator Summaries: `kind: 'month'`) — exactly one message renders per cell.
    if (control.hasError('yearTooHigh')) {
      return 'Must be before 2700';
    }
    if (control.hasError('yearTooLow')) {
      return 'Date cannot be before 1/1/1800.';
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
