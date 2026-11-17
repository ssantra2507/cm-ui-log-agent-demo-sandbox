import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import {
  buildAggregates,
  buildCombinedCode,
  buildFormulaCode,
  buildFormulaPayload,
  buildFormulaSources,
  canDeleteFormula,
  fieldToken,
  formulaFunctions,
  functionToken,
  GroupFormulaFunction,
  isCollectionField,
  numberEntryError,
  numberToken,
  operatorToken,
  parseCombined,
  parseFormula,
  resultTypeOptions,
  sortFormulas,
  textToken,
  validateCombined,
  validateFormula,
} from './formula-rules';

describe('formula-rules (Phase 10, legacy FormulaBuilder / FormulaLibrary)', () => {
  const dob: ReporTrackDataSourceField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'DOB', DisplayName: 'Date of Birth' };
  const admit: ReporTrackDataSourceField = { SQLSchema: 'CSQL', SQLTable: 'Encounter', SQLField: 'AdmitDate', DisplayName: 'Admit Date' };
  const patient = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };

  it('lists the legacy functions: grouped adds the aggregates, detail adds ElapsedTime', () => {
    expect(formulaFunctions(false).map((f) => f.label)).toEqual([
      'DayOfWeek(fld)', 'Month(fld)', 'Round(fld,decpl)', 'Today', 'Now', 'Week(fld)', 'Year(fld)',
      'ElapsedTime(dfld1,tfld1,dfld2,tfld2)',
    ]);
    expect(formulaFunctions(true).map((f) => f.label)).toContain('Sum(fld)');
    expect(formulaFunctions(true).map((f) => f.label)).not.toContain('ElapsedTime(dfld1,tfld1,dfld2,tfld2)');
  });

  it('maps functions to their SQL names by report SQL type (FunctionAdd)', () => {
    expect(functionToken('Month(fld)', '')).toEqual(jasmine.objectContaining({ display: 'Month(', sql: 'MONTH(', aggregator: GroupFormulaFunction.MONTH }));
    expect(functionToken('Month(fld)', 'KB')).toEqual(jasmine.objectContaining({ sql: 'MIDS_MONTH(', aggregator: undefined }));
    expect(functionToken('Today', '').sql).toBe('CURRENT_DATE');
    expect(functionToken('Now', '').sql).toBe('CURRENT_TIME');
    // Legacy's non-CSQL Today pattern never matches, so the SQL keeps "Today".
    expect(functionToken('Today', 'KB').sql).toBe('Today');
    expect(functionToken('DayOfWeek(fld)', '').sql).toBe('DAYNAME(');
    expect(functionToken('Week(fld)', '').aggregator).toBe(GroupFormulaFunction.None);
  });

  it('builds a field chip with the fully-qualified traversal name', () => {
    const token = fieldToken([dob], [patient], '');
    expect(token.display).toBe('[Date of Birth]');
    expect(token.sql).toBe('[CSQL.Patient.DOB]');
    expect(token.sources).toEqual(['CSQL.Patient']);
    const hop = fieldToken([{ ...dob, SQLField: 'Provider', DisplayName: 'Provider' }, { SQLField: 'Name', DisplayName: 'Name' }], [patient], '');
    expect(hop.sql).toBe('[CSQL.Patient.Provider->Name]');
    expect(hop.display).toBe('[Provider Name]');
    expect(fieldToken([dob, { SQLField: 'X' }], [patient], 'KB').sql).toBe('[CSQL.Patient.DOB@X]');
  });

  it('joins the chips into the two persisted strings', () => {
    const tokens = [functionToken('Year(fld)', ''), fieldToken([dob], [patient], ''), operatorToken(')'), operatorToken('+'), numberToken('1')];
    expect(buildFormulaCode(tokens)).toEqual({ display: 'Year([Date of Birth])+1', sql: 'YEAR([CSQL.Patient.DOB])+1' });
  });

  it('builds grouped aggregates in legacy append order', () => {
    const tokens = [functionToken('Sum(fld)', ''), fieldToken([dob], [patient], ''), operatorToken(')'), operatorToken('+'), fieldToken([admit], [], '')];
    expect(buildAggregates(tokens, '')).toEqual([
      { Aggregator: GroupFormulaFunction.SUM, DataSourceName: 'CSQL.Patient.DOB', dblValue: 0 },
      { Aggregator: GroupFormulaFunction.None, DataSourceName: 'CSQL.Encounter.AdmitDate', dblValue: 0 },
    ]);
    // Non-CSQL: functions add nothing, fields still do.
    expect(buildAggregates(tokens, 'KB').length).toBe(2);
  });

  it('keeps stored sources while a stored field remains, and adds new picks', () => {
    const stored = { kind: 'field' as const, display: '[A]', sql: '[X.Y.A]', stored: true };
    const picked = fieldToken([admit], [{ SQLSchema: 'CSQL', SQLTableName: 'Encounter' }], '');
    expect(buildFormulaSources([stored, picked], ['CSQL.Patient'])).toEqual(['CSQL.Patient', 'CSQL.Encounter']);
    expect(buildFormulaSources([picked], ['CSQL.Patient'])).toEqual(['CSQL.Encounter']);
  });

  it('validates with legacy messages', () => {
    expect(validateFormula([], true)).toBe('Formula is empty.');
    expect(validateFormula([operatorToken('(')], true)).toBe('Formula contains unmatched parenthesis.');
    expect(validateFormula([operatorToken('+'), numberToken('1')], true)).toBe("An operator can't start the formula.");
    expect(validateFormula([numberToken('1'), operatorToken('*')], true)).toContain('A formula cannot end with an operator.');
    expect(validateFormula([numberToken('1')], true)).toBe('There are no operations or functions in this formula.');
    expect(validateFormula([numberToken('1'), operatorToken('+'), numberToken('2')], false)).toBe('There are no database fields in this definition.');
    expect(validateFormula([functionToken('Today', '')], false)).toBe('');
    const month = [functionToken('Month(fld)', ''), fieldToken([dob], [patient], ''), operatorToken(')')];
    expect(validateFormula(month, true)).toBe('');
  });

  it('validates combined fields', () => {
    expect(validateCombined([])).toBe('Combined field definition is empty.');
    expect(validateCombined([textToken('a')])).toBe('There are no database fields in this definition.');
    const eleven = Array.from({ length: 11 }, () => fieldToken([dob], [patient], ''));
    expect(validateCombined(eleven)).toBe('No more than 10 text items or fields can be concatenated.');
    expect(buildCombinedCode([fieldToken([dob], [patient], ''), textToken(' - ')]).display).toBe('[Date of Birth]+" - "');
    expect(isCollectionField({ kind: 'field', display: '[Diagnoses_COL]', sql: '' })).toBeTrue();
  });

  it('accepts only digits and one point for #', () => {
    expect(numberEntryError('12.5')).toBe('');
    expect(numberEntryError('.')).toBe('Numeric Values Only.');
    expect(numberEntryError('1.2.3')).toBe('Numeric Values Only.');
  });

  it('parses a stored formula back into chips (D-31) and refuses mismatched pairs', () => {
    const tokens = parseFormula('Round([Date of Birth]*2,1)+Today', 'ROUND([CSQL.Patient.DOB]*2,1)+CURRENT_DATE', '');
    expect(tokens.map((t) => t.kind)).toEqual(['function', 'field', 'operator', 'number', 'operator', 'number', 'operator', 'operator', 'keyword']);
    expect(buildFormulaCode(tokens)).toEqual({ display: 'Round([Date of Birth]*2,1)+Today', sql: 'ROUND([CSQL.Patient.DOB]*2,1)+CURRENT_DATE' });
    expect(tokens[1]).toEqual(jasmine.objectContaining({ fieldName: 'CSQL.Patient.DOB', stored: true }));
    expect(parseFormula('[A]+[B]', '[X.Y.A]', '')).toBeNull();
    expect(parseFormula('Month([A])', '[X.Y.A]', '')).toBeNull();
    const combined = parseCombined('[A]+"x"+[B]', '[X.Y.A]+"x"+[X.Y.B]');
    expect(combined.map((t) => t.kind)).toEqual(['field', 'text', 'field']);
  });

  it('offers Combined Field only for detail formulas', () => {
    expect(resultTypeOptions(false).map((o) => o.text)).toEqual(['Date', 'Integer', 'Numeric', 'String', 'Combined Field']);
    expect(resultTypeOptions(true).map((o) => o.text)).not.toContain('Combined Field');
  });

  it('allows delete only when no report uses the formula', () => {
    expect(canDeleteFormula({ FormulaUsedBy: '' }, false)).toBeTrue();
    expect(canDeleteFormula({ FormulaUsedBy: 'Monthly Falls' }, false)).toBeFalse();
    expect(canDeleteFormula({ FormulaUsedBy: '' }, true)).toBeFalse();
  });

  it('sorts A to Z and Z to A', () => {
    const list = [{ DisplayName: 'b' }, { DisplayName: 'A' }, { DisplayName: 'c' }];
    expect(sortFormulas(list, true).map((f) => f.DisplayName)).toEqual(['A', 'b', 'c']);
    expect(sortFormulas(list, false).map((f) => f.DisplayName)).toEqual(['c', 'b', 'A']);
  });

  it('echoes unsurfaced members and never sends Name / FormulaUsedBy', () => {
    const payload = buildFormulaPayload(
      { OID: 5, LockID: 77, Name: 'X', FormulaUsedBy: 'R1', RoutineName: 'mmF5', CSQLFormulaCode: 'c', Message: 'm' },
      { DisplayName: 'New' }
    );
    expect(payload).toEqual({ OID: 5, LockID: 77, RoutineName: 'mmF5', CSQLFormulaCode: 'c', DisplayName: 'New' });
  });
});
