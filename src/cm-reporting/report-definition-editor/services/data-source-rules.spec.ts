import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import {
  addDataSource,
  collectionNamesReferenced,
  isInnerJoin,
  isRootSource,
  removalBlocker,
  removeDataSource,
  schemaTableOfField,
  toggleJoin,
} from './data-source-rules';

describe('data-source-rules (Phase 3, legacy client rules)', () => {
  const risk: ReporTrackDataSource = {
    SQLSchema: 'CSQL',
    SQLTableName: 'RiskManagement',
    DisplayName: 'Risk Management',
    FilemanFileNumber: 11,
    JoinType: 'equi',
    ChildDataSources: [{ SQLSchema: 'CSQL_RiskManagement', SQLTableName: 'Payload', DisplayName: 'Payload', FilemanFileNumber: 11.01 }],
  };
  const patient: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient', FilemanFileNumber: 70 };

  it('adds a flat copy (no children), defaults the join to inner, and drops a duplicate silently', () => {
    let list = addDataSource([], risk);
    expect(list.length).toBe(1);
    expect(list[0].ChildDataSources).toEqual([]);
    list = addDataSource(list, { ...patient, JoinType: undefined });
    expect(list[1].JoinType).toBe('equi');
    expect(addDataSource(list, { ...risk })).toBe(list);
  });

  it('allows at most one outer-joined source', () => {
    let list = [{ ...risk }, { ...patient, JoinType: 'equi' }];
    list = toggleJoin(list, 0);
    expect(isInnerJoin(list[0])).toBeFalse();
    list = toggleJoin(list, 1);
    expect(isInnerJoin(list[1])).toBeFalse();
    expect(isInnerJoin(list[0])).toBeTrue();
    list = toggleJoin(list, 1);
    expect(list.every((ds) => isInnerJoin(ds))).toBeTrue();
  });

  it('resolves a legacy two-part field name to schema M', () => {
    expect(schemaTableOfField('CSQL.Patient.Name')).toBe('CSQL.Patient');
    expect(schemaTableOfField('Patient.Name')).toBe('M.Patient');
  });

  describe('removalBlocker', () => {
    const report = (overrides: Partial<ReporTrackReport> = {}): ReporTrackReport => ({
      DataSources: [risk, patient],
      ReportItems: [],
      Parameters: [],
      ...overrides,
    });

    it('asks for listed children to be removed first', () => {
      const payload = { ...risk.ChildDataSources[0] };
      const message = removalBlocker(report({ DataSources: [risk, patient, payload] }), risk, risk.ChildDataSources, new Map());
      expect(message).toBe('Remove the following table(s) first:\n\nPayload\n');
    });

    it('lists sections, fields and criteria that use the source, in legacy wording', () => {
      const message = removalBlocker(
        report({
          ReportItems: [
            { Type: 2, SectionName: '--Last Name (Footer)', SourceData: ['CSQL.Patient.LastName'] },
            { Type: 0, DisplayName: 'Last Name', SourceData: ['CSQL.Patient.LastName'] },
            { Type: 3, DisplayName: 'Last Name' },
          ],
          Parameters: [{ ParameterType: 'Data', DisplayName: 'DOB', DataSourceFields: ['CSQL.Patient.DOB'] }],
        }),
        patient,
        [],
        new Map()
      );
      expect(message).toBe(
        'Selected data source in use.\nRemove the following from the report before deleting this data source.\n' +
          'Sections (Order By)\n---Last Name (Footer)\n' +
          'Fields\n---Last Name\n' +
          'Selection Criteria---DOB\n'
      );
    });

    it('resolves formula-backed fields through their formula sources', () => {
      const formulas = new Map<number, readonly string[]>([[9, ['CSQL.Patient']]]);
      const message = removalBlocker(report({ ReportItems: [{ Type: 1, DisplayName: 'Age', FormulaOID: 9 }] }), patient, [], formulas);
      expect(message).toContain('---Age');
    });

    it('roots a right-click field at its source table', () => {
      const message = removalBlocker(
        report({
          ReportItems: [
            { Type: 0, DisplayName: 'First Payload', SourceData: ['CSQL_RiskManagement.Payload.X'], RightClickCode: 'MIDS_NTH(...)', RightClickSourceSchemaTable: 'CSQL.RiskManagement' },
          ],
        }),
        risk,
        [],
        new Map()
      );
      expect(message).toContain('---First Payload');
    });

    it('is empty when nothing uses the source', () => {
      expect(removalBlocker(report(), patient, [], new Map())).toBe('');
    });
  });

  it('removes the source and every link touching its table', () => {
    const after = removeDataSource(
      {
        DataSources: [risk, patient],
        LinkInfo: [
          { SQLTableFrom: 'RiskManagement', SQLTableTo: 'Patient' },
          { SQLTableFrom: 'Encounter', SQLTableTo: 'RiskManagement' },
        ],
      },
      patient
    );
    expect(after.DataSources.map((ds) => ds.DisplayName)).toEqual(['Risk Management']);
    expect(after.LinkInfo.length).toBe(1);
  });

  it('lists only whole-number files at the tree root', () => {
    expect(isRootSource(risk)).toBeTrue();
    expect(isRootSource(risk.ChildDataSources[0])).toBeFalse();
  });

  /** The Formula Library's "used by this report" gate for a collection row (`formula-library-panel`'s
   *  `deletableCollection`) — same idea as `formulaOidsReferenced`, but a collection is matched by its
   *  placed item's `DisplayName` (upper-cased) rather than a numeric OID. */
  describe('collectionNamesReferenced', () => {
    it('lists the upper-cased DisplayName of every item with HasCollection, deduplicated', () => {
      const report = {
        ReportItems: [
          { HasCollection: true, DisplayName: 'diag_code_name_col' },
          { HasCollection: true, DisplayName: 'DIAG_CODE_NAME_COL' },
          { HasCollection: false, DisplayName: 'Not a collection' },
          { HasCollection: true, DisplayName: '' },
        ],
      } as unknown as ReporTrackReport;
      expect(collectionNamesReferenced(report)).toEqual(['DIAG_CODE_NAME_COL']);
    });

    it('is empty for a report with no items, or none that are collections', () => {
      expect(collectionNamesReferenced({} as ReporTrackReport)).toEqual([]);
      expect(collectionNamesReferenced({ ReportItems: [{ DisplayName: 'Age' }] } as unknown as ReporTrackReport)).toEqual([]);
    });
  });
});
