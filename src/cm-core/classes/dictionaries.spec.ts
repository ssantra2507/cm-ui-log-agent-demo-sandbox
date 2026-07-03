import { Dictionaries, DictionaryColumn, DictionaryEnum, DictionaryConfigs } from './dictionaries';

describe('Dictionaries', () => {
  let dictionaries: Dictionaries;

  beforeEach(() => {
    dictionaries = new Dictionaries();
  });

  it('should create an instance', () => {
    expect(dictionaries).toBeTruthy();
  });

  // -------------------------------------------------------
  // emptyEntry
  // -------------------------------------------------------
  describe('emptyEntry', () => {
    it('should return an object with OID 0, empty Code and empty Name', () => {
      const entry = dictionaries.emptyEntry();
      expect(entry).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  // -------------------------------------------------------
  // static parseDictionary
  // -------------------------------------------------------
  describe('static parseDictionary', () => {
    it('should return empty array when Results is null', () => {
      const response = { Results: null, ColumnHeaders: [] };
      expect(Dictionaries.parseDictionary(response as any)).toEqual([]);
    });

    it('should return empty array when Results is undefined', () => {
      const response = { Results: undefined, ColumnHeaders: [] };
      expect(Dictionaries.parseDictionary(response as any)).toEqual([]);
    });

    it('should parse entries from Results.Dict when Dict exists', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry 1', Code: 'E1' },
            { OID: 2, Name: 'Entry 2', Code: 'E2' },
          ]
        },
        ColumnHeaders: ['Name', 'Code']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result.length).toBe(2);
      expect(result[0].OID).toBe(1);
      expect(result[0].Name).toBe('Entry 1');
      expect(result[0].Code).toBe('E1');
      expect(result[1].OID).toBe(2);
      expect(result[1].Name).toBe('Entry 2');
    });

    it('should parse entries directly from Results when Dict is null/undefined', () => {
      const response = {
        Results: [
          { OID: 1, Name: 'Direct Entry', Code: 'DE' },
        ],
        ColumnHeaders: ['Name']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Direct Entry');
    });

    it('should use Description when Name is not available', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Description: 'Desc Entry', Code: 'DC' },
          ]
        },
        ColumnHeaders: ['Description']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0].Name).toBe('Desc Entry');
    });

    it('should use DisplayValue when both Name and Description are not available', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, DisplayValue: 'Display Entry', Code: 'DV' },
          ]
        },
        ColumnHeaders: ['DisplayValue']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0].Name).toBe('Display Entry');
    });

    it('should set Code to null when Code is not available', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'No Code' },
          ]
        },
        ColumnHeaders: ['Name']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0].Code).toBeNull();
    });

    it('should add extra columns from ColumnHeaders (excluding Name and Description)', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry', Code: 'E1', Status: 'Active', Priority: 'High' },
          ]
        },
        ColumnHeaders: ['Name', 'Description', 'Code', 'Status', 'Priority']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0]['Status']).toBe('Active');
      expect(result[0]['Priority']).toBe('High');
      expect(result[0]['Code']).toBe('E1');
    });

    it('should handle column names with special characters by stripping them', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry', 'Column With Spaces': 'value1' },
          ]
        },
        ColumnHeaders: ['Name', 'Column With Spaces']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0]['ColumnWithSpaces']).toBe('value1');
    });

    it('should filter out entries matching filterValue', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Keep This', Code: 'K' },
            { OID: 2, Name: 'FilterMe', Code: 'F' },
            { OID: 3, Name: 'Also Keep', Code: 'A' },
          ]
        },
        ColumnHeaders: ['Name']
      };
      const result = Dictionaries.parseDictionary(response as any, 'FilterMe');
      expect(result.length).toBe(2);
      expect(result.find(e => e.Name === 'FilterMe')).toBeUndefined();
    });

    it('should keep all entries when filterValue does not match', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry 1', Code: 'E1' },
          ]
        },
        ColumnHeaders: ['Name']
      };
      const result = Dictionaries.parseDictionary(response as any, 'NonExistent');
      expect(result.length).toBe(1);
    });

    it('should handle empty Results.Dict', () => {
      const response = {
        Results: { Dict: [] },
        ColumnHeaders: ['Name']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result.length).toBe(0);
    });

    it('should fallback to getColumnName when direct entry[column] is undefined', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry', 'Some-Column': 'mapped-value' },
          ]
        },
        ColumnHeaders: ['Name', 'Some-Column']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0]['SomeColumn']).toBe('mapped-value');
    });
  });

  // -------------------------------------------------------
  // static getColumnName
  // -------------------------------------------------------
  describe('static getColumnName', () => {
    it('should find a matching key by stripping non-alphanumeric characters', () => {
      const entry = { 'First Name': 'John', 'Last-Name': 'Doe' };
      expect(Dictionaries.getColumnName(entry, 'First Name')).toBe('First Name');
    });

    it('should match columns with special characters', () => {
      const entry = { 'Field.Name': 'value' };
      expect(Dictionaries.getColumnName(entry, 'Field.Name')).toBe('Field.Name');
    });

    it('should return undefined when no match is found', () => {
      const entry = { 'FieldA': 'val' };
      expect(Dictionaries.getColumnName(entry, 'FieldB')).toBeUndefined();
    });

    it('should match after stripping special characters', () => {
      const entry = { 'Some-Column': 'val' };
      const result = Dictionaries.getColumnName(entry, 'Some Column');
      // Both strip to "SomeColumn"
      expect(result).toBe('Some-Column');
    });
  });

  // -------------------------------------------------------
  // parseDictionary – additional branch coverage
  // -------------------------------------------------------
  describe('static parseDictionary – extra branches', () => {
    it('should use getColumnName fallback when entry key does not match column header directly', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry', 'Some-Column': 'fallback-value' },
          ]
        },
        ColumnHeaders: ['Name', 'SomeColumn']
      };
      // entry['SomeColumn'] is undefined, so it falls back to getColumnName
      // which finds 'Some-Column' by stripping non-alphanumeric chars
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0]['SomeColumn']).toBe('fallback-value');
    });

    it('should set column value to undefined when neither direct key nor getColumnName match', () => {
      const response = {
        Results: {
          Dict: [
            { OID: 1, Name: 'Entry' },
          ]
        },
        ColumnHeaders: ['Name', 'NonExistentColumn']
      };
      const result = Dictionaries.parseDictionary(response as any);
      expect(result[0]['NonExistentColumn']).toBeUndefined();
    });
  });

  // -------------------------------------------------------
  // static getDictKeyByMidFMNumber
  // -------------------------------------------------------
  describe('static getDictKeyByMidFMNumber', () => {
    it('should return RiskManagement for MidFMNumber 11', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(11);
      expect(result).toBe('RiskManagement');
    });

    it('should return PatientRelations for MidFMNumber 36', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(36);
      expect(result).toBe('PatientRelations');
    });

    it('should return QualityManagement for MidFMNumber 47', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(47);
      expect(result).toBe('QualityManagement');
    });

    it('should return Encounter for MidFMNumber 72', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(72);
      expect(result).toBe('Encounter');
    });

    it('should return Patient for MidFMNumber 70', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(70);
      expect(result).toBe('Patient');
    });

    it('should return empty string when MidFMNumber does not exist', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(99999);
      expect(result).toBe('');
    });

    it('should return empty string for negative MidFMNumber', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(-1);
      expect(result).toBe('');
    });

    it('should return empty string for zero MidFMNumber', () => {
      const result = Dictionaries.getDictKeyByMidFMNumber(0);
      expect(result).toBe('');
    });

    it('should return first match when multiple dictionaries have the same MidFMNumber', () => {
      // Both RiskEventTypes_8 exists - should return the first one found
      const result = Dictionaries.getDictKeyByMidFMNumber(8);
      expect(result).toBeTruthy();
      expect(result.length).toBeGreaterThan(0);
    });
  });

  // -------------------------------------------------------
  // DictionaryEnum
  // -------------------------------------------------------
  describe('DictionaryEnum', () => {
    it('should have Actions enum value', () => {
      expect(DictionaryEnum.Actions).toBe('Action_189');
    });

    it('should have Facilities enum value', () => {
      expect(DictionaryEnum.Facilities).toBe('Facility_501');
    });

    it('should have RiskEventTypes enum value', () => {
      expect(DictionaryEnum.RiskEventTypes).toBe('RiskEventTypes_8');
    });

    it('should have Favorites enum value', () => {
      expect(DictionaryEnum.Favorites).toBe('UserFunctions');
    });

    it('should have NotDefinedInEnum value', () => {
      expect(DictionaryEnum.NotDefinedInEnum).toBe('NotDefinedInEnum');
    });
  });

  // -------------------------------------------------------
  // DictionaryColumn
  // -------------------------------------------------------
  describe('DictionaryColumn', () => {
    it('should be instantiable with required properties', () => {
      const col = new DictionaryColumn();
      col.header = 'Test Header';
      col.field = 'testField';
      expect(col.header).toBe('Test Header');
      expect(col.field).toBe('testField');
    });

    it('should support optional width property', () => {
      const col = new DictionaryColumn();
      col.header = 'H';
      col.field = 'F';
      col.width = 200;
      expect(col.width).toBe(200);
    });
  });

  // -------------------------------------------------------
  // DictionaryConfigs
  // -------------------------------------------------------
  describe('DictionaryConfigs', () => {
    it('should have MaxToReturn set to 21', () => {
      expect(DictionaryConfigs.MaxToReturn).toBe(21);
    });
  });
});
