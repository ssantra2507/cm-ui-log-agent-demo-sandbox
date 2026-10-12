import { WordField } from 'projects/cm-midas-api/model/wordField';

/** Legacy "User Defined" row text (`DateTimeFormat.vb:384-386`). */
export const USER_DEFINED_FORMAT = 'User Defined';

/** Date formats offered when the field name contains DATE, in legacy order (`DateTimeFormat.vb:227-327`). */
export const DATE_FORMATS: readonly string[] = [
  'M/d/yyyy',
  'M/d/yy',
  'MMMM d, yyyy',
  'dddd, MMMM d, yyyy',
  'MMMM d',
  'd MMMM yyyy',
  'MMM d, yyyy',
  'MMM d, yy',
  'MMM d',
  'd-MMM-yy',
  'yyyy-MM-d',
  'M.d.yyyy',
  'M.d.yy',
];

/** Added when the name contains both DATE and TIME (`DateTimeFormat.vb:329-358`). */
export const DATE_TIME_FORMATS: readonly string[] = [
  'MMMM d, yyyy h:mm tt',
  'dddd, MMMM d, yyyy h:mm tt',
  'M/d/yyyy h:mm tt',
  'M/d/yyyy h:mm:ss tt',
];

/** Added when the name contains TIME (`DateTimeFormat.vb:360-382`). */
export const TIME_FORMATS: readonly string[] = ['H:mm', 'H:mm:ss', 'h:mm tt', 'h:mm:ss tt'];

/** One row of the formats list: the sample text shown and the format it applies (`DateTimeFormat.vb:387-394`). */
export interface DateTimeFormatOption {
  sample: string;
  format: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TOKEN = /dddd|ddd|dd|d|MMMM|MMM|MM|M|yyyy|yy|HH|H|hh|h|mm|ss|tt|'[^']*'|\\.|./g;

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** .NET custom date/time formatting (en-US) for exactly the legacy patterns; VB `Format(dt, s)` (`DateTimeFormat.vb:118`). */
export const formatDotNet = (date: Date, format: string): string => {
  if (!format) {
    return '';
  }
  const hours12 = date.getHours() % 12 || 12;
  return format.replace(TOKEN, (token) => {
    switch (token) {
      case 'dddd':
        return DAYS[date.getDay()];
      case 'ddd':
        return DAYS[date.getDay()].slice(0, 3);
      case 'dd':
        return pad2(date.getDate());
      case 'd':
        return String(date.getDate());
      case 'MMMM':
        return MONTHS[date.getMonth()];
      case 'MMM':
        return MONTHS[date.getMonth()].slice(0, 3);
      case 'MM':
        return pad2(date.getMonth() + 1);
      case 'M':
        return String(date.getMonth() + 1);
      case 'yyyy':
        return String(date.getFullYear()).padStart(4, '0');
      case 'yy':
        return pad2(date.getFullYear() % 100);
      case 'HH':
        return pad2(date.getHours());
      case 'H':
        return String(date.getHours());
      case 'hh':
        return pad2(hours12);
      case 'h':
        return String(hours12);
      case 'mm':
        return pad2(date.getMinutes());
      case 'ss':
        return pad2(date.getSeconds());
      case 'tt':
        return date.getHours() < 12 ? 'AM' : 'PM';
      default:
        if (token.startsWith('\'')) {
          return token.slice(1, -1);
        }
        return token.startsWith('\\') ? token.slice(1) : token;
    }
  });
};

/** The format rows for a field, by its NAME (`SetUpFormatsGrid`, `DateTimeFormat.vb:219-407`); duplicate samples dropped as legacy's hashtable does. */
export const formatOptionsFor = (fieldName: string, now: Date = new Date()): DateTimeFormatOption[] => {
  const upper = (fieldName ?? '').toUpperCase();
  const isDate = upper.includes('DATE');
  const isTime = upper.includes('TIME');
  const formats: string[] = [];
  if (isDate) {
    formats.push(...DATE_FORMATS);
  }
  if (isTime) {
    if (isDate) {
      formats.push(...DATE_TIME_FORMATS);
    }
    formats.push(...TIME_FORMATS);
  }
  const seen = new Set<string>();
  const options: DateTimeFormatOption[] = [];
  formats.forEach((format) => {
    const sample = formatDotNet(now, format);
    if (!seen.has(sample)) {
      seen.add(sample);
      options.push({ sample, format });
    }
  });
  options.push({ sample: USER_DEFINED_FORMAT, format: '' });
  return options;
};

/** `FieldCode` legacy writes for a merge field (`FormatFieldCode`, `ReporTrack.vb:2925-2930`). */
export const wordFieldCode = (mergeName: string): string => ` MERGEFIELD ${mergeName} `;

/** The merge name back out of a `FieldCode`. */
export const mergeNameOfFieldCode = (fieldCode: string): string =>
  (fieldCode ?? '').trim().replace(/^MERGEFIELD\s+/i, '').trim().replace(/^["']|["']$/g, '');

/** A default-field `WordField` exactly as `GetDefaultFields` builds it (`ReporTrack.vb:7404-7425`). */
export const newDefaultWordField = (mergeName: string, reportName: string, order: number, format = ''): WordField => {
  let name = mergeName;
  if (!name.toUpperCase().endsWith('_COL')) {
    name = name.replace(/_/g, ' ');
  }
  const displayName = name.replace(/\.\.\./g, '');
  let width = 100;
  if (displayName.toUpperCase().includes('DATE')) {
    width = 60;
  }
  if (displayName.toUpperCase().includes('NAME') || displayName.toUpperCase().endsWith('_COL')) {
    width = 150;
  }
  return {
    ReportName: reportName,
    FieldCode: wordFieldCode(mergeName),
    FieldFormatString: format,
    DisplayName: displayName,
    DocumentListVisible: true,
    DocumentListCaption: '',
    DocumentListColumnWidth: width,
    DocumentListOrder: order,
  };
};
