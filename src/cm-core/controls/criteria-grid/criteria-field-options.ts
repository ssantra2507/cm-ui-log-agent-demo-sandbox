import { BaseField, BaseFieldTypes, DictFilter, DictTerm } from 'projects/cm-midas-api';

import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

import { CriteriaOption } from './criteria-grid.types';

/** Key must stay EMPTY: legacy resets the combo to `SelectedIndex = -1` on `<blank>`
 *  (FieldProcessingBaseForm.vb:1498), so picking it has to drive the response back to ''. */
export const BLANK_OPTION: CriteriaOption = { key: '', text: '<blank>' };

export const YES_NO_OPTIONS: ReadonlyArray<CriteriaOption> = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
];
export const YES_NO_BLANK_OPTIONS: ReadonlyArray<CriteriaOption> = [...YES_NO_OPTIONS, BLANK_OPTION];
export const YES_NO_NA_BLANK_OPTIONS: ReadonlyArray<CriteriaOption> = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
  { key: 'NA', text: 'N/A' },
  BLANK_OPTION,
];
export const TRUE_FALSE_BLANK_OPTIONS: ReadonlyArray<CriteriaOption> = [
  { key: 'Y', text: 'True' },
  { key: 'N', text: 'False' },
  BLANK_OPTION,
];
export const YES_NO_UNKNOWN_OPTIONS: ReadonlyArray<CriteriaOption> = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
  { key: 'U', text: 'Unknown' },
];
export const YES_NO_UNKNOWN_BLANK_OPTIONS: ReadonlyArray<CriteriaOption> = [
  ...YES_NO_UNKNOWN_OPTIONS,
  BLANK_OPTION,
];

export const optionsFor = (field: BaseField): ReadonlyArray<CriteriaOption> => {
  switch (field?.FieldType) {
    case BaseFieldTypes.TrueFalseBlank:
      return TRUE_FALSE_BLANK_OPTIONS;
    case BaseFieldTypes.YesNoBlank:
      return YES_NO_BLANK_OPTIONS;
    case BaseFieldTypes.YesNoNABlank:
      return YES_NO_NA_BLANK_OPTIONS;
    case BaseFieldTypes.YesNoUnknown:
      return YES_NO_UNKNOWN_OPTIONS;
    case BaseFieldTypes.YesNoUnknownBlank:
      return YES_NO_UNKNOWN_BLANK_OPTIONS;
    case BaseFieldTypes.SelectSingleFromList: {
      // FieldProcessingBaseForm.vb:3818-3824 appends `<blank>` whenever SelectItems is DEFINED —
      // even when empty — and never when it is absent. An `items?.length` guard is the wrong test.
      const items = field?.SelectItems;
      if (!items) {
        return [];
      }
      return [
        ...items.map((item) => ({ key: item?.InternalValue ?? '', text: item?.ExternalValue ?? '' })),
        BLANK_OPTION,
      ];
    }
    default:
      return YES_NO_OPTIONS;
  }
};

/** `BaseField.DictFilter` is the filter's PARAMETER (a MUMPS expression), not an enum member, so it
 *  travels as `BaseFieldFilter` + `FilterParameter` (FieldProcessingBaseForm.vb:2848). */
export const lookupFilterFor = (field: BaseField): DictFilter =>
  field?.DictFilter ? DictFilter.BaseFieldFilter : DictFilter.DefaultValue;

/** The control name each chosen term sits under inside `cm-dictionarymultr`; the control derives its
 *  display control by suffixing `Name`, so the template item carries both. */
export const MULTI_TERM_KEY = 'Term';

export const MULTI_TEMPLATE_ITEM: Record<string, unknown> = {
  [MULTI_TERM_KEY]: [''],
  [`${MULTI_TERM_KEY}Name`]: '',
};

/** `cm-dictionarymultr` resolves `ControlContainer` to the ROOT `FormGroupDirective` and registers its
 *  FormArray there, so it cannot live inside a row group — each row needs its own root-level name. */
export const multiArrayName = (index: number): string => `CriteriaMulti${index}`;

export const selectedTerms = (values: Array<DictTerm>): Array<DictTerm> =>
  (values ?? []).filter((value) => !!value?.OID).map((value) => ({ Name: value?.Name ?? '', OID: value.OID }));

export const multiRowsFrom = (values: Array<DictTerm>): Array<Record<string, DictTerm>> =>
  selectedTerms(values).map((term) => ({ [MULTI_TERM_KEY]: term }));

export const multiTermsFrom = (rows: Array<Record<string, DictTerm | string>>): Array<DictTerm> =>
  selectedTerms((rows ?? []).map((row) => row?.[MULTI_TERM_KEY] as DictTerm));

let dictionaryKeyByValue: Map<string, string> | null = null;

/** cm-midas-api hands back the dictionary VALUE ('Providers_1') while `cm-dictionary` resolves
 *  `DictionaryEnum[key]` — a KEY lookup. Binding the raw API value yields `undefined` and the lookup
 *  silently returns nothing (CF-015). Two keys can share a value; first wins. */
export const dictionaryKeyFor = (field: BaseField): string => {
  const value = field?.Dictionary;
  if (!value) {
    return '';
  }
  if (!dictionaryKeyByValue) {
    dictionaryKeyByValue = new Map<string, string>();
    for (const key of Object.keys(DictionaryEnum)) {
      const enumValue = DictionaryEnum[key as keyof typeof DictionaryEnum] as string;
      if (!dictionaryKeyByValue.has(enumValue)) {
        dictionaryKeyByValue.set(enumValue, key);
      }
    }
  }
  return dictionaryKeyByValue.get(value) ?? '';
};

export const displayValueFor = (field: BaseField): string =>
  (field?.Values ?? [])
    .map((v) => v?.Name ?? '')
    .filter((v) => v !== '')
    .join(', ');
