import { FormArray, FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictRef, DraftRow, TermGridKind } from '../../models/rule-indicator-processing-tab';
import { ripDateOrderValidator, ripMonthsBackValidator } from '../../models/rule-indicator-processing.validation';

/** Typed controls of one grid row (CF-016: every grid is a `FormArray` of these). */
export interface TermRowControls {
  term: FormControl<DictRef>;
  start: FormControl<string>;
  end: FormControl<string>;
  monthsBack: FormControl<string>;
}

export type TermRowGroup = FormGroup<TermRowControls>;
export type TermRowArray = FormArray<TermRowGroup>;

/**
 * Builds one row. Validators follow the grid kind — every cell is mandatory (legacy `.resx` piece 19):
 * - `term`: `cv.dictionaryRequiredValidator()` on every kind, including `none` (Delete) — the dictionary
 *   lookup column is mandatory on every legacy grid alike, and every grid's term cell (Delete included)
 *   is its own editable `cm-dictionary` lookup, not just a `+ Add` destination.
 * - `date`: `required` + `dateSyntaxValidator()`; `month`: `required` + `monthYearValidator()` (D-25,
 *   codebase standard), plus the row-level legacy date-order validator.
 * - `monthsBack`: `required` + non-negative integer, no upper bound (BR-12 — legacy's rule name is
 *   literally `NonNegativeInteger`; unlike Start Daily/Weekly's own single control, T0.5, which does cap
 *   at 99).
 *
 * `disabled` rows are created disabled, so a row pushed after load is never editable in read-only mode
 * (CF-014 mechanism 1).
 */
export const buildTermRow = (cv: CMValidators, kind: TermGridKind, row: DraftRow, disabled = false): TermRowGroup => {
  const dateValidators: ValidatorFn[] =
    kind === 'date'
      ? [Validators.required, cv.dateSyntaxValidator()]
      : kind === 'month'
        ? [Validators.required, cv.monthYearValidator()]
        : [];
  const monthsBackValidators: ValidatorFn[] = kind === 'monthsBack' ? [Validators.required, ripMonthsBackValidator(0, Infinity)] : [];
  const group = new FormGroup<TermRowControls>(
    {
      term: new FormControl<DictRef>(row.term, { nonNullable: true, validators: [cv.dictionaryRequiredValidator()] }),
      start: new FormControl<string>(row.start ?? '', { nonNullable: true, validators: dateValidators }),
      end: new FormControl<string>(row.end ?? '', { nonNullable: true, validators: dateValidators }),
      monthsBack: new FormControl<string>(row.monthsBack ?? '', { nonNullable: true, validators: monthsBackValidators }),
    },
    { validators: kind === 'date' || kind === 'month' ? [ripDateOrderValidator(kind)] : [] }
  );
  if (disabled) {
    group.disable({ emitEvent: false });
  }
  return group;
};

/**
 * Builds a whole grid, grown to the restored row count before anything is patched (CF-016).
 *
 * A row rebuilt here (initial load, pill round-trip) starts life pristine, which would hide the one error
 * a live session already shows with no save attempt needed: a dictionary term blanked and blurred marks
 * itself touched natively, the moment it happens (its `Required` message isn't gated on an explicit
 * Process/Modify/Delete attempt the way the rest of the row's fields are). Scoped to the term specifically
 * — not "any invalid row" — so `+ Add`'s own "never dirties an existing row" contract is untouched: that
 * case always has a real, non-blank term with some other field still incomplete.
 */
export const buildTermArray = (cv: CMValidators, kind: TermGridKind, rows: DraftRow[], disabled = false): TermRowArray =>
  new FormArray<TermRowGroup>(
    (rows ?? []).map((row) => {
      const group = buildTermRow(cv, kind, row, disabled);
      if (!disabled && (row.term?.OID ?? 0) <= 0) {
        group.controls.term.markAsTouched();
        group.controls.term.markAsDirty();
      }
      return group;
    })
  );

/** True when a row is both invalid and would actually render its inline error — term-grid.component.ts's
 * own gate for `cellError()`/the red field state, so a tab-level "has an error on screen" signal matches
 * exactly what the grid is showing, not just "has an invalid control somewhere". */
export const rowHasVisibleError = (row: TermRowGroup): boolean => row.invalid && (row.touched || row.dirty);

/** True when any row of the array currently shows a visible error (see `rowHasVisibleError`). */
export const arrayHasVisibleError = (array: TermRowArray | null | undefined): boolean =>
  (array?.controls ?? []).some(rowHasVisibleError);

/** Reads a grid back as plain draft rows (raw value, so disabled read-only rows are kept too). */
export const rowsFromArray = (array: TermRowArray | null | undefined): DraftRow[] =>
  (array?.getRawValue() ?? []).map((value) => ({
    term: value.term,
    start: value.start ?? '',
    end: value.end ?? '',
    monthsBack: value.monthsBack ?? '',
  }));

/**
 * Legacy row copy (`ProcessModifyAfterAddDictTerm`, `IndicatorProc.vb:4532-4557`; schedule grids
 * `ScheduleGrids_AfterAddDictTerm`, L4498-4531): a new row with an empty Start/End (or Months Back) takes it
 * from the row above it.
 */
export const newRowFromPrevious = (term: DictRef, kind: TermGridKind, previous: DraftRow | undefined): DraftRow => ({
  term,
  start: kind === 'date' || kind === 'month' ? (previous?.start ?? '') : '',
  end: kind === 'date' || kind === 'month' ? (previous?.end ?? '') : '',
  monthsBack: kind === 'monthsBack' ? (previous?.monthsBack ?? '') : '',
});
