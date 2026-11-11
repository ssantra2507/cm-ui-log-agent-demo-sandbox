import { buildManualLink, findInTrees, isUnableToLink, sameLink, UNABLE_TO_LINK_MARKER } from './link-rules';

describe('link-rules (Phase 4)', () => {
  const risk = { SQLSchema: 'CSQL', SQLTableName: 'RiskManagement', DisplayName: 'Risk Management' };
  const patient = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

  it('builds all seven LinkInfo members and legacy single-dash display text', () => {
    const link = buildManualLink(
      { source: risk, field: { SQLField: 'PatientOID', DisplayName: 'Patient' } },
      { source: patient, field: { SQLField: 'ID', DisplayName: 'ID' } }
    );
    expect(link).toEqual({
      SQLSchemaFrom: 'CSQL',
      SQLTableFrom: 'RiskManagement',
      SQLFieldFrom: 'PatientOID',
      SQLSchemaTo: 'CSQL',
      SQLTableTo: 'Patient',
      SQLFieldTo: 'ID',
      DisplayableData: 'Risk Management.Patient -> Patient.ID',
    });
  });

  it('compares links by their six keys, ignoring display text', () => {
    const a = { SQLSchemaFrom: 'A', SQLTableFrom: 'T', SQLFieldFrom: 'F', SQLSchemaTo: 'B', SQLTableTo: 'U', SQLFieldTo: 'G' };
    expect(sameLink(a, { ...a, DisplayableData: 'x' })).toBeTrue();
    expect(sameLink(a, { ...a, SQLFieldTo: 'H' })).toBeFalse();
  });

  it('recognises the lone "nothing links" answer', () => {
    expect(isUnableToLink([{ DisplayableData: UNABLE_TO_LINK_MARKER }])).toBeTrue();
    expect(isUnableToLink([])).toBeFalse();
  });

  it('finds a subtable anywhere in the trees', () => {
    const trees = [{ ...risk, ChildDataSources: [{ SQLSchema: 'CSQL_RiskManagement', SQLTableName: 'Payload', ChildDataSources: [{ SQLSchema: 'CSQL_RiskManagement_Payload', SQLTableName: 'Detail' }] }] }];
    expect(findInTrees(trees, 'CSQL_RiskManagement_Payload', 'Detail')?.SQLTableName).toBe('Detail');
    expect(findInTrees(trees, 'CSQL', 'Nope')).toBeNull();
  });
});
