import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import {
  adjustTabularDetails,
  bandIsTabular,
  createGroupSection,
  ensureItemIdentity,
  fieldMetaData,
  formatPainterPatch,
  groupSections,
  placedKeysIn,
  itemsIn,
  moveItem,
  placeField,
  placeFreeText,
  placeSpecialField,
  removeGroupSection,
  removeItem,
  reorderColumn,
  reprecedence,
  resizeItem,
  sectionsOf,
  tabularColumns,
} from './canvas-rules';
import { newReportSkeleton, ReportItemType, ReportStyle, SectionName, GroupTotalType, SPECIAL_FIELD_OPTIONS } from './report-canvas-data';

describe('canvas-rules (Phase 7 / 8)', () => {
  let temp = 0;
  const nextTemp = (): number => --temp;
  const measure = (): number => 1; // every label measures 1 inch
  const field = (name: string) => ({
    sourceData: [`CSQL.Patient.${name}`],
    displayName: name,
    lastField: { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: name, DisplayName: name, SQLDataType: 'Date' },
    hasMethod: false,
  });
  const fresh = (): ReporTrackReport => ensureItemIdentity(newReportSkeleton('R'), nextTemp);
  const section = (report: ReporTrackReport, name: string) => sectionsOf(report).find((s) => s.name === name);

  beforeEach(() => (temp = 0));

  it('gives the new report sections unique temporary identities', () => {
    const report = fresh();
    const oids = report.ReportItems.map((i) => i.OID);
    expect(new Set(oids).size).toBe(4);
    expect(oids.every((oid) => oid < 0)).toBeTrue();
  });

  it('lists bands in legacy order with Grand Total free-form (user decision C-4)', () => {
    let report = fresh();
    report = { ...report, ReportItems: [...report.ReportItems, { OID: -99, Type: 2, SectionName: '--X (Footer)', OrderPrecedence: 0 }] };
    expect(sectionsOf(report).map((s) => s.name)).toEqual(['Page Header', 'Details', '--X (Footer)', 'Grand Total', 'Page Footer']);
    expect(bandIsTabular(report, section(report, SectionName.Details))).toBeTrue();
    expect(bandIsTabular(report, section(report, SectionName.GrandTotal))).toBeFalse();
    expect(bandIsTabular({ ...report, ReportStyle: ReportStyle.Worksheet }, section(report, SectionName.Details))).toBeFalse();
  });

  it('places a Details field as a label/data pair laid out left to right', () => {
    let report = fresh();
    const details = section(report, SectionName.Details);
    report = placeField(report, details, field('DOB'), nextTemp, measure).report;
    report = placeField(report, section(report, SectionName.Details), field('Sex'), nextTemp, measure).report;
    const columns = tabularColumns(report, details.item.OID);
    expect(columns.map((c) => c.label.DisplayName)).toEqual(['DOB', 'Sex']);
    const [first, second] = columns;
    expect(first.label.AssociatedReportItemOID).toBe(first.data.OID);
    expect(first.label.X).toBe(0.25); // MarginLeft
    expect(second.label.X).toBe(1.3125); // 0.25 + 1 + 1/16
    expect(first.data.X).toBe(first.label.X);
    expect(first.data.Y).toBe(0.3);
    expect(first.data.Type).toBe(ReportItemType.SqlDataField);
    expect(first.data.DataType).toBe(3); // Date
    expect(first.data.ContainerReportItemOID).toBe(details.item.OID);
    expect(first.data.CustomFormats.DateOrder).toBe('MDY');
    expect(first.data.GroupTotalType).toBe(GroupTotalType.None);
  });

  it('places a free-form field with a ":" label, the data to its right, and Count in Grand Total', () => {
    let report = fresh();
    const grand = section(report, SectionName.GrandTotal);
    report = placeField(report, grand, field('Amount'), nextTemp, measure).report;
    const [label, data] = itemsIn(report, grand.item.OID);
    expect(label.DisplayName).toBe('Amount:');
    expect(data.X).toBe(1.3125);
    expect(data.Y).toBe(label.Y);
    expect(data.GroupTotalType).toBe(GroupTotalType.Count);
  });

  it('reorders and resizes Details columns together with their data', () => {
    let report = fresh();
    const details = section(report, SectionName.Details);
    ['A', 'B', 'C'].forEach((name) => (report = placeField(report, section(report, SectionName.Details), field(name), nextTemp, measure).report));
    report = reorderColumn(report, details.item.OID, 2, 0);
    expect(tabularColumns(report, details.item.OID).map((c) => c.label.DisplayName)).toEqual(['C', 'A', 'B']);
    const c = tabularColumns(report, details.item.OID)[0];
    report = resizeItem(report, section(report, SectionName.Details), c.data.OID, 2);
    const after = tabularColumns(report, details.item.OID);
    expect(after[0].label.Width).toBe(2);
    expect(after[0].data.Width).toBe(2);
    expect(after[1].label.X).toBe(2.3125);
  });

  it('removes both halves of a Details pair, but only the label in free-form', () => {
    let report = fresh();
    const details = section(report, SectionName.Details);
    report = placeField(report, details, field('A'), nextTemp, measure).report;
    const pair = tabularColumns(report, details.item.OID)[0];
    expect(itemsIn(removeItem(report, details, pair.data.OID), details.item.OID).length).toBe(0);

    const header = section(report, SectionName.PageHeader);
    report = placeField(report, header, field('B'), nextTemp, measure).report;
    const [label, data] = itemsIn(report, header.item.OID);
    const afterLabel = itemsIn(removeItem(report, header, label.OID), header.item.OID);
    expect(afterLabel.map((i) => i.OID)).toEqual([data.OID]);
    // Deleting the data item also removes the label pointing at it.
    expect(itemsIn(removeItem(report, header, data.OID), header.item.OID).length).toBe(0);
  });

  it('snaps and clamps free-form moves', () => {
    let report = fresh();
    const header = section(report, SectionName.PageHeader);
    const placed = placeFreeText(report, header, nextTemp);
    report = moveItem(placed.report, placed.oid, 1.03, -2);
    const item = report.ReportItems.find((i) => i.OID === placed.oid);
    expect(item.X).toBe(1);
    expect(item.Y).toBe(0);
    expect(item.Type).toBe(ReportItemType.FreeText);
    expect(item.DisplayName).toBe('');
  });

  it('builds special fields as legacy does', () => {
    const report = fresh();
    const header = section(report, SectionName.PageHeader);
    const printDate = SPECIAL_FIELD_OPTIONS.find((o) => o.type === ReportItemType.SpecialFieldPrintDate);
    const placed = placeSpecialField(report, header, printDate, nextTemp, measure);
    const item = placed.report.ReportItems.find((i) => i.OID === placed.oid);
    expect(item.SpecialFormatCode).toBe('M/d/yyyy');
    expect(item.DataType).toBe(3);
  });

  it('creates one-level group sections, re-precedences them, and removes one with its contents', () => {
    let report = fresh();
    const details = section(report, SectionName.Details);
    report = placeField(report, details, field('A'), nextTemp, measure).report;
    report = placeField(report, section(report, SectionName.Details), field('B'), nextTemp, measure).report;
    const [a, b] = tabularColumns(report, details.item.OID).map((c) => c.data);
    report = createGroupSection(report, a, nextTemp);
    report = createGroupSection(report, b, nextTemp);
    report = createGroupSection(report, a, nextTemp); // already ordered — no second section
    let groups = groupSections(report);
    expect(groups.map((g) => g.SectionName)).toEqual(['--A (Footer)', '--B (Footer)']);
    expect(groups.map((g) => g.OrderPrecedence)).toEqual([0, 1]);
    expect(groups[0].OrderBy).toBe(1);
    expect(groups[0].ContainerReportItemOID).toBe(0);

    report = reprecedence(report, [groups[1].OID, groups[0].OID]);
    groups = groupSections(report);
    expect(groups.map((g) => g.SectionName)).toEqual(['--B (Footer)', '--A (Footer)']);

    const bandB = sectionsOf(report).find((s) => s.name === '--B (Footer)');
    report = placeField(report, bandB, field('C'), nextTemp, measure).report;
    report = removeGroupSection(report, bandB.item.OID);
    expect(groupSections(report).map((g) => g.SectionName)).toEqual(['--A (Footer)']);
    expect(groupSections(report)[0].OrderPrecedence).toBe(0);
    expect(itemsIn(report, bandB.item.OID).length).toBe(0);
    expect(report.ReportItems.find((i) => i.OID === b.OID).OrderBy).toBe(0);
  });

  it('adjustTabularDetails is a no-op for a Worksheet report', () => {
    const report = { ...fresh(), ReportStyle: ReportStyle.Worksheet };
    expect(adjustTabularDetails(report)).toBe(report);
  });

  describe('field options, Format Painter and hover text', () => {
    it('placeField stores a field option on the data item, and the field can be placed again plain', () => {
      let report = fresh();
      const details = section(report, SectionName.Details);
      const option = { rightClickCode: 'MIDS_NTH(\'CSQL.Patient.DOB\',"1","","","")', rightClickSourceSchemaTable: 'CSQL.Owner' };
      const placed = placeField(report, details, { ...field('DOB'), ...option }, nextTemp, measure);
      report = placed.report;
      const data = report.ReportItems.find((i) => i.OID === placed.dataOid);
      expect(data.RightClickCode).toBe(option.rightClickCode);
      expect(data.RightClickSourceSchemaTable).toBe('CSQL.Owner');
      // An optioned item never blocks the plain field in the picker.
      expect(placedKeysIn(report, details.item.OID).has('CSQL.Patient.DOB')).toBeFalse();
    });

    it('placeField leaves the option empty for a plain field, and drops a table without a code', () => {
      const report = fresh();
      const details = section(report, SectionName.Details);
      const placed = placeField(report, details, { ...field('DOB'), rightClickSourceSchemaTable: 'CSQL.Owner' }, nextTemp, measure);
      const data = placed.report.ReportItems.find((i) => i.OID === placed.dataOid);
      expect(data.RightClickCode).toBe('');
      expect(data.RightClickSourceSchemaTable).toBe('');
    });

    it('formatPainterPatch copies font, colour, alignment, wrap and special format; custom formats only for the same data type', () => {
      const source = {
        Font: 'Arial',
        FontSize: 12,
        FontStyle: 1,
        FontColor: -1,
        Justification: 'C',
        WordWrap: true,
        SpecialFormatCode: 'M/d/yyyy',
        DataType: 3,
        CustomFormats: { DateTimeFormat: 'd' },
        SuppressDuplicates: true,
        ExcelDataType: 2,
        GroupTotalType: GroupTotalType.Sum,
      };
      const same = formatPainterPatch(source, { DataType: 3 });
      expect(same).toEqual({
        Font: 'Arial',
        FontSize: 12,
        FontStyle: 1,
        FontColor: -1,
        Justification: 'C',
        WordWrap: true,
        SpecialFormatCode: 'M/d/yyyy',
        CustomFormats: { DateTimeFormat: 'd' },
      });
      expect(same.CustomFormats).not.toBe(source.CustomFormats);
      expect(formatPainterPatch(source, { DataType: 0 }).CustomFormats).toBeUndefined();
    });

    it('fieldMetaData falls back to the SQL table name and prints every flag of the style', () => {
      const report = { ...fresh(), DataSources: [] };
      const text = fieldMetaData(
        { DisplayName: 'Amount', SourceData: ['CSQL.Visits.Amount'], FontStyle: 12, Font: 'Courier New', FontSize: 10, ExcelDataType: 2 },
        report
      );
      expect(text.split('\n')).toEqual([
        'Visits.Amount',
        'Field Option Code: ',
        'Formula Code: ',
        'Excel Data Type: ExcelDate',
        'Format Info:',
        'Courier New 10',
        'Underline, Strikeout',
      ]);
      expect(fieldMetaData(null, report)).toBe('');
      expect(fieldMetaData({ DisplayName: 'Note', FontStyle: 0 }, report).split('\n')[6]).toBe('Regular');
    });
  });
});
