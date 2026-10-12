import {
  legacyTitleCase,
  legacyTR,
  mergeFieldName,
  mergeItemDisplayName,
  parseRightClickCode,
  specialMergeFieldName,
} from './merge-field-name';

describe('merge-field-name', () => {
  describe('legacyTR', () => {
    it('maps spaces to underscores', () => {
      expect(legacyTR('a b c')).toBe('a_b_c');
    });

    it('deletes the other listed punctuation', () => {
      expect(legacyTR('a^b-c.d,e/f')).toBe('abcdef');
      expect(legacyTR('(x)[y]{z}')).toBe('xyz');
    });

    it('keeps characters outside the set', () => {
      expect(legacyTR('Abc_123')).toBe('Abc_123');
    });

    it('returns empty string for null and empty', () => {
      expect(legacyTR(null as unknown as string)).toBe('');
      expect(legacyTR('')).toBe('');
    });
  });

  describe('legacyTitleCase', () => {
    it('capitalises each word and lowers the rest', () => {
      expect(legacyTitleCase('HELLO wORLD')).toBe('Hello World');
    });

    it('treats punctuation as a word separator', () => {
      expect(legacyTitleCase('foo-bar')).toBe('Foo-Bar');
      expect(legacyTitleCase('a_b')).toBe('A_B');
      expect(legacyTitleCase('o\'neil')).toBe('O\'Neil');
    });

    it('does not capitalise a letter that follows a digit', () => {
      expect(legacyTitleCase('2ND')).toBe('2nd');
    });

    it('returns empty string for null and empty', () => {
      expect(legacyTitleCase(null as unknown as string)).toBe('');
      expect(legacyTitleCase('')).toBe('');
    });
  });

  describe('parseRightClickCode', () => {
    it('returns empty string for empty or unknown codes', () => {
      expect(parseRightClickCode('')).toBe('');
      expect(parseRightClickCode(null as unknown as string)).toBe('');
      expect(parseRightClickCode('FOO(a,b)')).toBe('');
    });

    it('derives nthN from MIDS_NTH', () => {
      expect(parseRightClickCode('MIDS_NTH(F,"3",X)')).toBe('nth3');
    });

    it('uses an empty N when MIDS_NTH has no second parameter', () => {
      expect(parseRightClickCode('MIDS_NTH(F)')).toBe('nth');
    });

    it('derives OrdBy from the last @ part and the direction for MIDS_NORD', () => {
      expect(parseRightClickCode('MIDS_NORD(F,A@B@Col,"ASC",x)')).toBe('OrdByColASC');
    });

    it('handles MIDS_NORD without @ in the column', () => {
      expect(parseRightClickCode('MIDS_NORD(F,Col,"D",x)')).toBe('OrdByColD');
    });

    it('gives a bare OrdBy when MIDS_NORD has no parameters', () => {
      expect(parseRightClickCode('MIDS_NORD(F)')).toBe('OrdBy');
    });

    it('returns cnt for a quoted COUNT in MIDS_AGG', () => {
      expect(parseRightClickCode('MIDS_AGG(F,"COUNT","x")')).toBe('cnt');
    });

    it('returns dcnt for any other MIDS_AGG parameter', () => {
      expect(parseRightClickCode('MIDS_AGG(F,"DISTINCT","x")')).toBe('dcnt');
    });
  });

  describe('mergeItemDisplayName', () => {
    const base = { displayName: 'Admit Date', rootDataSource: '', sourceData: ['CSQL.Enc.AdmitDate'] };

    it('returns the display name unchanged without a root data source', () => {
      expect(mergeItemDisplayName(base)).toBe('Admit Date');
    });

    it('prefixes the root data source with hyphens turned into underscores', () => {
      expect(mergeItemDisplayName({ ...base, displayName: 'Name', rootDataSource: 'Patient-Info' })).toBe('Patient_Info Name');
    });

    it('does not prefix when the name contains an ellipsis', () => {
      expect(mergeItemDisplayName({ ...base, displayName: 'Sub...Name', rootDataSource: 'Patient' })).toBe('Sub...Name');
    });

    it('does not prefix a _COL name, case-insensitively', () => {
      expect(mergeItemDisplayName({ ...base, displayName: 'med_col', rootDataSource: 'Patient' })).toBe('med_col');
    });

    it('builds a traversal name from the first table and the title-cased name', () => {
      const source = { displayName: 'name', rootDataSource: '', sourceData: ['CSQL.Patient_Lnk.X', 'CSQL.Enc.Y'] };
      expect(mergeItemDisplayName(source)).toBe('Patient_Name');
    });

    it('turns hyphens in the traversal table into underscores', () => {
      const source = { displayName: 'x', rootDataSource: '', sourceData: ['CSQL.Enc-Visit.X', 'CSQL.Enc.Y'] };
      expect(mergeItemDisplayName(source)).toBe('Enc_Visit_X');
    });

    it('uses an empty table when the first source key has no dot', () => {
      const source = { displayName: 'name', rootDataSource: '', sourceData: ['X', 'CSQL.Enc.Y'] };
      expect(mergeItemDisplayName(source)).toBe('_Name');
    });

    it('appends the right-click suffix', () => {
      expect(mergeItemDisplayName({ ...base, displayName: 'Count', rightClickCode: 'MIDS_AGG(F,"COUNT","x")' })).toBe('Count cnt');
    });

    it('tolerates missing display name and source data', () => {
      const source = { displayName: null, rootDataSource: null, sourceData: undefined } as unknown as Parameters<typeof mergeItemDisplayName>[0];
      expect(mergeItemDisplayName(source)).toBe('');
    });
  });

  describe('mergeFieldName / specialMergeFieldName', () => {
    it('applies the legacy TR to the display name', () => {
      expect(mergeFieldName('Patient Name')).toBe('Patient_Name');
      expect(mergeFieldName(null as unknown as string)).toBe('');
    });

    it('applies the legacy TR to a special-field caption', () => {
      expect(specialMergeFieldName('Print Date/Time')).toBe('Print_DateTime');
      expect(specialMergeFieldName(null as unknown as string)).toBe('');
    });
  });
});
