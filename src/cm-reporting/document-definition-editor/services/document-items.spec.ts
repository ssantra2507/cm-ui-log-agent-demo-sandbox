import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { SqlDataType } from '../../report-definition-editor/services/canvas-rules';
import { ReportItemType, SectionName } from '../../report-definition-editor/services/report-canvas-data';
import {
  addDataField,
  addFormulaField,
  addSpecialField,
  compactPrompts,
  dateTimeItems,
  detailItems,
  detailsSection,
  DOCUMENT_SPECIAL_FIELDS,
  DocumentFieldPick,
  hasAnyDocumentField,
  hasCollectionItems,
  isCollectionPick,
  isSendItem,
  mergeableItems,
  newDocumentSkeleton,
  promptDisplayName,
  promptMergeName,
  promptMergePrefix,
  promptsOf,
  SEND_FIELD_PREFIXES,
  setPromptItems,
} from './document-items';
import { DocumentStyle } from './document-type';

describe('document-items', () => {
  const DETAILS_OID = 10;
  let temp = 0;
  const nextTemp = (): number => --temp;

  const item = (props: Partial<ReporTrackReportItem>): ReporTrackReportItem => ({ OID: 1, ContainerReportItemOID: DETAILS_OID, ...props }) as ReporTrackReportItem;

  const reportWith = (items: ReporTrackReportItem[]): ReporTrackReport =>
    ({
      LabelFont: 'LF',
      LabelFontSize: 11,
      LabelFontColor: 5,
      DataFont: 'DF',
      DataFontSize: 12,
      DataFontStyle: 2,
      DataFontColor: 6,
      ReportItems: [{ OID: DETAILS_OID, Type: ReportItemType.Section, SectionName: SectionName.Details } as ReporTrackReportItem, ...items],
    }) as ReporTrackReport;

  const pick = (props: Partial<DocumentFieldPick> = {}): DocumentFieldPick => ({
    displayName: 'Admit Date',
    rootDataSource: '',
    sourceData: ['CSQL.Enc.AdmitDate'],
    lastField: { DisplayName: 'Admit Date', SQLDataType: 'Date' } as DocumentFieldPick['lastField'],
    hasMethod: false,
    ...props,
  });

  beforeEach(() => (temp = 0));

  describe('isSendItem', () => {
    it('is true for every send prefix', () => {
      SEND_FIELD_PREFIXES.forEach((p) => expect(isSendItem(item({ DisplayName: `${p}X` }))).toBeTrue());
    });

    it('is false for other names, missing names and null', () => {
      expect(isSendItem(item({ DisplayName: 'Admit' }))).toBeFalse();
      expect(isSendItem(item({}))).toBeFalse();
      expect(isSendItem(null as unknown as ReporTrackReportItem)).toBeFalse();
    });
  });

  describe('newDocumentSkeleton', () => {
    it('sets the name and style on the new-report defaults', () => {
      const report = newDocumentSkeleton('Doc', DocumentStyle.WordLabels);
      expect(report.Name).toBe('Doc');
      expect(report.ReportStyle).toBe(DocumentStyle.WordLabels);
      expect(detailsSection(report)).toBeDefined();
    });
  });

  describe('detailsSection / detailItems', () => {
    it('finds the Details section', () => {
      expect(detailsSection(reportWith([]))?.OID).toBe(DETAILS_OID);
    });

    it('returns undefined without Details or for a null report', () => {
      expect(detailsSection({ ReportItems: [] } as unknown as ReporTrackReport)).toBeUndefined();
      expect(detailsSection({} as ReporTrackReport)).toBeUndefined();
      expect(detailsSection(null as unknown as ReporTrackReport)).toBeUndefined();
    });

    it('returns only items contained by Details', () => {
      const inside = item({ OID: 1 });
      const outside = item({ OID: 2, ContainerReportItemOID: 99 });
      expect(detailItems(reportWith([inside, outside]))).toEqual([inside]);
    });

    it('returns an empty list when there is no Details', () => {
      expect(detailItems({ ReportItems: [] } as unknown as ReporTrackReport)).toEqual([]);
    });
  });

  describe('isCollectionPick', () => {
    it('detects a _COL suffix case-insensitively', () => {
      expect(isCollectionPick({ displayName: 'Meds_COL' })).toBeTrue();
      expect(isCollectionPick({ displayName: 'meds_col' })).toBeTrue();
    });

    it('is false otherwise or for missing names', () => {
      expect(isCollectionPick({ displayName: 'Meds_COL2' })).toBeFalse();
      expect(isCollectionPick(null as unknown as { displayName: string })).toBeFalse();
    });
  });

  describe('addDataField', () => {
    it('appends a label and data item inside Details and returns the merge name', () => {
      const result = addDataField(reportWith([]), pick(), nextTemp);
      const [, label, data] = result.report.ReportItems as ReporTrackReportItem[];
      expect(result.report.ReportItems?.length).toBe(3);
      expect(label.OID).toBe(-1);
      expect(data.OID).toBe(-2);
      expect(label.Type).toBe(ReportItemType.Label);
      expect(label.AssociatedReportItemOID).toBe(-2);
      expect(label.ContainerReportItemOID).toBe(DETAILS_OID);
      expect(label.DisplayName).toBe('Admit Date');
      expect(label.Font).toBe('LF');
      expect(label.FontStyle).toBe(0);
      expect(data.Type).toBe(ReportItemType.SqlDataField);
      expect(data.DisplayName).toBe('Admit Date');
      expect(data.Font).toBe('DF');
      expect(data.FontStyle).toBe(2);
      expect(data.SourceData).toEqual(['CSQL.Enc.AdmitDate']);
      expect(data.DataType).toBe(SqlDataType.Date);
      expect(result.mergeName).toBe('Admit_Date');
    });

    it('does not mutate the input report', () => {
      const report = reportWith([]);
      addDataField(report, pick(), nextTemp);
      expect(report.ReportItems?.length).toBe(1);
    });

    it('flags a _COL last field as a word-wrapped collection', () => {
      const result = addDataField(reportWith([]), pick({ lastField: { DisplayName: 'Meds_COL' } as DocumentFieldPick['lastField'] }), nextTemp);
      const data = result.report.ReportItems?.[2] as ReporTrackReportItem;
      expect(data.HasCollection).toBeTrue();
      expect(data.WordWrap).toBeTrue();
    });

    it('falls back to the pick display name for the collection test when there is no last field', () => {
      const result = addDataField(reportWith([]), pick({ displayName: 'Meds_COL', lastField: null }), nextTemp);
      const data = result.report.ReportItems?.[2] as ReporTrackReportItem;
      expect(data.HasCollection).toBeTrue();
      expect(data.DataType).toBe(SqlDataType.StringValue);
      expect(data.YYNbrFormat).toBeFalse();
      expect(data.TimeAsText).toBeFalse();
    });

    it('copies method, YYNbrFormat and TimeAsText flags', () => {
      const lastField = { DisplayName: 'T', SQLDataType: 'Date', YYNbrFormat: true, TimeAsText: true } as DocumentFieldPick['lastField'];
      const result = addDataField(reportWith([]), pick({ hasMethod: true, lastField }), nextTemp);
      const data = result.report.ReportItems?.[2] as ReporTrackReportItem;
      expect(data.HasMethod).toBeTrue();
      expect(data.YYNbrFormat).toBeTrue();
      expect(data.TimeAsText).toBeTrue();
      expect(data.DataType).toBe(SqlDataType.TimeAsString);
    });

    it('keeps the right-click code and its schema table when a code is present', () => {
      const result = addDataField(
        reportWith([]),
        pick({ rightClickCode: 'MIDS_AGG(F,"COUNT","x")', rightClickSourceSchemaTable: 'CSQL.Enc' }),
        nextTemp
      );
      const data = result.report.ReportItems?.[2] as ReporTrackReportItem;
      expect(data.RightClickCode).toBe('MIDS_AGG(F,"COUNT","x")');
      expect(data.RightClickSourceSchemaTable).toBe('CSQL.Enc');
      expect(data.DisplayName).toBe('Admit Date cnt');
    });

    it('blanks the schema table when there is no right-click code', () => {
      const result = addDataField(reportWith([]), pick({ rightClickSourceSchemaTable: 'CSQL.Enc' }), nextTemp);
      const data = result.report.ReportItems?.[2] as ReporTrackReportItem;
      expect(data.RightClickCode).toBe('');
      expect(data.RightClickSourceSchemaTable).toBe('');
    });

    it('uses container 0 when the report has no Details', () => {
      const result = addDataField({ ReportItems: undefined } as unknown as ReporTrackReport, pick(), nextTemp);
      expect(result.report.ReportItems?.[0].ContainerReportItemOID).toBe(0);
    });
  });

  describe('addFormulaField', () => {
    const formula = { OID: 77, DisplayName: 'Total Cost', ResultDataType: 'Integer' } as ReporTrackFormula;

    it('appends a label and formula item with the formula OID and data type', () => {
      const result = addFormulaField(reportWith([]), formula, nextTemp);
      const [, label, data] = result.report.ReportItems as ReporTrackReportItem[];
      expect(label.Type).toBe(ReportItemType.Label);
      expect(label.DisplayName).toBe('Total Cost');
      expect(label.AssociatedReportItemOID).toBe(data.OID);
      expect(data.Type).toBe(ReportItemType.FormulaField);
      expect(data.FormulaOID).toBe(77);
      expect(data.DataType).toBe(SqlDataType.Integer);
      expect(result.mergeName).toBe('Total_Cost');
    });

    it('defaults the data type to Numeric when ResultDataType is missing', () => {
      const result = addFormulaField(reportWith([]), { OID: 1, DisplayName: 'F' } as ReporTrackFormula, nextTemp);
      expect(result.report.ReportItems?.[2].DataType).toBe(SqlDataType.Numeric);
    });

    it('tolerates a null formula', () => {
      const result = addFormulaField(reportWith([]), null as unknown as ReporTrackFormula, nextTemp);
      expect(result.report.ReportItems?.[2].FormulaOID).toBe(0);
      expect(result.report.ReportItems?.[2].DisplayName).toBe('');
      expect(result.mergeName).toBe('');
    });
  });

  describe('DOCUMENT_SPECIAL_FIELDS', () => {
    it('lists 13 entries of which 8 are in the Report User group', () => {
      expect(DOCUMENT_SPECIAL_FIELDS.length).toBe(13);
      expect(DOCUMENT_SPECIAL_FIELDS.filter((f) => f.group === 'Report User').length).toBe(8);
    });
  });

  describe('addSpecialField', () => {
    it('adds one item with the field type and a slash-free display name', () => {
      const field = DOCUMENT_SPECIAL_FIELDS.find((f) => f.text === 'Print Date/Time')!;
      const result = addSpecialField(reportWith([]), field, nextTemp);
      const added = result.report.ReportItems?.[1] as ReporTrackReportItem;
      expect(result.report.ReportItems?.length).toBe(2);
      expect(added.Type).toBe(ReportItemType.SpecialFieldPrintDateTime);
      expect(added.DisplayName).toBe('Print DateTime');
      expect(added.SpecialFormatCode).toBe('M/d/yyyy hhmm');
      expect(added.Font).toBe('LF');
      expect(added.ContainerReportItemOID).toBe(DETAILS_OID);
      expect(result.mergeName).toBe('Print_DateTime');
    });

    it('uses an empty format code for a type without one', () => {
      const field = DOCUMENT_SPECIAL_FIELDS.find((f) => f.text === 'Report Title')!;
      const added = addSpecialField(reportWith([]), field, nextTemp).report.ReportItems?.[1] as ReporTrackReportItem;
      expect(added.SpecialFormatCode).toBe('');
    });
  });

  describe('prompt naming', () => {
    it('builds the display name with a trimmed text', () => {
      expect(promptDisplayName({ promptNumber: 2, text: '  Enter name ' })).toBe('Prompt 2 Enter name');
    });

    it('tolerates missing text', () => {
      expect(promptDisplayName({ promptNumber: 1, text: undefined as unknown as string })).toBe('Prompt 1 ');
    });

    it('builds the merge name and prefix', () => {
      expect(promptMergeName({ promptNumber: 1, text: 'Enter your name' })).toBe('Prompt_1_Enter_your_name');
      expect(promptMergePrefix(3)).toBe('Prompt_3_');
    });
  });

  describe('promptsOf', () => {
    const prompt = (n: number | string, text: string, extra: Partial<ReporTrackReportItem> = {}): ReporTrackReportItem =>
      item({ Type: ReportItemType.SpecialFieldUserPrompt, DisplayName: `Prompt ${n} ${text}`, ...extra });

    it('reads prompts back sorted by number', () => {
      const report = reportWith([prompt(3, 'C'), prompt(1, 'A'), prompt(2, 'B')]);
      expect(promptsOf(report)).toEqual([
        { promptNumber: 1, text: 'A' },
        { promptNumber: 2, text: 'B' },
        { promptNumber: 3, text: 'C' },
      ]);
    });

    it('accepts a prompt with no text', () => {
      expect(promptsOf(reportWith([item({ Type: ReportItemType.SpecialFieldUserPrompt, DisplayName: 'Prompt 1' })]))).toEqual([
        { promptNumber: 1, text: '' },
      ]);
    });

    it('drops numbers outside 1 to 4, unparsable names and non-prompt items', () => {
      const report = reportWith([
        prompt(0, 'Zero'),
        prompt(5, 'Five'),
        item({ Type: ReportItemType.SpecialFieldUserPrompt, DisplayName: 'Other' }),
        item({ Type: ReportItemType.SpecialFieldUserPrompt }),
        item({ Type: ReportItemType.Label, DisplayName: 'Prompt 1 X' }),
        prompt(4, 'Four'),
      ]);
      expect(promptsOf(report)).toEqual([{ promptNumber: 4, text: 'Four' }]);
    });
  });

  describe('compactPrompts', () => {
    it('drops blanks and renumbers from 1', () => {
      expect(compactPrompts(['A', '', '  ', 'B'])).toEqual([
        { promptNumber: 1, text: 'A' },
        { promptNumber: 2, text: 'B' },
      ]);
    });

    it('keeps at most four', () => {
      expect(compactPrompts(['a', 'b', 'c', 'd', 'e']).length).toBe(4);
    });

    it('handles null input and null entries', () => {
      expect(compactPrompts(null as unknown as string[])).toEqual([]);
      expect(compactPrompts([null as unknown as string, 'X'])).toEqual([{ promptNumber: 1, text: 'X' }]);
    });
  });

  describe('setPromptItems', () => {
    const existingPrompt = item({ OID: 5, Type: ReportItemType.SpecialFieldUserPrompt, DisplayName: 'Prompt 1 Old' });

    it('keeps the identity of an existing prompt and updates its text', () => {
      const result = setPromptItems(reportWith([existingPrompt]), [{ promptNumber: 1, text: 'New' }], nextTemp);
      const prompts = result.ReportItems?.filter((i) => i.Type === ReportItemType.SpecialFieldUserPrompt) as ReporTrackReportItem[];
      expect(prompts.length).toBe(1);
      expect(prompts[0].OID).toBe(5);
      expect(prompts[0].DisplayName).toBe('Prompt 1 New');
    });

    it('creates a new prompt item for an unknown number', () => {
      const result = setPromptItems(reportWith([]), [{ promptNumber: 2, text: 'Two' }], nextTemp);
      const created = result.ReportItems?.[result.ReportItems.length - 1] as ReporTrackReportItem;
      expect(created.OID).toBe(-1);
      expect(created.Type).toBe(ReportItemType.SpecialFieldUserPrompt);
      expect(created.DisplayName).toBe('Prompt 2 Two');
      expect(created.ContainerReportItemOID).toBe(DETAILS_OID);
      expect(created.Font).toBe('LF');
    });

    it('removes existing prompts that are no longer listed and keeps other items', () => {
      const other = item({ OID: 8, Type: ReportItemType.Label, DisplayName: 'L' });
      const result = setPromptItems(reportWith([other, existingPrompt]), [], nextTemp);
      expect(result.ReportItems?.some((i) => i.OID === 5)).toBeFalse();
      expect(result.ReportItems?.some((i) => i.OID === 8)).toBeTrue();
    });

    it('ignores existing prompt items whose name cannot be parsed', () => {
      const odd = item({ OID: 6, Type: ReportItemType.SpecialFieldUserPrompt, DisplayName: 'odd' });
      const result = setPromptItems(reportWith([odd]), [{ promptNumber: 1, text: 'A' }], nextTemp);
      expect(result.ReportItems?.some((i) => i.OID === 6)).toBeFalse();
      expect(result.ReportItems?.[result.ReportItems.length - 1].OID).toBe(-1);
    });
  });

  describe('dateTimeItems', () => {
    it('returns data and formula items with a date or time data type', () => {
      const types = [SqlDataType.Date, SqlDataType.DateTime, SqlDataType.Moment, SqlDataType.TimeAsString];
      const matching = types.map((t, i) => item({ OID: 20 + i, Type: ReportItemType.SqlDataField, DataType: t }));
      const formulaDate = item({ OID: 30, Type: ReportItemType.FormulaField, DataType: SqlDataType.Date });
      const stringItem = item({ OID: 31, Type: ReportItemType.SqlDataField, DataType: SqlDataType.StringValue });
      const labelDate = item({ OID: 32, Type: ReportItemType.Label, DataType: SqlDataType.Date });
      const noType = item({ OID: 33, Type: ReportItemType.SqlDataField });
      const result = dateTimeItems(reportWith([...matching, formulaDate, stringItem, labelDate, noType]));
      expect(result.map((i) => i.OID)).toEqual([20, 21, 22, 23, 30]);
    });
  });

  describe('mergeableItems', () => {
    it('returns non-send data and formula items with merge names', () => {
      const data = item({ OID: 1, Type: ReportItemType.SqlDataField, DisplayName: 'Admit Date' });
      const formula = item({ OID: 2, Type: ReportItemType.FormulaField, DisplayName: 'Total' });
      const send = item({ OID: 3, Type: ReportItemType.SqlDataField, DisplayName: 'EMailSend_X' });
      const label = item({ OID: 4, Type: ReportItemType.Label, DisplayName: 'Lbl' });
      const noName = item({ OID: 5, Type: ReportItemType.SqlDataField });
      const result = mergeableItems(reportWith([data, formula, send, label, noName]));
      expect(result.map((r) => r.item.OID)).toEqual([1, 2, 5]);
      expect(result.map((r) => r.mergeName)).toEqual(['Admit_Date', 'Total', '']);
    });
  });

  describe('hasCollectionItems', () => {
    it('is true when a data item has HasCollection', () => {
      expect(hasCollectionItems(reportWith([item({ Type: ReportItemType.SqlDataField, HasCollection: true })]))).toBeTrue();
    });

    it('is true when a data item name ends with _COL', () => {
      expect(hasCollectionItems(reportWith([item({ Type: ReportItemType.SqlDataField, DisplayName: 'Meds_col' })]))).toBeTrue();
    });

    it('is false for non-data items, plain data items and empty Details', () => {
      expect(hasCollectionItems(reportWith([item({ Type: ReportItemType.FormulaField, HasCollection: true })]))).toBeFalse();
      expect(hasCollectionItems(reportWith([item({ Type: ReportItemType.SqlDataField, DisplayName: 'X' })]))).toBeFalse();
      expect(hasCollectionItems(reportWith([]))).toBeFalse();
    });
  });

  describe('hasAnyDocumentField', () => {
    it('is true for a data, formula, special or prompt item', () => {
      [ReportItemType.SqlDataField, ReportItemType.FormulaField, ReportItemType.SpecialFieldPrintDate, ReportItemType.SpecialFieldUserPrompt].forEach((t) =>
        expect(hasAnyDocumentField(reportWith([item({ Type: t, DisplayName: 'X' })]))).toBeTrue()
      );
    });

    it('is false for labels, sections, send items and empty Details', () => {
      expect(hasAnyDocumentField(reportWith([item({ Type: ReportItemType.Label })]))).toBeFalse();
      expect(hasAnyDocumentField(reportWith([item({ Type: ReportItemType.Section })]))).toBeFalse();
      expect(hasAnyDocumentField(reportWith([item({ Type: ReportItemType.SqlDataField, DisplayName: 'FaxSend_X' })]))).toBeFalse();
      expect(hasAnyDocumentField(reportWith([]))).toBeFalse();
    });
  });
});
