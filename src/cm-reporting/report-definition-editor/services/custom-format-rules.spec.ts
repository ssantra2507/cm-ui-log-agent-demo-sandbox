import {
  buildDateFormatCode,
  buildTimeFormatCode,
  DateFormatState,
  datePatch,
  dateStateFrom,
  dateTimeFormatFor,
  formatDateTimeSample,
  formatNumberMask,
  formatNumericSample,
  formatTabsFor,
  numericLocks,
  numericPatch,
  numericStateFrom,
  numericStateValid,
  numericTypeChanged,
  stripQuotes,
  timePatch,
  TimeFormatState,
  timeStateFrom,
} from './custom-format-rules';

describe('custom-format-rules (legacy ReportItemProperties Numeric / Date / Time tabs)', () => {
  const date = (overrides: Partial<DateFormatState> = {}): DateFormatState => ({
    ...dateStateFrom({
      DateOrder: 'MDY',
      MonthFormat: 'MM',
      DayFormat: 'dd',
      YearFormat: 'yyyy',
      DayofWeekType: 'None',
      DayofWeekPosition: 'Leading',
      SeparatorFirst: '/',
      SeparatorSecond: '/',
    }),
    ...overrides,
  });
  const time = (overrides: Partial<TimeFormatState> = {}): TimeFormatState => ({
    ...timeStateFrom({ ClockType: '12hr', HourFormat: 'hh', MinuteFormat: 'mm', SecondFormat: 'None', SeparatorHourMinute: ':', SeparatorMinuteSecond: ':' }),
    ...overrides,
  });

  describe('formatTabsFor', () => {
    it('maps data types to legacy tabs', () => {
      expect(formatTabsFor(1)).toEqual(['numeric']);
      expect(formatTabsFor(2)).toEqual(['numeric']);
      expect(formatTabsFor(3)).toEqual(['date']);
      expect(formatTabsFor(4)).toEqual(['date', 'time']);
      expect(formatTabsFor(5)).toEqual(['time']);
      expect(formatTabsFor(0)).toEqual([]);
      expect(formatTabsFor(7)).toEqual([]);
    });
  });

  describe('numeric', () => {
    it('re-reads a custom number, and starts an uncustomised Integer field at Integer / 0 digits', () => {
      expect(numericStateFrom({ CustomNumber: true, NbrType: 'Currency', NbrDigits: 1, LeadingZero: 'No', UseParen: 'Yes', GrpDigit: 'No' }, 2)).toEqual({
        type: 'Currency',
        digits: 1,
        leadingZero: 'No',
        useParen: 'Yes',
        grpDigit: 'No',
        mask: '',
      });
      expect(numericStateFrom({ CustomNumber: false, NbrType: 'Numeric' }, 1)).toEqual(jasmine.objectContaining({ type: 'Integer', digits: 0 }));
      expect(numericStateFrom(null, 2)).toEqual(jasmine.objectContaining({ type: 'Numeric', digits: 2, leadingZero: 'Yes' }));
      expect(numericStateFrom({ NbrType: 'User_Defined', UsrDefNbrFmtMask: '0.0' }, 2)).toEqual(
        jasmine.objectContaining({ type: 'User_Defined', mask: '0.0' })
      );
    });

    it('a type change resets the standard options as legacy does; User Defined keeps them', () => {
      const start = numericStateFrom(null, 2);
      expect(numericTypeChanged(start, 'Integer')).toEqual(jasmine.objectContaining({ digits: 0, leadingZero: 'No' }));
      expect(numericTypeChanged({ ...start, digits: 5 }, 'Percent')).toEqual(jasmine.objectContaining({ digits: 2, leadingZero: 'Yes' }));
      expect(numericTypeChanged({ ...start, digits: 5 }, 'User_Defined')).toEqual(jasmine.objectContaining({ digits: 5, type: 'User_Defined' }));
    });

    it('locks and validates per type, and patches only the members legacy writes', () => {
      const ud = { ...numericStateFrom(null, 2), type: 'User_Defined' as const };
      expect(numericLocks(ud)).toEqual({ digits: true, leadingZero: true, useParen: true, grpDigit: true, mask: false });
      expect(numericLocks(numericStateFrom(null, 2)).mask).toBeTrue();
      expect(numericStateValid(ud)).toBeFalse();
      expect(numericPatch({ ...ud, mask: '0%' })).toEqual({ NbrType: 'User_Defined', UsrDefNbrFmtMask: '0%', CustomNumber: true });
      expect(numericPatch({ ...numericStateFrom(null, 2), digits: 1.8 })).toEqual(jasmine.objectContaining({ NbrDigits: 1, CustomNumber: true }));
    });

    it('formats the samples like VB FormatNumber / FormatCurrency / FormatPercent', () => {
      const base = numericStateFrom(null, 2);
      expect(formatNumericSample(-12, base)).toBe('-12.00');
      expect(formatNumericSample(0.47, { ...base, leadingZero: 'No' })).toBe('.47');
      expect(formatNumericSample(12345.67, { ...base, grpDigit: 'No' })).toBe('12345.67');
      expect(formatNumericSample(12345.67, { ...base, grpDigit: 'Yes' })).toBe('12,345.67');
      expect(formatNumericSample(-12, { ...base, type: 'Currency', useParen: 'Yes' })).toBe('($12.00)');
      expect(formatNumericSample(0.47, { ...base, type: 'Percent' })).toBe('47.00%');
      expect(formatNumericSample(-0.001, base)).toBe('0.00');
    });

    it('formats a User Defined mask: sections, literals, percent and thousands scaling', () => {
      expect(formatNumberMask(-12, '0.00;(0.00)')).toBe('(12.00)');
      expect(formatNumberMask(0, '0;-0;"zero"')).toBe('zero');
      expect(formatNumberMask(0.47, '0%')).toBe('47%');
      expect(formatNumberMask(12345.67, '#,##0,K')).toBe('12K');
      expect(formatNumberMask(5, '"$"\\#0')).toBe('$#5');
      expect(formatNumberMask(12, 'abc')).toBe('abc');
      expect(formatNumberMask(12, '')).toBe('');
      expect(formatNumberMask(0.47, '#.##')).toBe('.47');
    });
  });

  describe('date', () => {
    it('builds the code in the chosen order with quoted separators', () => {
      expect(buildDateFormatCode(date())).toBe("MM'/'dd'/'yyyy");
      expect(buildDateFormatCode(date({ order: 'DMY', first: '.', second: '.' }))).toBe("dd'.'MM'.'yyyy");
      expect(buildDateFormatCode(date({ first: '', second: '' }))).toBe('MMddyyyy');
    });

    it('drops the separator left dangling when the last part is None', () => {
      expect(buildDateFormatCode(date({ year: 'None' }))).toBe("MM'/'dd");
      expect(buildDateFormatCode(date({ day: 'None', year: 'None' }))).toBe('MM');
    });

    it('adds day of week (enclosure, separator, position), prefix and suffix', () => {
      expect(buildDateFormatCode(date({ dowType: 'ddd', dowEnclosure: '()', dowSeparator: ' ' }))).toBe("(ddd)' 'MM'/'dd'/'yyyy");
      expect(buildDateFormatCode(date({ dowType: 'dddd', dowPosition: 'Trailing', dowSeparator: ', ' }))).toBe("MM'/'dd'/'yyyy', 'dddd");
      expect(buildDateFormatCode(date({ prefix: 'On ', suffix: '!' }))).toBe("'On 'MM'/'dd'/'yyyy'!'");
    });

    it('doubles a backslash and drops a single quote in literals', () => {
      expect(buildDateFormatCode(date({ first: '\\', second: 'a\'b' }))).toBe("MM'\\\\'dd'ab'yyyy");
      expect(stripQuotes('it\'s')).toBe('its');
    });

    it('patches the date members as typed (quotes removed)', () => {
      expect(datePatch(date({ prefix: 'x\'' }))).toEqual(jasmine.objectContaining({ DateOrder: 'MDY', MonthFormat: 'MM', SeparatorPrefix: 'x' }));
    });

    it('defaults a missing format', () => {
      expect(dateStateFrom(null)).toEqual(jasmine.objectContaining({ order: 'MDY', dowEnclosure: 'None' }));
      expect(dateStateFrom({ DayofWeekEncl: '<>' }).dowEnclosure).toBe('None');
    });
  });

  describe('time', () => {
    it('12 hour: separators quoted, symbol trailing or leading, AM/PM → tt and A/P → t', () => {
      expect(buildTimeFormatCode(time())).toBe("hh':'mm tt");
      expect(buildTimeFormatCode(time({ symbol: 'A/P', symbolPosition: 'Leading', second: 'ss' }))).toBe("t hh':'mm':'ss");
    });

    it('24 hour: every h becomes H and no symbol', () => {
      expect(buildTimeFormatCode(time({ clock: '24hr', hour: 'h' }))).toBe("H':'mm");
    });

    it('skips parts set to None', () => {
      expect(buildTimeFormatCode(time({ clock: '24hr', minute: 'None', second: 'ss' }))).toBe("HH':'ss");
      expect(buildTimeFormatCode(time({ clock: '24hr', hour: 'None', second: 'ss' }))).toBe("mm':'ss");
      expect(buildTimeFormatCode(time({ clock: '24hr', hour: 'None', minute: 'None', second: 'ss' }))).toBe('ss');
      expect(buildTimeFormatCode(time({ clock: '24hr', hour: 'None', minute: 'None' }))).toBe('');
    });

    it('patches the time members; 24 hour clears the symbol', () => {
      expect(timePatch(time({ clock: '24hr' }))).toEqual(jasmine.objectContaining({ ClockType: '24hr', ClockTypeSymbol: '', ClockTypeSymbolPosition: 'Trailing' }));
      expect(timeStateFrom(null)).toEqual(jasmine.objectContaining({ clock: '24hr', symbol: 'AM/PM' }));
    });
  });

  describe('dateTimeFormatFor', () => {
    it('Moment joins date and time with a space; others use their own code', () => {
      expect(dateTimeFormatFor(4, date(), time())).toBe("MM'/'dd'/'yyyy hh':'mm tt");
      expect(dateTimeFormatFor(3, date(), time())).toBe("MM'/'dd'/'yyyy");
      expect(dateTimeFormatFor(5, date(), time())).toBe("hh':'mm tt");
      expect(dateTimeFormatFor(0, date(), time())).toBe('');
    });
  });

  describe('formatDateTimeSample', () => {
    const at = new Date(2026, 9, 5, 14, 7, 9); // Mon 5 Oct 2026 14:07:09

    it('renders the .NET custom specifiers and literals', () => {
      expect(formatDateTimeSample(at, "MM'/'dd'/'yyyy")).toBe('10/05/2026');
      expect(formatDateTimeSample(at, 'ddd, MMM d yy')).toBe('Mon, Oct 5 26');
      expect(formatDateTimeSample(at, 'dddd MMMM')).toBe('Monday October');
      expect(formatDateTimeSample(at, "hh':'mm':'ss tt")).toBe('02:07:09 PM');
      expect(formatDateTimeSample(at, 'H:m:s t')).toBe('14:7:9 P');
      expect(formatDateTimeSample(at, '\\d"x"y')).toBe('dx26');
      expect(formatDateTimeSample(at, 'M')).toBe('10');
      expect(formatDateTimeSample(at, "'open")).toBe('open');
    });
  });
});
