import { BaseField, BaseFieldTypes, DictFilter, DictTerm } from 'projects/cm-midas-api';
import { UntypedFormGroup } from '@angular/forms';

import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';

/** Response-control families the criteria renderer switches on. Derived from the legacy
 *  `FieldProcessingBaseForm.LoadFields()` / `FieldsGet()` Select Case arms (the two must stay
 *  symmetric or a value round-trips into the wrong slot). */
export type MedicalRecordsResponseKind =
  | 'literal'
  | 'text'
  | 'numeric'
  | 'comment'
  | 'date'
  | 'time'
  | 'datetime'
  | 'lookup'
  | 'multi'
  | 'list'
  | 'yesno'
  | 'checkbox'
  | 'unsupported';

/** A single option in a Yes/No-family or SelectSingleFromList dropdown. */
export interface MedicalRecordsOption {
  key: string;
  text: string;
}

/** The `<blank>` item legacy appends for the `*Blank` field types. Its key must stay EMPTY: legacy
 *  resets the combo to `SelectedIndex = -1` on `<blank>` (FieldProcessingBaseForm.vb:1498), so picking
 *  it has to drive `Response` back to '' — which also leaves the closed control reading empty. */
export const BLANK_OPTION: MedicalRecordsOption = { key: '', text: '<blank>' };

/** Yes/No family option lists — external label -> internal persisted value, matching the
 *  `FieldsGet()` YesNo arm ("YES"/"TRUE" -> 'Y', "NO"/"FALSE" -> 'N', else the combo text). */
export const YES_NO_OPTIONS: readonly MedicalRecordsOption[] = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
];
export const YES_NO_BLANK_OPTIONS: readonly MedicalRecordsOption[] = [...YES_NO_OPTIONS, BLANK_OPTION];
export const YES_NO_NA_BLANK_OPTIONS: readonly MedicalRecordsOption[] = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
  { key: 'NA', text: 'N/A' },
  BLANK_OPTION,
];
export const TRUE_FALSE_BLANK_OPTIONS: readonly MedicalRecordsOption[] = [
  { key: 'Y', text: 'True' },
  { key: 'N', text: 'False' },
  BLANK_OPTION,
];
export const YES_NO_UNKNOWN_OPTIONS: readonly MedicalRecordsOption[] = [
  { key: 'Y', text: 'Yes' },
  { key: 'N', text: 'No' },
  { key: 'U', text: 'Unknown' },
];
export const YES_NO_UNKNOWN_BLANK_OPTIONS: readonly MedicalRecordsOption[] = [
  ...YES_NO_UNKNOWN_OPTIONS,
  BLANK_OPTION,
];

/** responseKind maps a criterion's `BaseFieldTypes` onto the control family the row renders.
 *  Mirrors the arms of `FieldProcessingBaseForm.FieldsGet()` — the multi-value (grid-backed) arms
 *  fall through to 'unsupported' and render read-only.
 *
 *  Kept as a free function (not a component method) so the renderer and the save encoder are
 *  guaranteed to agree: a value written by `buildValuesForRow` under one kind must be read back by
 *  the same kind, and a divergence between two copies of this switch would silently corrupt data.
 * @param field the criterion's BaseField
 */
export const responseKind = (field: BaseField): MedicalRecordsResponseKind => {
  switch (field?.FieldType) {
    case BaseFieldTypes.Literal:
    case BaseFieldTypes.Space:
    case BaseFieldTypes.HTMLCode:
      return 'literal';
    case BaseFieldTypes.WordProcessing:
    case BaseFieldTypes.Comments:
      return 'comment';
    case BaseFieldTypes.DateField:
      return 'date';
    case BaseFieldTypes.TimeField:
      return 'time';
    case BaseFieldTypes.CombinedDateTime:
      return 'datetime';
    case BaseFieldTypes.SelectSingleFromLookup:
    case BaseFieldTypes.SingleEpisode:
    case BaseFieldTypes.SingleProvider:
      return 'lookup';
    case BaseFieldTypes.SelectMultipleFromLookup:
    case BaseFieldTypes.MultipleEpisodes:
    case BaseFieldTypes.MultipleProviders:
      return 'multi';
    case BaseFieldTypes.SelectSingleFromList:
      return 'list';
    case BaseFieldTypes.YesNo:
    case BaseFieldTypes.YesNoBlank:
    case BaseFieldTypes.YesNoNABlank:
    case BaseFieldTypes.YesNoUnknown:
    case BaseFieldTypes.YesNoUnknownBlank:
    case BaseFieldTypes.TrueFalseBlank:
      return 'yesno';
    case BaseFieldTypes.CheckBox:
      return 'checkbox';
    case BaseFieldTypes.Numeric:
    case BaseFieldTypes.NonNegitiveNumeric:
      return 'numeric';
    case BaseFieldTypes.TextSingle:
    case BaseFieldTypes.YearField:
    case BaseFieldTypes.MonthField:
    case BaseFieldTypes.Categorical:
    case BaseFieldTypes.Computed:
      return 'text';
    default:
      // Grid-backed multiples with no dictionary behind them (SelectMultipleFromList, TextMultiple,
      // NumericMultiple, DateMultiple, Encounter, Patient, Set, Group, Grid, Tab, RadioGroup,
      // RadioButton, Image, FileSelect*) — no inline editor here. Rendered read-only so an existing
      // value is visible and round-trips untouched rather than being silently blanked.
      return 'unsupported';
  }
};

/** optionsFor returns the dropdown option list for a 'yesno' or 'list' criterion.
 * @param field the criterion's BaseField
 */
export const optionsFor = (field: BaseField): readonly MedicalRecordsOption[] => {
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
      // FieldProcessingBaseForm.vb:3818-3824 appends "<blank>" whenever SelectItems is defined at
      // all (even empty) — not only when the list is non-empty — and never when it is absent.
      const items = field?.SelectItems;
      if (!items) {
        return [];
      }
      return [...items.map((item) => ({ key: item?.InternalValue ?? '', text: item?.ExternalValue ?? '' })), BLANK_OPTION];
    }
    default:
      return YES_NO_OPTIONS;
  }
};

/** lookupFilterFor returns the `DictFilter` a lookup criterion searches under. `BaseField.DictFilter`
 *  is not an enum member but the filter's PARAMETER (a MUMPS expression), so it has to travel as
 *  `BaseFieldFilter` + `FilterParameter` (FieldProcessingBaseForm.vb:2848). With no filter defined the
 *  criterion searches the whole dictionary.
 * @param field the criterion's BaseField
 */
export const lookupFilterFor = (field: BaseField): DictFilter =>
  field?.DictFilter ? DictFilter.BaseFieldFilter : DictFilter.DefaultValue;

/** The control name each chosen term sits under inside `cm-dictionarymultr`. The control derives its
 *  own display control from it by suffixing `Name`, so the template item has to carry both. */
export const MULTI_TERM_KEY = 'Term';

/** MULTI_TEMPLATE_ITEM is the empty-row shape `cm-dictionarymultr` clones for every multi row. */
export const MULTI_TEMPLATE_ITEM: Record<string, unknown> = {
  [MULTI_TERM_KEY]: [''],
  [`${MULTI_TERM_KEY}Name`]: '',
};

/** multiArrayName is the key a multi criterion's FormArray takes on the ROOT form.
 *  `cm-dictionarymultr` resolves `ControlContainer` to the root `FormGroupDirective` and registers its
 *  FormArray there, so it CANNOT live inside the row's group — each row needs its own root-level name.
 * @param index the criteria row index
 */
export const multiArrayName = (index: number): string => `CriteriaMulti${index}`;

/** selectedTerms drops the empty rows `cm-dictionarymultr` always keeps at the end and normalises what
 *  is left down to Name + OID.
 * @param values the raw terms
 */
export const selectedTerms = (values: Array<DictTerm>): Array<DictTerm> =>
  (values ?? []).filter((value) => !!value?.OID).map((value) => ({ Name: value?.Name ?? '', OID: value.OID }));

/** multiRowsFrom seeds `cm-dictionarymultr`'s `parentArray` from a criterion's stored values.
 * @param values the criterion's `BaseField.Values`
 */
export const multiRowsFrom = (values: Array<DictTerm>): Array<Record<string, DictTerm>> =>
  selectedTerms(values).map((term) => ({ [MULTI_TERM_KEY]: term }));

/** multiTermsFrom reads `cm-dictionarymultr`'s emitted rows back into the row's chosen terms.
 * @param rows the FormArray value the control emits
 */
export const multiTermsFrom = (rows: Array<Record<string, DictTerm | string>>): Array<DictTerm> =>
  selectedTerms((rows ?? []).map((row) => row?.[MULTI_TERM_KEY] as DictTerm));

/** Reverse index of `DictionaryEnum`: cm-midas-api hands back the dictionary VALUE ('Providers_1'),
 *  while `cm-dictionary` resolves its `[dictionary]` input through `DictionaryEnum[key]` — a KEY
 *  lookup, not a reverse-value lookup. Binding the raw API value silently yields `undefined` and the
 *  lookup returns nothing (CF-015). Built once, lazily. Two keys can share a value (`Physicians` and
 *  `Providers` are both `Providers_1`); either resolves back to the same dictionary, so first wins. */
let dictionaryKeyByValue: Map<string, string> | null = null;

/** dictionaryKeyFor maps a criterion's API dictionary value onto the `DictionaryEnum` key that
 *  `cm-dictionary` expects. Returns '' when the dictionary is not one the UI knows, in which case the
 *  lookup renders empty rather than querying the wrong dictionary.
 * @param field the criterion's BaseField
 */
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

/** displayValueFor renders the read-only text for an 'unsupported' (grid-backed) criterion.
 * @param field the criterion's BaseField
 */
export const displayValueFor = (field: BaseField): string =>
  (field?.Values ?? [])
    .map((v) => v?.Name ?? '')
    .filter((v) => v !== '')
    .join(', ');

/** buildValuesForRow encodes one criterion's response back onto `BaseField.Values`.
 *  Mirrored 1:1 from `FieldProcessingBaseForm.FieldsGet()`: a BLANK response yields an EMPTY array
 *  (not a `{Name: ''}` element), `Literal` always yields an empty array, a lookup carries the OID,
 *  `SelectSingleFromList` persists the INTERNAL value, the Yes/No family persists `Y`/`N`/`NA`, and
 *  `CombinedDateTime` writes two elements (date then time).
 * @param field the criterion's BaseField
 * @param group the row's FormGroup
 */
export const buildValuesForRow = (field: BaseField, group: UntypedFormGroup): Array<DictTerm> => {
  const kind = responseKind(field);
  const response = group?.get('Response')?.value;
  const response2 = (group?.get('Response2')?.value as string) ?? '';
  const term = group?.get('ResponseTerm')?.value as DictTerm;

  switch (kind) {
    case 'literal':
      return [];
    case 'unsupported':
      // Untouched round-trip: hand back exactly what the server sent.
      return field?.Values ?? [];
    case 'checkbox':
      // Legacy CheckBox arm is binary and ALWAYS writes a value: Checked -> 'Y', else 'N'.
      return [{ Name: response ? 'Y' : 'N', OID: 0 }];
    case 'datetime': {
      const dateText = (response as string) ?? '';
      if (!dateText && !response2) {
        return [];
      }
      return [
        { Name: dateText, OID: 0 },
        { Name: response2, OID: 0 },
      ];
    }
    case 'lookup':
      return term?.OID ? [{ Name: term.Name ?? '', OID: term.OID }] : [];
    case 'multi':
      return selectedTerms(group?.get('ResponseTerms')?.value as Array<DictTerm>);
    default: {
      const text = (response as string) ?? '';
      return text ? [{ Name: text, OID: 0 }] : [];
    }
  }
};
