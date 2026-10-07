import { SmarTrackVariableType } from 'projects/cm-midas-api';
import { decodeValues, emptyValueEntry, encodeValues } from './condition-adapter';

describe('condition-adapter', () => {
  const row = (type: SmarTrackVariableType, extra: object = {}) => ({ ConditionType: type, ...extra } as never);

  describe('encodeValues', () => {
    it('skips an untouched elapsed row (operator defaults to "=")', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      expect(encodeValues(elapsed, 'has', [emptyValueEntry()])).toEqual([]);
    });

    it('sends an elapsed row once Days is entered', () => {
      const elapsed = row(SmarTrackVariableType.FreeText, { ElapsedCombo: true });
      const out = encodeValues(elapsed, 'has', [{ ...emptyValueEntry(), attr: '>', days: '3' }]);
      expect(out[0].ElapsedComboAttribute).toBe('>');
      expect(out[0].ElapsedComboDays).toBe(3);
    });

    it('prefixes "=" on a FreeText value', () => {
      const out = encodeValues(row(SmarTrackVariableType.FreeText), 'has', [{ ...emptyValueEntry(), text: 'abc' }]);
      expect(out[0].Value?.Name).toBe('=abc');
    });

    it('sends a Dictionary term as Name and OID, and skips a row with no term', () => {
      const dict = row(SmarTrackVariableType.Dictionary);
      const out = encodeValues(dict, 'has', [
        { ...emptyValueEntry(), term: { OID: 7, Name: 'X' } },
        { ...emptyValueEntry(), text: 'typed but no term' },
      ]);
      expect(out.length).toBe(1);
      expect(out[0].Value).toEqual({ OID: 7, Name: 'X' });
    });

    it('sends nothing for Is Not Entered', () => {
      expect(encodeValues(row(SmarTrackVariableType.FreeText), 'missing', [{ ...emptyValueEntry(), text: 'a' }])).toEqual([]);
    });
  });

  describe('decodeValues', () => {
    it('strips "=" from a FreeText value', () => {
      const decoded = decodeValues(row(SmarTrackVariableType.FreeText, { ConditionValues: [{ Value: { OID: 0, Name: '=abc' } }] }));
      expect(decoded[0]?.text).toBe('abc');
    });
  });
});
