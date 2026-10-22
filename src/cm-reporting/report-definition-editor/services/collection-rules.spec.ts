import { SqlccCollSummary, SqlccLookupTerm } from 'src/cm-services/reporting/reporting.service';
import {
  buildCollectionPayload,
  canDeleteCollection,
  COLLECTION_NAME_INVALID_MESSAGE,
  COLLECTION_NAME_REQUIRED_MESSAGE,
  COLLECTION_PARENT_REQUIRED_MESSAGE,
  COLLECTION_CHILD_REQUIRED_MESSAGE,
  collectionDeleteMessage,
  collectionNameStartsWithLetter,
  collectionRebuildMessage,
  collectionSaveFailedMessage,
  duplicateColumnMessage,
  isLinkColumn,
  linkColumnStem,
  normalizeCollectionName,
  validateCollection,
} from './collection-rules';

describe('collection-rules (ColumnCollections.vb, pure functions)', () => {
  const parent: SqlccLookupTerm = { oid: 1, name: 'Patient' } as SqlccLookupTerm;
  const child: SqlccLookupTerm = { oid: 2, name: 'Encounter' } as SqlccLookupTerm;

  describe('normalizeCollectionName', () => {
    it('substitutes illegal characters and whitespace with underscore, then upper-cases', () => {
      expect(normalizeCollectionName('my col-name!')).toBe('MY_COL_NAME_');
    });

    it('substitutes a leading illegal character (legacy IndexOf(sChar) > 0 defect is NOT reproduced)', () => {
      expect(normalizeCollectionName('~name')).toBe('_NAME');
    });

    it('keeps a tab character (explicitly excluded from the whitespace rule)', () => {
      expect(normalizeCollectionName('a\tb')).toBe('A\tB');
    });

    it('handles null/undefined as empty', () => {
      expect(normalizeCollectionName(undefined as unknown as string)).toBe('');
    });
  });

  describe('collectionNameStartsWithLetter', () => {
    it('is true for empty/blank (required-ness is checked separately)', () => {
      expect(collectionNameStartsWithLetter('')).toBeTrue();
      expect(collectionNameStartsWithLetter('   ')).toBeTrue();
    });

    it('is true only when the trimmed value starts with a letter', () => {
      expect(collectionNameStartsWithLetter('  Abc')).toBeTrue();
      expect(collectionNameStartsWithLetter('1abc')).toBeFalse();
      expect(collectionNameStartsWithLetter('_abc')).toBeFalse();
    });
  });

  describe('isLinkColumn / linkColumnStem', () => {
    it('is a link column when the name ends with "..." regardless of SQL type', () => {
      expect(isLinkColumn('Foo...', 'CSQL')).toBeTrue();
      expect(linkColumnStem('Foo...', 'CSQL')).toBe('Foo');
    });

    it('is a link column only for KB when the name ends with "_LNK"', () => {
      expect(isLinkColumn('Foo_LNK', 'KB')).toBeTrue();
      expect(isLinkColumn('Foo_LNK', 'CSQL')).toBeFalse();
      expect(linkColumnStem('Foo_LNK', 'KB')).toBe('Foo');
    });

    it('is false, and stem is unchanged, for a plain column name', () => {
      expect(isLinkColumn('Foo', 'CSQL')).toBeFalse();
      expect(linkColumnStem('Foo', 'CSQL')).toBe('Foo');
    });

    it('handles a null/undefined name', () => {
      expect(isLinkColumn(undefined as unknown as string, 'CSQL')).toBeFalse();
      expect(linkColumnStem(undefined as unknown as string, 'CSQL')).toBe('');
    });
  });

  describe('validateCollection', () => {
    it('requires Parent Table first', () => {
      expect(validateCollection({ name: 'X', parent: null, child: null })).toBe(COLLECTION_PARENT_REQUIRED_MESSAGE);
    });

    it('requires Child Table once a parent is chosen', () => {
      expect(validateCollection({ name: 'X', parent, child: null })).toBe(COLLECTION_CHILD_REQUIRED_MESSAGE);
    });

    it('requires a non-blank name once parent and child are chosen', () => {
      expect(validateCollection({ name: '  ', parent, child })).toBe(COLLECTION_NAME_REQUIRED_MESSAGE);
    });

    it('rejects a name not starting with a letter', () => {
      expect(validateCollection({ name: '1abc', parent, child })).toBe(COLLECTION_NAME_INVALID_MESSAGE);
    });

    it('passes when parent, child and a letter-leading name are all present', () => {
      expect(validateCollection({ name: 'Abc', parent, child })).toBe('');
    });
  });

  describe('message builders', () => {
    it('duplicateColumnMessage', () => {
      expect(duplicateColumnMessage('Foo')).toBe('You may only enter one Foo in the Data Column column.');
    });

    it('collectionRebuildMessage', () => {
      expect(collectionRebuildMessage('MY_COL')).toBe(
        'Adding new collection MY_COL.  This may take a few minutes to rebuild the SQL table.'
      );
    });

    it('collectionSaveFailedMessage', () => {
      expect(collectionSaveFailedMessage('MY_COL', 'boom')).toBe('MY_COL has not been saved.\n(boom)');
    });

    it('collectionDeleteMessage', () => {
      expect(collectionDeleteMessage('MY_COL')).toBe('MY_COL will be deleted.  Rebuilding the SQL Table may take a few minutes.');
    });
  });

  describe('buildCollectionPayload', () => {
    const base = {
      oid: 0,
      name: '  Abc  ',
      parent,
      child,
      columns: [] as { column: SqlccLookupTerm; fields: SqlccLookupTerm[] }[],
      lockId: 7,
      reportSqlType: 'CSQL',
    };

    it('trims the name and carries NO _COL suffix', () => {
      const payload = buildCollectionPayload(base);
      expect(payload.Name).toBe('Abc');
    });

    it('maps parent/child to ParentTable/ChildTable and *SourceData', () => {
      const payload = buildCollectionPayload(base);
      expect(payload.ParentTable).toEqual({ OID: 1, Name: 'Patient' });
      expect(payload.ChildTable).toEqual({ OID: 2, Name: 'Encounter' });
      expect(payload.ParentSourceData).toBe('Patient');
      expect(payload.ChildSourceData).toBe('Encounter');
    });

    it('omits ParentTable/ChildTable when not chosen, but keeps *SourceData as empty string', () => {
      const payload = buildCollectionPayload({ ...base, parent: null, child: null });
      expect(payload.ParentTable).toBeUndefined();
      expect(payload.ChildTable).toBeUndefined();
      expect(payload.ParentSourceData).toBe('');
      expect(payload.ChildSourceData).toBe('');
    });

    it('drops Fields for a non-link, non-KB column', () => {
      const payload = buildCollectionPayload({
        ...base,
        columns: [{ column: { oid: 3, name: 'Foo' } as SqlccLookupTerm, fields: [{ oid: 9, name: 'Bar' } as SqlccLookupTerm] }],
      });
      expect(payload.Columns?.[0].Fields).toBeUndefined();
    });

    it('keeps Fields for a link column on a non-KB report', () => {
      const payload = buildCollectionPayload({
        ...base,
        columns: [{ column: { oid: 3, name: 'Foo...' } as SqlccLookupTerm, fields: [{ oid: 9, name: 'Bar' } as SqlccLookupTerm] }],
      });
      expect(payload.Columns?.[0].Fields).toEqual([{ Field: { OID: 9, Name: 'Bar' } }]);
    });

    it('keeps Fields for a KB report even on a non-link column', () => {
      const payload = buildCollectionPayload({
        ...base,
        reportSqlType: 'KB',
        columns: [{ column: { oid: 3, name: 'Foo' } as SqlccLookupTerm, fields: [{ oid: 9, name: 'Bar' } as SqlccLookupTerm] }],
      });
      expect(payload.Columns?.[0].Fields).toEqual([{ Field: { OID: 9, Name: 'Bar' } }]);
    });

    it('filters out a column with no column name, and omits Columns entirely when the result is empty', () => {
      const payload = buildCollectionPayload({
        ...base,
        columns: [{ column: { oid: 0, name: '' } as SqlccLookupTerm, fields: [] }],
      });
      expect(payload.Columns).toBeUndefined();
    });

    it('defaults OID and LockID', () => {
      const payload = buildCollectionPayload({ ...base, oid: undefined as unknown as number, lockId: undefined as unknown as number });
      expect(payload.OID).toBe(0);
      expect(payload.LockID).toBe(0);
    });
  });

  /** Same gate as `canDeleteFormula` (`formula-rules.spec.ts`) — a formula's delete already disables while
   *  it is used by the current report OR by any other saved report; a collection now gets the same. */
  describe('canDeleteCollection', () => {
    it('is deletable when used neither here nor by another report', () => {
      expect(canDeleteCollection({ CollectionName: 'FOO_COL' } as SqlccCollSummary, false)).toBeTrue();
    });

    it('is not deletable while placed in the current report', () => {
      expect(canDeleteCollection({ CollectionName: 'FOO_COL' } as SqlccCollSummary, true)).toBeFalse();
    });

    it('is not deletable while another saved report uses it', () => {
      expect(canDeleteCollection({ CollectionName: 'FOO_COL', CollectionUsedBy: 'Other Report' } as SqlccCollSummary, false)).toBeFalse();
    });

    it('treats a blank CollectionUsedBy as not used', () => {
      expect(canDeleteCollection({ CollectionName: 'FOO_COL', CollectionUsedBy: '   ' } as SqlccCollSummary, false)).toBeTrue();
    });
  });
});
