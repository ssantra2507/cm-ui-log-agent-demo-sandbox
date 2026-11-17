import { DocumentSelectListResponse } from 'projects/cm-midas-api/model/documentSelectListResponse';
import { WordField } from 'projects/cm-midas-api/model/wordField';
import {
  DocumentSelectGridRow,
  buildDocumentSelectGrid,
  documentColumnStyle,
  sortDocumentRows,
} from './document-select-columns';

describe('document-select-columns', () => {
  const field = (overrides: Partial<WordField>): WordField => ({
    FieldCode: ' MERGEFIELD X ',
    DisplayName: 'X',
    DocumentListVisible: false,
    DocumentListCaption: '',
    DocumentListColumnWidth: 0,
    DocumentListOrder: 0,
    ...overrides,
  });

  describe('documentColumnStyle', () => {
    it('should treat names containing DATE as dates', () => {
      expect(documentColumnStyle('Admit Date')).toBe('date');
      expect(documentColumnStyle('dateofbirth')).toBe('date');
    });

    it('should not treat "… BY …", "… BY" or "…NAME" date fields as dates', () => {
      expect(documentColumnStyle('Date Entered By User')).toBe('text');
      expect(documentColumnStyle('Updated Date By')).toBe('text');
      expect(documentColumnStyle('Date Field Name')).toBe('text');
    });

    it('should treat names containing TIME as times', () => {
      expect(documentColumnStyle('Admit Time')).toBe('time');
    });

    it('should prefer the date rule over the time rule', () => {
      expect(documentColumnStyle('Date Time Admitted')).toBe('date');
    });

    it('should fall back to time when a DATE name is excluded', () => {
      expect(documentColumnStyle('Date Time Name')).toBe('time');
    });

    it('should treat other names and missing names as text', () => {
      expect(documentColumnStyle('Patient')).toBe('text');
      expect(documentColumnStyle(undefined)).toBe('text');
      expect(documentColumnStyle(null)).toBe('text');
    });
  });

  describe('buildDocumentSelectGrid', () => {
    it('should return an empty grid for a missing response', () => {
      expect(buildDocumentSelectGrid(null, 5)).toEqual({ columns: [], rows: [] });
      expect(buildDocumentSelectGrid(undefined, 5)).toEqual({ columns: [], rows: [] });
      expect(buildDocumentSelectGrid({}, 5)).toEqual({ columns: [], rows: [] });
    });

    it('should show only the visible fields, in list order', () => {
      const response: DocumentSelectListResponse = {
        Fields: [
          field({ DisplayName: 'Hidden', DocumentListVisible: false }),
          field({ DisplayName: 'Patient', DocumentListVisible: true }),
          field({ DisplayName: 'MRN', DocumentListVisible: true }),
        ],
        Rows: [{ DocumentNumber: 1, Values: ['h', 'Smith', '123'] }],
      };
      const grid = buildDocumentSelectGrid(response, 1);
      expect(grid.columns.map((c) => c.header)).toEqual(['Patient', 'MRN']);
      expect(grid.columns.map((c) => c.field)).toEqual(['f1', 'f2']);
      expect(grid.rows).toEqual([{ id: 1, f1: 'Smith', f2: '123' }]);
    });

    it('should show every field when none is visible', () => {
      const response: DocumentSelectListResponse = {
        Fields: [field({ DisplayName: 'A' }), field({ DisplayName: 'B' })],
        Rows: [{ DocumentNumber: 1, Values: ['a', 'b'] }],
      };
      const grid = buildDocumentSelectGrid(response, 1);
      expect(grid.columns.map((c) => c.header)).toEqual(['A', 'B']);
      expect(grid.rows[0]).toEqual({ id: 1, f0: 'a', f1: 'b' });
    });

    it('should skip null fields', () => {
      const response: DocumentSelectListResponse = {
        Fields: [null, field({ DisplayName: 'B' })],
        Rows: [{ DocumentNumber: 1, Values: ['x', 'b'] }],
      };
      const grid = buildDocumentSelectGrid(response, 1);
      expect(grid.columns.map((c) => c.field)).toEqual(['f1']);
    });

    it('should use the caption as the header, else the display name verbatim', () => {
      const response: DocumentSelectListResponse = {
        Fields: [
          field({ DisplayName: 'Patient_Name', DocumentListCaption: 'Patient', DocumentListVisible: true }),
          field({ DisplayName: '"Marital Status"', DocumentListVisible: true }),
          field({ DisplayName: undefined, DocumentListVisible: true }),
        ],
        Rows: [],
      };
      expect(buildDocumentSelectGrid(response, 0).columns.map((c) => c.header)).toEqual([
        'Patient',
        '"Marital Status"',
        '',
      ]);
    });

    it('should use the stored width only when positive', () => {
      const response: DocumentSelectListResponse = {
        Fields: [
          field({ DocumentListColumnWidth: 140, DocumentListVisible: true }),
          field({ DocumentListColumnWidth: 0, DocumentListVisible: true }),
          field({ DocumentListColumnWidth: undefined, DocumentListVisible: true }),
        ],
      };
      expect(buildDocumentSelectGrid(response, 0).columns.map((c) => c.width)).toEqual([140, null, null]);
    });

    it('should type columns by the display name, not the caption', () => {
      const response: DocumentSelectListResponse = {
        Fields: [
          field({ DisplayName: 'Admit Date', DocumentListCaption: 'Admitted', DocumentListVisible: true }),
          field({ DisplayName: 'Admit Time', DocumentListVisible: true }),
          field({ DisplayName: 'Patient', DocumentListCaption: 'Date', DocumentListVisible: true }),
        ],
      };
      expect(buildDocumentSelectGrid(response, 0).columns.map((c) => c.style)).toEqual(['date', 'time', 'text']);
    });

    it('should keep one row per document, including blank values, numbered by DocumentNumber', () => {
      const response: DocumentSelectListResponse = {
        Fields: [field({ DisplayName: 'A' })],
        Rows: [
          { DocumentNumber: 1, Values: ['x'] },
          { DocumentNumber: 2, Values: [''] },
          { DocumentNumber: 3, Values: [] },
          { DocumentNumber: 4 },
        ],
      };
      expect(buildDocumentSelectGrid(response, 4).rows).toEqual([
        { id: 1, f0: 'x' },
        { id: 2, f0: '' },
        { id: 3, f0: '' },
        { id: 4, f0: '' },
      ]);
    });

    it('should drop rows beyond the generated document count', () => {
      const response: DocumentSelectListResponse = {
        Fields: [field({ DisplayName: 'A' })],
        Rows: [
          { DocumentNumber: 1, Values: ['a'] },
          { DocumentNumber: 2, Values: ['b'] },
          { DocumentNumber: 3, Values: ['c'] },
        ],
      };
      expect(buildDocumentSelectGrid(response, 2).rows.map((r) => r.id)).toEqual([1, 2]);
    });

    it('should keep every row when the document count is unknown', () => {
      const response: DocumentSelectListResponse = {
        Fields: [field({ DisplayName: 'A' })],
        Rows: [
          { DocumentNumber: 1, Values: ['a'] },
          { DocumentNumber: 9, Values: ['b'] },
        ],
      };
      expect(buildDocumentSelectGrid(response, 0).rows.map((r) => r.id)).toEqual([1, 9]);
    });

    it('should drop rows without a valid document number', () => {
      const response: DocumentSelectListResponse = {
        Fields: [field({ DisplayName: 'A' })],
        Rows: [{ DocumentNumber: 0, Values: ['a'] }, { Values: ['b'] }, { DocumentNumber: 1, Values: ['c'] }],
      };
      expect(buildDocumentSelectGrid(response, 5).rows).toEqual([{ id: 1, f0: 'c' }]);
    });

    it('should build "No."-only rows when there are no display fields', () => {
      const response: DocumentSelectListResponse = {
        Fields: [],
        Rows: [{ DocumentNumber: 1, Values: [] }],
      };
      expect(buildDocumentSelectGrid(response, 1)).toEqual({ columns: [], rows: [{ id: 1 }] });
    });
  });

  describe('sortDocumentRows', () => {
    const ids = (rows: DocumentSelectGridRow[]) => rows.map((r) => r.id);

    it('should sort text case-insensitively and reverse for descending', () => {
      const rows = [
        { id: 1, f0: 'banana' },
        { id: 2, f0: 'Apple' },
        { id: 3, f0: 'cherry' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'text', 1))).toEqual([2, 1, 3]);
      expect(ids(sortDocumentRows(rows, 'f0', 'text', -1))).toEqual([3, 1, 2]);
    });

    it('should sort the "No." column numerically', () => {
      const rows = [{ id: 10 }, { id: 2 }, { id: 1 }];
      expect(ids(sortDocumentRows(rows, 'id', 'text', 1))).toEqual([1, 2, 10]);
    });

    it('should keep the original order for equal values (stable)', () => {
      const rows = [
        { id: 1, f0: 'same' },
        { id: 2, f0: 'SAME' },
        { id: 3, f0: 'same' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'text', 1))).toEqual([1, 2, 3]);
      expect(ids(sortDocumentRows(rows, 'f0', 'text', -1))).toEqual([1, 2, 3]);
    });

    it('should sort dates chronologically, not alphabetically', () => {
      const rows = [
        { id: 1, f0: '12/01/2025' },
        { id: 2, f0: '02/15/2026' },
        { id: 3, f0: '03/01/2024' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'date', 1))).toEqual([3, 1, 2]);
    });

    it('should put blank dates first and unparseable dates last', () => {
      const rows = [
        { id: 1, f0: 'not a date' },
        { id: 2, f0: '01/01/2026' },
        { id: 3, f0: '  ' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'date', 1))).toEqual([3, 2, 1]);
    });

    it('should sort times of day, honouring AM/PM', () => {
      const rows = [
        { id: 1, f0: '1:30 PM' },
        { id: 2, f0: '9:05 AM' },
        { id: 3, f0: '12:00 AM' },
        { id: 4, f0: '12:15 PM' },
        { id: 5, f0: '23:59:59' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'time', 1))).toEqual([3, 2, 4, 1, 5]);
    });

    it('should sort time columns holding full date-times by the date', () => {
      const rows = [
        { id: 1, f0: '02/01/2026 08:00' },
        { id: 2, f0: '01/01/2026 09:00' },
      ];
      expect(ids(sortDocumentRows(rows, 'f0', 'time', 1))).toEqual([2, 1]);
    });

    it('should treat missing cells as blank', () => {
      const rows = [{ id: 1, f0: 'b' }, { id: 2 } as DocumentSelectGridRow, { id: 3, f0: 'a' }];
      expect(ids(sortDocumentRows(rows, 'f0', 'text', 1))).toEqual([2, 3, 1]);
      expect(ids(sortDocumentRows(rows, 'f0', 'date', 1))[0]).toBe(2);
    });

    it('should not mutate the input', () => {
      const rows = [
        { id: 1, f0: 'b' },
        { id: 2, f0: 'a' },
      ];
      sortDocumentRows(rows, 'f0', 'text', 1);
      expect(ids(rows)).toEqual([1, 2]);
    });
  });
});
