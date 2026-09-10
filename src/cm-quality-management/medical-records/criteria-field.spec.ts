import { UntypedFormBuilder } from '@angular/forms';
import { BaseField, BaseFieldTypes, DictFilter, DictTerm } from 'projects/cm-midas-api';

import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

import {
  BLANK_OPTION,
  buildValuesForRow,
  dictionaryKeyFor,
  displayValueFor,
  lookupFilterFor,
  MULTI_TEMPLATE_ITEM,
  MULTI_TERM_KEY,
  multiArrayName,
  multiRowsFrom,
  multiTermsFrom,
  optionsFor,
  responseKind,
  selectedTerms,
  TRUE_FALSE_BLANK_OPTIONS,
  YES_NO_BLANK_OPTIONS,
  YES_NO_NA_BLANK_OPTIONS,
  YES_NO_OPTIONS,
  YES_NO_UNKNOWN_BLANK_OPTIONS,
  YES_NO_UNKNOWN_OPTIONS,
} from './criteria-field';

/**
 * `criteria-field.ts` is the single read/write contract for a criterion row: the grid renders from
 * `responseKind`, and `buildValuesForRow` encodes back onto `BaseField.Values`. A divergence between
 * the two silently files the wrong value, so both directions are pinned here.
 */
describe('criteria-field helpers', () => {
  const fb = new UntypedFormBuilder();

  const field = (over: Partial<BaseField> = {}): BaseField => ({ FieldType: BaseFieldTypes.TextSingle, ...over } as BaseField);

  /** a row group shaped exactly like `MedicalRecordsComponent.buildFieldRows` builds it */
  const rowGroup = (
    values: {
      Response?: unknown;
      Response2?: string;
      ResponseTerm?: unknown;
      ResponseTerms?: Array<DictTerm>;
    } = {}
  ) =>
    fb.group({
      Response: [values.Response ?? ''],
      Response2: [values.Response2 ?? ''],
      ResponseTerm: [values.ResponseTerm ?? null],
      ResponseTerms: [values.ResponseTerms ?? []],
    });

  describe('responseKind', () => {
    it('should treat Literal, Space and HTMLCode as non-editable literal rows', () => {
      expect(responseKind(field({ FieldType: BaseFieldTypes.Literal }))).toBe('literal');
      expect(responseKind(field({ FieldType: BaseFieldTypes.Space }))).toBe('literal');
      expect(responseKind(field({ FieldType: BaseFieldTypes.HTMLCode }))).toBe('literal');
    });

    it('should map each editable family to its own control kind', () => {
      expect(responseKind(field({ FieldType: BaseFieldTypes.WordProcessing }))).toBe('comment');
      expect(responseKind(field({ FieldType: BaseFieldTypes.Comments }))).toBe('comment');
      expect(responseKind(field({ FieldType: BaseFieldTypes.DateField }))).toBe('date');
      expect(responseKind(field({ FieldType: BaseFieldTypes.TimeField }))).toBe('time');
      expect(responseKind(field({ FieldType: BaseFieldTypes.CombinedDateTime }))).toBe('datetime');
      expect(responseKind(field({ FieldType: BaseFieldTypes.SelectSingleFromLookup }))).toBe('lookup');
      expect(responseKind(field({ FieldType: BaseFieldTypes.SingleProvider }))).toBe('lookup');
      expect(responseKind(field({ FieldType: BaseFieldTypes.SelectMultipleFromLookup }))).toBe('multi');
      expect(responseKind(field({ FieldType: BaseFieldTypes.MultipleProviders }))).toBe('multi');
      expect(responseKind(field({ FieldType: BaseFieldTypes.MultipleEpisodes }))).toBe('multi');
      expect(responseKind(field({ FieldType: BaseFieldTypes.SelectSingleFromList }))).toBe('list');
      expect(responseKind(field({ FieldType: BaseFieldTypes.YesNoNABlank }))).toBe('yesno');
      expect(responseKind(field({ FieldType: BaseFieldTypes.CheckBox }))).toBe('checkbox');
      expect(responseKind(field({ FieldType: BaseFieldTypes.Numeric }))).toBe('numeric');
      expect(responseKind(field({ FieldType: BaseFieldTypes.TextSingle }))).toBe('text');
    });

    it('should fall back to unsupported for multi-value criteria with no dictionary behind them', () => {
      expect(responseKind(field({ FieldType: BaseFieldTypes.SelectMultipleFromList }))).toBe('unsupported');
      expect(responseKind(field({ FieldType: BaseFieldTypes.TextMultiple }))).toBe('unsupported');
    });

    it('should not throw on a missing field', () => {
      expect(responseKind(null)).toBe('unsupported');
      expect(responseKind(undefined)).toBe('unsupported');
    });
  });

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

    it('should encode a <blank> selection as no value at all, matching the legacy `<blank>` reset', () => {
      const naBlank = field({ FieldType: BaseFieldTypes.YesNoNABlank });

      expect(buildValuesForRow(naBlank, rowGroup({ Response: BLANK_OPTION.key }))).toEqual([]);
      expect(buildValuesForRow(naBlank, rowGroup({ Response: 'NA' }))).toEqual([{ Name: 'NA', OID: 0 }]);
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

      expect(options).toEqual([
        { key: '1', text: 'First' },
        { key: '2', text: 'Second' },
        BLANK_OPTION,
      ]);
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
      expect(multiRowsFrom([{ Name: 'One', OID: 1 }, { Name: 'Two', OID: 2 }])).toEqual([
        { [MULTI_TERM_KEY]: { Name: 'One', OID: 1 } },
        { [MULTI_TERM_KEY]: { Name: 'Two', OID: 2 } },
      ]);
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
      // Several keys can share one value; whichever is returned must resolve back to the same
      // dictionary, which is the only property cm-dictionary depends on.
      expect(DictionaryEnum[key as keyof typeof DictionaryEnum]).toBe('Providers_1');
    });

    it('should return an empty string for a dictionary the UI enum does not carry, so no wrong lookup is queried', () => {
      // A real API `Dictionary` value with no `DictionaryEnum` counterpart — cm-dictionary must be
      // handed '' rather than a value it would resolve to `undefined`.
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
          Values: [{ Name: 'One', OID: 0 }, { Name: '', OID: 0 }, { Name: 'Two', OID: 0 }],
        })
      );

      expect(value).toBe('One, Two');
    });

    it('should return an empty string when there are no values', () => {
      expect(displayValueFor(field())).toBe('');
    });
  });

  describe('buildValuesForRow', () => {
    it('should never persist a value for a literal row', () => {
      const result = buildValuesForRow(field({ FieldType: BaseFieldTypes.Literal }), rowGroup({ Response: 'ignored' }));

      expect(result).toEqual([]);
    });

    it('should round-trip an unsupported criterion untouched instead of blanking it', () => {
      const values = [{ Name: 'server value', OID: 7 }];
      const result = buildValuesForRow(
        field({ FieldType: BaseFieldTypes.TextMultiple, Values: values }),
        rowGroup()
      );

      expect(result).toBe(values);
    });

    it('should always persist Y or N for a checkbox criterion', () => {
      const checkbox = field({ FieldType: BaseFieldTypes.CheckBox });

      expect(buildValuesForRow(checkbox, rowGroup({ Response: true }))).toEqual([{ Name: 'Y', OID: 0 }]);
      expect(buildValuesForRow(checkbox, rowGroup({ Response: false }))).toEqual([{ Name: 'N', OID: 0 }]);
    });

    it('should write the date and time halves of a CombinedDateTime as two elements', () => {
      const result = buildValuesForRow(
        field({ FieldType: BaseFieldTypes.CombinedDateTime }),
        rowGroup({ Response: '2026-09-02', Response2: '10:15' })
      );

      expect(result).toEqual([
        { Name: '2026-09-02', OID: 0 },
        { Name: '10:15', OID: 0 },
      ]);
    });

    it('should write an EMPTY array for a CombinedDateTime with both halves blank', () => {
      const result = buildValuesForRow(field({ FieldType: BaseFieldTypes.CombinedDateTime }), rowGroup());

      expect(result).toEqual([]);
    });

    it('should carry the OID for a lookup criterion', () => {
      const result = buildValuesForRow(
        field({ FieldType: BaseFieldTypes.SelectSingleFromLookup }),
        rowGroup({ ResponseTerm: { Name: 'Smith,John', OID: 42 } })
      );

      expect(result).toEqual([{ Name: 'Smith,John', OID: 42 }]);
    });

    it('should write an EMPTY array for a lookup with nothing chosen', () => {
      const lookup = field({ FieldType: BaseFieldTypes.SelectSingleFromLookup });

      expect(buildValuesForRow(lookup, rowGroup())).toEqual([]);
      expect(buildValuesForRow(lookup, rowGroup({ ResponseTerm: { Name: '', OID: 0 } }))).toEqual([]);
    });

    it('should carry every chosen term of a multi criterion, in the order they were chosen', () => {
      const result = buildValuesForRow(
        field({ FieldType: BaseFieldTypes.SelectMultipleFromLookup }),
        rowGroup({ ResponseTerms: [{ Name: 'One', OID: 1 }, { Name: 'Two', OID: 2 }] })
      );

      expect(result).toEqual([
        { Name: 'One', OID: 1 },
        { Name: 'Two', OID: 2 },
      ]);
    });

    it('should write an EMPTY array for a multi criterion with nothing chosen', () => {
      const multi = field({ FieldType: BaseFieldTypes.SelectMultipleFromLookup, Values: [{ Name: 'Stale', OID: 9 }] });

      expect(buildValuesForRow(multi, rowGroup())).toEqual([]);
      expect(buildValuesForRow(multi, rowGroup({ ResponseTerms: [{ Name: '', OID: 0 }] }))).toEqual([]);
    });

    it('should persist the internal value of a list criterion as typed', () => {
      const result = buildValuesForRow(
        field({ FieldType: BaseFieldTypes.SelectSingleFromList }),
        rowGroup({ Response: '2' })
      );

      expect(result).toEqual([{ Name: '2', OID: 0 }]);
    });

    it('should write an EMPTY array — not a blank element — for a blank scalar response', () => {
      expect(buildValuesForRow(field({ FieldType: BaseFieldTypes.TextSingle }), rowGroup())).toEqual([]);
      expect(buildValuesForRow(field({ FieldType: BaseFieldTypes.Numeric }), rowGroup({ Response: '' }))).toEqual([]);
    });
  });
});
