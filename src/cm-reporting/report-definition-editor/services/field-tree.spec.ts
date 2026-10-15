import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import {
  fieldKey,
  flattenFields,
  isTraversable,
  MAX_TRAVERSAL_LEVELS,
  pickDisplayName,
  pickKeys,
  searchFields,
  sortAttributes,
  sortSources,
  sourceNodeKey,
  THIRD_LEVEL_TRAVERSAL_WARNING,
} from './field-tree';

describe('field-tree (FieldPicker.vb / FieldSelectionDialog.vb, pure functions)', () => {
  const lastName: ReporTrackDataSourceField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const firstName: ReporTrackDataSourceField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'FirstName', DisplayName: 'First Name' };
  const dobField: ReporTrackDataSourceField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'DOB', DisplayName: '(DOB) ID' };
  const foreignField: ReporTrackDataSourceField = {
    SQLSchema: 'CSQL',
    SQLTable: 'Patient',
    SQLField: 'EncounterOID',
    DisplayName: 'Encounter',
    ForeignKeyTo: 'Encounter',
    PrimaryKey: false,
  };
  const primaryKeyField: ReporTrackDataSourceField = {
    SQLSchema: 'CSQL',
    SQLTable: 'Patient',
    SQLField: 'OID',
    DisplayName: 'OID',
    ForeignKeyTo: 'Patient',
    PrimaryKey: true,
  };

  const patient: ReporTrackDataSource = {
    SQLSchema: 'CSQL',
    SQLTableName: 'Patient',
    DisplayName: 'Patient',
    Fields: [lastName, firstName],
    ChildDataSources: [
      {
        SQLSchema: 'CSQL_Patient',
        SQLTableName: 'Address',
        DisplayName: 'Address',
        Fields: [{ SQLSchema: 'CSQL_Patient', SQLTable: 'Address', SQLField: 'City', DisplayName: 'City' }],
      },
    ],
  };

  describe('fieldKey', () => {
    it('builds Schema.Table.Field', () => {
      expect(fieldKey(lastName)).toBe('CSQL.Patient.LastName');
    });

    it('handles a null/undefined field', () => {
      expect(fieldKey(undefined as unknown as ReporTrackDataSourceField)).toBe('..');
    });
  });

  describe('pickKeys / pickDisplayName', () => {
    it('maps every hop to its key, in order', () => {
      const pick = { source: patient, sourcePath: [patient], fields: [foreignField, lastName] };
      expect(pickKeys(pick)).toEqual(['CSQL.Patient.EncounterOID', 'CSQL.Patient.LastName']);
    });

    it('joins every hop display name with a space, trimmed', () => {
      const pick = { source: patient, sourcePath: [patient], fields: [foreignField, lastName] };
      expect(pickDisplayName(pick)).toBe('Encounter Last Name');
    });

    it('is empty for a pick with no fields', () => {
      const pick = { source: patient, sourcePath: [patient], fields: [] };
      expect(pickKeys(pick)).toEqual([]);
      expect(pickDisplayName(pick)).toBe('');
    });
  });

  describe('isTraversable', () => {
    it('is true for a foreign-key field that is not a primary key', () => {
      expect(isTraversable(foreignField)).toBeTrue();
    });

    it('is false for a primary key, even with ForeignKeyTo set', () => {
      expect(isTraversable(primaryKeyField)).toBeFalse();
    });

    it('is false for a plain field with no ForeignKeyTo', () => {
      expect(isTraversable(lastName)).toBeFalse();
    });
  });

  it('MAX_TRAVERSAL_LEVELS is 3 and the warning text is legacy-verbatim', () => {
    expect(MAX_TRAVERSAL_LEVELS).toBe(3);
    expect(THIRD_LEVEL_TRAVERSAL_WARNING).toContain('third-level field');
  });

  describe('flattenFields', () => {
    it('walks every source recursively, breadcrumbing with the display names', () => {
      const results = flattenFields([patient]);
      expect(results.length).toBe(3);
      const city = results.find((r) => r.field.SQLField === 'City');
      expect(city?.breadcrumb).toBe('Patient › Address');
      expect(city?.sourcePath.map((s) => s.DisplayName)).toEqual(['Patient', 'Address']);
    });

    it('falls back to schema.table for the breadcrumb when DisplayName is missing', () => {
      const noName: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Foo', Fields: [lastName] };
      const results = flattenFields([noName]);
      expect(results[0].breadcrumb).toBe('CSQL.Foo');
    });

    it('is empty for an empty root list', () => {
      expect(flattenFields([])).toEqual([]);
    });
  });

  describe('searchFields', () => {
    it('matches case-insensitively on display name', () => {
      const results = searchFields([patient], 'last');
      expect(results.length).toBe(1);
      expect(results[0].field).toBe(lastName);
    });

    it('is empty for a blank/whitespace term', () => {
      expect(searchFields([patient], '   ')).toEqual([]);
      expect(searchFields([patient], '')).toEqual([]);
    });

    it('is empty when nothing matches', () => {
      expect(searchFields([patient], 'nonexistent')).toEqual([]);
    });
  });

  describe('sortAttributes', () => {
    it('sorts ascending by display name, case-insensitive', () => {
      const sorted = sortAttributes([lastName, firstName]);
      expect(sorted.map((f) => f.DisplayName)).toEqual(['First Name', 'Last Name']);
    });

    it('sorts a parenthesised name ahead of a plain name starting with a later letter', () => {
      const sorted = sortAttributes([lastName, dobField]);
      expect(sorted[0]).toBe(dobField);
    });

    it('does not mutate the input array', () => {
      const input = [lastName, firstName];
      sortAttributes(input);
      expect(input).toEqual([lastName, firstName]);
    });

    it('handles null/undefined as empty', () => {
      expect(sortAttributes(undefined as unknown as ReporTrackDataSourceField[])).toEqual([]);
    });
  });

  describe('sortSources', () => {
    const comments: ReporTrackDataSource = { SQLSchema: 'CSQL_Auth', SQLTableName: 'Comments', DisplayName: 'Authorization Comments' };
    const params: ReporTrackDataSource = { SQLSchema: 'CSQL_Auth', SQLTableName: 'Params', DisplayName: 'authorization Parameters' };
    const milliman: ReporTrackDataSource = { SQLSchema: 'CSQL_Auth', SQLTableName: 'Milliman', DisplayName: 'Auth Milliman Results' };

    // Legacy TreeView1.Sorted order, ignoring case.
    it('sorts ascending by display name, case-insensitive', () => {
      expect(sortSources([params, comments, milliman]).map((s) => s.SQLTableName)).toEqual(['Milliman', 'Comments', 'Params']);
    });

    it('does not mutate the input array', () => {
      const input = [params, comments];
      sortSources(input);
      expect(input).toEqual([params, comments]);
    });

    it('treats null/undefined as empty', () => {
      expect(sortSources(null)).toEqual([]);
      expect(sortSources(undefined)).toEqual([]);
    });

    it('keeps equal names stable and sorts unnamed or missing entries first', () => {
      const a1 = { ...comments, SQLTableName: 'A1' };
      const a2 = { ...comments, SQLTableName: 'A2' };
      expect(sortSources([a1, a2]).map((s) => s.SQLTableName)).toEqual(['A1', 'A2']);
      const unnamed: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'U' };
      expect(sortSources([comments, unnamed])[0]).toBe(unnamed);
      expect(sortSources([comments, null])[0]).toBeNull();
      expect(sortSources([null, comments])[0]).toBeNull();
    });
  });

  describe('sourceNodeKey', () => {
    it('prefixes the schema.table with "ds:"', () => {
      expect(sourceNodeKey(patient)).toBe('ds:CSQL.Patient');
    });
  });

  describe('branch coverage (missing values)', () => {
    it('fieldKey fills each missing part with an empty segment', () => {
      expect(fieldKey({ SQLSchema: 'CSQL' })).toBe('CSQL..');
      expect(fieldKey({ SQLTable: 'Patient' })).toBe('.Patient.');
      expect(fieldKey({ SQLField: 'LastName' })).toBe('..LastName');
    });

    it('pickKeys and pickDisplayName handle a missing pick, field list or display name', () => {
      expect(pickKeys(null)).toEqual([]);
      expect(pickKeys({ source: patient, sourcePath: [patient], fields: undefined })).toEqual([]);
      expect(pickDisplayName(null)).toBe('');
      expect(pickDisplayName({ source: patient, sourcePath: [patient], fields: [{ SQLField: 'X' }, lastName] })).toBe('Last Name');
      expect(pickDisplayName({ source: patient, sourcePath: [patient], fields: [null, lastName] })).toBe('Last Name');
    });

    it('isTraversable is false for a missing field', () => {
      expect(isTraversable(null)).toBeFalse();
      expect(isTraversable({ ForeignKeyTo: '' })).toBeFalse();
    });

    it('flattenFields handles a missing root list, field list and subtable list', () => {
      expect(flattenFields(null)).toEqual([]);
      expect(flattenFields([{ SQLSchema: 'CSQL', SQLTableName: 'Empty', DisplayName: 'Empty' }])).toEqual([]);
    });

    it('flattenFields breadcrumbs a nested source that has no display name by schema.table', () => {
      const nested: ReporTrackDataSource = {
        SQLSchema: 'CSQL',
        SQLTableName: 'Patient',
        DisplayName: 'Patient',
        ChildDataSources: [{ SQLSchema: 'CSQL_Patient', SQLTableName: 'Visits', Fields: [firstName] }],
      };
      expect(flattenFields([nested])[0].breadcrumb).toBe('Patient › CSQL_Patient.Visits');
    });

    it('searchFields handles a missing term and fields without a display name', () => {
      expect(searchFields([patient], null)).toEqual([]);
      const unnamed: ReporTrackDataSource = { ...patient, Fields: [{ SQLField: 'X' }, lastName], ChildDataSources: [] };
      expect(searchFields([unnamed], 'last').map((r) => r.field)).toEqual([lastName]);
    });

    it('sortAttributes keeps equal names stable and sorts unnamed or missing entries first', () => {
      const a1 = { ...lastName, SQLField: 'A1' };
      const a2 = { ...lastName, SQLField: 'A2' };
      expect(sortAttributes([a1, a2]).map((f) => f.SQLField)).toEqual(['A1', 'A2']);
      const unnamed = { SQLField: 'U' };
      expect(sortAttributes([lastName, unnamed])[0]).toBe(unnamed);
      expect(sortAttributes([lastName, null])[0]).toBeNull();
      expect(sortAttributes([null, lastName])[0]).toBeNull();
    });
  });
});
