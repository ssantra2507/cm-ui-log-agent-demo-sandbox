import { UntypedFormControl } from '@angular/forms';
import {
  PAYER_BASE_RATE_PATTERN,
  payerBaseRateGridValidator,
  payerVersionItemsGridValidator,
} from './payer-grid.validators';

describe('payer-grid.validators', () => {
  const gridOf = (rows: Record<string, unknown>[]): UntypedFormControl => new UntypedFormControl(rows);

  describe('PAYER_BASE_RATE_PATTERN', () => {
    it('should accept digits with up to two decimals', () => {
      ['100', '12.5', '12.50', '.5', '0'].forEach((value) => expect(PAYER_BASE_RATE_PATTERN.test(value)).toBe(true));
    });

    it('should reject signs, separators, letters and extra decimals', () => {
      ['-1', '1,000', 'abc', '1.234', '1.2.3'].forEach((value) => expect(PAYER_BASE_RATE_PATTERN.test(value)).toBe(false));
    });
  });

  describe('payerBaseRateGridValidator', () => {
    const facilityA = { OID: 1, Name: 'Alpha' };
    const facilityB = { OID: 2, Name: 'Beta' };
    const rate = (Facility: unknown, StartDate: string | null, EndDate: string | null) => ({
      Facility,
      BaseRate: '10',
      StartDate,
      EndDate,
    });

    it('should pass an empty grid', () => {
      expect(payerBaseRateGridValidator(gridOf([]))).toBeNull();
    });

    it('should pass a single open-ended row', () => {
      expect(payerBaseRateGridValidator(gridOf([rate(facilityA, null, null)]))).toBeNull();
    });

    it('should pass contiguous ranges for one facility', () => {
      const rows = [rate(facilityA, null, '12/31/2023'), rate(facilityA, '01/01/2024', null)];
      expect(payerBaseRateGridValidator(gridOf(rows))).toBeNull();
    });

    it('should check a sorted copy, so FormArray order does not matter', () => {
      const rows = [rate(facilityA, '01/01/2024', null), rate(facilityA, null, '12/31/2023')];
      expect(payerBaseRateGridValidator(gridOf(rows))).toBeNull();
    });

    it('should check each facility on its own timeline', () => {
      const rows = [rate(facilityA, null, null), rate(facilityB, null, null)];
      expect(payerBaseRateGridValidator(gridOf(rows))).toBeNull();
    });

    it('should skip a row with no facility (left to the cell-level required check)', () => {
      expect(payerBaseRateGridValidator(gridOf([rate(null, '01/01/2024', '01/01/2023')]))).toBeNull();
    });

    it('should skip the grid rules while a date cell does not parse', () => {
      expect(payerBaseRateGridValidator(gridOf([rate(facilityA, 'not-a-date', null)]))).toBeNull();
    });

    it('should flag a Start Date after its End Date on the End Date cell', () => {
      const rows = [rate(facilityA, '02/01/2024', '01/01/2024')];
      expect(payerBaseRateGridValidator(gridOf(rows))).toEqual({
        message: 'Start Date cannot be after End Date.',
        rowIndex: 0,
        column: 'EndDate',
      });
    });

    it('should flag overlapping ranges for the same facility', () => {
      const rows = [rate(facilityA, null, null), rate(facilityA, null, null)];
      expect(payerBaseRateGridValidator(gridOf(rows))).toEqual({
        message: 'Date ranges cannot overlap.',
        rowIndex: 1,
        column: 'StartDate',
      });
    });

    it('should require a blank Start Date on the first facility row', () => {
      expect(payerBaseRateGridValidator(gridOf([rate(facilityA, '01/01/2024', null)]))).toEqual({
        message: 'Start Date in first facility row must be blank.',
        rowIndex: 0,
        column: 'StartDate',
      });
    });

    it('should require a blank End Date on the last facility row', () => {
      expect(payerBaseRateGridValidator(gridOf([rate(facilityA, null, '01/01/2024')]))).toEqual({
        message: 'End Date in last facility row must be blank.',
        rowIndex: 0,
        column: 'EndDate',
      });
    });

    it('should flag a gap between ranges with the expected Start Date', () => {
      const rows = [rate(facilityA, null, '12/31/2023'), rate(facilityA, '01/05/2024', null)];
      expect(payerBaseRateGridValidator(gridOf(rows))).toEqual({
        message: 'Start Date must be 1/1/2024.',
        rowIndex: 1,
        column: 'StartDate',
      });
    });
  });

  describe('payerVersionItemsGridValidator', () => {
    const dict1 = { OID: 10, Name: 'DRG' };
    const dict2 = { OID: 20, Name: 'APC' };
    const version = (name: string, StartDate: string | null, EndDate: string | null, Dictionary: unknown = dict1) => ({
      Version: { OID: name, Name: name },
      StartDate,
      EndDate,
      Dictionary,
    });

    it('should pass an empty grid', () => {
      expect(payerVersionItemsGridValidator(gridOf([]))).toBeNull();
    });

    it('should skip fully empty rows', () => {
      const rows = [{ Version: null, StartDate: '', EndDate: '', Dictionary: dict1 }];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toBeNull();
    });

    it('should pass a single version with blank dates', () => {
      expect(payerVersionItemsGridValidator(gridOf([version('V1', null, null)]))).toBeNull();
    });

    it('should flag a single version that carries a date', () => {
      expect(payerVersionItemsGridValidator(gridOf([version('V1', '01/01/2024', null)]))).toEqual({
        message: 'The first Version must have blank Start and End dates.',
        rowIndex: 0,
        column: 'StartDate',
      });
      expect(payerVersionItemsGridValidator(gridOf([version('V1', null, '01/01/2024')]))).toEqual({
        message: 'The first Version must have blank Start and End dates.',
        rowIndex: 0,
        column: 'EndDate',
      });
    });

    it('should pass contiguous versions', () => {
      const rows = [version('V1', null, '12/31/2023'), version('V2', '01/01/2024', null)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toBeNull();
    });

    it('should require a Start Date on every version after the first', () => {
      const rows = [version('V1', null, '12/31/2023'), version('V2', null, null)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toEqual({
        message: 'A Start Date must be entered for V2.',
        rowIndex: 1,
        column: 'StartDate',
      });
    });

    it('should require an End Date on every version before the last', () => {
      const rows = [version('V1', null, null), version('V2', '01/01/2024', null)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toEqual({
        message: 'An End Date must be entered for V1.',
        rowIndex: 0,
        column: 'EndDate',
      });
    });

    it('should require each Start Date to be the day after the prior End Date', () => {
      const rows = [version('V1', null, '12/31/2023'), version('V2', '01/05/2024', null)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toEqual({
        message: 'The Version Start Date of a row must be exactly one day after the End Date of the prior row.',
        rowIndex: 1,
        column: 'StartDate',
      });
    });

    it('should require a blank Start Date on the first version', () => {
      const rows = [version('V1', '12/01/2023', '12/31/2023'), version('V2', '01/01/2024', null)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toEqual({
        message: 'The first Version must have a blank Start Date.',
        rowIndex: 0,
        column: 'StartDate',
      });
    });

    it('should require a blank End Date on the last version', () => {
      const rows = [version('V1', null, '12/31/2023'), version('V2', '01/01/2024', '02/01/2024')];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toEqual({
        message: 'The last Version must have a blank End Date.',
        rowIndex: 1,
        column: 'EndDate',
      });
    });

    it('should run the rules per hidden Dictionary group', () => {
      const rows = [version('V1', null, null, dict1), version('V1', null, null, dict2)];
      expect(payerVersionItemsGridValidator(gridOf(rows))).toBeNull();
    });

    it('should skip the grid rules while a date cell does not parse', () => {
      expect(payerVersionItemsGridValidator(gridOf([version('V1', 'bad', null)]))).toBeNull();
    });
  });
});
