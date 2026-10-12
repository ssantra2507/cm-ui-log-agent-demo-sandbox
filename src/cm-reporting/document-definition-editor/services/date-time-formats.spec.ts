import {
  DATE_FORMATS,
  DATE_TIME_FORMATS,
  formatDotNet,
  formatOptionsFor,
  mergeNameOfFieldCode,
  newDefaultWordField,
  TIME_FORMATS,
  USER_DEFINED_FORMAT,
  wordFieldCode,
} from './date-time-formats';

describe('date-time-formats', () => {
  // Friday 5 Jan 2024, 14:07:09
  const now = new Date(2024, 0, 5, 14, 7, 9);

  describe('formatDotNet', () => {
    it('returns empty string for an empty format', () => {
      expect(formatDotNet(now, '')).toBe('');
    });

    it('formats numeric date patterns', () => {
      expect(formatDotNet(now, 'M/d/yyyy')).toBe('1/5/2024');
      expect(formatDotNet(now, 'M/d/yy')).toBe('1/5/24');
      expect(formatDotNet(now, 'MM/dd/yyyy')).toBe('01/05/2024');
      expect(formatDotNet(now, 'yyyy-MM-d')).toBe('2024-01-5');
      expect(formatDotNet(now, 'M.d.yy')).toBe('1.5.24');
    });

    it('formats month and day names', () => {
      expect(formatDotNet(now, 'MMMM d, yyyy')).toBe('January 5, 2024');
      expect(formatDotNet(now, 'dddd, MMMM d, yyyy')).toBe('Friday, January 5, 2024');
      expect(formatDotNet(now, 'MMM d')).toBe('Jan 5');
      expect(formatDotNet(now, 'd-MMM-yy')).toBe('5-Jan-24');
      expect(formatDotNet(now, 'ddd')).toBe('Fri');
    });

    it('formats 24-hour and 12-hour time tokens', () => {
      expect(formatDotNet(now, 'H:mm:ss')).toBe('14:07:09');
      expect(formatDotNet(now, 'HH')).toBe('14');
      expect(formatDotNet(now, 'h:mm tt')).toBe('2:07 PM');
      expect(formatDotNet(now, 'hh:mm:ss tt')).toBe('02:07:09 PM');
    });

    it('uses 12 for midnight and noon and the right AM/PM marker', () => {
      expect(formatDotNet(new Date(2024, 0, 5, 0, 5, 0), 'h tt')).toBe('12 AM');
      expect(formatDotNet(new Date(2024, 0, 5, 12, 5, 0), 'h tt')).toBe('12 PM');
      expect(formatDotNet(new Date(2024, 0, 5, 9, 5, 0), 'H tt')).toBe('9 AM');
    });

    it('pads the year to four digits and two-digit year', () => {
      const early = new Date(2024, 0, 5);
      early.setFullYear(5);
      expect(formatDotNet(early, 'yyyy')).toBe('0005');
      expect(formatDotNet(early, 'yy')).toBe('05');
    });

    it('keeps quoted literals without the quotes', () => {
      expect(formatDotNet(now, '\'at\' h')).toBe('at 2');
    });

    it('drops the backslash of an escaped character', () => {
      expect(formatDotNet(now, '\\d')).toBe('d');
    });

    it('passes unknown characters through', () => {
      expect(formatDotNet(now, 'M/d x')).toBe('1/5 x');
    });
  });

  describe('formatOptionsFor', () => {
    it('offers only User Defined when the name has neither DATE nor TIME', () => {
      expect(formatOptionsFor('Patient Name', now)).toEqual([{ sample: USER_DEFINED_FORMAT, format: '' }]);
    });

    it('treats a null name like an empty one', () => {
      expect(formatOptionsFor(null as unknown as string, now)).toEqual([{ sample: USER_DEFINED_FORMAT, format: '' }]);
    });

    it('offers date formats plus User Defined for a DATE name, case-insensitively', () => {
      const options = formatOptionsFor('admitdate', now);
      expect(options.length).toBe(DATE_FORMATS.length + 1);
      expect(options[0]).toEqual({ sample: '1/5/2024', format: 'M/d/yyyy' });
      expect(options[options.length - 1]).toEqual({ sample: USER_DEFINED_FORMAT, format: '' });
    });

    it('offers only time formats for a TIME name', () => {
      const options = formatOptionsFor('StartTime', now);
      expect(options.map((o) => o.format)).toEqual([...TIME_FORMATS, '']);
      expect(options[0].sample).toBe('14:07');
    });

    it('offers date, date-time and time formats when the name has both', () => {
      const options = formatOptionsFor('AdmitDateTime', now);
      expect(options.length).toBe(DATE_FORMATS.length + DATE_TIME_FORMATS.length + TIME_FORMATS.length + 1);
      expect(options.map((o) => o.format)).toContain('M/d/yyyy h:mm:ss tt');
    });

    it('drops later formats whose sample duplicates an earlier one', () => {
      const may = new Date(2024, 4, 5, 14, 7, 9);
      const options = formatOptionsFor('Date', may);
      expect(options.length).toBe(DATE_FORMATS.length - 2 + 1);
      const formats = options.map((o) => o.format);
      expect(formats).toContain('MMMM d');
      expect(formats).not.toContain('MMM d');
      expect(formats).toContain('MMMM d, yyyy');
      expect(formats).not.toContain('MMM d, yyyy');
    });

    it('defaults the sample date to now', () => {
      const options = formatOptionsFor('Date');
      expect(options.length).toBeGreaterThan(1);
      expect(options[options.length - 1].sample).toBe(USER_DEFINED_FORMAT);
    });
  });

  describe('wordFieldCode / mergeNameOfFieldCode', () => {
    it('wraps the merge name in MERGEFIELD with surrounding spaces', () => {
      expect(wordFieldCode('Admit_Date')).toBe(' MERGEFIELD Admit_Date ');
    });

    it('round-trips the merge name', () => {
      expect(mergeNameOfFieldCode(wordFieldCode('Admit_Date'))).toBe('Admit_Date');
    });

    it('strips MERGEFIELD case-insensitively and extra whitespace', () => {
      expect(mergeNameOfFieldCode('  mergefield   Foo  ')).toBe('Foo');
    });

    it('returns the trimmed text when there is no MERGEFIELD prefix', () => {
      expect(mergeNameOfFieldCode(' Foo ')).toBe('Foo');
    });

    it('returns empty string for null', () => {
      expect(mergeNameOfFieldCode(null as unknown as string)).toBe('');
    });
  });

  describe('newDefaultWordField', () => {
    it('replaces underscores with spaces and uses the date width', () => {
      const field = newDefaultWordField('Admit_Date', 'Rpt', 3);
      expect(field).toEqual({
        ReportName: 'Rpt',
        FieldCode: ' MERGEFIELD Admit_Date ',
        FieldFormatString: '',
        DisplayName: 'Admit Date',
        DocumentListVisible: true,
        DocumentListCaption: '',
        DocumentListColumnWidth: 60,
        DocumentListOrder: 3,
      });
    });

    it('uses width 150 for a NAME field', () => {
      expect(newDefaultWordField('Patient_Name', 'Rpt', 1).DocumentListColumnWidth).toBe(150);
    });

    it('lets NAME override DATE', () => {
      expect(newDefaultWordField('Name_Date', 'Rpt', 1).DocumentListColumnWidth).toBe(150);
    });

    it('uses the default width 100 otherwise', () => {
      expect(newDefaultWordField('Plain', 'Rpt', 1).DocumentListColumnWidth).toBe(100);
    });

    it('keeps underscores and uses width 150 for a _COL field', () => {
      const field = newDefaultWordField('Med_COL', 'Rpt', 1);
      expect(field.DisplayName).toBe('Med_COL');
      expect(field.DocumentListColumnWidth).toBe(150);
    });

    it('treats a lower-case _col suffix as a collection too', () => {
      const field = newDefaultWordField('med_col', 'Rpt', 1);
      expect(field.DisplayName).toBe('med_col');
      expect(field.DocumentListColumnWidth).toBe(150);
    });

    it('removes ellipses from the display name', () => {
      expect(newDefaultWordField('Admit...', 'Rpt', 1).DisplayName).toBe('Admit');
    });

    it('stores the supplied format string', () => {
      expect(newDefaultWordField('Admit_Date', 'Rpt', 1, 'M/d/yyyy').FieldFormatString).toBe('M/d/yyyy');
    });
  });
});
