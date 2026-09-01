import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { BaseField, BaseFieldTypes, DictMaint, DictTerm } from 'projects/cm-midas-api';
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
 * The batch size Screen B's lookup asks for, deliberately equal to `MaxToReturn` so the whole result set
 * arrives in one response — that is what lets the paginator show a real total and the sort cover every row
 * rather than the visible ten. Widens the batch only; the server's own `MaxToReturn` cap still applies.
 */
export const TERM_FETCH_PAGE_SIZE = 9999;

/** Screen A's client-side page size — the same ten-per-page the term grid uses. */
export const DICTIONARY_PAGE_SIZE = 10;

/** As `TERM_FETCH_PAGE_SIZE`, and cheap here: the directory is a bounded list of a few hundred rows. */
export const DICTIONARY_FETCH_PAGE_SIZE = 9999;

/**
 * One row of the Screen A dictionary list (the MidsDictDirectory_0 lookup). Only `dictCode` and `dictName`
 * come from the server — the lookup returns two columns, headed "Description" (which holds the dictionary's
 * *name*) and "Code" — so `description` and `category` exist for the design's grid, not for an endpoint.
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
 * One row of the Screen B term list. Every field is *named*, resolved out of the lookup's `Results.Dict`
 * entry by column header — these rows are persisted with the pill, so nothing redundant belongs on them.
 */
export interface TermListRow {
  OID: number;
  isActive: boolean;
  // Structured fields for new table design
  termCode?: string;
  termName?: string;
  lastModified?: string;
  /**
   * The dictionary's own extra columns, keyed by the **raw** ColumnHeaders entry rather than positionally:
   * each dictionary returns a different set, so an index would depend on where its fixed columns sat.
   */
  dynamic?: Record<string, string>;
}

/**
 * Pill/session state. Restoring these fields puts the user back on the screen they left.
 *
 * This is the **second** of two cache tiers. `DictionaryMaintenanceCacheService` is tier one — a root
 * singleton, so it survives both a pill switch and the route-config change that destroys the component —
 * and this entity covers the one event it cannot: a full page refresh, which empties the injector too.
 *
 * The row arrays are written only up to `PERSISTED_ROW_LIMIT`, because session storage is a ~5MB quota
 * shared with every other open pill and an oversized write does not degrade gracefully — see that constant.
 */
export interface DictionaryMaintenanceStorageEntity extends PillEntity {
  Title: string;
  Screen: DictMaintScreen;

  // --- Screen A: dictionary picker ---
  DictionaryFilter: string;
  DictionarySortField: string;
  DictionarySortOrder: number;
  DictionaryPage: number;
  /** The dictionary directory, so a refresh restores the picker without re-fetching. May be `[]`. */
  DictionaryRows: DictionaryListRow[];

  // --- Screen B: term list ---
  TermFilter: string;
  DisplayOptionIndex: number;
  /** 1-based page the user was on; restored so switching pills keeps the scroll position. */
  PageNumber: number;
  SortField: string;
  SortOrder: number;
  /** Which term was open in the inline Edit drawer. 0 = drawer closed, 0 + SidebarIsNew = Add Term. */
  SidebarTermOid: number;
  /** True when the drawer was open on an unsaved Add Term operation. */
  SidebarIsNew: boolean;
  /** Description/Code/isActive that the user had typed in the drawer (may differ from the row value). */
  SidebarDescription: string;
  SidebarCode: string;
  SidebarIsActive: boolean;
  /** The dynamic-field form values (Fields[2+]) at the time the pill was left. */
  SidebarFormValues: Record<string, unknown> | null;
  /** The unfiltered term list, so a refresh restores the grid without re-fetching. May be `[]`. */
  TermRows: TermListRow[];
  TermColumnHeaders: string[];

  // --- Screen C: full-page term form ---
  TermOID: number;
}

/**
 * The most rows either grid will persist with its pill. **Not** a display or fetch limit — those stay at
 * `TERM_FETCH_PAGE_SIZE` — only a bound on session storage: `StorageService.setItem` swallows
 * `QuotaExceededError` *and* poisons that key's subject, so one oversized dictionary destroys the whole
 * pill's state rather than just its rows.
 *
 * Over the limit the arrays persist as `[]`; tier one still serves every pill switch, so only a page
 * refresh costs a lookup.
 */
export const PERSISTED_ROW_LIMIT = 2000;

/** How the dynamic panel renders one BaseField. `unsupported` is a loud failure, never a blank. */
export type DictMaintRenderKind =
  | 'text'
  | 'numeric'
  | 'date'
  | 'time'
  | 'lookup'
  /** Repeating lookup and repeating free text. One BaseField, N entries in `Values`. */
  | 'lookupmulti'
  | 'textmulti'
  | 'staticlist'
  | 'checkbox'
  | 'tristate'
  | 'radio'
  | 'comment'
  | 'literal'
  | 'space'
  | 'computed'
  /**
   * The two dividers. Neither is a field: legacy turns `tab` into the tabs across the top of the term
   * window ('Type/Region', 'Address', 'Details') and `group` into a box inside one of them ('Bed
   * Count'). Both become headings here — see `buildPanelSections`.
   */
  | 'tab'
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
 *  - NumericMultiple / DateMultiple — the repeating pair of `numeric` and `date`. `cm-multitext` is a
 *    plain text row, so neither the numeric keyboard nor the date picker survives it; they want a
 *    repeating variant of those two controls that does not exist yet.
 *  - SelectMultipleFromList — a repeating *closed* list. `cm-dictionarymultr` searches a dictionary, so
 *    it cannot be pointed at the field's own SelectItems; there is no repeating static-list control.
 *  - CombinedDateTime / ElapsedCombinedDateTime — the date+time pair semantics are unverified.
 *  - Patient/Encounter/Episode/Provider, FileSelect*, Image, HTMLCode — out of phase 1.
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
  SelectMultipleFromLookup: 'lookupmulti',
  SelectSingleFromList: 'staticlist',
  SelectSingleFromLookup: 'lookup',
  Space: 'space',
  Tab: 'tab',
  TextMultiple: 'textmulti',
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
const VALUELESS_KINDS: DictMaintRenderKind[] = ['literal', 'space', 'group', 'tab'];

/** The dividers. They are consumed into section headings, so they never render as a field. */
const DIVIDER_KINDS: DictMaintRenderKind[] = ['tab', 'group'];

/** Kinds whose control is a FormArray of rows rather than a single FormControl. */
const MULTI_KINDS: DictMaintRenderKind[] = ['lookupmulti', 'textmulti'];

/** isMultiKind — repeating fields take a different control, a different read and a different write. */
export const isMultiKind = (kind: DictMaintRenderKind): boolean => MULTI_KINDS.includes(kind);

/**
 * Fallback option sets for the tri-state family, used only when the server supplies no SelectItems.
 *
 * These are **string** domains, not booleans: `sympl-check-box` is boolean and would collapse the third
 * state, which is why they render as a radio group.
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

/**
 * Everything `cm-dictionarymultr` / `cm-multitext` need for one repeating field — their input, not a second
 * copy of the value, since both controls build the FormArray themselves.
 *
 * The object references are built **once** and held: a `[parentArray]="rowsFor(field)"` binding would hand
 * back a fresh array every change-detection pass, and the controls treat that as a reason to re-enter
 * `ngOnChanges` — re-enabling a disabled array and rebuilding rows under the user's cursor.
 */
export interface DictMaintMultiValue {
  /** The row key holding the value: the field's own control key, so it is unique within the group. */
  valueKey: string;
  /** cm-dictionarymultr's display column. Always `${valueKey}Name` — its own default suffix. */
  nameKey: string;
  /** `fb.group()` shape for one row. */
  template: Record<string, unknown>;
  /** The rows the control loads, in the order the server sent them. */
  rows: Record<string, unknown>[];
}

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
  /**
   * Repeating fields only, and filled by `addDynamicControls` rather than by `buildRenderFields`: the
   * row validator comes from the injected `CMValidators`, and the values are read *after* the cascades
   * have run, which is the point at which `Values` is final.
   */
  multi?: DictMaintMultiValue;
}

/**
 * One labelled block of the panel. The server sends no sections, only a flat field list with `Tab`/`Group`
 * dividers in it, which legacy turns into tabs and boxes; the drawer has no room for tabs, so both become
 * headings and the fields after each one become its block.
 */
export interface DictMaintPanelSection {
  /** The divider's absolute Fields index — its identity. `-1` for the block before the first divider. */
  index: number;
  /** The divider's label. Empty only for that leading block. */
  label: string;
  /** Which divider opened this block, so a `Group` heading can read as subordinate to its `Tab`. */
  level: 'tab' | 'group' | 'none';
  fields: DictMaintRenderField[];
}

/**
 * The Edit drawer's three fixed fields.
 *
 * Separate from `DictMaintSidebarFields` because these are **not** in the reactive form — the template
 * binds them with `[(ngModel)]` — so anything saving or restoring the drawer has to carry them itself.
 */
export interface DictMaintSidebarTerm {
  oid: number;
  description: string;
  code: string;
  isActive: boolean;
}

/**
 * The Edit Term drawer's dynamic half — everything below Description / Code / Status. One object rather than
 * eight fields, all derived from a single `DictMaintGet` response: `null` means "no payload", which covers
 * both before the fetch lands and after it fails, and the drawer falls back to the fixed three fields.
 */
export interface DictMaintSidebarFields {
  /** The payload the save is rebuilt from. Its Fields array is what goes back to the server. */
  payload: DictMaint;
  /** One control per renderable dynamic field, keyed by absolute Fields index. */
  form: UntypedFormGroup;
  renderFields: DictMaintRenderField[];
  /** Field types the panel has no renderer for. They are preserved, not editable — see the template. */
  unsupported: DictMaintRenderField[];
  secureFields: Record<number, boolean>;
  commentOverride: boolean;
  /** Read-only for the whole drawer: payload.ReadOnly, or lock contention (CF-024). */
  inquiry: boolean;
  lockMessage: string;
}

/**
 * One pill's Edit drawer as the user left it — **parked**, not closed.
 *
 * Held by `DictionaryMaintenanceCacheService`, keyed by the pill's `footerItemIndex`, because leaving a
 * dictionary pill for the picker changes the matched *route config* and destroys the component. A return
 * then costs no request: `form` comes back as the same instance the user was typing into and `lockID` as the
 * lock they already hold. Handing the live form back is not only an optimisation — a `cm-multitext` /
 * `cm-dictionarymultr` FormArray only grows when its own control rebuilds it, so a half-filled repeating
 * field cannot be restored from stored values at all.
 */
export interface ParkedSidebar {
  /**
   * Still held, deliberately: the pill is open, so the edit is not over. Released on pill close, drawer
   * close or a user change — and by `OpenitemsService.closePill` when no component is alive to hear it.
   * `0` for Add Term, which locks nothing.
   */
  lockID: number;
  isNew: boolean;
  term: DictMaintSidebarTerm;
  fields: DictMaintSidebarFields | null;
  lastAcceptedDescription: string;
  lastAcceptedCode: string;
}

/**
 * buildPanelSections splits the flat descriptor list on its `Tab`/`Group` fields.
 *
 * Dividers are **consumed** rather than rendered: each one *is* the heading of the block it opens, so
 * leaving it in the field list too would print every section title twice.
 *
 * The server is the only source of section names and today it sends none — legacy's named tabs live in its
 * WinForms designer, not in the data. Nothing is invented in their place: a divider-free payload comes back
 * as one unlabelled block, and the headings appear on their own once the WebAPI emits dividers.
 * @param renderFields the flat descriptor list, in the order the server sent it
 */
export const buildPanelSections = (renderFields: DictMaintRenderField[]): DictMaintPanelSection[] => {
  const sections: DictMaintPanelSection[] = [];

  for (const renderField of renderFields ?? []) {
    if (DIVIDER_KINDS.includes(renderField.kind)) {
      sections.push({
        fields: [],
        index: renderField.index,
        label: renderField.field?.Label ?? '',
        level: renderField.kind === 'tab' ? 'tab' : 'group',
      });
      continue;
    }

    if (sections.length === 0) {
      sections.push({ fields: [], index: -1, label: '', level: 'none' });
    }
    sections[sections.length - 1].fields.push(renderField);
  }

  // An empty block is dropped, but only when it is also unlabelled: a titled block with nothing in it
  // is a tab the server sent and legacy would have drawn, and hiding it hides that fact.
  return sections.filter((section) => section.fields.length > 0 || section.label !== '');
};

/**
 * Kinds that always own the full width of a block: a repeating field is a framed stack of rows and a comment
 * a textarea, the radio families are as wide as their *options* (which the server never bounds), and half a
 * `space` would let the field after it jump the column.
 */
const FULL_ROW_KINDS: DictMaintRenderKind[] = [
  'comment',
  'lookupmulti',
  'radio',
  'space',
  'textmulti',
  'tristate',
  'unsupported',
];

/**
 * The widest `FieldWidth` that still shares a row. `FieldWidth` is the server's own statement of how much
 * room a field needs and what legacy sized each control from, so it is the measure used rather than a list of
 * field names.
 */
const PAIRABLE_MAX_FIELD_WIDTH = 30;

/**
 * isFullRowField — true when a field must span its block rather than share the row with the next one.
 *
 * Only free text is measured. Every other pairable kind is a control of its own fixed width (a date
 * picker, a checkbox, a dropdown), and `FieldWidth` on those describes the stored column rather than
 * anything on screen.
 * @param renderField the field being placed
 */
export const isFullRowField = (renderField: DictMaintRenderField): boolean =>
  FULL_ROW_KINDS.includes(renderField.kind) ||
  (renderField.kind === 'text' && (renderField.field?.FieldWidth ?? 0) > PAIRABLE_MAX_FIELD_WIDTH);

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
 * multiRows reads a repeating field's `Values` into the row shape its control loads.
 *
 * A lookup row keeps the whole DictTerm — the OID is what saves, so the object has to survive the round
 * trip — plus the name in its own column, which is the text `cm-dictionarymultr` shows and searches. A
 * text row is just the string.
 */
const multiRows = (renderField: DictMaintRenderField, valueKey: string, nameKey: string): Record<string, unknown>[] =>
  (renderField.field?.Values ?? [])
    .filter((value) => (value?.Name ?? '') !== '' || (value?.OID ?? 0) !== 0)
    .map((value) =>
      renderField.kind === 'lookupmulti'
        ? { [valueKey]: value, [nameKey]: value?.Name ?? '' }
        : { [valueKey]: value?.Name ?? '' }
    );

/**
 * prepareMultiValue fills in a repeating field's control inputs, once.
 *
 * The cache-character rule sits on the row rather than on the array: it is the same rule the single-value
 * text field carries, and a row is what the user actually types into. `CMValidators` is injected, which is
 * why this runs from `addDynamicControls` and not from `buildRenderFields`.
 */
const prepareMultiValue = (renderField: DictMaintRenderField, validators: CMValidators): void => {
  const valueKey = renderField.key;
  const nameKey = `${valueKey}Name`;

  renderField.multi = {
    nameKey,
    rows: multiRows(renderField, valueKey, nameKey),
    template:
      renderField.kind === 'lookupmulti'
        ? // The whole DictTerm lands in the value column, so it starts null rather than ''.
          { [valueKey]: [null], [nameKey]: [''] }
        : { [valueKey]: ['', validators.noInvalidCacheCharacters()] },
    valueKey,
  };
};

/**
 * multiRequired — `Validators.required` cannot serve here.
 *
 * Both multi controls keep a blank trailing row for the next entry, so the array is never length 0 and
 * `required` (which for an array only tests `length > 0`) would pass on a field the user never filled in.
 * The error key is `required` so the panel's existing message text still applies.
 */
const multiRequired: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const rows = (control.value ?? []) as Record<string, unknown>[];

  const filled = rows.some((row) =>
    Object.entries(row ?? {}).some(([key, value]) => {
      // The display column mirrors the value column; a row with only that filled in is a half-typed
      // lookup the user never picked from the list, which is not a value.
      if (key.endsWith('Name')) {
        return false;
      }
      return typeof value === 'object' && value !== null
        ? !!(value as DictTerm).OID || !!(value as DictTerm).Name
        : String(value ?? '').trim() !== '';
    })
  );

  return filled ? null : { required: true };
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

  // Repeating fields write the whole of `Values`, one entry per filled row, in row order — that order *is*
  // the field's value. Both controls keep a blank trailing row for the next entry, so empties are dropped
  // here; and nothing is carried over from whatever used to occupy a position, since a delete shifts rows up.
  if (isMultiKind(renderField.kind)) {
    const valueKey = renderField.multi?.valueKey ?? renderField.key;
    const rows = (value ?? []) as Record<string, unknown>[];

    if (renderField.kind === 'lookupmulti') {
      field.Values = rows
        .map((row) => (row?.[valueKey] ?? null) as DictTerm)
        .filter((term) => !!term && (!!term.OID || !!term.Name));
      return;
    }

    field.Values = rows
      .map((row) => ({ Name: String(row?.[valueKey] ?? '') }))
      .filter((term) => term.Name.trim() !== '');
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
 * addDynamicControls adds one control per renderable dynamic field, keyed by absolute Fields index. Shared by
 * both forms that carry the panel so there is a single definition of a dynamic control: two would let a field
 * be mandatory on one surface and optional on the other, and the term would save from only one screen.
 */
const addDynamicControls = (
  group: UntypedFormGroup,
  renderFields: DictMaintRenderField[],
  validators: CMValidators
): void => {
  for (const renderField of renderFields ?? []) {
    if (!renderField.hasControl) {
      continue;
    }

    // A repeating field's FormArray is registered **empty**: both controls replace it with one they build
    // themselves. It still has to exist first (multitext reads `form.get(fgName).validator` with no null
    // check), and registering it here is what carries the mandatory validator across that rebuild.
    if (isMultiKind(renderField.kind)) {
      prepareMultiValue(renderField, validators);
      group.addControl(renderField.key, new UntypedFormArray([], renderField.field?.Mandatory ? [multiRequired] : []));
      continue;
    }

    group.addControl(
      renderField.key,
      new UntypedFormControl(initialValueFor(renderField), dynamicValidators(renderField, validators))
    );
  }
};

/**
 * buildDynamicFieldsForm builds a group holding **only** the dictionary's own fields. The Edit drawer keeps
 * Description, Code and Status on their own bindings, off the grid row, so reusing `buildTermForm` here would
 * add a mandatory empty Code and Description and leave the group permanently invalid.
 * @param renderFields the dynamic panel descriptors
 * @param validators the injected CMValidators instance
 */
export const buildDynamicFieldsForm = (
  renderFields: DictMaintRenderField[],
  validators: CMValidators
): UntypedFormGroup => {
  const group = new UntypedFormGroup({});
  addDynamicControls(group, renderFields, validators);
  return group;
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

  addDynamicControls(group, renderFields, validators);

  return group;
};
