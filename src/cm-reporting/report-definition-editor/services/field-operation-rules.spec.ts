import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import {
  buildFieldOptionCode,
  canTrim,
  fieldOptionFieldName,
  fieldOptionFromKey,
  fieldOptionKey,
  fieldOptionMenu,
  orderedByFieldName,
  parentKeyString,
} from './field-operation-rules';

describe('field-operation-rules (legacy FieldPicker right-click options)', () => {
  const parent: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', PrimaryKeys: ['PK1', 'PK2', 'PK3', 'PK4'] };
  const child: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Visits' };
  const path = [parent, child];
  const amount = { SQLSchema: 'CSQL', SQLTable: 'Visits', SQLField: 'Amount', SQLDataType: 'NUMERIC' };
  const note = { SQLSchema: 'CSQL', SQLTable: 'Visits', SQLField: 'Note', SQLDataType: 'CHARACTER' };
  const hop = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', SQLDataType: 'String' };

  it('round-trips every option through its menu key and rejects unknown keys', () => {
    const options = [
      { kind: 'occurring', ordinal: 'first' },
      { kind: 'occurring', ordinal: 'nth' },
      { kind: 'ordered', ordinal: 'last' },
      { kind: 'aggregate', aggregate: 'VARIANCE' },
      { kind: 'trim', side: 'L' },
    ] as const;
    options.forEach((option) => expect(fieldOptionFromKey(fieldOptionKey(option))).toEqual(option));
    ['', 'occ:X', 'ord:', 'agg:NOPE', 'trim:Q', 'hdr-trim'].forEach((key) => expect(fieldOptionFromKey(key)).toBeNull());
  });

  it('returns no menu without a field', () => {
    expect(fieldOptionMenu({ field: null, sourcePath: path, sectionName: 'Details' })).toEqual([]);
  });

  it('understands raw IRIS types: CHARACTER is a String (Trim), NUMERIC gets every aggregate', () => {
    const noteKeys = fieldOptionMenu({ field: note, sourcePath: path, sectionName: 'Details' }).map((i) => i.key);
    expect(noteKeys).toContain('trim:L');
    expect(noteKeys).not.toContain('agg:AVG');
    const amountKeys = fieldOptionMenu({ field: amount, sourcePath: path, sectionName: 'Details' }).map((i) => i.key);
    expect(amountKeys).toContain('agg:MEDIAN');
    expect(amountKeys).not.toContain('trim:L');
  });

  it('builds the fully-qualified name with @ for KB and -> otherwise', () => {
    expect(fieldOptionFieldName([amount], '')).toBe('CSQL.Visits.Amount');
    expect(fieldOptionFieldName([amount, hop], '')).toBe('CSQL.Visits.Amount->Name');
    expect(fieldOptionFieldName([amount, hop], 'KB')).toBe('CSQL.Visits.Amount@Name');
    expect(fieldOptionFieldName([], '')).toBe('');
  });

  it('uses the parent\'s first three keys, "" for missing ones or a top-level table', () => {
    expect(parentKeyString(path)).toBe('PK1,PK2,PK3');
    expect(parentKeyString([{ ...parent, PrimaryKeys: ['ID'] }, child])).toBe('ID,"",""');
    expect(parentKeyString([child])).toBe('"","",""');
  });

  it('names an Ordered By chain Table.Field->Field (always ->)', () => {
    expect(orderedByFieldName([amount, hop])).toBe('Visits.Amount->Name');
    expect(orderedByFieldName([])).toBe('');
  });

  it('builds each legacy code with its evaluation table', () => {
    expect(buildFieldOptionCode({ kind: 'occurring', ordinal: 'last' }, [amount], path, '')).toEqual({
      rightClickCode: 'MIDS_NTH(\'CSQL.Visits.Amount\',"L",PK1,PK2,PK3)',
      rightClickSourceSchemaTable: 'CSQL.Patient',
    });
    expect(buildFieldOptionCode({ kind: 'ordered', ordinal: 'first' }, [amount], path, '', { orderedBy: 'Visits.Date' })).toEqual({
      rightClickCode: 'MIDS_NORD(\'CSQL.Visits.Amount\',"Visits.Date","1",PK1,PK2,PK3)',
      rightClickSourceSchemaTable: 'CSQL.Patient',
    });
    expect(buildFieldOptionCode({ kind: 'aggregate', aggregate: 'DISTINCT_COUNT' }, [amount], path, '')?.rightClickCode).toBe(
      'MIDS_AGG(\'CSQL.Visits.Amount\',"DISTINCT_COUNT",PK1,PK2,PK3)'
    );
    expect(buildFieldOptionCode({ kind: 'trim', side: 'L' }, [note], path, '', { n: '4' })).toEqual({
      rightClickCode: 'MIDSTRIM(CSQL.Visits.Note,"4","L")',
      rightClickSourceSchemaTable: 'CSQL.Visits',
    });
  });

  it('returns null when a required input is missing or invalid', () => {
    expect(buildFieldOptionCode({ kind: 'occurring', ordinal: 'nth' }, [amount], path, '', { n: 'x' })).toBeNull();
    expect(buildFieldOptionCode({ kind: 'ordered', ordinal: 'first' }, [amount], path, '')).toBeNull();
    expect(buildFieldOptionCode({ kind: 'ordered', ordinal: 'nth' }, [amount], path, '', { orderedBy: 'V.D' })).toBeNull();
    expect(buildFieldOptionCode({ kind: 'trim', side: 'R' }, [note], path, '')).toBeNull();
    expect(buildFieldOptionCode({ kind: 'aggregate', aggregate: 'SUM' }, [], path, '')).toBeNull();
  });

  it('an option on a top-level field evaluates against no parent table', () => {
    expect(buildFieldOptionCode({ kind: 'aggregate', aggregate: 'COUNT' }, [amount], [child], '')?.rightClickSourceSchemaTable).toBe('');
  });

  it('allows Trim only when the last hop is a String', () => {
    expect(canTrim([note])).toBeTrue();
    expect(canTrim([note, { ...hop, SQLDataType: 'Integer' }])).toBeFalse();
    expect(canTrim([])).toBeFalse();
  });
});
