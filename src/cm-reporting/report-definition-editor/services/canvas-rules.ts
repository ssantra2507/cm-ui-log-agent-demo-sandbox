import { ReporTrackCustomFormats } from 'projects/cm-midas-api/model/reporTrackCustomFormats';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import {
  ARGB_BLACK,
  ExcelDataType,
  GroupTotalType,
  groupSectionName,
  horizontalPaddingToInches,
  isColumnPlacement,
  isGroupSectionName,
  Justification,
  normalizeInches,
  OrderType,
  ReportItemType,
  ReportStyle,
  SectionName,
  SPECIAL_FORMAT_CODES,
  SpecialFieldOption,
} from './report-canvas-data';

/**
 * Canvas item rules (§6 Phase 7) — legacy `SQLReporting/ReporTrack.vb` (`UseFieldPickerData` `:4222-4374`,
 * `BuildCustomField` `:6405-6426`, `BuildSpecialFieldReportItem` `:6428-6502`, delete `:5142-5166`, `CreateNewSection`
 * `:5117-5140`) and `Reporting/ReporTrackReport.vb` (`AdjustTabularDetailFields` `:164-194`). Pure functions over the
 * persisted `ReporTrack_Report` shape — nothing here is presentation.
 *
 * Identity: every item carries a unique non-zero OID. New items get a negative temporary one (`tempOid`); links
 * (`AssociatedReportItemOID`, `ContainerReportItemOID`) point at those, and the server's `RenumberReportItems` maps them
 * to legacy's 1..N on save — the first-save identity spike.
 */

/** Legacy `ReporTrack_SQLDataType` by NUMBER (`ServerClasses.vb:13880-13889`). */
export enum SqlDataType {
  StringValue = 0,
  Integer = 1,
  Numeric = 2,
  Date = 3,
  Moment = 4,
  TimeAsString = 5,
  CombinedField = 6,
  DateTime = 7,
}

/** The persisted `ReporTrack_SQLDataType` NAMES → numbers (the member legacy calls `String` is `StringValue` here). */
const SQL_DATA_TYPE_BY_NAME: Readonly<Record<string, SqlDataType>> = {
  ['String']: SqlDataType.StringValue,
  Integer: SqlDataType.Integer,
  Numeric: SqlDataType.Numeric,
  Date: SqlDataType.Date,
  Moment: SqlDataType.Moment,
  TimeAsString: SqlDataType.TimeAsString,
  CombinedField: SqlDataType.CombinedField,
  DateTime: SqlDataType.DateTime,
};

/** A `ReporTrack_SQLDataType` name → its number (`String` when unknown). */
export const sqlDataTypeFromName = (name: string): SqlDataType => SQL_DATA_TYPE_BY_NAME[name ?? ''] ?? SqlDataType.StringValue;

/** Raw IRIS field types (`FILEMANDATE`, `CSQLDATETIME`, …) → numbers, as `ReportConversion.GetSQLDataType` maps them. */
const SQL_DATA_TYPE_BY_IRIS_TYPE: Readonly<Record<string, SqlDataType>> = {
  CHARACTER: SqlDataType.StringValue,
  CURRENCY: SqlDataType.Numeric,
  NUMERIC: SqlDataType.Numeric,
  DATE: SqlDataType.Date,
  FILEMANDATE: SqlDataType.Date,
  DATETIME: SqlDataType.DateTime,
  CSQLDATETIME: SqlDataType.DateTime,
  'DATATYPE.MOMENT': SqlDataType.DateTime,
  TIMESTAMP: SqlDataType.DateTime,
  TIME: SqlDataType.TimeAsString,
  MOMENT: SqlDataType.Moment,
  INTEGER: SqlDataType.Integer,
  ID: SqlDataType.Integer,
};

/** A data-source field's `SQLDataType` — a raw IRIS type, or an enum name — → its number (`String` when unknown). */
export const fieldSqlDataType = (sqlDataType: string): SqlDataType =>
  SQL_DATA_TYPE_BY_IRIS_TYPE[(sqlDataType ?? '').toUpperCase()] ?? sqlDataTypeFromName(sqlDataType);

/** Field `SQLDataType` (a name) → the item's numeric `DataType` (`Reporting/ReportItem.vb:110-120`). */
export const itemDataType = (field: ReporTrackDataSourceField): number =>
  field?.TimeAsText ? SqlDataType.TimeAsString : sqlDataTypeFromName(field?.SQLDataType ?? 'String');

/** A new item's custom formats — legacy `New CustomFormats` defaults (`Reporting/CustomFormats.vb:7-61`). */
export const defaultCustomFormats = (): ReporTrackCustomFormats => ({
  ClockTypeSymbol: 'AM/PM',
  ClockTypeSymbolPosition: 'Trailing',
  ClockType: '24hr',
  CustomNumber: false,
  DateOrder: 'MDY',
  DateTimeFormat: '',
  DayFormat: 'd',
  DayofWeekPosition: 'Leading',
  DayofWeekType: 'None',
  DayofWeekEncl: 'None',
  GrpDigit: 'Default',
  HourFormat: 'hh',
  LeadingZero: 'Yes',
  MinuteFormat: 'mm',
  MonthFormat: 'M',
  NbrDigits: 0,
  NbrType: 'Numeric',
  SecondFormat: 'None',
  SeparatorDayofWeek: '',
  SeparatorPrefix: '',
  SeparatorFirst: '/',
  SeparatorSecond: '/',
  SeparatorSuffix: '',
  SeparatorHourMinute: ':',
  SeparatorMinuteSecond: ':',
  UseParen: 'Default',
  UsrDefNbrFmtMask: '',
  YearFormat: 'yyyy',
});

/** Measures text width in inches for a font — legacy `(MeasureString(text, font).Width + 10) / DpiX` (`:4266`). */
export type TextMeasurer = (text: string, family: string, sizePt: number) => number;

/** Canvas-based measurer at the CSS 96 px/in density (the density the canvas renders at). */
export const canvasTextMeasurer: TextMeasurer = (text, family, sizePt) => {
  let px = (text ?? '').length * (sizePt || 10) * 0.6;
  try {
    const context = document.createElement('canvas').getContext('2d');
    if (context) {
      context.font = `${sizePt || 10}pt ${family || 'Courier New'}`;
      px = context.measureText(text ?? '').width;
    }
  } catch {
    // Fall back to the estimate above.
  }
  return (px + 10) / 96;
};

/** A section (band) and its item. */
export interface CanvasSection {
  name: string;
  item: ReporTrackReportItem;
  isGroup: boolean;
}

/**
 * The bands in legacy's section-list order (`ReporTrack.vb:2706-2720`): Page Header, Details, group footers innermost
 * first (highest `OrderPrecedence` first), Grand Total, Page Footer.
 */
export const sectionsOf = (report: ReporTrackReport): CanvasSection[] => {
  const items = report?.ReportItems ?? [];
  const sections = items.filter((i) => i?.Type === ReportItemType.Section);
  const byName = (name: string): CanvasSection[] =>
    sections.filter((s) => s.SectionName === name).map((item) => ({ name, item, isGroup: false }));
  const groups = sections
    .filter((s) => isGroupSectionName(s.SectionName))
    .sort((a, b) => (b.OrderPrecedence ?? 0) - (a.OrderPrecedence ?? 0))
    .map((item) => ({ name: item.SectionName, item, isGroup: true }));
  return [
    ...byName(SectionName.PageHeader),
    ...byName(SectionName.Details),
    ...groups,
    ...byName(SectionName.GrandTotal),
    ...byName(SectionName.PageFooter),
  ];
};

/** The items inside a section. */
export const itemsIn = (report: ReporTrackReport, sectionOid: number): ReporTrackReportItem[] =>
  (report?.ReportItems ?? []).filter((i) => i && i.Type !== ReportItemType.Section && i.ContainerReportItemOID === sectionOid);

/**
 * Give every item with OID 0 a unique temporary (negative) OID so links can name it. A saved report's items already
 * carry childsub OIDs (`OnOpen^mmReporTrackItem`); a new report's four sections do not.
 */
export const ensureItemIdentity = (report: ReporTrackReport, nextTempOid: () => number): ReporTrackReport => {
  if (!(report?.ReportItems ?? []).some((i) => !i?.OID)) {
    return report;
  }
  return { ...report, ReportItems: report.ReportItems.map((i) => (i?.OID ? i : { ...i, OID: nextTempOid() })) };
};

/** Whether the band lays fields out as label/data columns (legacy: Tabular Details only — user decision C-4). */
export const bandIsTabular = (report: ReporTrackReport, section: CanvasSection): boolean =>
  isColumnPlacement(report?.ReportStyle ?? ReportStyle.Tabular, section?.name ?? '');

/** The printable page width in inches — landscape swaps the dimensions (`ReporTrack.vb:4552-4553`). */
export const pageWidthInches = (report: ReporTrackReport): number =>
  report?.Landscape ? (report.PageLength ?? 11) : (report?.PageWidth ?? 8.5);

/**
 * `AdjustTabularDetailFields` (`ReporTrackReport.vb:164-194`): Details labels left to right from MarginLeft, each at the
 * previous label's X + Width + padding/16; every data item copies its label's X and Width. Label Y 0, data Y 0.3.
 */
export const adjustTabularDetails = (report: ReporTrackReport): ReporTrackReport => {
  const details = sectionsOf(report).find((s) => s.name === SectionName.Details);
  if (!details || !bandIsTabular(report, details)) {
    return report;
  }
  const labels = itemsIn(report, details.item.OID)
    .filter((i) => i.Type === ReportItemType.Label)
    .sort((a, b) => (a.X ?? 0) - (b.X ?? 0));
  const padding = horizontalPaddingToInches(report.HorizontalFieldPadding ?? 1);
  const placed = new Map<number, { x: number; width: number }>();
  let x = report.MarginLeft ?? 0.25;
  labels.forEach((label) => {
    const width = label.Width ?? 1;
    placed.set(label.OID, { x: normalizeInches(x), width });
    x += width + padding;
  });
  const dataPlacement = new Map<number, { x: number; width: number }>();
  labels.forEach((label) => {
    if (label.AssociatedReportItemOID) {
      dataPlacement.set(label.AssociatedReportItemOID, placed.get(label.OID));
    }
  });
  return {
    ...report,
    ReportItems: report.ReportItems.map((item) => {
      const asLabel = placed.get(item.OID);
      if (asLabel) {
        return { ...item, X: asLabel.x, Y: 0, Width: asLabel.width };
      }
      const asData = dataPlacement.get(item.OID);
      return asData ? { ...item, X: asData.x, Y: 0.3, Width: asData.width } : item;
    }),
  };
};

/** Tabular column order: the Details labels by X, each with its data item. */
export interface TabularColumn {
  label: ReporTrackReportItem;
  data: ReporTrackReportItem | null;
}

export const tabularColumns = (report: ReporTrackReport, sectionOid: number): TabularColumn[] => {
  const items = itemsIn(report, sectionOid);
  return items
    .filter((i) => i.Type === ReportItemType.Label)
    .sort((a, b) => (a.X ?? 0) - (b.X ?? 0))
    .map((label) => ({ label, data: items.find((i) => i.OID === label.AssociatedReportItemOID) ?? null }));
};

/** Move a Details column from one position to another, then re-lay (legacy re-orders by X, `ReOrderReportItems`). */
export const reorderColumn = (report: ReporTrackReport, sectionOid: number, from: number, to: number): ReporTrackReport => {
  const columns = tabularColumns(report, sectionOid);
  if (from < 0 || from >= columns.length || to < 0 || to > columns.length || from === to) {
    return report;
  }
  const order = [...columns];
  const [moved] = order.splice(from, 1);
  order.splice(to > from ? to - 1 : to, 0, moved);
  const rank = new Map<number, number>(order.map((c, i) => [c.label.OID, i]));
  const reordered = {
    ...report,
    ReportItems: report.ReportItems.map((item) => (rank.has(item.OID) ? { ...item, X: rank.get(item.OID) } : item)),
  };
  return adjustTabularDetails(reordered);
};

/** Next free-form position in a band — legacy `GetNextX` (`:4613-4655`) with the right-margin wrap (`:4267-4270`). */
const nextFreePosition = (
  report: ReporTrackReport,
  sectionOid: number,
  neededWidth: number
): { x: number; y: number } => {
  const items = itemsIn(report, sectionOid);
  const left = report.MarginLeft ?? 0.25;
  if (!items.length) {
    return { x: left, y: 0 };
  }
  const rowY = Math.max(...items.map((i) => i.Y ?? 0));
  const onRow = items.filter((i) => (i.Y ?? 0) === rowY);
  const padding = horizontalPaddingToInches(report.HorizontalFieldPadding ?? 1);
  const x = Math.max(left, ...onRow.map((i) => (i.X ?? 0) + (i.Width ?? 0) + padding));
  const right = pageWidthInches(report) - (report.MarginRight ?? 0.25);
  return x + neededWidth > right ? { x: left, y: normalizeInches(rowY + 0.3) } : { x: normalizeInches(x), y: rowY };
};

/** A field about to be placed: its hop keys, name, last hop and flags — or a formula. */
export interface FieldToPlace {
  sourceData: string[];
  displayName: string;
  lastField: ReporTrackDataSourceField | null;
  hasMethod: boolean;
  formulaOid?: number;
  formulaResultType?: number;
  /** A field option (Occurring / Ordered By / Aggregate / Trim) — legacy `FieldPicker.SelectedRightClickCode`. */
  rightClickCode?: string;
  /** The table the option is evaluated against — legacy `FieldPicker.RightClickSourceSchemaTable`. */
  rightClickSourceSchemaTable?: string;
}

const baseItem = (report: ReporTrackReport, sectionOid: number, oid: number): ReporTrackReportItem => ({
  OID: oid,
  Visible: true,
  Justification: Justification.Left,
  ExcelDataType: ExcelDataType.General,
  SpecialFormatCode: '',
  // Legacy `ReportItem.vb:91` default (Courier New 10); items that carry their own font override these.
  Font: 'Courier New',
  FontSize: 10,
  FontStyle: 0,
  FontColor: ARGB_BLACK,
  OrderBy: OrderType.None,
  OrderPrecedence: 0,
  GroupTotalType: GroupTotalType.None,
  AssociatedReportItemOID: 0,
  ContainerReportItemOID: sectionOid,
  FormulaOID: 0,
  SourceData: [],
  RightClickCode: '',
  RightClickSourceSchemaTable: '',
  WordWrap: false,
  SuppressDuplicates: false,
  DisplayOnFirstPageOnly: false,
  DisplayOnLastPageOnly: false,
  HasMethod: false,
  HasCollection: false,
  CustomFormats: defaultCustomFormats(),
  Height: 0,
  Y: 0,
});

/**
 * Place a field — legacy `UseFieldPickerData` (`:4222-4374`) / `UseFormulaLibraryData` (`:4376-4520`): a Label item
 * (label font; free-form adds ":") paired through `AssociatedReportItemOID` with a data item (SQL data or formula field,
 * data font). Tabular Details: both share X/Width, label Y 0 / data Y 0.3, then the row is re-laid. Free-form: the data
 * item sits right of its label on the same row. `GroupTotalType` defaults to Count in Grand Total and group bands (`:4309`).
 */
export const placeField = (
  report: ReporTrackReport,
  section: CanvasSection,
  field: FieldToPlace,
  nextTempOid: () => number,
  measure: TextMeasurer = canvasTextMeasurer
): { report: ReporTrackReport; dataOid: number } => {
  const tabular = bandIsTabular(report, section);
  const labelOid = nextTempOid();
  const dataOid = nextTempOid();
  const labelText = tabular ? field.displayName : `${field.displayName}:`;
  const labelWidth = normalizeInches(measure(labelText, report.LabelFont, report.LabelFontSize ?? 10)) || 0.0625;
  const padding = horizontalPaddingToInches(report.HorizontalFieldPadding ?? 1);
  const at = tabular ? { x: 9999, y: 0 } : nextFreePosition(report, section.item.OID, labelWidth * 2 + padding);
  const totalType =
    section.name === SectionName.GrandTotal || isGroupSectionName(section.name) ? GroupTotalType.Count : GroupTotalType.None;
  const isCollection = /_COL$/i.test(field.lastField?.DisplayName ?? '');
  const label: ReporTrackReportItem = {
    ...baseItem(report, section.item.OID, labelOid),
    Type: ReportItemType.Label,
    DisplayName: labelText,
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    AssociatedReportItemOID: dataOid,
    X: at.x,
    Y: at.y,
    Width: labelWidth,
    DataType: SqlDataType.StringValue,
  };
  const data: ReporTrackReportItem = {
    ...baseItem(report, section.item.OID, dataOid),
    Type: field.formulaOid ? ReportItemType.FormulaField : ReportItemType.SqlDataField,
    DisplayName: field.displayName,
    Font: report.DataFont,
    FontSize: report.DataFontSize,
    FontStyle: report.DataFontStyle ?? 0,
    FontColor: report.DataFontColor,
    SourceData: field.formulaOid ? [] : [...field.sourceData],
    FormulaOID: field.formulaOid ?? 0,
    // `UseFieldPickerData` copies the picker's option code and its table onto the data item (`ReporTrack.vb:4298-4303`).
    RightClickCode: field.formulaOid ? '' : (field.rightClickCode ?? ''),
    RightClickSourceSchemaTable: field.formulaOid || !field.rightClickCode ? '' : (field.rightClickSourceSchemaTable ?? ''),
    HasMethod: field.hasMethod,
    HasCollection: isCollection,
    WordWrap: isCollection,
    GroupTotalType: totalType,
    YYNbrFormat: !!field.lastField?.YYNbrFormat,
    TimeAsText: !!field.lastField?.TimeAsText,
    DataType: field.formulaOid ? (field.formulaResultType ?? SqlDataType.Numeric) : itemDataType(field.lastField),
    X: tabular ? at.x : normalizeInches(at.x + labelWidth + padding),
    Y: tabular ? 0.3 : at.y,
    Width: labelWidth,
  };
  const next = { ...report, ReportItems: [...(report.ReportItems ?? []), label, data] };
  return { report: tabular ? adjustTabularDetails(next) : next, dataOid };
};

/** Insert Text — legacy `BuildCustomField` FreeText (`:6405-6426`): DisplayName "", label font, no pair. */
export const placeFreeText = (
  report: ReporTrackReport,
  section: CanvasSection,
  nextTempOid: () => number
): { report: ReporTrackReport; oid: number } => {
  const oid = nextTempOid();
  const at = nextFreePosition(report, section.item.OID, 0.5);
  const item: ReporTrackReportItem = {
    ...baseItem(report, section.item.OID, oid),
    Type: ReportItemType.FreeText,
    DisplayName: '',
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    X: at.x,
    Y: at.y,
    Width: 0.5,
    DataType: SqlDataType.StringValue,
  };
  return { report: { ...report, ReportItems: [...(report.ReportItems ?? []), item] }, oid };
};

/** Special-field DataType (`ReportItem.vb:110-142`). */
const specialDataType = (type: ReportItemType): number => {
  switch (type) {
    case ReportItemType.SpecialFieldPageNumber:
    case ReportItemType.SpecialFieldPageTotal:
    case ReportItemType.SpecialFieldPageNofM:
      return SqlDataType.Integer;
    case ReportItemType.SpecialFieldPrintDate:
      return SqlDataType.Date;
    case ReportItemType.SpecialFieldPrintDateTime:
      return SqlDataType.Moment;
    case ReportItemType.SpecialFieldPrintTime:
      return SqlDataType.TimeAsString;
    default:
      return SqlDataType.StringValue;
  }
};

/**
 * A special field — legacy `BuildSpecialFieldReportItem` (`:6428-6502`): DisplayName = the menu text, label font,
 * `SpecialFormatCode` only for the three date/time fields, WordWrap for CPT Notice / Confidentiality Statement /
 * Selection Criteria, and Grouped Value copies its band's `SourceData` and right-click fields.
 */
export const placeSpecialField = (
  report: ReporTrackReport,
  section: CanvasSection,
  option: SpecialFieldOption,
  nextTempOid: () => number,
  measure: TextMeasurer = canvasTextMeasurer
): { report: ReporTrackReport; oid: number } => {
  const oid = nextTempOid();
  const width = Math.max(0.5, normalizeInches(measure(option.text, report.LabelFont, report.LabelFontSize ?? 10)));
  const at = nextFreePosition(report, section.item.OID, width);
  const wraps = [
    ReportItemType.SpecialFieldCptNotice,
    ReportItemType.SpecialFieldConfidentialityStatement,
    ReportItemType.SpecialFieldSelectionCriteria,
  ].includes(option.type);
  const grouped = option.type === ReportItemType.SpecialFieldGroupedValue;
  const item: ReporTrackReportItem = {
    ...baseItem(report, section.item.OID, oid),
    Type: option.type,
    DisplayName: option.text,
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    SpecialFormatCode: SPECIAL_FORMAT_CODES[option.type] ?? '',
    WordWrap: wraps,
    SourceData: grouped ? [...(section.item.SourceData ?? [])] : [],
    RightClickCode: grouped ? (section.item.RightClickCode ?? '') : '',
    RightClickSourceSchemaTable: grouped ? (section.item.RightClickSourceSchemaTable ?? '') : '',
    X: at.x,
    Y: at.y,
    Width: width,
    DataType: specialDataType(option.type),
  };
  return { report: { ...report, ReportItems: [...(report.ReportItems ?? []), item] }, oid };
};

/**
 * Delete an item — legacy `mnuReportItem_Delete_Click` (`:5142-5166`): every label whose associated item is the one
 * deleted goes too; in Tabular Details deleting either half of a pair removes both, then the row is re-laid. In
 * free-form, deleting a label leaves its data item. No confirmation in legacy.
 */
export const removeItem = (report: ReporTrackReport, section: CanvasSection, oid: number): ReporTrackReport => {
  const items = report.ReportItems ?? [];
  const target = items.find((i) => i.OID === oid);
  if (!target) {
    return report;
  }
  const doomed = new Set<number>([oid]);
  items.forEach((i) => i.Type === ReportItemType.Label && i.AssociatedReportItemOID === oid && doomed.add(i.OID));
  const tabular = bandIsTabular(report, section);
  if (tabular && target.AssociatedReportItemOID) {
    doomed.add(target.AssociatedReportItemOID);
  }
  const next = { ...report, ReportItems: items.filter((i) => !doomed.has(i.OID)) };
  return tabular ? adjustTabularDetails(next) : next;
};

/** Patch one item. */
export const updateItem = (
  report: ReporTrackReport,
  oid: number,
  patch: Partial<ReporTrackReportItem>
): ReporTrackReport => ({
  ...report,
  ReportItems: (report.ReportItems ?? []).map((i) => (i.OID === oid ? { ...i, ...patch } : i)),
});

/**
 * Format Painter — legacy `ReportItemPanel` click with `mobjFormatPainter` set (`ReportItemPanel.vb:242-256`): the
 * target takes the source's font, colour, string format (alignment + word wrap) and special format code, and its
 * custom formats only when both have the same data type. Nothing else is copied.
 */
export const formatPainterPatch = (
  source: ReporTrackReportItem,
  target: ReporTrackReportItem
): Partial<ReporTrackReportItem> => ({
  Font: source.Font,
  FontSize: source.FontSize,
  FontStyle: source.FontStyle,
  FontColor: source.FontColor,
  Justification: source.Justification,
  WordWrap: source.WordWrap,
  SpecialFormatCode: source.SpecialFormatCode,
  ...((source.DataType ?? 0) === (target.DataType ?? 0) && source.CustomFormats
    ? { CustomFormats: { ...source.CustomFormats } }
    : {}),
});

/** `System.Drawing.FontStyle.ToString` — "Regular", or the set flags joined with ", " ("Bold, Italic"). */
const fontStyleText = (style: number): string => {
  const names = (
    [
      [1, 'Bold'],
      [2, 'Italic'],
      [4, 'Underline'],
      [8, 'Strikeout'],
    ] as const
  )
    // eslint-disable-next-line no-bitwise
    .filter(([flag]) => ((style ?? 0) & flag) === flag)
    .map(([, name]) => name);
  return names.length ? names.join(', ') : 'Regular';
};

/** Legacy enum member names, as `.ToString` prints them in the tooltip. */
const GROUP_TOTAL_TYPE_NAMES = ['None', 'Average', 'Count', 'DistinctCount', 'Max', 'Min', 'Sum'];
const EXCEL_DATA_TYPE_NAMES = ['General', 'Text', 'ExcelDate', 'Time', 'Numeric'];

/**
 * A placed item's hover text — legacy `GetMetaData` (`ReporTrack.vb:4684-4739`), with two agreed changes: no
 * "Data Type:" line (SQL Data Type is not shown in the web), and "Right-Click Code" reads "Field Option Code" (the web has
 * no right-click). Lines: `<table>.<name>`, `GroupTotalType:` (group bands only), `Field Option Code:`, `Formula Code:`,
 * `Excel Data Type:`, `Format Info:`, font and size, style.
 */
export const fieldMetaData = (
  item: ReporTrackReportItem,
  report: ReporTrackReport,
  formulaCode: (formulaOid: number) => string = () => ''
): string => {
  if (!item) {
    return '';
  }
  let table = '';
  const first = item.SourceData?.[0] ?? '';
  if (first) {
    const [schema, sqlTable] = first.split('.');
    table = sqlTable ?? '';
    const source = (report?.DataSources ?? []).find((ds) => ds.SQLSchema === schema && ds.SQLTableName === sqlTable);
    if (source?.DisplayName) {
      table = source.DisplayName;
    }
  }
  const container = (report?.ReportItems ?? []).find((i) => i.OID === item.ContainerReportItemOID);
  const lines = [`${table ? `${table}.` : ''}${item.DisplayName ?? ''}`];
  if ((container?.SectionName ?? '').startsWith('--')) {
    lines.push(`GroupTotalType: ${GROUP_TOTAL_TYPE_NAMES[item.GroupTotalType ?? 0] ?? item.GroupTotalType}`);
  }
  lines.push(`Field Option Code: ${item.RightClickCode ?? ''}`);
  lines.push(`Formula Code: ${item.FormulaOID ? (formulaCode(item.FormulaOID) ?? '') : ''}`);
  lines.push(`Excel Data Type: ${EXCEL_DATA_TYPE_NAMES[item.ExcelDataType ?? 0] ?? item.ExcelDataType}`);
  lines.push('Format Info:');
  lines.push(`${item.Font ?? ''} ${item.FontSize ?? ''}`);
  lines.push(fontStyleText(item.FontStyle ?? 0));
  return lines.join('\n');
};

/** Free-form move: snapped (1/16") and clamped to the page. */
export const moveItem = (report: ReporTrackReport, oid: number, x: number, y: number): ReporTrackReport => {
  const item = (report.ReportItems ?? []).find((i) => i.OID === oid);
  const maxX = Math.max(0, pageWidthInches(report) - (item?.Width ?? 0));
  return updateItem(report, oid, {
    X: normalizeInches(Math.min(Math.max(0, x), maxX)),
    Y: normalizeInches(Math.max(0, y)),
  });
};

/** Resize: free-form snaps one item; a Details column resizes label and data together, then re-lays. */
export const resizeItem = (
  report: ReporTrackReport,
  section: CanvasSection,
  oid: number,
  width: number
): ReporTrackReport => {
  const snapped = Math.max(0.0625, normalizeInches(width));
  if (!bandIsTabular(report, section)) {
    return updateItem(report, oid, { Width: snapped });
  }
  const items = report.ReportItems ?? [];
  const target = items.find((i) => i.OID === oid);
  const label = target?.Type === ReportItemType.Label ? target : items.find((i) => i.AssociatedReportItemOID === oid);
  if (!label) {
    return report;
  }
  return adjustTabularDetails(updateItem(report, label.OID, { Width: snapped }));
};

/** The `Schema.Table.Field` keys already placed in a band — the field picker renders them disabled (D-36). */
export const placedKeysIn = (report: ReporTrackReport, sectionOid: number): Set<string> =>
  new Set(
    itemsIn(report, sectionOid)
      .filter((i) => i.Type === ReportItemType.SqlDataField && !i.RightClickCode)
      .map((i) => (i.SourceData ?? []).join('|'))
      .filter((key) => !!key)
  );

/** The group sections in `OrderPrecedence` order (0 = outermost). */
export const groupSections = (report: ReporTrackReport): ReporTrackReportItem[] =>
  (report?.ReportItems ?? [])
    .filter((i) => i?.Type === ReportItemType.Section && isGroupSectionName(i.SectionName))
    .sort((a, b) => (a.OrderPrecedence ?? 0) - (b.OrderPrecedence ?? 0));

/**
 * Order by this field — legacy `CreateNewSection` (`:5117-5140`): a group section `--<DisplayName> (Footer)`, Type
 * Section, `OrderBy` Ascending, `OrderPrecedence` = the number of existing group sections, carrying the field's
 * SourceData / FormulaOID / right-click fields / YYNbrFormat; the field itself gets `OrderBy` Ascending. One level only
 * (§0a R-9): group sections never nest. A field already ordered is left as is.
 */
export const createGroupSection = (
  report: ReporTrackReport,
  field: ReporTrackReportItem,
  nextTempOid: () => number
): ReporTrackReport => {
  const name = groupSectionName(field.DisplayName ?? '');
  if ((report.ReportItems ?? []).some((i) => i.Type === ReportItemType.Section && i.SectionName === name)) {
    return report;
  }
  const section: ReporTrackReportItem = {
    ...baseItem(report, 0, nextTempOid()),
    Type: ReportItemType.Section,
    SectionName: name,
    DisplayName: '',
    OrderBy: OrderType.Ascending,
    OrderPrecedence: groupSections(report).length,
    SourceData: [...(field.SourceData ?? [])],
    FormulaOID: field.FormulaOID ?? 0,
    RightClickCode: field.RightClickCode ?? '',
    RightClickSourceSchemaTable: field.RightClickSourceSchemaTable ?? '',
    YYNbrFormat: !!field.YYNbrFormat,
    X: 0,
    Width: 0,
    DataType: field.DataType ?? SqlDataType.StringValue,
  };
  return updateItem({ ...report, ReportItems: [...(report.ReportItems ?? []), section] }, field.OID, {
    OrderBy: OrderType.Ascending,
  });
};

/** A group section and everything inside it, recursively (`PrepareToDeleteReportItem`, `ReportItem.vb:354-366`). */
export const groupSectionContents = (report: ReporTrackReport, sectionOid: number): number[] =>
  itemsIn(report, sectionOid).map((i) => i.OID);

/** Set group-section precedence from an ordered list of section OIDs (0 = outermost). */
export const reprecedence = (report: ReporTrackReport, orderedSectionOids: number[]): ReporTrackReport => {
  const rank = new Map<number, number>(orderedSectionOids.map((oid, i) => [oid, i]));
  return {
    ...report,
    ReportItems: (report.ReportItems ?? []).map((i) => (rank.has(i.OID) ? { ...i, OrderPrecedence: rank.get(i.OID) } : i)),
  };
};

/**
 * Remove a group section: the section, every item in it, and `OrderBy = None` on items with the same display name
 * (`OrderBy.vb:546-602`); the remaining sections are re-precedenced 0..n-1 in their current order.
 */
export const removeGroupSection = (report: ReporTrackReport, sectionOid: number): ReporTrackReport => {
  const section = (report.ReportItems ?? []).find((i) => i.OID === sectionOid);
  if (!section) {
    return report;
  }
  const fieldName = section.SectionName.substring(2, section.SectionName.length - ' (Footer)'.length);
  const doomed = new Set<number>([sectionOid, ...groupSectionContents(report, sectionOid)]);
  const remaining = (report.ReportItems ?? [])
    .filter((i) => !doomed.has(i.OID))
    .map((i) => (i.Type !== ReportItemType.Section && i.DisplayName === fieldName ? { ...i, OrderBy: OrderType.None } : i));
  return reprecedence({ ...report, ReportItems: remaining }, groupSections({ ...report, ReportItems: remaining }).map((s) => s.OID));
};

/** Set a group section's direction (`OrderBy` Ascending / Descending). */
export const setGroupDirection = (report: ReporTrackReport, sectionOid: number, direction: OrderType): ReporTrackReport =>
  updateItem(report, sectionOid, { OrderBy: direction });
