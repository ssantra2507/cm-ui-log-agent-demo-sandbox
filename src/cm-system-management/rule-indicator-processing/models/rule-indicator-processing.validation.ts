import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { DraftRow, TermGridKind } from './rule-indicator-processing-tab';
import { MONTHS_BACK_LABEL, TermGridSpec, dateNotAfterMessage, dateNotBeforeMessage } from './rule-indicator-processing.constants';

/**
 * Pure validation for the processing grids (T12). No DI, so it is unit-testable on its own and is the
 * single source both the inline row validators and the action gate read.
 *
 * Authority: legacy. Every column of every Process/Modify grid is mandatory in the `.resx`
 * `ColumnProperties` (piece 19) and enforced by `MGrid.CheckMandatoryColumns` (`MGrid.vb:4308`); the
 * date-order rule is `IndicatorProc.vb DateConsistency` (L4412-4448, Process/Modify date & month grids,
 * NOT the schedule grids); Months Back is `NonNegativeInteger` (BR-12: 0 = current month only). BR-1: no
 * rule here compares a date against today.
 */

const DATE_TEXT = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const MONTH_TEXT = /^(\d{1,2})\/(\d{4})$/;
const INTEGER_TEXT = /^\d+$/;

/** Parses a cell's text into a date (`MM/YYYY` → the 1st of that month). `null` when blank or invalid. */
export const parseCellDate = (text: string, kind: TermGridKind): Date | null => {
  const value = (text ?? '').trim();
  if (kind === 'month') {
    const m = MONTH_TEXT.exec(value);
    if (!m) {
      return null;
    }
    const month = Number(m[1]);
    const year = Number(m[2]);
    // AB#1787288: the submit gate must enforce the same legacy [1800, 2700) year range the inline
    // `CMValidators.monthYearValidator()` does, or Process/Modify can be confirmed on an invalid date.
    if (year < 1800 || year >= 2700) {
      return null;
    }
    return month >= 1 && month <= 12 ? new Date(year, month - 1, 1) : null;
  }
  if (kind === 'date') {
    const m = DATE_TEXT.exec(value);
    if (!m) {
      return null;
    }
    const month = Number(m[1]);
    const day = Number(m[2]);
    const year = Number(m[3]);
    // AB#1787288: same legacy [1800, 2700) range the inline `CMValidators.dateSyntaxValidator()` already
    // enforces — applies to Worklists/Focus Entries/Patient Tracking's Start/End Date cells.
    if (year < 1800 || year >= 2700) {
      return null;
    }
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
  }
  return null;
};

/** Legacy `Format(dt, "M/d/yyyy")` (`validate.vb:938, 983`). */
export const formatLegacyDate = (date: Date): string => `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;

/** The two legacy date-order messages, or `null` when the pair is in order (or either side is unparsed). */
export const dateOrderMessages = (
  start: string,
  end: string,
  kind: TermGridKind
): { start: string; end: string } | null => {
  if (kind !== 'date' && kind !== 'month') {
    return null;
  }
  const startDate = parseCellDate(start, kind);
  const endDate = parseCellDate(end, kind);
  if (!startDate || !endDate || startDate.getTime() <= endDate.getTime()) {
    return null;
  }
  return { start: dateNotAfterMessage(formatLegacyDate(endDate)), end: dateNotBeforeMessage(formatLegacyDate(startDate)) };
};

/**
 * Months Back is an integer `>= min`, with no upper bound (grids: 0 — BR-12's legacy rule name is
 * literally `NonNegativeInteger`, no cap). `max` defaults to `99` only for Start Daily/Weekly's own
 * single control (T0.5, a distinct, unrelated rule) — explicitly overridden to `Infinity` for the schedule
 * grids (user feedback: those were wrongly capped at 99, copied from Start's rule). Blank is not valid.
 */
export const isValidMonthsBack = (text: string, min: number, max = 99): boolean => {
  const value = (text ?? '').trim();
  if (!INTEGER_TEXT.test(value)) {
    return false;
  }
  const n = Number(value);
  return n >= min && n <= max;
};

/** Row group validator: legacy date order. Error key `dateOrder` carries both cells' messages. */
export const ripDateOrderValidator =
  (kind: TermGridKind): ValidatorFn =>
  (group: AbstractControl): ValidationErrors | null => {
    const messages = dateOrderMessages(
      (group.get('start')?.value as string) ?? '',
      (group.get('end')?.value as string) ?? '',
      kind
    );
    return messages ? { dateOrder: messages } : null;
  };

/** Months Back control validator (`min` 0 on the schedule grids, `max` `Infinity` there too — see
 * `isValidMonthsBack`). Blank is left to `Validators.required`. */
export const ripMonthsBackValidator =
  (min: number, max = 99): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const value = (control.value as string) ?? '';
    if (`${value}`.trim() === '') {
      return null;
    }
    return isValidMonthsBack(`${value}`, min, max) ? null : { monthsBack: true };
  };

/** The cell that failed, so the caller can surface it inline and focus it (CF-001). */
export type SelectionControl = 'start' | 'end' | 'monthsBack' | 'term';

export type SelectionValidationResult =
  | { ok: true }
  | {
      ok: false;
      /** `mandatory` → the legacy dialog; `invalid` → a format / order error already shown inline. */
      reason: 'mandatory' | 'invalid';
      /** The legacy `MappingName` of the failing column (`Start Date`, `End Month`, `Months Back`, ...). */
      field: string;
      gridIndex: number;
      rowIndex: number;
      control: SelectionControl;
    };

/** The failed half of {@link SelectionValidationResult}. */
export type SelectionFailure = Exclude<SelectionValidationResult, { ok: true }>;

/** Type guard — the repo compiles without strict null checks, so `result.ok` alone does not narrow. */
export const isSelectionFailure = (result: SelectionValidationResult): result is SelectionFailure => !result.ok;

/** One grid of the selection under test. */
export interface SelectionGrid {
  spec: Pick<TermGridSpec, 'kind' | 'startLabel' | 'endLabel' | 'termLabel'>;
  rows: DraftRow[];
}

/**
 * The action gate (legacy all-rows gate, T0.10): every row of every grid of the **selected option** is
 * checked, in grid → row → column order (legacy checks the grids in turn and stops at the first failure).
 * The term column is checked first on every row: a row reaches the grid only through the lookup, but
 * `term-grid.component.ts`'s own cell is an editable `cm-dictionarylocal`, not just a `+ Add` destination
 * (`term-row-form.ts`), so a term picked at add-time can be cleared back to empty afterward without the
 * row leaving the grid — the date / Months Back cells are what the rest of this gate covers.
 */
export const validateSelection = (grids: SelectionGrid[], monthsBackMin = 0): SelectionValidationResult => {
  for (let gridIndex = 0; gridIndex < grids.length; gridIndex++) {
    const { spec, rows } = grids[gridIndex];
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (!row.term || Number(row.term.OID) === 0) {
        return { ok: false, reason: 'mandatory', field: spec.termLabel, gridIndex, rowIndex, control: 'term' };
      }
      if (spec.kind === 'monthsBack') {
        if ((row.monthsBack ?? '').trim() === '') {
          return { ok: false, reason: 'mandatory', field: MONTHS_BACK_LABEL, gridIndex, rowIndex, control: 'monthsBack' };
        }
        if (!isValidMonthsBack(row.monthsBack, monthsBackMin, Infinity)) {
          return { ok: false, reason: 'invalid', field: MONTHS_BACK_LABEL, gridIndex, rowIndex, control: 'monthsBack' };
        }
        continue;
      }
      if (spec.kind !== 'date' && spec.kind !== 'month') {
        continue;
      }
      for (const control of ['start', 'end'] as const) {
        const field = control === 'start' ? spec.startLabel : spec.endLabel;
        const text = (row[control] ?? '').trim();
        if (text === '') {
          return { ok: false, reason: 'mandatory', field, gridIndex, rowIndex, control };
        }
        if (!parseCellDate(text, spec.kind)) {
          return { ok: false, reason: 'invalid', field, gridIndex, rowIndex, control };
        }
      }
      if (dateOrderMessages(row.start, row.end, spec.kind)) {
        return { ok: false, reason: 'invalid', field: spec.endLabel, gridIndex, rowIndex, control: 'end' };
      }
    }
  }
  return { ok: true };
};
