import { CMValidators } from 'src/cm-core/classes/validators';
import { DictRef, DraftRow } from '../../models/rule-indicator-processing-tab';
import {
  arrayHasVisibleError,
  buildTermArray,
  buildTermRow,
  newRowFromPrevious,
  rowHasVisibleError,
  rowsFromArray,
} from './term-row-form';

describe('term-row-form', () => {
  let cv: CMValidators;
  const term = (OID: number, Name = `T${OID}`): DictRef => ({ OID, Code: `C${OID}`, Name });
  const row = (overrides: Partial<DraftRow> = {}): DraftRow => ({
    term: term(1),
    start: '',
    end: '',
    monthsBack: '',
    ...overrides,
  });

  beforeEach(() => {
    cv = new CMValidators();
  });

  // ─── buildTermRow ───────────────────────────────────────────────────────

  describe('buildTermRow', () => {
    it('always applies a required-dictionary validator on term, invalid for an empty term', () => {
      const group = buildTermRow(cv, 'none', row({ term: { OID: 0, Code: '', Name: '' } }));
      expect(group.controls.term.hasError('required')).toBeTrue();
    });

    it('term is valid once a real dictionary term is set', () => {
      const group = buildTermRow(cv, 'none', row());
      expect(group.controls.term.hasError('required')).toBeFalse();
    });

    it('kind "date": start/end are required with no row-level order error for a blank pair', () => {
      const group = buildTermRow(cv, 'date', row());
      expect(group.controls.start.hasError('required')).toBeTrue();
      expect(group.controls.end.hasError('required')).toBeTrue();
      expect(group.controls.monthsBack.errors).toBeNull();
    });

    it('kind "date": an unparsable value fails date-syntax, not required', () => {
      const group = buildTermRow(cv, 'date', row({ start: 'not-a-date' }));
      expect(group.controls.start.hasError('required')).toBeFalse();
      expect(group.controls.start.valid).toBeFalse();
    });

    it('kind "month": start/end are required and month-year validated', () => {
      const group = buildTermRow(cv, 'month', row());
      expect(group.controls.start.hasError('required')).toBeTrue();
      expect(group.controls.end.hasError('required')).toBeTrue();
    });

    it('kind "monthsBack": the monthsBack control is required; start/end carry no validators', () => {
      const group = buildTermRow(cv, 'monthsBack', row());
      expect(group.controls.monthsBack.hasError('required')).toBeTrue();
      expect(group.controls.start.errors).toBeNull();
      expect(group.controls.end.errors).toBeNull();
    });

    it('kind "none": no date/month/monthsBack validators at all', () => {
      const group = buildTermRow(cv, 'none', row());
      expect(group.controls.start.errors).toBeNull();
      expect(group.controls.end.errors).toBeNull();
      expect(group.controls.monthsBack.errors).toBeNull();
    });

    it('is created enabled by default', () => {
      const group = buildTermRow(cv, 'none', row());
      expect(group.disabled).toBeFalse();
    });

    it('is created disabled when the disabled flag is set', () => {
      const group = buildTermRow(cv, 'none', row(), true);
      expect(group.disabled).toBeTrue();
    });

    it('defaults start/end/monthsBack to an empty string when the row omits them', () => {
      const group = buildTermRow(cv, 'date', { term: term(1) } as DraftRow);
      expect(group.controls.start.value).toBe('');
      expect(group.controls.end.value).toBe('');
      expect(group.controls.monthsBack.value).toBe('');
    });
  });

  // ─── buildTermArray ─────────────────────────────────────────────────────

  describe('buildTermArray', () => {
    it('builds one row per draft row, preserving order', () => {
      const array = buildTermArray(cv, 'none', [row({ term: term(1) }), row({ term: term(2) })]);
      expect(array.length).toBe(2);
      expect(array.at(0).controls.term.value).toEqual(term(1));
      expect(array.at(1).controls.term.value).toEqual(term(2));
    });

    it('builds an empty array when given no rows', () => {
      expect(buildTermArray(cv, 'none', []).length).toBe(0);
      expect(buildTermArray(cv, 'none', undefined as unknown as DraftRow[]).length).toBe(0);
    });

    it('passes disabled through to every row', () => {
      const array = buildTermArray(cv, 'none', [row()], true);
      expect(array.at(0).disabled).toBeTrue();
    });
  });

  // ─── rowHasVisibleError / arrayHasVisibleError ─────────────────────────

  describe('rowHasVisibleError', () => {
    it('is false for a valid row regardless of touched/dirty', () => {
      const group = buildTermRow(cv, 'none', row());
      group.markAllAsTouched();
      expect(rowHasVisibleError(group)).toBeFalse();
    });

    it('is false for an invalid row that is neither touched nor dirty', () => {
      const group = buildTermRow(cv, 'date', row());
      expect(group.invalid).toBeTrue();
      expect(rowHasVisibleError(group)).toBeFalse();
    });

    it('is true for an invalid row that has been touched', () => {
      const group = buildTermRow(cv, 'date', row());
      group.markAsTouched();
      expect(rowHasVisibleError(group)).toBeTrue();
    });

    it('is true for an invalid row that has been dirtied', () => {
      const group = buildTermRow(cv, 'date', row());
      group.markAsDirty();
      expect(rowHasVisibleError(group)).toBeTrue();
    });
  });

  describe('arrayHasVisibleError', () => {
    it('is false for null/undefined', () => {
      expect(arrayHasVisibleError(null)).toBeFalse();
      expect(arrayHasVisibleError(undefined)).toBeFalse();
    });

    it('is false when no row shows a visible error', () => {
      const array = buildTermArray(cv, 'none', [row()]);
      expect(arrayHasVisibleError(array)).toBeFalse();
    });

    it('is true when any row shows a visible error', () => {
      const array = buildTermArray(cv, 'date', [row(), row({ term: term(2) })]);
      array.at(1).markAsTouched();
      expect(arrayHasVisibleError(array)).toBeTrue();
    });
  });

  // ─── rowsFromArray ──────────────────────────────────────────────────────

  describe('rowsFromArray', () => {
    it('returns [] for a null/undefined array', () => {
      expect(rowsFromArray(null)).toEqual([]);
      expect(rowsFromArray(undefined)).toEqual([]);
    });

    it('reads every row back, including disabled ones, defaulting blank cells to ""', () => {
      const array = buildTermArray(cv, 'date', [row({ term: term(1), start: '01/01/2026', end: '02/01/2026' })], true);
      expect(rowsFromArray(array)).toEqual([{ term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '' }]);
    });
  });

  // ─── newRowFromPrevious ─────────────────────────────────────────────────

  describe('newRowFromPrevious', () => {
    it('kind "date": copies start/end from the previous row, monthsBack blank', () => {
      const previous: DraftRow = { term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '5' };
      expect(newRowFromPrevious(term(2), 'date', previous)).toEqual({
        term: term(2),
        start: '01/01/2026',
        end: '02/01/2026',
        monthsBack: '',
      });
    });

    it('kind "month": copies start/end from the previous row, monthsBack blank', () => {
      const previous: DraftRow = { term: term(1), start: '01/2026', end: '02/2026', monthsBack: '' };
      expect(newRowFromPrevious(term(2), 'month', previous)).toEqual({
        term: term(2),
        start: '01/2026',
        end: '02/2026',
        monthsBack: '',
      });
    });

    it('kind "monthsBack": copies monthsBack from the previous row, start/end blank', () => {
      const previous: DraftRow = { term: term(1), start: '', end: '', monthsBack: '5' };
      expect(newRowFromPrevious(term(2), 'monthsBack', previous)).toEqual({
        term: term(2),
        start: '',
        end: '',
        monthsBack: '5',
      });
    });

    it('kind "none": every field blank regardless of the previous row', () => {
      const previous: DraftRow = { term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '5' };
      expect(newRowFromPrevious(term(2), 'none', previous)).toEqual({ term: term(2), start: '', end: '', monthsBack: '' });
    });

    it('defaults to blank fields when there is no previous row', () => {
      expect(newRowFromPrevious(term(1), 'date', undefined)).toEqual({ term: term(1), start: '', end: '', monthsBack: '' });
      expect(newRowFromPrevious(term(1), 'monthsBack', undefined)).toEqual({ term: term(1), start: '', end: '', monthsBack: '' });
    });
  });
});
