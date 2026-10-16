import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { defaultCustomFormats, fieldSqlDataType, SqlDataType, sqlDataTypeFromName } from '../../report-definition-editor/services/canvas-rules';
import {
  ExcelDataType,
  GroupTotalType,
  Justification,
  newReportSkeleton,
  OrderType,
  ReportItemType,
  SectionName,
  SPECIAL_FORMAT_CODES,
} from '../../report-definition-editor/services/report-canvas-data';
import { DocumentStyle } from './document-type';
import { mergeFieldName, mergeItemDisplayName, MergeFieldSource, specialMergeFieldName } from './merge-field-name';

/** Send-field prefixes legacy exempts from every Details rule (`ReporTrack.vb:3577-3583`). */
export const SEND_FIELD_PREFIXES: readonly string[] = [
  'EMailSend_',
  'FaxSend_',
  'FaxSendTo_',
  'SendFormat_',
  'SendFormatEMail_',
  'SendFormatFax_',
  'SendFormatFaxTo_',
];

/** True for an auto-send item (load-and-echo only, spec §9.20). */
export const isSendItem = (item: ReporTrackReportItem): boolean =>
  SEND_FIELD_PREFIXES.some((p) => (item?.DisplayName ?? '').startsWith(p));

/** A never-saved document: legacy's new-report defaults (`ReporTrackReport.vb:10-125`) with `ReportStyle` set (`ReporTrack.vb:7643`). */
export const newDocumentSkeleton = (name: string, style: DocumentStyle): ReporTrackReport => ({
  ...newReportSkeleton(name),
  ReportStyle: style,
});

/** The Details band item every document item is contained by (`ReporTrack.vb:4271`). */
export const detailsSection = (report: ReporTrackReport): ReporTrackReportItem | undefined =>
  (report?.ReportItems ?? []).find((i) => i?.Type === ReportItemType.Section && i?.SectionName === SectionName.Details);

/** Items contained by Details. */
export const detailItems = (report: ReporTrackReport): ReporTrackReportItem[] => {
  const details = detailsSection(report);
  return details ? (report.ReportItems ?? []).filter((i) => i && i.ContainerReportItemOID === details.OID) : [];
};

const baseDocumentItem = (detailsOid: number, oid: number): ReporTrackReportItem => ({
  OID: oid,
  Visible: true,
  Justification: Justification.Left,
  ExcelDataType: ExcelDataType.General,
  SpecialFormatCode: '',
  OrderBy: OrderType.None,
  OrderPrecedence: 0,
  GroupTotalType: GroupTotalType.None,
  AssociatedReportItemOID: 0,
  ContainerReportItemOID: detailsOid,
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
  X: 0,
  Y: 0,
  Width: 0.5,
});

/** A field picked in the Fields panel. */
export interface DocumentFieldPick extends MergeFieldSource {
  lastField: ReporTrackDataSourceField | null;
  hasMethod: boolean;
  rightClickSourceSchemaTable?: string;
}

/** Result of adding an item: the new definition and the MERGEFIELD to insert. */
export interface DocumentItemAdded {
  report: ReporTrackReport;
  mergeName: string;
}

/** True when the picked field is a collection / comment field (`ReporTrack.vb:4246`, `:4313`). */
export const isCollectionPick = (pick: { displayName: string }): boolean => /_COL$/i.test(pick?.displayName ?? '');

/** Data field — legacy's label + SQLDataField pair in Details, then the derived merge name (`ReporTrack.vb:4250-4346`). */
export const addDataField = (report: ReporTrackReport, pick: DocumentFieldPick, nextTempOid: () => number): DocumentItemAdded => {
  const details = detailsSection(report);
  const detailsOid = details?.OID ?? 0;
  const labelOid = nextTempOid();
  const dataOid = nextTempOid();
  const lastHopName = pick.lastField?.DisplayName ?? pick.displayName ?? '';
  const isCollection = /_COL$/i.test(lastHopName);
  const displayName = mergeItemDisplayName(pick);
  const label: ReporTrackReportItem = {
    ...baseDocumentItem(detailsOid, labelOid),
    Type: ReportItemType.Label,
    DisplayName: pick.displayName,
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    AssociatedReportItemOID: dataOid,
    DataType: SqlDataType.StringValue,
  };
  const data: ReporTrackReportItem = {
    ...baseDocumentItem(detailsOid, dataOid),
    Type: ReportItemType.SqlDataField,
    DisplayName: displayName,
    Font: report.DataFont,
    FontSize: report.DataFontSize,
    FontStyle: report.DataFontStyle ?? 0,
    FontColor: report.DataFontColor,
    SourceData: [...(pick.sourceData ?? [])],
    HasMethod: !!pick.hasMethod,
    HasCollection: isCollection,
    WordWrap: isCollection,
    RightClickCode: pick.rightClickCode ?? '',
    RightClickSourceSchemaTable: pick.rightClickCode ? (pick.rightClickSourceSchemaTable ?? '') : '',
    YYNbrFormat: !!pick.lastField?.YYNbrFormat,
    TimeAsText: !!pick.lastField?.TimeAsText,
    // Raw IRIS field types (`FILEMANDATE`, …), as the server's load-time rebuild maps them (`ReportItem.vb:110-120`).
    DataType: !pick.lastField
      ? SqlDataType.StringValue
      : pick.lastField.TimeAsText
        ? SqlDataType.TimeAsString
        : fieldSqlDataType(pick.lastField.SQLDataType ?? 'String'),
  };
  return {
    report: { ...report, ReportItems: [...(report.ReportItems ?? []), label, data] },
    mergeName: mergeFieldName(displayName),
  };
};

/** Formula field — label + FormulaField pair, merge name `$TR(DisplayName)` (`ReporTrack.vb:4376-4486`). */
export const addFormulaField = (report: ReporTrackReport, formula: ReporTrackFormula, nextTempOid: () => number): DocumentItemAdded => {
  const details = detailsSection(report);
  const detailsOid = details?.OID ?? 0;
  const labelOid = nextTempOid();
  const dataOid = nextTempOid();
  const name = formula?.DisplayName ?? '';
  const label: ReporTrackReportItem = {
    ...baseDocumentItem(detailsOid, labelOid),
    Type: ReportItemType.Label,
    DisplayName: name,
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    AssociatedReportItemOID: dataOid,
    DataType: SqlDataType.StringValue,
  };
  const data: ReporTrackReportItem = {
    ...baseDocumentItem(detailsOid, dataOid),
    Type: ReportItemType.FormulaField,
    DisplayName: name,
    Font: report.DataFont,
    FontSize: report.DataFontSize,
    FontStyle: report.DataFontStyle ?? 0,
    FontColor: report.DataFontColor,
    FormulaOID: formula?.OID ?? 0,
    DataType: sqlDataTypeFromName(formula?.ResultDataType ?? 'Numeric'),
  };
  return {
    report: { ...report, ReportItems: [...(report.ReportItems ?? []), label, data] },
    mergeName: mergeFieldName(name),
  };
};

/** One entry of the document Special fields ▾ menu (`ReporTrack.vb:2236-2335`, Help 10.11). */
export interface DocumentSpecialField {
  type: ReportItemType;
  /** Legacy menu text — the item `DisplayName` before "/" is removed (`ReporTrack.vb:6774`). */
  text: string;
  /** Present for the Report User ▸ submenu items. */
  group?: 'Report User';
}

/** The Word-mode list (`LoadSectionList("Details")`, `ReporTrack.vb:7503`, `:6800-6809`), legacy item texts. */
export const DOCUMENT_SPECIAL_FIELDS: readonly DocumentSpecialField[] = [
  { type: ReportItemType.SpecialFieldReportTitle, text: 'Report Title' },
  { type: ReportItemType.SpecialFieldReportUserFL, text: 'First Last', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserFML, text: 'First Middle Last', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserF, text: 'First Name', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserLF, text: 'Last First', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserLFM, text: 'Last First Middle', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserL, text: 'Last Name', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserM, text: 'Middle Name', group: 'Report User' },
  { type: ReportItemType.SpecialFieldReportUserS, text: 'Suffix', group: 'Report User' },
  { type: ReportItemType.SpecialFieldPrintDate, text: 'Print Date' },
  { type: ReportItemType.SpecialFieldPrintTime, text: 'Print Time' },
  { type: ReportItemType.SpecialFieldPrintDateTime, text: 'Print Date/Time' },
  { type: ReportItemType.SpecialFieldTracer, text: 'Tracer' },
];

/** The three Print special fields the `DataType` getter resolves to a date/time type instead of `String` (`ReportItem.vb:126-135`). */
const SPECIAL_FIELD_DATA_TYPES: Partial<Record<ReportItemType, SqlDataType>> = {
  [ReportItemType.SpecialFieldPrintDate]: SqlDataType.Date,
  [ReportItemType.SpecialFieldPrintDateTime]: SqlDataType.Moment,
  [ReportItemType.SpecialFieldPrintTime]: SqlDataType.TimeAsString,
};

/** Special field — `BuildSpecialFieldReportItem` then `DisplayName` with "/" removed (`ReporTrack.vb:6428-6502`, `:6772-6779`). */
export const addSpecialField = (report: ReporTrackReport, field: DocumentSpecialField, nextTempOid: () => number): DocumentItemAdded => {
  const details = detailsSection(report);
  const item: ReporTrackReportItem = {
    ...baseDocumentItem(details?.OID ?? 0, nextTempOid()),
    Type: field.type,
    DisplayName: field.text.replace(/\//g, ''),
    Font: report.LabelFont,
    FontSize: report.LabelFontSize,
    FontStyle: report.LabelFontStyle ?? 0,
    FontColor: report.LabelFontColor,
    SpecialFormatCode: SPECIAL_FORMAT_CODES[field.type] ?? '',
    DataType: SPECIAL_FIELD_DATA_TYPES[field.type] ?? SqlDataType.StringValue,
  };
  return {
    report: { ...report, ReportItems: [...(report.ReportItems ?? []), item] },
    mergeName: specialMergeFieldName(field.text),
  };
};

/** One defined prompt — number 1-4 and its label text (`UserPrompts.designer.vb:46-195`). */
export interface DocumentPrompt {
  promptNumber: number;
  text: string;
}

/** Stored prompt DisplayName `"Prompt <n> <text>"` (`ReporTrack.vb:6719-6738`). */
export const promptDisplayName = (prompt: DocumentPrompt): string => `Prompt ${prompt.promptNumber} ${(prompt.text ?? '').trim()}`;

/** `MERGEFIELD` name of a prompt, e.g. `Prompt_1_Enter_your_name` (`ReporTrack.vb:6631`). */
export const promptMergeName = (prompt: DocumentPrompt): string => mergeFieldName(promptDisplayName(prompt));

/** Merge-name prefix legacy matches a prompt's fields by (`ReporTrack.vb:6582`). */
export const promptMergePrefix = (promptNumber: number): string => `Prompt_${promptNumber}_`;

/** The defined prompts read back from Details (`UserPromptsGet` + `Substring(9)`, `ReporTrack.vb:6538-6560`, `:6692-6706`). */
export const promptsOf = (report: ReporTrackReport): DocumentPrompt[] =>
  detailItems(report)
    .filter((i) => i.Type === ReportItemType.SpecialFieldUserPrompt)
    .map((i) => {
      const match = /^Prompt\s+(\d)\s?(.*)$/i.exec(i.DisplayName ?? '');
      return match ? { promptNumber: Number(match[1]), text: (match[2] ?? '').trim() } : null;
    })
    .filter((p): p is DocumentPrompt => !!p && p.promptNumber >= 1 && p.promptNumber <= 4)
    .sort((a, b) => a.promptNumber - b.promptNumber);

/** Compact 1..n as legacy does (`ReporTrack.vb:6709-6735`): blank prompts dropped, the rest renumbered in order. */
export const compactPrompts = (texts: readonly string[]): DocumentPrompt[] =>
  (texts ?? [])
    .map((t) => (t ?? '').trim())
    .filter((t) => !!t)
    .slice(0, 4)
    .map((text, i) => ({ promptNumber: i + 1, text }));

/** Rebuild the prompt items (`AddPrompt` / `DeletePrompt`, `ReporTrack.vb:6563-6657`): existing items keep their identity by number. */
export const setPromptItems = (report: ReporTrackReport, prompts: readonly DocumentPrompt[], nextTempOid: () => number): ReporTrackReport => {
  const details = detailsSection(report);
  const detailsOid = details?.OID ?? 0;
  const items = report.ReportItems ?? [];
  const isPrompt = (i: ReporTrackReportItem): boolean =>
    i?.Type === ReportItemType.SpecialFieldUserPrompt && i?.ContainerReportItemOID === detailsOid;
  const existing = new Map<number, ReporTrackReportItem>();
  items.filter(isPrompt).forEach((i) => {
    const match = /^Prompt\s+(\d)/i.exec(i.DisplayName ?? '');
    if (match) {
      existing.set(Number(match[1]), i);
    }
  });
  const kept = items.filter((i) => !isPrompt(i));
  const rebuilt = prompts.map((p) => {
    const current = existing.get(p.promptNumber);
    if (current) {
      return { ...current, DisplayName: promptDisplayName(p) };
    }
    return {
      ...baseDocumentItem(detailsOid, nextTempOid()),
      Type: ReportItemType.SpecialFieldUserPrompt,
      DisplayName: promptDisplayName(p),
      Font: report.LabelFont,
      FontSize: report.LabelFontSize,
      FontStyle: report.LabelFontStyle ?? 0,
      FontColor: report.LabelFontColor,
      DataType: SqlDataType.StringValue,
    } as ReporTrackReportItem;
  });
  return { ...report, ReportItems: [...kept, ...rebuilt] };
};

/** Details data items whose merge field has a date/time type (`ReporTrack.vb:2959-2992`). */
export const dateTimeItems = (report: ReporTrackReport): ReporTrackReportItem[] =>
  detailItems(report).filter(
    (i) =>
      (i.Type === ReportItemType.SqlDataField ||
        i.Type === ReportItemType.FormulaField ||
        i.Type === ReportItemType.SpecialFieldPrintDate ||
        i.Type === ReportItemType.SpecialFieldPrintDateTime ||
        i.Type === ReportItemType.SpecialFieldPrintTime) &&
      [SqlDataType.Date, SqlDataType.DateTime, SqlDataType.Moment, SqlDataType.TimeAsString].includes(i.DataType ?? -1)
  );

/** Details data/formula items with their merge names, send items excluded — Display-field candidates (§9.4). */
export const mergeableItems = (report: ReporTrackReport): { item: ReporTrackReportItem; mergeName: string }[] =>
  detailItems(report)
    .filter((i) => (i.Type === ReportItemType.SqlDataField || i.Type === ReportItemType.FormulaField) && !isSendItem(i))
    .map((item) => ({ item, mergeName: mergeFieldName(item.DisplayName ?? '') }));

/** True when any Details data item is a collection field (U-7 save warning). */
export const hasCollectionItems = (report: ReporTrackReport): boolean =>
  detailItems(report).some((i) => i.Type === ReportItemType.SqlDataField && (!!i.HasCollection || /_COL$/i.test(i.DisplayName ?? '')));

/** True when Details holds at least one non-send data, formula, special or prompt item (`ReporTrack.vb:8057-8066`). */
export const hasAnyDocumentField = (report: ReporTrackReport): boolean =>
  detailItems(report).some((i) => i.Type !== ReportItemType.Label && i.Type !== ReportItemType.Section && !isSendItem(i));
