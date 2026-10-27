import { FormControl, FormGroup } from '@angular/forms';
import { DraftRow } from './rule-indicator-processing-tab';
import {
  dateNotAfterMessage,
  dateNotBeforeMessage,
  mandatoryEntryMessage,
  PROCESS_GRIDS,
  QUEUE_GRIDS,
  systemIndicatorWarning,
} from './rule-indicator-processing.constants';
import {
  dateOrderMessages,
  formatLegacyDate,
  isSelectionFailure,
  isValidMonthsBack,
  parseCellDate,
  ripDateOrderValidator,
  ripMonthsBackValidator,
  validateSelection,
} from './rule-indicator-processing.validation';

const term = { OID: 7, Code: 'R7', Name: 'Rule 7' };
const row = (start: string, end: string, monthsBack = ''): DraftRow => ({ term, start, end, monthsBack });

describe('rule-indicator-processing validation (T12)', () => {
  describe('legacy messages (verbatim)', () => {
    it('mandatory: MGrid.CheckMandatoryColumns + ErrorMessageStopSaveDisplay', () => {
      expect(mandatoryEntryMessage('Start Month')).toBe(
        'You must make an entry in the Start Month field before data can be saved.\nAny changes made to the data on this form were not saved.'
      );
    });

    it('date order: validate.vb CheckMaxDate / CheckMinDate with M/d/yyyy', () => {
      expect(dateNotAfterMessage('3/1/2026')).toBe('Date cannot be after 3/1/2026.');
      expect(dateNotBeforeMessage('3/5/2026')).toBe('Date cannot be before 3/5/2026.');
    });

    it('system indicator warning keeps the legacy line breaks and trailing space', () => {
      expect(systemIndicatorWarning('ASRH')).toBe(
        'Profile ASRH\ncontains System distributed indicators, \nwhich can only be updated by special processes.\nOther indicators on the profile will be processed as requested.'
      );
    });
  });

  describe('parseCellDate', () => {
    it('parses MM/DD/YYYY on date grids and rejects impossible dates', () => {
      expect(parseCellDate('09/01/2026', 'date')?.getDate()).toBe(1);
      expect(parseCellDate('02/30/2026', 'date')).toBeNull();
      expect(parseCellDate('', 'date')).toBeNull();
    });

    it('parses MM/YYYY on month grids as the 1st of the month', () => {
      const d = parseCellDate('03/2026', 'month');
      expect(d?.getFullYear()).toBe(2026);
      expect(d?.getMonth()).toBe(2);
      expect(d?.getDate()).toBe(1);
      expect(parseCellDate('13/2026', 'month')).toBeNull();
    });

    it('formats like legacy Format(dt, "M/d/yyyy")', () => {
      expect(formatLegacyDate(new Date(2026, 2, 5))).toBe('3/5/2026');
    });

    // AB#1787288 (Issue 3): the submit gate must reject a year outside the legacy [1800, 2700) range on
    // both grid kinds — previously it only checked month was 1-12, so an absurd year like 1123 or 3345
    // parsed "successfully" and let Process/Modify be confirmed.
    describe('legacy year range (AB#1787288)', () => {
      it('rejects a too-low year on date grids', () => {
        expect(parseCellDate('01/01/1799', 'date')).toBeNull();
      });

      it('rejects a too-high year on date grids', () => {
        expect(parseCellDate('01/01/2700', 'date')).toBeNull();
      });

      it('accepts the lower boundary year 1800 on date grids', () => {
        expect(parseCellDate('01/01/1800', 'date')?.getFullYear()).toBe(1800);
      });

      it('accepts the upper boundary year 2699 on date grids', () => {
        expect(parseCellDate('12/31/2699', 'date')?.getFullYear()).toBe(2699);
      });

      it('rejects a too-low year on month grids', () => {
        expect(parseCellDate('01/1799', 'month')).toBeNull();
        expect(parseCellDate('01/1123', 'month')).toBeNull();
      });

      it('rejects a too-high year on month grids', () => {
        expect(parseCellDate('01/2700', 'month')).toBeNull();
        expect(parseCellDate('04/3345', 'month')).toBeNull();
      });

      it('accepts the lower boundary year 1800 on month grids', () => {
        expect(parseCellDate('01/1800', 'month')?.getFullYear()).toBe(1800);
      });

      it('accepts the upper boundary year 2699 on month grids', () => {
        expect(parseCellDate('12/2699', 'month')?.getFullYear()).toBe(2699);
      });
    });
  });

  describe('date order (DateConsistency)', () => {
    it('reports both cells when Start is after End', () => {
      expect(dateOrderMessages('03/10/2026', '03/05/2026', 'date')).toEqual({
        start: 'Date cannot be after 3/5/2026.',
        end: 'Date cannot be before 3/10/2026.',
      });
    });

    it('allows equal dates and months', () => {
      expect(dateOrderMessages('03/05/2026', '03/05/2026', 'date')).toBeNull();
      expect(dateOrderMessages('03/2026', '03/2026', 'month')).toBeNull();
    });

    it('never compares against today (BR-1): far past and far future pass', () => {
      expect(dateOrderMessages('01/01/1990', '12/31/2099', 'date')).toBeNull();
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('01/01/1990', '12/31/2099')] }])).toEqual({ ok: true });
    });

    it('row validator carries the dateOrder key', () => {
      const group = new FormGroup({ start: new FormControl('05/2026'), end: new FormControl('01/2026') });
      expect(ripDateOrderValidator('month')(group)).toEqual({
        dateOrder: { start: 'Date cannot be after 1/1/2026.', end: 'Date cannot be before 5/1/2026.' },
      });
    });
  });

  describe('Months Back (BR-12 / T0.5)', () => {
    it('accepts 0 and rejects blank, negative and decimals (default max 99)', () => {
      expect(isValidMonthsBack('0', 0)).toBeTrue();
      expect(isValidMonthsBack('99', 0)).toBeTrue();
      expect(isValidMonthsBack('', 0)).toBeFalse();
      expect(isValidMonthsBack('-1', 0)).toBeFalse();
      expect(isValidMonthsBack('1.5', 0)).toBeFalse();
      expect(isValidMonthsBack('100', 0)).toBeFalse();
    });

    it('the schedule grids have no upper bound (user feedback — BR-12 is NonNegativeInteger, not 0-99)', () => {
      expect(isValidMonthsBack('100', 0, Infinity)).toBeTrue();
      expect(isValidMonthsBack('9999', 0, Infinity)).toBeTrue();
      expect(isValidMonthsBack('-1', 0, Infinity)).toBeFalse();
      expect(ripMonthsBackValidator(0, Infinity)(new FormControl('500'))).toBeNull();
      expect(ripMonthsBackValidator(0, Infinity)(new FormControl('-1'))).toEqual({ monthsBack: true });
    });

    it('a non-zero min is honored by the generic validator (not what Start actually uses — see below)', () => {
      expect(isValidMonthsBack('0', 1)).toBeFalse();
      expect(ripMonthsBackValidator(1)(new FormControl('0'))).toEqual({ monthsBack: true });
      expect(ripMonthsBackValidator(1)(new FormControl('3'))).toBeNull();
      expect(ripMonthsBackValidator(1)(new FormControl(''))).toBeNull();
    });

    it('Start Daily/Weekly accepts 0-99 (user feedback — the site parameter can itself be 0)', () => {
      expect(isValidMonthsBack('0', 0)).toBeTrue();
      expect(ripMonthsBackValidator(0)(new FormControl('0'))).toBeNull();
      expect(ripMonthsBackValidator(0)(new FormControl('99'))).toBeNull();
      expect(ripMonthsBackValidator(0)(new FormControl('100'))).toEqual({ monthsBack: true });
      expect(ripMonthsBackValidator(0)(new FormControl('-1'))).toEqual({ monthsBack: true });
      expect(ripMonthsBackValidator(0)(new FormControl(''))).toBeNull();
    });
  });

  describe('validateSelection (legacy all-rows gate)', () => {
    it('reports Start Month for Indicator-based Rules with a rule but no Start Month', () => {
      const result = validateSelection([{ spec: PROCESS_GRIDS.IndicatorBased[0], rows: [row('', '03/2026')] }]);
      expect(isSelectionFailure(result)).toBeTrue();
      expect(result).toEqual({ ok: false, reason: 'mandatory', field: 'Start Month', gridIndex: 0, rowIndex: 0, control: 'start' });
    });

    it('reports Start Date / End Date on the worklist-type grids', () => {
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('09/01/2026', '')] }])).toEqual(
        jasmine.objectContaining({ field: 'End Date', control: 'end', reason: 'mandatory' })
      );
      expect(validateSelection([{ spec: PROCESS_GRIDS.Focus[0], rows: [row('', '')] }])).toEqual(
        jasmine.objectContaining({ field: 'Start Date' })
      );
    });

    it('reports Months Back on Schedule Weekly with a profile but no Months Back', () => {
      const grids = QUEUE_GRIDS.ScheduleWeekly.map((spec, i) => ({ spec, rows: i === 1 ? [row('', '', '')] : [] }));
      expect(validateSelection(grids)).toEqual({
        ok: false,
        reason: 'mandatory',
        field: 'Months Back',
        gridIndex: 1,
        rowIndex: 0,
        control: 'monthsBack',
      });
    });

    it('accepts Months Back 0 and flags -1 as invalid', () => {
      expect(validateSelection([{ spec: QUEUE_GRIDS.ScheduleDaily[0], rows: [row('', '', '0')] }])).toEqual({ ok: true });
      expect(validateSelection([{ spec: QUEUE_GRIDS.ScheduleDaily[0], rows: [row('', '', '-1')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', field: 'Months Back' })
      );
    });

    it('stops at the first failing row, grid by grid', () => {
      const result = validateSelection([
        { spec: PROCESS_GRIDS.IndicatorSummaries[0], rows: [row('01/2026', '02/2026'), row('01/2026', '')] },
        { spec: PROCESS_GRIDS.IndicatorSummaries[1], rows: [row('', '')] },
      ]);
      expect(result).toEqual(jasmine.objectContaining({ gridIndex: 0, rowIndex: 1, field: 'End Month' }));
    });

    it('flags an out-of-order pair as invalid (not mandatory)', () => {
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('03/10/2026', '03/01/2026')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', control: 'end' })
      );
    });

    // AB#1787288 (Issue 3): an out-of-range year must block the gate the same way a malformed date
    // does — previously `parseCellDate` had no year check, so this row passed and Process could be
    // confirmed despite the invalid date.
    it('flags an out-of-range year on a date grid as invalid', () => {
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('01/01/1799', '01/01/1800')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', control: 'start' })
      );
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('01/01/1800', '01/01/2700')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', control: 'end' })
      );
    });

    it('flags an out-of-range year on a month grid as invalid', () => {
      expect(validateSelection([{ spec: PROCESS_GRIDS.IndicatorBased[0], rows: [row('01/1123', '02/2026')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', control: 'start' })
      );
      expect(validateSelection([{ spec: PROCESS_GRIDS.IndicatorBased[0], rows: [row('01/2026', '04/3345')] }])).toEqual(
        jasmine.objectContaining({ reason: 'invalid', control: 'end' })
      );
    });

    it('passes complete rows and empty grids', () => {
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [] }])).toEqual({ ok: true });
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [row('09/01/2026', '09/30/2026')] }])).toEqual({ ok: true });
    });

    it('reports the term column mandatory when a row was added, then cleared back to empty (AB — Process/Modify/Delete Confirm must not bypass this)', () => {
      const noTerm = { ...row('09/01/2026', '09/30/2026'), term: { OID: 0, Code: '', Name: '' } };
      expect(validateSelection([{ spec: PROCESS_GRIDS.Worklists[0], rows: [noTerm] }])).toEqual({
        ok: false,
        reason: 'mandatory',
        field: PROCESS_GRIDS.Worklists[0].termLabel,
        gridIndex: 0,
        rowIndex: 0,
        control: 'term',
      });
    });

    it('checks the term column even on a `none`-kind grid (Delete Entries has no date/Months Back cells)', () => {
      const noTerm = { term: { OID: 0, Code: '', Name: '' }, start: '', end: '', monthsBack: '' };
      expect(validateSelection([{ spec: { kind: 'none', termLabel: 'Worklists', startLabel: '', endLabel: '' }, rows: [noTerm] }])).toEqual(
        jasmine.objectContaining({ ok: false, reason: 'mandatory', field: 'Worklists', control: 'term' })
      );
    });
  });
});
