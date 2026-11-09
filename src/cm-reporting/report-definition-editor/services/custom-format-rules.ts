import { ClockTypeSymbolPositions } from 'projects/cm-midas-api/model/clockTypeSymbolPositions';
import { DateOrders } from 'projects/cm-midas-api/model/dateOrders';
import { DayFormats } from 'projects/cm-midas-api/model/dayFormats';
import { DayofWeekPositions } from 'projects/cm-midas-api/model/dayofWeekPositions';
import { DayofWeekTypes } from 'projects/cm-midas-api/model/dayofWeekTypes';
import { HourFormats } from 'projects/cm-midas-api/model/hourFormats';
import { MinuteFormats } from 'projects/cm-midas-api/model/minuteFormats';
import { MonthFormats } from 'projects/cm-midas-api/model/monthFormats';
import { NumericTypeGrpDigits } from 'projects/cm-midas-api/model/numericTypeGrpDigits';
import { NumericTypeLeadZero } from 'projects/cm-midas-api/model/numericTypeLeadZero';
import { NumericTypeUseParen } from 'projects/cm-midas-api/model/numericTypeUseParen';
import { NumericTypes } from 'projects/cm-midas-api/model/numericTypes';
import { ReporTrackCustomFormats } from 'projects/cm-midas-api/model/reporTrackCustomFormats';
import { SecondFormats } from 'projects/cm-midas-api/model/secondFormats';
import { YearFormats } from 'projects/cm-midas-api/model/yearFormats';
import { SqlDataType } from './canvas-rules';

/**
 * Field properties — Numeric / Date / Time tabs. Legacy `SQLReporting/ReportItemProperties.vb`: `TabPageSetup`
 * (`:1996-2032`), `NumericValuesSet` / `NumericValuesSamples` / `CustomFormatNumericSet` (`:2397-2615`),
 * `DateFormatCodeBuild` / `DateSetup` (`:2034-2250`), `TimeFormatCodeBuild` / `FormatTime` (`:2299-2352`, `:2672-2790`)
 * and `FormDataSave` (`:2811-2864`), as pure functions. Only `DateTimeFormat` and the numeric members drive output;
 * the other date/time members are what legacy re-reads to repopulate the tabs.
 */

/** A format tab of Field properties. */
export type FormatTab = 'numeric' | 'date' | 'time';

/** Which format tabs a field gets, by its `DataType` — `TabPageSetup` (`ReportItemProperties.vb:1996-2032`). */
export const formatTabsFor = (dataType: number): FormatTab[] => {
  switch (dataType) {
    case SqlDataType.Integer:
    case SqlDataType.Numeric:
      return ['numeric'];
    case SqlDataType.Date:
      return ['date'];
    case SqlDataType.Moment:
      return ['date', 'time'];
    case SqlDataType.TimeAsString:
      return ['time'];
    default:
      return [];
  }
};

/** Legacy refuses a single quote in every free-text format field (`TextFieldValidate`, `FormatTime`). */
export const INVALID_FORMAT_CHARACTER_MESSAGE = '\' is not a valid character for this field';

/** Strip the single quote legacy refuses. */
export const stripQuotes = (text: string): string => (text ?? '').replace(/'/g, '');

const quoted = (text: string): string => `'${text}'`;

/** A separator as legacy puts it in a .NET format string: `\` doubled, `'` already refused (`TextFieldValidate`). */
const escapeLiteral = (text: string): string => stripQuotes(text).replace(/\\/g, '\\\\');

// ---------------------------------------------------------------------------------------------------------------
// Numeric
// ---------------------------------------------------------------------------------------------------------------

/** The Numeric tab's controls. */
export interface NumericFormatState {
  type: NumericTypes;
  digits: number;
  leadingZero: NumericTypeLeadZero;
  useParen: NumericTypeUseParen;
  grpDigit: NumericTypeGrpDigits;
  mask: string;
}

/** The Numeric tab's option lists, in legacy's combo order (`ServerClasses.vb` enums). */
export const NUMERIC_TYPE_OPTIONS: { key: NumericTypes; text: string }[] = [
  { key: NumericTypes.Currency, text: 'Currency' },
  { key: NumericTypes.Integer, text: 'Integer' },
  { key: NumericTypes.Numeric, text: 'Numeric' },
  { key: NumericTypes.Percent, text: 'Percent' },
  { key: NumericTypes.UserDefined, text: 'User Defined' },
];
export const LEADING_ZERO_OPTIONS: { key: NumericTypeLeadZero; text: string }[] = [
  { key: NumericTypeLeadZero.Yes, text: 'Yes' },
  { key: NumericTypeLeadZero.No, text: 'No' },
];
export const TRISTATE_OPTIONS: { key: NumericTypeUseParen; text: string }[] = [
  { key: NumericTypeUseParen.Default, text: 'Default' },
  { key: NumericTypeUseParen.Yes, text: 'Yes' },
  { key: NumericTypeUseParen.No, text: 'No' },
];

/**
 * Initial Numeric tab values — `NumericValuesSet`'s first pass (`:2486-2560`): a custom number re-reads its stored
 * values; an uncustomised one starts at leading zero Yes / parentheses Default / grouping Default, Integer type and
 * 0 digits for an Integer field, otherwise its stored type and 2 digits.
 */
export const numericStateFrom = (cf: ReporTrackCustomFormats, dataType: number): NumericFormatState => {
  const stored = cf?.NbrType ?? NumericTypes.Numeric;
  if (stored === NumericTypes.UserDefined) {
    return {
      type: NumericTypes.UserDefined,
      digits: cf?.NbrDigits ?? 0,
      leadingZero: cf?.LeadingZero ?? NumericTypeLeadZero.Yes,
      useParen: cf?.UseParen ?? NumericTypeUseParen.Default,
      grpDigit: cf?.GrpDigit ?? NumericTypeGrpDigits.Default,
      mask: cf?.UsrDefNbrFmtMask ?? '',
    };
  }
  if (cf?.CustomNumber) {
    return {
      type: stored,
      digits: cf.NbrDigits ?? 0,
      leadingZero: cf.LeadingZero ?? NumericTypeLeadZero.Yes,
      useParen: cf.UseParen ?? NumericTypeUseParen.Default,
      grpDigit: cf.GrpDigit ?? NumericTypeGrpDigits.Default,
      mask: '',
    };
  }
  const type = dataType === SqlDataType.Integer ? NumericTypes.Integer : stored;
  return {
    type,
    digits: type === NumericTypes.Integer ? 0 : 2,
    leadingZero: NumericTypeLeadZero.Yes,
    useParen: NumericTypeUseParen.Default,
    grpDigit: NumericTypeGrpDigits.Default,
    mask: '',
  };
};

/**
 * A "Format Number As" change — `NumericValuesSet`'s later passes (`:2561-2585`): Integer resets to 0 digits and leading
 * zero No; any other standard type resets to 2 digits and leading zero Yes; User Defined keeps the values (read-only).
 */
export const numericTypeChanged = (state: NumericFormatState, type: NumericTypes): NumericFormatState => {
  if (type === NumericTypes.UserDefined) {
    return { ...state, type };
  }
  const integer = type === NumericTypes.Integer;
  return {
    type,
    digits: integer ? 0 : 2,
    leadingZero: integer ? NumericTypeLeadZero.No : NumericTypeLeadZero.Yes,
    useParen: NumericTypeUseParen.Default,
    grpDigit: NumericTypeGrpDigits.Default,
    mask: '',
  };
};

/** Which Numeric tab controls are read-only (`MakeControlReadOnly` calls in `NumericValuesSet`). */
export const numericLocks = (
  state: NumericFormatState
): { digits: boolean; leadingZero: boolean; useParen: boolean; grpDigit: boolean; mask: boolean } => {
  const userDefined = state.type === NumericTypes.UserDefined;
  const integer = state.type === NumericTypes.Integer;
  return {
    digits: userDefined || integer,
    leadingZero: userDefined || integer,
    useParen: userDefined,
    grpDigit: userDefined,
    mask: !userDefined,
  };
};

/** OK is disabled while a User Defined mask is empty (`NumericValuesSamples`, `:2475`). */
export const numericStateValid = (state: NumericFormatState): boolean =>
  state.type !== NumericTypes.UserDefined || !!(state.mask ?? '').trim();

/** `CustomFormatNumericSet` (`:2589-2615`): the members the Numeric tab writes. */
export const numericPatch = (state: NumericFormatState): Partial<ReporTrackCustomFormats> =>
  state.type === NumericTypes.UserDefined
    ? { NbrType: state.type, UsrDefNbrFmtMask: state.mask, CustomNumber: true }
    : {
        NbrType: state.type,
        NbrDigits: Math.max(0, Math.trunc(state.digits || 0)),
        LeadingZero: state.leadingZero,
        UseParen: state.useParen,
        GrpDigit: state.grpDigit,
        CustomNumber: true,
      };

/** The three sample values legacy formats (`:2402-2404`). */
export const NUMERIC_SAMPLES = [-12, 0.47, 12345.67] as const;

/** Split on unquoted `;` — .NET custom numeric format sections. */
const maskSections = (mask: string): string[] => {
  const sections: string[] = [];
  let current = '';
  let quote = '';
  for (let i = 0; i < mask.length; i++) {
    const c = mask[i];
    if (quote) {
      current += c;
      if (c === quote) {
        quote = '';
      }
    } else if (c === '\\' && i + 1 < mask.length) {
      current += c + mask[++i];
    } else if (c === '"' || c === '\'') {
      quote = c;
      current += c;
    } else if (c === ';') {
      sections.push(current);
      current = '';
    } else {
      current += c;
    }
  }
  sections.push(current);
  return sections;
};

/** Format with one section, sign handled by the caller. */
const applyMaskSection = (value: number, section: string): string => {
  type Token = { kind: 'literal' | 'digit'; text: string };
  const tokens: Token[] = [];
  let quote = '';
  let literal = '';
  const flush = (): void => {
    if (literal) {
      tokens.push({ kind: 'literal', text: literal });
      literal = '';
    }
  };
  for (let i = 0; i < section.length; i++) {
    const c = section[i];
    if (quote) {
      if (c === quote) {
        quote = '';
      } else {
        literal += c;
      }
    } else if (c === '"' || c === '\'') {
      quote = c;
    } else if (c === '\\' && i + 1 < section.length) {
      literal += section[++i];
    } else if ('0#.,'.includes(c)) {
      flush();
      tokens.push({ kind: 'digit', text: c });
    } else {
      literal += c;
    }
  }
  flush();
  const pattern = tokens.filter((t) => t.kind === 'digit').map((t) => t.text).join('');
  if (!pattern.replace(/[.,]/g, '')) {
    return tokens.map((t) => t.text).join('');
  }
  let scaled = section.replace(/"[^"]*"|'[^']*'|\\./g, '').includes('%') ? value * 100 : value;
  const dot = pattern.indexOf('.');
  let intPattern = dot < 0 ? pattern : pattern.slice(0, dot);
  const fracPattern = dot < 0 ? '' : pattern.slice(dot + 1).replace(/,/g, '');
  // Commas right before the point (or the end) scale by 1000 each.
  while (intPattern.endsWith(',')) {
    scaled /= 1000;
    intPattern = intPattern.slice(0, -1);
  }
  const grouping = intPattern.includes(',');
  const minInt = (intPattern.match(/0/g) ?? []).length;
  const minFrac = (fracPattern.match(/0/g) ?? []).length;
  const maxFrac = fracPattern.length;
  const fixed = Math.abs(scaled).toFixed(maxFrac);
  let [intPart, fracPart = ''] = fixed.split('.');
  while (fracPart.length > minFrac && fracPart.endsWith('0')) {
    fracPart = fracPart.slice(0, -1);
  }
  if (intPart === '0' && minInt === 0) {
    intPart = '';
  }
  intPart = intPart.padStart(minInt, '0');
  if (grouping) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const digits = fracPart ? `${intPart}.${fracPart}` : intPart;
  const firstDigit = tokens.findIndex((t) => t.kind === 'digit');
  const lastDigit = tokens.length - 1 - [...tokens].reverse().findIndex((t) => t.kind === 'digit');
  const before = tokens.slice(0, firstDigit).map((t) => t.text).join('');
  const after = tokens.slice(lastDigit + 1).map((t) => t.text).join('');
  return `${before}${digits}${after}`;
};

/**
 * VB `Format(value, mask)` for the User Defined samples and Check Format (`:2462-2464`, `:3034-3049`): the .NET custom
 * numeric format subset `0 # . , %`, quoted / escaped literals and `;` sections. Display only.
 */
export const formatNumberMask = (value: number, mask: string): string => {
  if (!(mask ?? '').trim()) {
    return '';
  }
  const sections = maskSections(mask);
  if (value < 0 && sections.length > 1 && sections[1] !== '') {
    return applyMaskSection(-value, sections[1]);
  }
  if (value === 0 && sections.length > 2 && sections[2] !== '') {
    return applyMaskSection(0, sections[2]);
  }
  const text = applyMaskSection(Math.abs(value), sections[0]);
  // One section: a negative value gets a leading minus unless it rounded to zero.
  return value < 0 && /[1-9]/.test(text) ? `-${text}` : text;
};

/**
 * VB `FormatNumber` / `FormatCurrency` / `FormatPercent` with legacy's tri-state options, en-US conventions for
 * `Default` (leading zero yes, parentheses no, grouping yes). Display only — the report server does the real
 * formatting. Unlike legacy (`:2430`), grouping "Yes" really groups.
 */
export const formatNumericSample = (value: number, state: NumericFormatState): string => {
  if (state.type === NumericTypes.UserDefined) {
    return formatNumberMask(value, state.mask);
  }
  const digits = Math.max(0, Math.min(20, Math.trunc(state.digits || 0)));
  const scaled = state.type === NumericTypes.Percent ? value * 100 : value;
  let text = Math.abs(scaled).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: state.grpDigit !== NumericTypeGrpDigits.No,
  });
  if (state.leadingZero === NumericTypeLeadZero.No && text.startsWith('0.')) {
    text = text.slice(1);
  }
  if (state.type === NumericTypes.Currency) {
    text = `$${text}`;
  } else if (state.type === NumericTypes.Percent) {
    text = `${text}%`;
  }
  const negative = scaled < 0 && Number(Math.abs(scaled).toFixed(digits)) !== 0;
  if (!negative) {
    return text;
  }
  return state.useParen === NumericTypeUseParen.Yes ? `(${text})` : `-${text}`;
};

// ---------------------------------------------------------------------------------------------------------------
// Date
// ---------------------------------------------------------------------------------------------------------------

/** The Date tab's controls. */
export interface DateFormatState {
  order: DateOrders;
  month: MonthFormats;
  day: DayFormats;
  year: YearFormats;
  dowType: DayofWeekTypes;
  dowPosition: DayofWeekPositions;
  dowSeparator: string;
  dowEnclosure: string;
  prefix: string;
  first: string;
  second: string;
  suffix: string;
}

export const DATE_ORDER_OPTIONS: { key: DateOrders; text: string }[] = [
  { key: DateOrders.MDY, text: 'MDY' },
  { key: DateOrders.DMY, text: 'DMY' },
  { key: DateOrders.YMD, text: 'YMD' },
];
export const MONTH_FORMAT_OPTIONS: MonthFormats[] = ['M', 'MM', 'MMM', 'MMMM', 'None'];
export const DAY_FORMAT_OPTIONS: DayFormats[] = ['d', 'dd', 'None'];
export const YEAR_FORMAT_OPTIONS: YearFormats[] = ['yy', 'yyyy', 'None'];
export const DAY_OF_WEEK_TYPE_OPTIONS: DayofWeekTypes[] = ['ddd', 'dddd', 'None'];
export const DAY_OF_WEEK_POSITION_OPTIONS: DayofWeekPositions[] = ['Trailing', 'Leading'];
export const DAY_OF_WEEK_ENCLOSURE_OPTIONS = ['None', '()', '[]'];

/** The Date tab from the stored formats (`DateValuesSet`, `:2353-2396`). */
export const dateStateFrom = (cf: ReporTrackCustomFormats): DateFormatState => ({
  order: cf?.DateOrder ?? DateOrders.MDY,
  month: cf?.MonthFormat ?? MonthFormats.M,
  day: cf?.DayFormat ?? DayFormats.D,
  year: cf?.YearFormat ?? YearFormats.Yyyy,
  dowType: cf?.DayofWeekType ?? DayofWeekTypes.None,
  dowPosition: cf?.DayofWeekPosition ?? DayofWeekPositions.Leading,
  dowSeparator: cf?.SeparatorDayofWeek ?? '',
  dowEnclosure: DAY_OF_WEEK_ENCLOSURE_OPTIONS.includes(cf?.DayofWeekEncl ?? '') ? cf.DayofWeekEncl : 'None',
  prefix: cf?.SeparatorPrefix ?? '',
  first: cf?.SeparatorFirst ?? '',
  second: cf?.SeparatorSecond ?? '',
  suffix: cf?.SeparatorSuffix ?? '',
});

/**
 * The date format code — `DateSetup` (`:2090-2250`), ported literally: quoted prefix, a leading day of week (with its
 * enclosure and separator), the three parts in the chosen order each followed by its quoted separator, the trailing
 * separator removed when the last part is None, a trailing day of week, a quoted suffix.
 */
export const buildDateFormatCode = (s: DateFormatState): string => {
  const prefix = escapeLiteral(s.prefix);
  const dowSep = escapeLiteral(s.dowSeparator);
  const first = escapeLiteral(s.first);
  const second = escapeLiteral(s.second);
  const suffix = escapeLiteral(s.suffix);

  let code = prefix ? quoted(prefix) : '';
  let dow = '';
  let separator = '';
  if (s.dowType && s.dowType !== DayofWeekTypes.None) {
    separator = dowSep ? quoted(dowSep) : '';
    dow = s.dowEnclosure && s.dowEnclosure !== 'None' ? `${s.dowEnclosure[0]}${s.dowType}${s.dowEnclosure[1]}` : s.dowType;
  }
  if (s.dowPosition === DayofWeekPositions.Leading) {
    code += separator ? dow + separator : dow;
  }

  const day = s.day ?? 'None';
  const month = s.month ?? 'None';
  const year = s.year ?? 'None';
  const [o1, o2, o3] =
    s.order === DateOrders.DMY ? [day, month, year] : s.order === DateOrders.YMD ? [year, month, day] : [month, day, year];

  if (o1 !== 'None') {
    code += first ? o1 + quoted(first) : o1;
  }
  if (o2 !== 'None') {
    code += second ? o2 + quoted(second) : o2;
  }
  if (o3 !== 'None') {
    code += o3;
  } else if (o2 === 'None') {
    if (o1 !== 'None' && first) {
      code = code.slice(0, code.length - (first.length + 2));
    }
  } else if (second) {
    code = code.slice(0, code.length - (second.length + 2));
  }

  if (s.dowPosition === DayofWeekPositions.Trailing) {
    code += separator ? separator + dow : dow;
  }
  if (suffix) {
    code += quoted(suffix);
  }
  return code;
};

/** The members the Date tab writes (`DateFormatCodeBuild`, `:2034-2089`) — separators as typed. */
export const datePatch = (s: DateFormatState): Partial<ReporTrackCustomFormats> => ({
  MonthFormat: s.month,
  DayFormat: s.day,
  YearFormat: s.year,
  DayofWeekType: s.dowType,
  DayofWeekPosition: s.dowPosition,
  SeparatorDayofWeek: stripQuotes(s.dowSeparator),
  DayofWeekEncl: s.dowEnclosure,
  SeparatorPrefix: stripQuotes(s.prefix),
  SeparatorFirst: stripQuotes(s.first),
  SeparatorSecond: stripQuotes(s.second),
  SeparatorSuffix: stripQuotes(s.suffix),
  DateOrder: s.order,
});

// ---------------------------------------------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------------------------------------------

/** The Time tab's controls. */
export interface TimeFormatState {
  clock: '12hr' | '24hr';
  hour: HourFormats;
  minute: MinuteFormats;
  second: SecondFormats;
  hourMinuteSeparator: string;
  minuteSecondSeparator: string;
  symbol: string;
  symbolPosition: ClockTypeSymbolPositions;
}

export const CLOCK_TYPE_OPTIONS = [
  { key: '12hr', text: '12 Hour' },
  { key: '24hr', text: '24 Hour' },
];
export const HOUR_FORMAT_OPTIONS: HourFormats[] = ['h', 'hh', 'None'];
export const MINUTE_FORMAT_OPTIONS: MinuteFormats[] = ['mm', 'None'];
export const SECOND_FORMAT_OPTIONS: SecondFormats[] = ['ss', 'None'];
export const CLOCK_SYMBOL_OPTIONS = ['AM/PM', 'A/P'];
export const CLOCK_SYMBOL_POSITION_OPTIONS: ClockTypeSymbolPositions[] = ['Leading', 'Trailing'];

/** The Time tab from the stored formats (`TimeValuesSet`, `:2616-2656`). */
export const timeStateFrom = (cf: ReporTrackCustomFormats): TimeFormatState => ({
  clock: cf?.ClockType === '12hr' ? '12hr' : '24hr',
  hour: cf?.HourFormat ?? HourFormats.Hh,
  minute: cf?.MinuteFormat ?? MinuteFormats.Mm,
  second: cf?.SecondFormat ?? SecondFormats.None,
  hourMinuteSeparator: cf?.SeparatorHourMinute ?? ':',
  minuteSecondSeparator: cf?.SeparatorMinuteSecond ?? ':',
  symbol: cf?.ClockTypeSymbol === 'A/P' ? 'A/P' : 'AM/PM',
  symbolPosition: cf?.ClockTypeSymbolPosition ?? ClockTypeSymbolPositions.Trailing,
});

/**
 * The time format code — `FormatTime` (`:2672-2790`) as `TimeFormatCodeBuild` (`:2299-2352`) uses it: hour, minute and
 * second joined by their quoted separators, the clock symbol before or after (12 hour), then AM/PM → `tt`, A/P → `t`,
 * and every `h` → `H` for 24 hour.
 */
export const buildTimeFormatCode = (s: TimeFormatState): string => {
  const hm = escapeLiteral(s.hourMinuteSeparator);
  const ms = escapeLiteral(s.minuteSecondSeparator);
  let code = '';
  if (s.hour !== 'None') {
    code = s.hour;
    if (s.minute !== 'None') {
      code += quoted(hm) + s.minute;
      if (s.second !== 'None') {
        code += quoted(ms) + s.second;
      }
    } else if (s.second !== 'None') {
      code += quoted(ms) + s.second;
    }
  } else if (s.minute !== 'None') {
    code = s.minute;
    if (s.second !== 'None') {
      code += quoted(ms) + s.second;
    }
  } else if (s.second !== 'None') {
    code = s.second;
  }
  if (s.clock === '12hr') {
    const symbol = s.symbol || 'AM/PM';
    code = s.symbolPosition === ClockTypeSymbolPositions.Leading ? `${symbol} ${code}` : `${code} ${symbol}`;
  }
  code = code.replace('AM/PM', 'tt').replace('A/P', 't');
  return s.clock === '24hr' ? code.replace(/h/g, 'H') : code;
};

/** The members the Time tab writes (`TimeFormatCodeBuild`, `:2310-2345`). */
export const timePatch = (s: TimeFormatState): Partial<ReporTrackCustomFormats> => ({
  ClockType: s.clock,
  ClockTypeSymbol: s.clock === '12hr' ? s.symbol || 'AM/PM' : '',
  ClockTypeSymbolPosition: s.clock === '12hr' ? s.symbolPosition : ClockTypeSymbolPositions.Trailing,
  HourFormat: s.hour,
  MinuteFormat: s.minute,
  SecondFormat: s.second,
  SeparatorHourMinute: stripQuotes(s.hourMinuteSeparator),
  SeparatorMinuteSecond: stripQuotes(s.minuteSecondSeparator),
});

/**
 * `DateTimeFormat` on save (`FormDataSave`, `:2826-2847`): Date → the date code, TimeAsString → the time code,
 * Moment → date code + " " + time code.
 */
export const dateTimeFormatFor = (dataType: number, date: DateFormatState, time: TimeFormatState): string => {
  switch (dataType) {
    case SqlDataType.Moment:
      return `${buildDateFormatCode(date)} ${buildTimeFormatCode(time)}`;
    case SqlDataType.Date:
      return buildDateFormatCode(date);
    case SqlDataType.TimeAsString:
      return buildTimeFormatCode(time);
    default:
      return '';
  }
};

// ---------------------------------------------------------------------------------------------------------------
// Samples — a .NET custom date/time format renderer (invariant culture), display only
// ---------------------------------------------------------------------------------------------------------------

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * `DateTime.ToString(code, InvariantInfo)` for the custom specifiers legacy's tabs produce (`d M y h H m s t`, quoted
 * and escaped literals). A lone `M` or `d` reads as the month / day number, as legacy's sample special-cases (`:2218-2236`).
 */
export const formatDateTimeSample = (date: Date, code: string): string => {
  let out = '';
  let i = 0;
  const pad = (n: number, width: number): string => String(n).padStart(width, '0');
  while (i < (code ?? '').length) {
    const c = code[i];
    if (c === '\'' || c === '"') {
      const end = code.indexOf(c, i + 1);
      out += end < 0 ? code.slice(i + 1) : code.slice(i + 1, end);
      i = end < 0 ? code.length : end + 1;
      continue;
    }
    if (c === '\\' && i + 1 < code.length) {
      out += code[i + 1];
      i += 2;
      continue;
    }
    let run = 1;
    while ('dMyhHmst'.includes(c) && code[i + run] === c) {
      run++;
    }
    const hours12 = date.getHours() % 12 || 12;
    switch (c) {
      case 'd':
        out += run === 1 ? String(date.getDate()) : run === 2 ? pad(date.getDate(), 2) : run === 3 ? DAY_NAMES[date.getDay()].slice(0, 3) : DAY_NAMES[date.getDay()];
        break;
      case 'M':
        out += run === 1 ? String(date.getMonth() + 1) : run === 2 ? pad(date.getMonth() + 1, 2) : run === 3 ? MONTH_NAMES[date.getMonth()].slice(0, 3) : MONTH_NAMES[date.getMonth()];
        break;
      case 'y':
        out += run === 1 ? String(date.getFullYear() % 100) : run === 2 ? pad(date.getFullYear() % 100, 2) : pad(date.getFullYear(), run);
        break;
      case 'h':
        out += run === 1 ? String(hours12) : pad(hours12, 2);
        break;
      case 'H':
        out += run === 1 ? String(date.getHours()) : pad(date.getHours(), 2);
        break;
      case 'm':
        out += run === 1 ? String(date.getMinutes()) : pad(date.getMinutes(), 2);
        break;
      case 's':
        out += run === 1 ? String(date.getSeconds()) : pad(date.getSeconds(), 2);
        break;
      case 't': {
        const ampm = date.getHours() < 12 ? 'AM' : 'PM';
        out += run === 1 ? ampm[0] : ampm;
        break;
      }
      default:
        out += c;
    }
    i += run;
  }
  return out;
};
