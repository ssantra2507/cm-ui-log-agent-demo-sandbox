import { BaseField, BaseFieldTypes, DictFilter, DictTerm } from 'projects/cm-midas-api';

import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

import {
  BLANK_OPTION,
  dictionaryKeyFor,
  displayValueFor,
  lookupFilterFor,
  MULTI_TEMPLATE_ITEM,
  MULTI_TERM_KEY,
  multiArrayName,
  multiRowsFrom,
  multiTermsFrom,
  optionsFor,
  selectedTerms,
  TRUE_FALSE_BLANK_OPTIONS,
  YES_NO_BLANK_OPTIONS,
  YES_NO_NA_BLANK_OPTIONS,
  YES_NO_OPTIONS,
  YES_NO_UNKNOWN_BLANK_OPTIONS,
  YES_NO_UNKNOWN_OPTIONS,
} from './criteria-field-options';

describe('criteria-field-options', () => {
  const field = (over: Partial<BaseField> = {}): BaseField =>
    ({ FieldType: BaseFieldTypes.TextSingle, ...over }) as BaseField;

  describe('optionsFor', () => {
    it('should return the family-specific list for each Yes/No variant', () => {
      expect(optionsFor(field({ FieldType: BaseFieldTypes.TrueFalseBlank }))).toBe(TRUE_FALSE_BLANK_OPTIONS);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoBlank }))).toBe(YES_NO_BLANK_OPTIONS);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoNABlank }))).toBe(YES_NO_NA_BLANK_OPTIONS);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoUnknown }))).toBe(YES_NO_UNKNOWN_OPTIONS);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoUnknownBlank }))).toBe(YES_NO_UNKNOWN_BLANK_OPTIONS);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNo }))).toBe(YES_NO_OPTIONS);
    });

    it('should offer a <blank> option, keyed empty and listed last, only for the *Blank variants', () => {
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoNABlank }))).toEqual([
        { key: 'Y', text: 'Yes' },
        { key: 'N', text: 'No' },
        { key: 'NA', text: 'N/A' },
        { key: '', text: '<blank>' },
      ]);
      for (const fieldType of [
        BaseFieldTypes.YesNoBlank,
        BaseFieldTypes.YesNoNABlank,
        BaseFieldTypes.YesNoUnknownBlank,
        BaseFieldTypes.TrueFalseBlank,
      ]) {
        expect(optionsFor(field({ FieldType: fieldType })).at(-1)).toEqual(BLANK_OPTION);
      }
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNo }))).not.toContain(BLANK_OPTION);
      expect(optionsFor(field({ FieldType: BaseFieldTypes.YesNoUnknown }))).not.toContain(BLANK_OPTION);
    });

    it('should project SelectItems onto internal value / external label for a list criterion, plus a trailing <blank>', () => {
      const options = optionsFor(
        field({
          FieldType: BaseFieldTypes.SelectSingleFromList,
          SelectItems: [
            { InternalValue: '1', ExternalValue: 'First' },
            { InternalValue: '2', ExternalValue: 'Second' },
          ],
        } as Partial<BaseField>)
      );

      expect(options).toEqual([{ key: '1', text: 'First' }, { key: '2', text: 'Second' }, BLANK_OPTION]);
    });

    it('should offer only <blank> for a list criterion whose SelectItems is a defined but empty array', () => {
      expect(
        optionsFor(field({ FieldType: BaseFieldTypes.SelectSingleFromList, SelectItems: [] } as Partial<BaseField>))
      ).toEqual([BLANK_OPTION]);
    });

    it('should return an empty list rather than throwing when SelectItems is absent entirely', () => {
      expect(optionsFor(field({ FieldType: BaseFieldTypes.SelectSingleFromList }))).toEqual([]);
    });
  });

  describe('lookupFilterFor', () => {
    it('should search the criterion shortlist under BaseFieldFilter when a DictFilter is defined', () => {
      expect(lookupFilterFor(field({ DictFilter: '$$SUBCRIT^MEDREC(1,2)' }))).toBe(DictFilter.BaseFieldFilter);
    });

    it('should fall back to the whole dictionary when no shortlist filter is defined', () => {
      expect(lookupFilterFor(field({ DictFilter: '' }))).toBe(DictFilter.DefaultValue);
      expect(lookupFilterFor(field())).toBe(DictFilter.DefaultValue);
      expect(lookupFilterFor(null)).toBe(DictFilter.DefaultValue);
    });
  });

  describe('multi-select plumbing', () => {
    it('should give every row its own root-level FormArray name — the control cannot nest in the row group', () => {
      expect(multiArrayName(0)).toBe('CriteriaMulti0');
      expect(multiArrayName(7)).not.toBe(multiArrayName(0));
    });

    it('should carry both the term control and the display control the multi control derives from it', () => {
      expect(Object.keys(MULTI_TEMPLATE_ITEM)).toEqual([MULTI_TERM_KEY, `${MULTI_TERM_KEY}Name`]);
    });

    it('should seed the control from the criterion values, keyed the way the control reads them', () => {
      expect(
        multiRowsFrom([
          { Name: 'One', OID: 1 },
          { Name: 'Two', OID: 2 },
        ])
      ).toEqual([{ [MULTI_TERM_KEY]: { Name: 'One', OID: 1 } }, { [MULTI_TERM_KEY]: { Name: 'Two', OID: 2 } }]);
    });

    it('should drop the trailing empty row the control always keeps', () => {
      const rows = [
        { [MULTI_TERM_KEY]: { Name: 'One', OID: 1 }, [`${MULTI_TERM_KEY}Name`]: 'One' },
        { [MULTI_TERM_KEY]: '', [`${MULTI_TERM_KEY}Name`]: '' },
      ];

      expect(multiTermsFrom(rows)).toEqual([{ Name: 'One', OID: 1 }]);
    });

    it('should not throw on an absent selection', () => {
      expect(multiTermsFrom(null)).toEqual([]);
      expect(multiRowsFrom(null)).toEqual([]);
      expect(selectedTerms(undefined)).toEqual([]);
    });

    it('should normalise a stored selection down to Name + OID', () => {
      expect(selectedTerms([{ Name: 'One', OID: 1, Code: 'C1' } as DictTerm, { Name: 'Blank', OID: 0 }])).toEqual([
        { Name: 'One', OID: 1 },
      ]);
    });
  });

  describe('dictionaryKeyFor', () => {
    it('should map an API dictionary VALUE back onto a DictionaryEnum KEY (CF-015)', () => {
      const key = dictionaryKeyFor(field({ Dictionary: 'Providers_1' }));

      expect(key).not.toBe('');
      expect(DictionaryEnum[key as keyof typeof DictionaryEnum]).toBe('Providers_1');
    });

    it('should return an empty string for a dictionary the UI enum does not carry, so no wrong lookup is queried', () => {
      expect(dictionaryKeyFor(field({ Dictionary: 'CCMAssessments' }))).toBe('');
    });

    it('should return an empty string when the criterion carries no dictionary', () => {
      expect(dictionaryKeyFor(field())).toBe('');
      expect(dictionaryKeyFor(null)).toBe('');
    });
  });

  describe('displayValueFor', () => {
    it('should join the value names of a read-only multi-value criterion', () => {
      const value = displayValueFor(
        field({
          FieldType: BaseFieldTypes.TextMultiple,
          Values: [
            { Name: 'One', OID: 0 },
            { Name: '', OID: 0 },
            { Name: 'Two', OID: 0 },
          ],
        })
      );

      expect(value).toBe('One, Two');
    });

    it('should return an empty string when there are no values', () => {
      expect(displayValueFor(field())).toBe('');
    });
  });
});
