import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import moment from 'moment';

/**
 * Payer (Payer_31) grid validators — ports of legacy `DictMaintPayer.vb`'s own save-time checks, which
 * legacy runs client-side only (`DictMaintPayerSet`/`PayerVersionDataSet` are pass-through on the server).
 * Both are `FormArray`-level: each rule spans rows, not one row. Like legacy's one `MessageBox` at a time,
 * each returns only the **first** violation, as a `PayerGridCellError` — its `message` is what
 * `Utilities.validationError` prints verbatim, and its row/column place it on a cell of one of the rows it
 * compared. Messages are legacy's own wording.
 */

/** Legacy's own Base Rate format check (`ValidateFacilityBaseRateGrid`): digits, one optional dot, up to
 * two decimals — no sign, no thousands separator. */
export const PAYER_BASE_RATE_PATTERN = /^[0-9]*\.?[0-9]{0,2}$/;
export const PAYER_BASE_RATE_FORMAT_MESSAGE = 'Base Rate must be a positive number with up to 2 decimal places.';
/** Per-cell blank checks (`GridFieldSpec.requiredColumns`) — legacy's own wording. */
export const PAYER_BASE_RATE_REQUIRED_MESSAGE = 'Facility Base Rate must be a positive number with up to 2 decimal places.';
export const PAYER_FACILITY_REQUIRED_MESSAGE = 'Facility should not be empty.';

/** Same input formats `cm-date` writes (`zeroPad`, MM/DD/YYYY) plus whatever the server sends back. */
const DATE_FORMATS = ['MM/DD/YYYY', 'M/D/YYYY', 'YYYY-MM-DD', moment.ISO_8601];

type DayValue = moment.Moment | null;

/** toDay parses a date cell to a day-precision moment; `null` for blank. `undefined` for a non-blank value
 * that doesn't parse — the cell's own `dateSyntaxValidator` already reports that, so the grid rules skip. */
const toDay = (value: unknown): DayValue | undefined => {
  const text = String(value ?? '').trim();
  if (!text) {
    return null;
  }
  const parsed = moment(text, DATE_FORMATS, true);
  return parsed.isValid() ? parsed.startOf('day') : undefined;
};

const isBlank = (value: unknown): boolean => String(value ?? '').trim() === '';

const termName = (value: unknown): string => String((value as { Name?: string } | null)?.Name ?? '').trim();

const termKey = (value: unknown): string => {
  const term = value as { OID?: number | string; Name?: string } | null;
  return term?.OID != null && term.OID !== '' ? `oid:${term.OID}` : `name:${termName(term)}`;
};

const rowsOf = (control: AbstractControl): Record<string, unknown>[] =>
  Array.isArray(control.value) ? (control.value as Record<string, unknown>[]) : [];

/** A cross-row rule's error, plus the FormArray row and date column it lands on (one of the rows it
 * compared) — so the grid shows it under that cell rather than below the whole grid. */
export type PayerGridCellError = {
  message: string;
  rowIndex: number;
  column: 'StartDate' | 'EndDate';
};

const cellError = (message: string, rowIndex: number, column: PayerGridCellError['column']): PayerGridCellError => ({
  message,
  rowIndex,
  column,
});

interface BaseRateRow {
  index: number;
  facility: string;
  facilityKey: string;
  start: DayValue;
  end: DayValue;
}

/**
 * compareBaseRateRows is legacy's own insertion sort order (`ValidateFacilityBaseRateGrid`, before any
 * check runs): facility name, then a blank Start Date first, then Start Date, then End Date (blank last).
 */
const compareBaseRateRows = (a: BaseRateRow, b: BaseRateRow): number => {
  if (a.facility !== b.facility) {
    return a.facility < b.facility ? -1 : 1;
  }
  if (!a.start !== !b.start) {
    return a.start ? 1 : -1;
  }
  if (a.start && b.start && !a.start.isSame(b.start)) {
    return a.start.isBefore(b.start) ? -1 : 1;
  }
  if (!a.end !== !b.end) {
    return a.end ? -1 : 1;
  }
  if (a.end && b.end && !a.end.isSame(b.end)) {
    return a.end.isBefore(b.end) ? -1 : 1;
  }
  return 0;
};

/** rangesOverlap is legacy's own four overlap tests for two rows of the same facility, verbatim. */
const rangesOverlap = (i: BaseRateRow, j: BaseRateRow): boolean => {
  const { start: i1, end: i2 } = i;
  const { start: j1, end: j2 } = j;
  // Two open-ended rows, or two rows open on the same side, always overlap.
  if ((!i1 && !i2) || (!j1 && !j2) || (!i1 && !j1) || (!i2 && !j2)) {
    return true;
  }
  // Past the check above, a row blank on one side is always set on the other — the extra truthiness
  // tests below only narrow the types, they never change the outcome.
  if ((!j1 && i1 && j2 && i1.isSameOrBefore(j2)) || (!i1 && j1 && i2 && j1.isSameOrBefore(i2))) {
    return true;
  }
  if ((!j2 && i2 && j1 && i2.isSameOrAfter(j1)) || (!i2 && j2 && i1 && j2.isSameOrAfter(i1))) {
    return true;
  }
  if (i1 && i2 && j1 && j2) {
    const before = j1.isBefore(i1) && j2.isBefore(i1);
    const after = j1.isAfter(i2) && j2.isAfter(i2);
    return !(before || after);
  }
  return false;
};

/**
 * payerBaseRateGridValidator — legacy `ValidateFacilityBaseRateGrid`'s cross-row rules (blank Facility and
 * Base Rate are per-cell — `GridFieldSpec.requiredColumns`/`numericColumns`). Per facility, the rows must cover the
 * whole timeline with no gap and no overlap: the first row has a blank Start Date, the last a blank End
 * Date, and each next row starts exactly one day after the previous one ends. The FormArray itself is left
 * in its own order — only a sorted copy is checked.
 */
export const payerBaseRateGridValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const raw = rowsOf(control);
  if (!raw.length) {
    return null;
  }

  const rows: BaseRateRow[] = [];
  for (const [index, row] of raw.entries()) {
    const start = toDay(row.StartDate);
    const end = toDay(row.EndDate);
    // Deliberate: an unparseable date already makes its own cell (and so the form) invalid, blocking the
    // save. Skipping just that row instead would invent gaps/overlaps around it — misleading errors.
    if (start === undefined || end === undefined) {
      return null;
    }
    const facility = termName(row.Facility);
    // Blank Facility is the cell's own error (`requiredColumns`); with no facility to group by, the row
    // has no timeline to check yet.
    if (!facility) {
      continue;
    }
    rows.push({ index, facility, facilityKey: termKey(row.Facility), start, end });
  }
  rows.sort(compareBaseRateRows);

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.start && row.end && row.start.isAfter(row.end)) {
      return cellError('Start Date cannot be after End Date.', row.index, 'EndDate');
    }
    for (let j = i + 1; j < rows.length; j++) {
      if (rows[j].facilityKey === row.facilityKey && rangesOverlap(row, rows[j])) {
        return cellError('Date ranges cannot overlap.', rows[j].index, 'StartDate');
      }
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const isFirstOfFacility = i === 0 || rows[i - 1].facilityKey !== row.facilityKey;
    const isLastOfFacility = i === rows.length - 1 || rows[i + 1].facilityKey !== row.facilityKey;
    if (isFirstOfFacility && row.start) {
      return cellError('Start Date in first facility row must be blank.', row.index, 'StartDate');
    }
    if (isLastOfFacility && row.end) {
      return cellError('End Date in last facility row must be blank.', row.index, 'EndDate');
    }
    const next = rows[i + 1];
    if (!isLastOfFacility && row.end && next.start) {
      const expected = row.end.clone().add(1, 'day');
      if (!next.start.isSame(expected, 'day')) {
        return cellError(`Start Date must be ${expected.format('M/D/YYYY')}.`, next.index, 'StartDate');
      }
    }
  }
  return null;
};

/**
 * payerVersionItemsGridValidator — legacy `DatesOK` (Dictionary Versions tab). Legacy shows one versioned
 * dictionary's own versions at a time; here every dictionary's versions share one flat grid, so the rules
 * run per hidden `Dictionary` group, in row order — the same grouping `buildPayerVersionSavePayload` saves
 * by. Fully empty rows are skipped, like legacy's own `DeleteEmptyRows`.
 */
export const payerVersionItemsGridValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const groups = new Map<string, { index: number; version: string; start: DayValue; end: DayValue }[]>();
  for (const [index, row] of rowsOf(control).entries()) {
    if (!termName(row.Version) && isBlank(row.StartDate) && isBlank(row.EndDate)) {
      continue;
    }
    const start = toDay(row.StartDate);
    const end = toDay(row.EndDate);
    if (start === undefined || end === undefined) {
      return null;
    }
    const key = termKey(row.Dictionary);
    groups.set(key, [...(groups.get(key) ?? []), { index, version: termName(row.Version), start, end }]);
  }

  for (const versions of groups.values()) {
    if (versions.length === 1) {
      const only = versions[0];
      if (only.start || only.end) {
        return cellError(
          'The first Version must have blank Start and End dates.',
          only.index,
          only.start ? 'StartDate' : 'EndDate'
        );
      }
      continue;
    }
    const last = versions.length - 1;
    for (let i = 1; i <= last; i++) {
      if (!versions[i].start) {
        return cellError(`A Start Date must be entered for ${versions[i].version}.`, versions[i].index, 'StartDate');
      }
    }
    for (let i = 0; i < last; i++) {
      if (!versions[i].end) {
        return cellError(`An End Date must be entered for ${versions[i].version}.`, versions[i].index, 'EndDate');
      }
    }
    for (let i = 0; i < last; i++) {
      // Both dates are known set by the two loops above; the guard only narrows the types.
      const priorEnd = versions[i].end;
      const nextStart = versions[i + 1].start;
      if (priorEnd && nextStart && !nextStart.isSame(priorEnd.clone().add(1, 'day'), 'day')) {
        return cellError(
          'The Version Start Date of a row must be exactly one day after the End Date of the prior row.',
          versions[i + 1].index,
          'StartDate'
        );
      }
    }
    if (versions[0].start) {
      return cellError('The first Version must have a blank Start Date.', versions[0].index, 'StartDate');
    }
    if (versions[last].end) {
      return cellError('The last Version must have a blank End Date.', versions[last].index, 'EndDate');
    }
  }
  return null;
};
