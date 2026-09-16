import { Type } from '@angular/core';
import { AbstractControl, UntypedFormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { FieldType } from '@ngx-formly/core';

import { BaseField, BaseFieldTypes, DictTerm } from 'projects/cm-midas-api';

import {
  dictionaryKeyFor,
  displayValueFor,
  lookupFilterFor,
  multiArrayName,
  multiRowsFrom,
  MULTI_TEMPLATE_ITEM,
  optionsFor,
  selectedTerms,
} from './criteria-field-options';
import {
  CriteriaCellProps,
  CriteriaFieldConfig,
  CriteriaFieldContext,
  CriteriaFieldTypeDef,
} from './criteria-grid.types';
import { CriteriaCheckboxComponent } from './types/criteria-checkbox.component';
import { CriteriaCommentComponent } from './types/criteria-comment.component';
import { CriteriaDateComponent } from './types/criteria-date.component';
import { CriteriaDateTimeComponent } from './types/criteria-datetime.component';
import { CriteriaDropdownComponent } from './types/criteria-dropdown.component';
import { CriteriaLookupComponent } from './types/criteria-lookup.component';
import { CriteriaMultiComponent } from './types/criteria-multi.component';
import { CriteriaStaticComponent } from './types/criteria-static.component';
import { CriteriaTextComponent } from './types/criteria-text.component';
import { CriteriaTimeComponent } from './types/criteria-time.component';

const isOneOf =
  (...types: Array<BaseFieldTypes>) =>
  (field: BaseField): boolean =>
    types.includes(field?.FieldType);

const cellProps = (context: CriteriaFieldContext, extra: Partial<CriteriaCellProps> = {}): CriteriaCellProps => ({
  index: context.index,
  label: context.label,
  state: context.state,
  readonly: context.readonly,
  disabled: context.disabled,
  ...extra,
});

const leaf = (
  key: string,
  type: Type<FieldType>,
  context: CriteriaFieldContext,
  validation: Array<ValidatorFn>,
  extra: Partial<CriteriaCellProps> = {}
): CriteriaFieldConfig => ({
  key,
  type,
  validators: { validation },
  props: cellProps(context, extra),
});

const requiredWhen = (mandatory: boolean): Array<ValidatorFn> => (mandatory ? [Validators.required] : []);

const seedResponse = (field: BaseField): Record<string, unknown> => ({
  Response: field?.Values?.[0]?.Name ?? '',
});

/** A blank response yields an EMPTY array, never a `{ Name: '' }` element. */
const encodeResponse = (_field: BaseField, group: UntypedFormGroup): Array<DictTerm> => {
  const text = (group?.get('Response')?.value as string) ?? '';
  return text ? [{ Name: text, OID: 0 }] : [];
};

/** Shares the `duplicates` error key with `CMValidators.noDuplicateValidator` so the row renders the
 *  same "Duplicate entries found" message; this one reads the flattened terms the row keeps. */
const noDuplicateTermsValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const oids = ((control?.value as Array<DictTerm>) ?? []).map((term) => term?.OID).filter((oid) => !!oid);
  return new Set(oids).size === oids.length ? null : { duplicates: true };
};

const literalType: CriteriaFieldTypeDef = {
  kind: 'literal',
  rowClass: 'criteria-literal-row',
  hasProvider: false,
  allowMandatory: false,
  matches: isOneOf(BaseFieldTypes.Literal, BaseFieldTypes.Space, BaseFieldTypes.HTMLCode),
  build: (context) => [{ type: CriteriaStaticComponent, props: cellProps(context) }],
  seed: () => ({}),
  encode: () => [],
};

const commentType: CriteriaFieldTypeDef = {
  kind: 'comment',
  rowClass: 'criteria-comment-row',
  matches: isOneOf(BaseFieldTypes.WordProcessing, BaseFieldTypes.Comments),
  build: (context) => [
    leaf(
      'Response',
      CriteriaCommentComponent,
      context,
      [...requiredWhen(context.mandatory), context.validators.noInvalidCacheCharacters()],
      { required: context.mandatory }
    ),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

const dateType: CriteriaFieldTypeDef = {
  kind: 'date',
  matches: isOneOf(BaseFieldTypes.DateField),
  build: (context) => [
    leaf('Response', CriteriaDateComponent, context, [
      ...requiredWhen(context.mandatory),
      context.validators.dateSyntaxValidator(context.label),
    ]),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

const timeType: CriteriaFieldTypeDef = {
  kind: 'time',
  matches: isOneOf(BaseFieldTypes.TimeField),
  build: (context) => [
    leaf('Response', CriteriaTimeComponent, context, [
      ...requiredWhen(context.mandatory),
      context.validators.validateTime(),
    ]),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

/** Both halves of a mandatory CombinedDateTime are mandatory (FieldProcessingBaseForm.vb:4056-4114). */
const dateTimeType: CriteriaFieldTypeDef = {
  kind: 'datetime',
  rowClass: 'criteria-datetime-row',
  matches: isOneOf(BaseFieldTypes.CombinedDateTime),
  build: (context) => [
    {
      type: CriteriaDateTimeComponent,
      props: cellProps(context),
      fieldGroup: [
        leaf(
          'Response',
          CriteriaDateComponent,
          context,
          [...requiredWhen(context.mandatory), context.validators.dateSyntaxValidator(context.label)],
          { showMessage: false }
        ),
        leaf(
          'Response2',
          CriteriaTimeComponent,
          context,
          [...requiredWhen(context.mandatory), context.validators.validateTime()],
          { showMessage: false }
        ),
      ],
    },
  ],
  seed: (field) => ({
    Response: field?.Values?.[0]?.Name ?? '',
    Response2: field?.Values?.[1]?.Name ?? '',
  }),
  encode: (_field, group) => {
    const dateText = (group?.get('Response')?.value as string) ?? '';
    const timeText = (group?.get('Response2')?.value as string) ?? '';
    if (!dateText && !timeText) {
      return [];
    }
    return [
      { Name: dateText, OID: 0 },
      { Name: timeText, OID: 0 },
    ];
  },
};

/** A lookup validates on its DictTerm via `dictionaryRequiredValidator`, never `Validators.required`. */
const lookupType: CriteriaFieldTypeDef = {
  kind: 'lookup',
  matches: isOneOf(
    BaseFieldTypes.SelectSingleFromLookup,
    BaseFieldTypes.SingleEpisode,
    BaseFieldTypes.SingleProvider
  ),
  build: (context) => [
    leaf(
      'ResponseTerm',
      CriteriaLookupComponent,
      context,
      context.mandatory ? [context.validators.dictionaryRequiredValidator()] : [],
      {
        dictionary: dictionaryKeyFor(context.field),
        dictLookupID: context.field?.DictLookupID ?? '',
        dictFilter: lookupFilterFor(context.field),
        filterParameter: context.field?.DictFilter ?? '',
      }
    ),
  ],
  // Seeded with an empty DictTerm, not null: `dictionaryRequiredValidator` treats a falsy control
  // value as valid, so a null seed would leave a mandatory lookup silently optional until touched
  // (same defect as AC 6.1 on the host's Structure control).
  seed: (field) => {
    const value = field?.Values?.[0];
    return {
      ResponseTerm: (value?.OID ? { Name: value.Name, OID: value.OID } : { Name: '', OID: 0 }) as DictTerm,
    };
  },
  encode: (_field, group) => {
    const term = group?.get('ResponseTerm')?.value as DictTerm;
    return term?.OID ? [{ Name: term.Name ?? '', OID: term.OID }] : [];
  },
};

const multiType: CriteriaFieldTypeDef = {
  kind: 'multi',
  rowClass: 'criteria-multi-row',
  matches: isOneOf(
    BaseFieldTypes.SelectMultipleFromLookup,
    BaseFieldTypes.MultipleEpisodes,
    BaseFieldTypes.MultipleProviders
  ),
  build: (context) => [
    leaf(
      'ResponseTerms',
      CriteriaMultiComponent,
      context,
      [noDuplicateTermsValidator, ...requiredWhen(context.mandatory)],
      {
        dictionary: dictionaryKeyFor(context.field),
        dictLookupID: context.field?.DictLookupID ?? '',
        dictFilter: lookupFilterFor(context.field),
        filterParameter: context.field?.DictFilter ?? '',
        multiArrayName: multiArrayName(context.index),
        // Built once, here: the control rebuilds itself — losing anything typed but not yet chosen — on
        // every `parentArray` REFERENCE change, so the seed must keep its identity for the row's life.
        parentArray: multiRowsFrom(context.field?.Values ?? []),
        templateItem: MULTI_TEMPLATE_ITEM,
      }
    ),
  ],
  seed: (field) => ({ ResponseTerms: selectedTerms(field?.Values ?? []) }),
  encode: (_field, group) => selectedTerms(group?.get('ResponseTerms')?.value as Array<DictTerm>),
};

/** SelectSingleFromList persists the INTERNAL value, not the displayed external text. */
const listType: CriteriaFieldTypeDef = {
  kind: 'list',
  rowClass: 'criteria-dropdown-row',
  matches: isOneOf(BaseFieldTypes.SelectSingleFromList),
  build: (context) => [
    leaf('Response', CriteriaDropdownComponent, context, requiredWhen(context.mandatory), {
      choices: optionsFor(context.field),
    }),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

/** The Yes/No family persists `Y` / `N` / `NA` / `U`, not the label text. */
const yesNoType: CriteriaFieldTypeDef = {
  kind: 'yesno',
  rowClass: 'criteria-dropdown-row',
  matches: isOneOf(
    BaseFieldTypes.YesNo,
    BaseFieldTypes.YesNoBlank,
    BaseFieldTypes.YesNoNABlank,
    BaseFieldTypes.YesNoUnknown,
    BaseFieldTypes.YesNoUnknownBlank,
    BaseFieldTypes.TrueFalseBlank
  ),
  build: (context) => [
    leaf('Response', CriteriaDropdownComponent, context, requiredWhen(context.mandatory), {
      choices: optionsFor(context.field),
    }),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

/** The legacy CheckBox arm is binary and ALWAYS writes a value: checked -> 'Y', else 'N'. */
const checkboxType: CriteriaFieldTypeDef = {
  kind: 'checkbox',
  matches: isOneOf(BaseFieldTypes.CheckBox),
  build: (context) => [leaf('Response', CriteriaCheckboxComponent, context, requiredWhen(context.mandatory))],
  seed: (field) => ({ Response: (field?.Values?.[0]?.Name ?? '').toUpperCase() === 'Y' }),
  encode: (_field, group) => [{ Name: group?.get('Response')?.value ? 'Y' : 'N', OID: 0 }],
};

/** MaxLength 30 for numeric, not 60 (FieldProcessingBaseForm.vb:2535-2593). */
const numericType: CriteriaFieldTypeDef = {
  kind: 'numeric',
  matches: isOneOf(BaseFieldTypes.Numeric, BaseFieldTypes.NonNegitiveNumeric),
  build: (context) => [
    leaf(
      'Response',
      CriteriaTextComponent,
      context,
      [
        ...requiredWhen(context.mandatory),
        context.field?.FieldType === BaseFieldTypes.NonNegitiveNumeric
          ? context.validators.nonNegativeNumeric()
          : context.validators.validNumber(),
      ],
      { maxlength: 30 }
    ),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

const textType: CriteriaFieldTypeDef = {
  kind: 'text',
  matches: isOneOf(
    BaseFieldTypes.TextSingle,
    BaseFieldTypes.YearField,
    BaseFieldTypes.MonthField,
    BaseFieldTypes.Categorical,
    BaseFieldTypes.Computed
  ),
  build: (context) => [
    leaf(
      'Response',
      CriteriaTextComponent,
      context,
      [...requiredWhen(context.mandatory), context.validators.noInvalidCacheCharacters()],
      { maxlength: 60 }
    ),
  ],
  seed: seedResponse,
  encode: encodeResponse,
};

/** Catch-all fallback. Grid-backed multi-value criteria (SelectMultipleFromList, TextMultiple,
 *  NumericMultiple, DateMultiple, Encounter, Patient, Set, Group, Grid, Tab, RadioGroup, RadioButton,
 *  Image, FileSelect*) have no inline editor here, so the value is shown read-only and handed back
 *  VERBATIM rather than being silently blanked. This is a known acceptance gap (AC 3.4 / 3.5). */
const unsupportedType: CriteriaFieldTypeDef = {
  kind: 'unsupported',
  allowMandatory: false,
  matches: () => true,
  build: (context) => [
    { type: CriteriaStaticComponent, props: cellProps(context, { text: displayValueFor(context.field) }) },
  ],
  seed: () => ({}),
  encode: (field) => field?.Values ?? [],
};

/** Resolution order. Every entry but the last matches a disjoint set of `BaseFieldTypes`; the last is
 *  the catch-all and must stay last. */
export const BASE_FIELD_CRITERIA_TYPES: ReadonlyArray<CriteriaFieldTypeDef> = [
  literalType,
  commentType,
  dateType,
  timeType,
  dateTimeType,
  lookupType,
  multiType,
  listType,
  yesNoType,
  checkboxType,
  numericType,
  textType,
  unsupportedType,
];
