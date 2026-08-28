import { UntypedFormControl, UntypedFormGroup, ValidatorFn, Validators } from '@angular/forms';
import { BaseField, BaseFieldTypes, DictTerm } from 'projects/cm-midas-api';
import { PillEntity } from 'src/cm-model/core';
import { CMValidators } from 'src/cm-core/classes/validators';

/**
 * Dictionary Maintenance (legacy DictMaintenance.vb, function DE) — shared types and the pure
 * builders that turn a server-supplied BaseField[] into a form.
 *
 * The legacy form is one window with three states; this is the same three states as three template
 * blocks behind `screen`.
 */
export type DictMaintScreen = 'dictionaries' | 'terms' | 'term';

/**
 * Screen B's status filter. The three options map 1:1 onto legacy `cboDisplayOptions`
 * (DictMaintenance.vb): index 0 = active only, index 1 = inactive only, index 2 = both.
 *
 * Legacy derives two lookup parameters from the index, and it derives them independently:
 *   ShowDeactivatedTerms = Not (SelectedIndex = 0)
 *   Filter = DictMaintInactiveOnly when SelectedIndex = 1, else DefaultValue
 * so index 2 is `ShowDeactivatedTerms = True` + `DefaultValue`, not a third filter.
 */
export const DICT_MAINT_DISPLAY_OPTIONS = [
  { key: '0', text: 'Active' },
  { key: '1', text: 'Deactivated' },
  { key: '2', text: 'All' },
];

/** Legacy `cboDisplayOptions` indices, named so the template never repeats the bare number. */
export const DISPLAY_OPTION_ACTIVE = 0;
export const DISPLAY_OPTION_DEACTIVATED = 1;
export const DISPLAY_OPTION_ALL = 2;

/**
 * Screen B's status filter buttons, in the order the design shows them (ALL / ACTIVE / DEACTIVATED).
 *
 * The order on screen is **not** the legacy index order, which is why `index` is carried explicitly:
 * ALL is index 2, not index 0. Deriving the index from the button position is the bug this replaces.
 */
export const DICT_MAINT_STATUS_FILTERS: { label: string; index: number; testId: string }[] = [
  { label: 'ALL', index: DISPLAY_OPTION_ALL, testId: 'all' },
  { label: 'ACTIVE', index: DISPLAY_OPTION_ACTIVE, testId: 'active' },
  { label: 'DEACTIVATED', index: DISPLAY_OPTION_DEACTIVATED, testId: 'deactivated' },
];

/** Screen B's client-side page size — the design's "1–10 of N". */
export const TERM_PAGE_SIZE = 10;

/**
 * The batch size Screen B's lookup asks for.
 *
 * Deliberately equal to `MaxToReturn`, so the whole result set arrives in one response. That is what
 * lets Screen B show a real total ("of 2 pages") and sort across every row instead of only the ten on
 * screen — the streaming WorkID contract Screen A uses reports no total. The server still caps the
 * result at `MaxToReturn`, so this widens the batch, not the amount of data the server will return.
 */
export const TERM_FETCH_PAGE_SIZE = 9999;

/** Screen A's client-side page size — the same ten-per-page the term grid uses. */
export const DICTIONARY_PAGE_SIZE = 10;

/**
 * The batch size Screen A's directory lookup asks for.
 *
 * Equal to `MaxToReturn` for the same reason `TERM_FETCH_PAGE_SIZE` is: the whole result set in one
 * response is what lets the paginator show a real total and the header sort cover every dictionary
 * rather than only the visible page. The directory is a bounded list (a few hundred rows), so this
 * costs one response, and the server's own `MaxToReturn` cap still applies.
 */
export const DICTIONARY_FETCH_PAGE_SIZE = 9999;

/**
 * One row of the Screen A dictionary list (the MidsDictDirectory_0 lookup).
 *
 * Only `dictCode` and `dictName` come from the server. The directory lookup returns exactly two
 * columns — headed "Description", which holds the dictionary's *name*, and "Code" — so `description`
 * and `category` exist because the design's grid shows those columns, not because there is an
 * endpoint behind them. See `buildDictionaryRows`.
 */
export interface DictionaryListRow {
  OID: number;
  dictCode: string;
  dictName: string;
  description: string;
  category: string;
}

/** One column of Screen A's named grid. `field` is a DictionaryListRow property. */
export interface DictionaryGridColumn {
  header: string;
  field: 'dictCode' | 'dictName' | 'description' | 'category';
  width: string;
  /**
   * False for the columns the directory lookup does not supply. A sort arrow over a column of
   * dashes advertises an interaction that cannot change the order of anything.
   */
  sortable: boolean;
}

/**
 * Screen A's grid, in the order the design fixes it: Code / Dictionary name / Description /
 * Category. The template appends Actions, which is not a data column and so is not listed here.
 */
export const DICTIONARY_GRID_COLUMNS: DictionaryGridColumn[] = [
  { header: 'Code', field: 'dictCode', width: '10%', sortable: true },
  { header: 'Dictionary name', field: 'dictName', width: '25%', sortable: true },
  { header: 'Description', field: 'description', width: '35%', sortable: false },
  { header: 'Category', field: 'category', width: '15%', sortable: false },
];

/**
 * One row of the Screen B term list. `cells` is positional and parallel to the lookup's
 * ColumnHeaders — the column set is server-driven per dictionary, so nothing here is named.
 * Extended with structured fields for the modern table design.
 */
export interface TermListRow {
  OID: number;
  cells: string[];
  isActive: boolean;
  // Structured fields for new table design
  termCode?: string;
  termName?: string;
  lastModified?: string;
}

/** Pill/session state. Restoring these five puts the user back on the screen they left. */
export interface DictionaryMaintenanceStorageEntity extends PillEntity {
  Title: string;
  Screen: DictMaintScreen;
  DictionaryOID: number;
  DictionaryFilter: string;
  TermFilter: string;
  DisplayOptionIndex: number;
  PageNumber: number;
  WorkID: number;
  TermOID: number;
}

/** How the dynamic panel renders one BaseField. `unsupported` is a loud failure, never a blank. */
export type DictMaintRenderKind =
  | 'text'
  | 'numeric'
  | 'date'
  | 'time'
  | 'lookup'
  | 'staticlist'
  | 'checkbox'
  | 'tristate'
  | 'radio'
  | 'comment'
  | 'literal'
  | 'space'
  | 'computed'
  | 'group'
  | 'unsupported';

/**
 * BaseFieldTypes → render kind.
 *
 * Deliberately a partial map: a type that is absent renders as `unsupported`, which surfaces a
 * visible, logged error and blocks the save. That is the required behaviour — a dictionary term
 * whose field cannot be rendered must not be silently saved with that field blank, because the save
 * payload round-trips the whole Fields array back to Cache.
 *
 * Deferred types (absent on purpose, not by oversight):
 *  - Grid GD — BaseField carries no column definition (no child-field member), so a grid cannot be
 *    built from the payload alone. Needs a server-side answer first.
 *  - TextMultiple / NumericMultiple / DateMultiple, SelectMultipleFromList / SelectMultipleFromLookup —
 *    multi-value FormArray plumbing (cm-multitext / cm-dictionarymultr) whose value shape is not
 *    verified against legacy yet.
 *  - CombinedDateTime / ElapsedCombinedDateTime — the date+time pair semantics are unverified.
 *  - Tab, Patient/Encounter/Episode/Provider, FileSelect*, Image, HTMLCode — out of phase 1.
 */
export const DICT_MAINT_FIELD_KIND: Partial<Record<BaseFieldTypes, DictMaintRenderKind>> = {
  Categorical: 'staticlist',
  CheckBox: 'checkbox',
  Comments: 'comment',
  Computed: 'computed',
  DateField: 'date',
  ElapsedDays: 'time',
  ElapsedTime: 'time',
  Group: 'group',
  Literal: 'literal',
  MonthField: 'date',
  NonNegitiveNumeric: 'numeric',
  Numeric: 'numeric',
  RadioButton: 'radio',
  RadioGroup: 'radio',
  SelectSingleFromList: 'staticlist',
  SelectSingleFromLookup: 'lookup',
  Space: 'space',
  TextSingle: 'text',
  TimeField: 'time',
  TrueFalseBlank: 'tristate',
  WordProcessing: 'comment',
  YearField: 'date',
  YesNo: 'tristate',
  YesNoBlank: 'tristate',
  YesNoNABlank: 'tristate',
  YesNoUnknown: 'tristate',
  YesNoUnknownBlank: 'tristate',
};

/** Kinds that hold no value, so they get no form control. */
const VALUELESS_KINDS: DictMaintRenderKind[] = ['literal', 'space', 'group'];

/**
 * Fallback option sets for the tri-state family, used only when the server supplies no SelectItems.
 *
 * These are **string** domains, not booleans. `sympl-check-box` is boolean and would collapse the
 * third state, which is why these render as a radio group (see the divergence table).
 *
 * The stored literals below still need the legacy in-code deep compare (Task 4) to confirm; where
 * the server sends SelectItems those win, and it always does for Categorical/list types.
 */
const TRISTATE_OPTIONS: Partial<Record<BaseFieldTypes, { key: string; text: string }[]>> = {
  TrueFalseBlank: [
    { key: 'Y', text: 'True' },
    { key: 'N', text: 'False' },
    { key: '', text: 'Blank' },
  ],
  YesNo: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
  ],
  YesNoBlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: '', text: 'Blank' },
  ],
  YesNoNABlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: 'NA', text: 'N/A' },
    { key: '', text: 'Blank' },
  ],
  YesNoUnknown: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: 'U', text: 'Unknown' },
  ],
  YesNoUnknownBlank: [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
    { key: 'U', text: 'Unknown' },
    { key: '', text: 'Blank' },
  ],
};

/** One renderable dynamic field: the server's BaseField plus everything the template needs. */
export interface DictMaintRenderField {
  /** Absolute index into DictMaint.Fields. This is the identity of the field — names are not unique. */
  index: number;
  /** Form control key, derived from the index (CF-017: index-keyed, bound with [formControl]). */
  key: string;
  kind: DictMaintRenderKind;
  label: string;
  field: BaseField;
  options: { key: string; text: string }[];
  hasControl: boolean;
}

/** The two fixed control keys. Position, not name, is what identifies them in the payload. */
export const CODE_KEY = 'Code';
export const DESCRIPTION_KEY = 'Description';

/** Legacy's inactive marker: appended to Description, and prefixed to Code on CredIndividualPriv_126. */
export const INACTIVE_MARKER = '@';

/** The one dictionary whose Code also carries the inactive marker (DictMaintenance.vb). */
export const CODE_MARKER_DICTIONARY = 'CredIndividualPriv_126';

/** Legacy's index-to-control-key mapping for the fixed pair. Fields[0] = Code, Fields[1] = Description. */
export const CODE_FIELD_INDEX = 0;
export const DESCRIPTION_FIELD_INDEX = 1;
/** The dynamic panel starts here. */
export const DYNAMIC_FIELD_START_INDEX = 2;

/** dictMaintFieldKey derives the control key for an absolute Fields index. */
export const dictMaintFieldKey = (index: number): string => `f${index}`;

/** isInactiveDescription reports whether a term description carries the inactive marker. */
export const isInactiveDescription = (description: string): boolean =>
  (description ?? '').endsWith(INACTIVE_MARKER);

/** stripInactiveMarker removes the marker for display without changing anything else. */
export const stripInactiveMarker = (value: string): string => {
  const text = value ?? '';
  return text.endsWith(INACTIVE_MARKER) ? text.slice(0, -INACTIVE_MARKER.length) : text;
};

/** optionsFor prefers the server's SelectItems and only then the per-type fallback. */
const optionsFor = (field: BaseField, kind: DictMaintRenderKind): { key: string; text: string }[] => {
  if (field?.SelectItems?.length) {
    return field.SelectItems.map((item) => ({
      key: item?.InternalValue ?? '',
      text: item?.ExternalValue ?? '',
    }));
  }

  if (kind === 'radio' && field?.RadioGroups?.length) {
    return field.RadioGroups.map((group) => ({
      key: group?.RadioButtonValue ?? '',
      text: group?.RadioButtonLabel ?? '',
    }));
  }

  if (kind === 'tristate') {
    return TRISTATE_OPTIONS[field?.FieldType] ?? [];
  }

  return [];
};

/**
 * buildRenderFields turns the dynamic slice of a DictMaint payload into render descriptors.
 *
 * Indices stay absolute so the save can write each value straight back to `Fields[index]` — the
 * order the server sent is the order the server expects back.
 * @param fields the whole DictMaint.Fields array
 */
export const buildRenderFields = (fields: BaseField[]): DictMaintRenderField[] => {
  const result: DictMaintRenderField[] = [];

  for (let index = DYNAMIC_FIELD_START_INDEX; index < (fields?.length ?? 0); index++) {
    const field = fields[index];
    const kind = DICT_MAINT_FIELD_KIND[field?.FieldType] ?? 'unsupported';

    result.push({
      field,
      hasControl: kind !== 'unsupported' && !VALUELESS_KINDS.includes(kind),
      index,
      key: dictMaintFieldKey(index),
      // Legacy appends the colon at render time rather than storing it on the label.
      label: field?.Label ? `${field.Label}:` : '',
      kind,
      options: optionsFor(field, kind),
    });
  }

  return result;
};

/**
 * initialValueFor reads a BaseField's current value in the shape its control expects.
 *
 * Legacy stores the value in `Values(0)`: `.Name` for everything scalar, and the whole DictTerm for
 * a lookup (the OID is what gets saved, so the object has to survive the round trip).
 */
export const initialValueFor = (renderField: DictMaintRenderField): string | boolean | DictTerm | null => {
  const value = renderField.field?.Values?.[0];

  switch (renderField.kind) {
    case 'lookup':
      return value ?? null;
    case 'checkbox':
      // A boolean control over a string field: legacy stores 'Y'/'1'/'True'. Anything else is false.
      return ['Y', '1', 'TRUE'].includes((value?.Name ?? '').toUpperCase());
    default:
      return value?.Name ?? '';
  }
};

/**
 * applyValueToField writes a control's value back onto the BaseField the save payload sends.
 *
 * This is the round-trip half that is easy to leave out: a value that only ever reaches a signal or
 * a template expression saves as blank, because the payload is built from `Fields`, not from the
 * form (see legacy-roundtrip-pattern.md).
 */
export const applyValueToField = (renderField: DictMaintRenderField, value: unknown): void => {
  const field = renderField.field;
  if (!field) {
    return;
  }

  if (renderField.kind === 'lookup') {
    const term = (value ?? null) as DictTerm;
    field.Values = term ? [term] : [];
    return;
  }

  let text: string;
  if (renderField.kind === 'checkbox') {
    text = value === true ? 'Y' : 'N';
  } else {
    text = value === null || value === undefined ? '' : String(value);
  }

  const existing = field.Values?.[0];
  field.Values = [{ ...(existing ?? {}), Name: text }];
};

/** Legacy's Description max length (DictMaintenance.vb txtDescription.MaxLength). */
export const DESCRIPTION_MAX_LENGTH = 200;

/** dynamicValidators derives one dynamic field's validators from the server's own flags only. */
const dynamicValidators = (renderField: DictMaintRenderField, validators: CMValidators): ValidatorFn[] => {
  const result: ValidatorFn[] = [];

  if (renderField.field?.Mandatory) {
    result.push(Validators.required);
  }

  // Text-bearing kinds go to Cache as-is, so the same invalid-character set applies.
  if (['text', 'numeric', 'comment'].includes(renderField.kind)) {
    result.push(validators.noInvalidCacheCharacters());
  }

  if (renderField.kind === 'date') {
    result.push(validators.dateSyntaxValidator(renderField.field?.Label));
  }

  return result;
};

/**
 * buildTermForm builds the Screen C form: the two fixed controls plus one control per renderable
 * dynamic field, keyed by index.
 *
 * Validators come from three separate authorities and the difference matters:
 *  - Description and Code are mandatory in legacy (FieldValidator1), and legacy blocks `~ \ ^`.
 *    `CMValidators.noInvalidCacheCharacters()` blocks exactly `~ \ ^`, so it is parity here rather
 *    than a widened rule.
 *  - Code's max length is `DictDefn.MaximumCodeLength` at runtime, never a constant.
 *  - Every dynamic field's mandatory flag comes from the server (`BaseField.Mandatory`). Nothing
 *    here adds a rule the server did not ask for.
 * @param renderFields the dynamic panel descriptors
 * @param description the current description, raw — the inactive marker stays visible on Screen C
 * @param code the current code, raw — same reason
 * @param maximumCodeLength DictDefn.MaximumCodeLength
 * @param validators the injected CMValidators instance
 */
export const buildTermForm = (
  renderFields: DictMaintRenderField[],
  description: string,
  code: string,
  maximumCodeLength: number,
  validators: CMValidators
): UntypedFormGroup => {
  const group = new UntypedFormGroup({
    [CODE_KEY]: new UntypedFormControl(code ?? '', [
      Validators.required,
      validators.noInvalidCacheCharacters(),
      ...(maximumCodeLength > 0 ? [Validators.maxLength(maximumCodeLength)] : []),
    ]),
    [DESCRIPTION_KEY]: new UntypedFormControl(description ?? '', [
      Validators.required,
      Validators.maxLength(DESCRIPTION_MAX_LENGTH),
      validators.noInvalidCacheCharacters(),
    ]),
  });

  for (const renderField of renderFields) {
    if (!renderField.hasControl) {
      continue;
    }

    group.addControl(
      renderField.key,
      new UntypedFormControl(initialValueFor(renderField), dynamicValidators(renderField, validators))
    );
  }

  return group;
};
