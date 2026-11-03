import {
  AbstractControl,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { BaseField, BaseFieldTypes, Dictionary, DictMaint, DictTerm } from 'projects/cm-midas-api';
import moment from 'moment';
import { Observable } from 'rxjs';
import {
  DictTermRef,
  PayerVersionData,
  PayerVersionSaveRequest,
  PayerVersionsResponse,
  PrivacyProfTreeDefsResponse,
  PrivacyProfTreeNode,
  StructuredDictResponse,
} from 'src/cm-services/core/dictionary-structured.model';
import type { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { PillEntity } from 'src/cm-model/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  PAYER_BASE_RATE_FORMAT_MESSAGE,
  PAYER_BASE_RATE_PATTERN,
  PAYER_BASE_RATE_REQUIRED_MESSAGE,
  PAYER_FACILITY_REQUIRED_MESSAGE,
  payerBaseRateGridValidator,
  payerVersionItemsGridValidator,
} from './payer-grid.validators';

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
 * *name*) and "Code" — so `description` exists for the design's grid, not for an endpoint.
 */
export interface DictionaryListRow {
  OID: number;
  dictCode: string;
  dictName: string;
  description: string;
}

/** One column of Screen A's named grid. `field` is a DictionaryListRow property. */
export interface DictionaryGridColumn {
  header: string;
  field: 'dictCode' | 'dictName' | 'description';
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
  { header: 'Dictionary name', field: 'dictName', width: '30%', sortable: true },
  { header: 'Description', field: 'description', width: '60%', sortable: false },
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
  | 'unsupported'
  /**
   * A synthetic entry, never produced by `buildRenderFields` — `injectStructuredGrids` substitutes it
   * for an `'unsupported'`/`Grid`-type field once the dictionary's own structured GET has that field's
   * real row data (see `DICT_GRID_FIELD_MAP`). Renders as a repeating multi-column grid.
   */
  | 'grid'
  /**
   * A synthetic entry, never produced by `buildRenderFields` — `injectStructuredChecklists` substitutes
   * it for an `'unsupported'`/`Grid`-type field once the dictionary's own structured GET has that field's
   * real row data (see `DICT_CHECKLIST_FIELD_MAP`). Renders as one label-left/checkbox-right row per
   * item, every item's own label and checked state read from the structured response — nothing here is a
   * fixed list, since the array it comes from can carry a different set of items per term.
   */
  | 'checklist';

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
   * Read-only text shown in place of the control's own value — display only, the control still holds
   * (and saves) the real value. Set by `applyVersionsDictionaryName`.
   */
  displayValue?: string;
  /**
   * Repeating fields only, and filled by `addDynamicControls` rather than by `buildRenderFields`: the
   * row validator comes from the injected `CMValidators`, and the values are read *after* the cascades
   * have run, which is the point at which `Values` is final.
   */
  multi?: DictMaintMultiValue;
  /**
   * Set by `injectStructuredGrids` (`'grid'` fields) or `attachMissingFieldMetadata` (plain fields with
   * no `BaseField` counterpart at all) — the top-level property on the dictionary's own structured GET
   * response this field's value belongs to. Present on either kind means: skip it in the generic
   * `saveDictionaryEntry` payload (`applyValueToField` is a no-op for it) and collect it into the
   * structured SAVE payload instead, via `collectStructuredPayload`.
   */
  structuredKey?: string;
  /** See `ExistingFieldStructuredSpec.structuredBoolean`'s own doc comment — a `'radio'`/`'tristate'`
   * control whose structured counterpart is a real boolean, not the control's own string domain. */
  structuredBoolean?: boolean;
  /** `'grid'` only: the row shape and data read from the structured GET. */
  gridItemKeys?: StructuredItemKey[];
  /** `'grid'` only: renders each row as a collapsible `sympl-accordion-item` — see
   * `GridFieldSpec.expandable`'s own doc comment. */
  gridExpandable?: boolean;
  /** `'grid'` only, alongside `gridExpandable`: which columns make up a collapsed row's own summary
   * line, in order. */
  gridSummaryKeys?: string[];
  /** `'grid'` only, alongside `gridSummaryKeys`: human-readable header for each of those columns, same
   * order — printed once above the whole list. */
  gridSummaryHeaders?: string[];
  /** `'grid'` only: human-readable label for a column outside `gridSummaryKeys` — see
   * `GridFieldSpec.columnLabels`'s own doc comment. */
  gridColumnLabels?: Partial<Record<string, string>>;
  /** `'grid'` only: the whole-grid (`FormArray`-level) validators — see `GridFieldSpec.gridValidators`. */
  gridValidators?: (validators: CMValidators) => ValidatorFn[];
  /** `'grid'`/`'checklist'`: the raw rows read from the structured GET, in the order the server sent them
   * — a `'checklist'` save reconstructs each row around whatever its own checkbox becomes. */
  gridRows?: Record<string, unknown>[];
  /** `'checklist'` only: one entry per `gridRows` item, already resolved to what the row renders as —
   * `group` is the sub-heading the template prints above the first row of a run that shares it. */
  checklistItems?: { label: string; group: string; checked: boolean }[];
  /** Non-`'grid'` structured fields only: the structured value is a lookup reference — only `.Name` is
   * shown/edited, same convention as a `'grid'` row's own term sub-fields. */
  isTermField?: boolean;
  /**
   * True for a real `BaseField` the legacy screen never shows at all — set by `hideConfiguredFields`
   * (`DICT_HIDDEN_FIELD_LABELS`). Not dropped from `renderFields`: that would drop it from the generic
   * save payload too (`saveDictionaryEntry` round-trips the whole array), silently blanking a field the
   * user never even saw. It still gets a control and still saves, exactly as the server sent it — only
   * the template skips its row.
   */
  hidden?: boolean;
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
  /** The special-maintenance dictionaries' own structured GET response, held for `collectStructuredPayload`
   * at save time — the fields it seeded are already inline in `fields.renderFields`. */
  structuredBasePayload: StructuredDictResponse | null;
  lastAcceptedDescription: string;
  lastAcceptedCode: string;
  /** See `DictionaryMaintenanceComponent.sidebarHasUnsavedEdits`'s own doc comment — restored rather
   * than reset, so switching pills and coming back does not itself clear a real unsaved edit. */
  hasUnsavedEdits: boolean;
}

/**
 * Per-dictionary section layout for the special-maintenance dictionaries' generic BaseField panel, read
 * off the legacy VB form's own tabs. Every field is classified **independently**, by keyword match
 * against its own `Label` — not by position: the server's `Fields[]` order does not follow the VB tab
 * order (the WebAPI groups by underlying table, not by the WinForms designer), confirmed twice now
 * (Agency's Service Type/Contract fields, Facility's General-tab fields landing under Reports/
 * Authorization) — a scheme that inherits whatever section happened to be open for an unmatched field is
 * exactly as order-dependent as one that opens a new section only when a specific field is *next*.
 *
 * The fallback bucket is the first section with `noHeading` unset — a field with no keyword match
 * anywhere always lands there, never in "whatever came before it". Sections are emitted in this list's
 * own order regardless of which one is the fallback.
 *
 * `noHeading: true` marks a section that renders with no `Group` divider at all — for a field legacy
 * shows unlabelled, directly under the fixed Description/Code/Status block rather than on any tab (e.g.
 * Agency's External Code). It must never also be the fallback bucket, or every unmatched field would
 * silently lose its heading too.
 */
const SPECIAL_DICT_SECTION_PATTERNS: Partial<
  Record<Dictionary, { heading: string; patterns: RegExp[]; noHeading?: boolean }[]>
> = {
  Agency_513: [
    { heading: 'External Code', patterns: [/external.?code/i], noHeading: true },
    // `Services:`/`Region:` — not `Service Type:`/`Service Region:` as first assumed — were falling
    // through to `Address` (the old layout[0]) because neither matched; broadened here so an unmatched
    // field lands here (the fallback bucket) rather than in Address by accident of list order.
    { heading: 'Type/Region', patterns: [/service/i, /region/i, /contract/i] },
    // Agency Contacts is on the legacy Address tab, not its own tab — folded in via `/contact/i` rather
    // than kept as a separate heading. Unanchored, not `/^contact/i`: the synthesized grid's own label is
    // "Agency Contacts", which doesn't *start* with "contact" the way the real flat fields' labels do —
    // an anchored pattern let it fall through to the fallback bucket (`Type/Region`) instead of matching
    // here at all. Doesn't collide with `Type/Region`'s own `/contract/i` — "contact" and "contract" are
    // spelled differently (no "r").
    { heading: 'Address', patterns: [/^address/i, /^phone$/i, /^fax$/i, /contact/i] },
    { heading: 'Details', patterns: [/last.?visit/i, /^date$/i, /other.?name/i, /accredit/i] },
    // Split out of Details' own catch-all so the four bed counts get their own header, positioned
    // right after Details rather than mixed in among the other fields there.
    { heading: 'Bed Count', patterns: [/beds?\b/i] },
  ],
  Providers_1: [
    { heading: 'General', patterns: [] },
    { heading: 'Addresses', patterns: [/office.?address/i] },
    { heading: 'Payers', patterns: [/^payer/i] },
  ],
  // General's patterns are real, not a bare fallback: Facility's own General tab (Default ID Type,
  // Block Dx, Patient/Provider ID/Type Displayed, Midas Live) landed under Reports/Authorization before
  // this fix, because an unmatched field used to inherit whichever section came before it.
  Facility_501: [
    { heading: 'General', patterns: [/default.*id.*type/i, /block\s*dx/i, /first\s*patient\s*id/i, /second\s*patient\s*id/i, /encounter\s*id\s*type\s*displayed/i, /first\s*provider\s*type/i, /second\s*provider\s*type/i, /midas\s*live/i] },
    { heading: 'IDs', patterns: [/national\s*provider\s*identifier/i, /medicare\s*provider\s*number/i, /joint\s*commission/i, /other\s*identifier/i] },
    { heading: 'Authorization', patterns: [/health\s*plan/i, /auth\.?\s*interface/i, /auth\.?\s*entry/i] },
    { heading: 'Reports', patterns: [/report\s*header/i, /id\s*for\s*reports/i] },
    { heading: 'Address', patterns: [/^address/i, /^phone$/i, /^fax$/i, /^e-?mail$/i, /^alias$/i, /website/i, /utc\s*offset/i, /daylight/i, /^city$/i, /^state$/i, /^zip/i] },
  ],
  Payer_31: [
    { heading: 'General', patterns: [/facility\s*\(primary\)/i, /precert/i, /payer\s*type/i, /priority\s*class/i, /missing\s*hcm/i, /^comments?$/i] },
    // Not anchored to the bare label: "Address Line 2"/"Address Line 3"/"Zip Code" never matched the
    // old exact-word-only patterns (`/^address$/i`, `/^zip$/i`) and fell through to General instead.
    { heading: 'Address', patterns: [/^address/i, /^url$/i, /^city$/i, /^state$/i, /^zip/i, /^phone$/i, /^fax$/i] },
    // Stem match, not `facility$`: the real label is plural ("Restrict to Facilities"), which the old
    // singular-only pattern never matched — it was silently falling through to General.
    { heading: 'Facilities', patterns: [/restrict\s*to\s*facilit/i] },
    // Broadened past `/^version$/i` to also catch "Version Items" — the flattened grid
    // `mergePayerVersionRows` synthesizes from the separate `PayerVersionsGet` endpoint.
    { heading: 'Dictionary Versions', patterns: [/versioned\s*dictionar(y|ies)/i, /version\s*items?/i] },
    { heading: 'Base Rate', patterns: [/current\s*base\s*rate/i, /base\s*rate/i] },
  ],
  // Confirmed from a real `maintPrivacyProfileGet` response: dictMaintGet supplies nothing at all for
  // this dictionary, so every field and grid on all three legacy tabs is synthesized
  // (`DICT_MISSING_FIELD_MAP`/`DICT_GRID_FIELD_MAP`/`DICT_CHECKLIST_FIELD_MAP`). Legacy's own "Block the
  // following:" tree (General tab) has two top-level branches, themselves named "Care Management" and
  // "Seeker" (confirmed from `PrivacyProfTreeDefsGet`) — split into their own checklist per branch
  // (`buildPrivacyProfileTreeRows`) precisely so each folds into the *tab* of the same name, alongside
  // that tab's own grids, rather than sitting apart under General as one undifferentiated list.
  PrivacyProfile_558: [
    // Anchored, not a loose substring match: the Seeker tab has its own "Minimum Characters..." pair
    // (qualified "(Seeker)"), which a loose `/minimum\s*characters/i` would catch here first — `General`
    // is checked before `Seeker` in this array, since it doubles as the fallback bucket.
    // Both block lists moved here per explicit request — previously under Care Management/Seeker.
    { heading: 'General', patterns: [/^minimum\s*characters\s*required\s*for\s*(last|first)\s*name\s*lookup$/i, /^users\s*with\s*this\s*profile$/i, /care\s*management\s*block\s*list/i, /seeker\s*block\s*list/i] },
    { heading: 'Care Management', patterns: [/id\s*types?\s*for\s*patient\s*lookup/i, /id\s*types?\s*to\s*block/i, /provider\s*types?\s*to\s*block/i] },
    { heading: 'Seeker', patterns: [/\(seeker\)/i, /provider\s*staff\s*type/i, /primary\s*svc/i, /^specialties/i] },
  ],
  // Confirmed from a real `maintContractTypeGet` response: dictMaintGet supplies nothing at all for this
  // dictionary, so every field on all three legacy tabs is synthesized (`DICT_MISSING_FIELD_MAP`).
  // Anchored bare patterns (Phone/Fax/E-Mail/Phone Ext.) on Address Data, since Contact Data has the same
  // words as prefixed labels ("Credentialing Contact Phone", "Secondary Fax"...) that would otherwise
  // collide with a loose match.
  CredContractType_651: [
    { heading: 'Address Data', patterns: [/^address\s*line\s*1$/i, /^address\s*line\s*2$/i, /^city$/i, /^state$/i, /^zip\s*code$/i, /^country$/i, /^county$/i, /^phone$/i, /^phone\s*ext\.?$/i, /^direct\s*line$/i, /^fax$/i, /^e-?mail$/i, /online\s*verification/i] },
    { heading: 'Contact Data', patterns: [/^contact$/i, /credentialing\s*contact/i, /^send\s*format$/i, /secondary/i, /support\s*contact/i] },
    { heading: 'Details', patterns: [/tax\s*id/i, /turnaround/i, /requirements?/i] },
  ],
};

const SPECIAL_SECTION_TAG = '__section__';

/**
 * Field ordering for specific sections within special-maintenance dictionaries, keyed first by
 * dictionary then by section heading — scoped the same way as every other map in this file
 * (`DICT_LABEL_OVERRIDES`, `SPECIAL_DICT_SECTION_PATTERNS`), so a request for Agency's own
 * "Type/Region" order can never reach another dictionary that happens to reuse the same heading
 * string.
 *
 * Each pattern array runs inside `injectSpecialDictSections`, against the server's own unrenamed
 * `BaseField.Label` — before `buildRenderFields` appends the colon and before `DICT_LABEL_OVERRIDES`
 * renames anything for display — so these patterns match legacy's real wording ("Services"/"Region"),
 * not the renamed "Service"/"Service Region" the panel shows afterward.
 */
const SECTION_FIELD_ORDER: Partial<Record<Dictionary, Partial<Record<string, RegExp[]>>>> = {
  Agency_513: {
    'Type/Region': [/^service\s*type$/i, /^region$/i, /^services?$/i],
  },
};

/** normalizeLabel strips punctuation/case, so `External Code:` and `ExternalCode` compare equal. */
const normalizeLabel = (label: string | undefined): string => (label ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** classifySection returns the first section whose pattern matches this field's label, or null for no match. */
const classifySection = (
  layout: { heading: string; patterns: RegExp[] }[],
  label: string | undefined
): string | null => {
  const trimmed = (label ?? '').trim();
  for (const section of layout) {
    if (section.patterns.some((pattern) => pattern.test(trimmed))) {
      return section.heading;
    }
  }
  return null;
};

/** sortFieldsBySection reorders fields within one dictionary's own section, per SECTION_FIELD_ORDER —
 * scoped to `dictNum` first, so a heading name shared by two dictionaries' own layouts never cross-applies
 * one dictionary's field order to the other's fields under that same name. */
const sortFieldsBySection = (dictNum: Dictionary, heading: string, fields: BaseField[]): BaseField[] => {
  const orderPatterns = SECTION_FIELD_ORDER[dictNum]?.[heading];
  if (!orderPatterns?.length) {
    return fields;
  }

  const sorted: BaseField[] = [];
  const remaining = [...fields];

  for (const pattern of orderPatterns) {
    for (let i = 0; i < remaining.length; i++) {
      if (pattern.test(remaining[i].Label ?? '')) {
        sorted.push(remaining[i]);
        remaining.splice(i, 1);
        break;
      }
    }
  }

  return [...sorted, ...remaining];
};

/**
 * injectSpecialDictSections adds synthetic `Group` divider fields to a special-maintenance dictionary's
 * dynamic BaseField slice, so `DynamicPanelComponent` (already able to render `Group`/`Tab` dividers as
 * headings — see `buildPanelSections`) shows the legacy VB form's own tabs as headed sections. Every
 * field is bucketed by its own classified heading first — see the block comment above `patterns` — then
 * the buckets are emitted in the layout's own order, so the actual server field order plays no part in
 * where anything ends up. A no-op for any dictionary with no configured layout, or when the server
 * already sends its own dividers.
 */
export const injectSpecialDictSections = (dictNum: Dictionary, fields: BaseField[]): BaseField[] => {
  // The dynamic slice occasionally repeats the fixed Description/Code fields verbatim (confirmed on
  // Agency) — already rendered above the sidebar's dynamic panel, so a repeat here is dropped rather
  // than classified into whichever section it falls through to.
  const deduped = (fields ?? []).filter((f) => !['description', 'code'].includes(normalizeLabel(f.Label)));

  const layout = SPECIAL_DICT_SECTION_PATTERNS[dictNum];
  if (!layout?.length || !deduped.length) {
    return deduped;
  }
  if (deduped.some((f) => f.FieldType === ('Group' as BaseFieldTypes) || f.FieldType === ('Tab' as BaseFieldTypes))) {
    return deduped;
  }

  const fallbackHeading = (layout.find((section) => !section.noHeading) ?? layout[0]).heading;
  const buckets = new Map<string, BaseField[]>(layout.map((section) => [section.heading, []]));
  for (const field of deduped) {
    const heading = classifySection(layout, field.Label) ?? fallbackHeading;
    buckets.get(heading)?.push(field);
  }

  const result: BaseField[] = [];
  for (const section of layout) {
    const bucket = buckets.get(section.heading);
    if (!bucket?.length) {
      continue;
    }
    if (!section.noHeading) {
      result.push({ FieldType: 'Group' as BaseFieldTypes, Label: section.heading, Tag: SPECIAL_SECTION_TAG });
    }
    const sortedBucket = sortFieldsBySection(dictNum, section.heading, bucket);
    result.push(...sortedBucket);
  }

  return result;
};

/** One `Grid`-type field's mapping from its own `BaseField.Label` to the structured API's row data. */
interface GridFieldSpec {
  labelPattern: RegExp;
  structuredKey: string;
  /**
   * Columns present on the real row data that should never render an input — e.g. Payer's own Version
   * Items rows carry `Dictionary` purely as internal grouping data `buildPayerVersionSavePayload` needs
   * to reconstruct `PayerVersionDataSet`'s own nested shape, not something a user picks per row. Marked
   * `hidden` on the resulting `StructuredItemKey` (`StructuredItemKey.hidden`), not dropped from it —
   * the row's own control still exists and still saves, so the value survives Add/Remove without
   * depending on positional bookkeeping against the original rows the way omitting the key from the
   * row's own `FormGroup` entirely would.
   */
  excludeKeys?: string[];
  /**
   * The literal label to synthesize a placeholder field with, for a grid that is not merely
   * `Grid`-typed-and-unsupported but *entirely absent* from `dictMaintGet` (Facility's "Other
   * Identifiers", for one) — `buildMissingStructuredFields` uses this to give `injectStructuredGrids`
   * something to find and replace. Omit it for a grid that always has a real `BaseField` counterpart.
   */
  label?: string;
  /**
   * True for a grid with no confirmed save endpoint of its own — Payer's two version grids come from
   * `PayerVersionsGet`, which has no paired save call, so editing them would silently discard the edit.
   * The synthesized placeholder carries `ReadOnly: true`, which the `'grid'` template already respects
   * for every other reason (inquiry mode, the server's own `ReadOnly`).
   */
  readOnly?: boolean;
  /**
   * Set when this grid's rows are a single term-typed column (`[{ Key: { OID, Name, Code } }]`) — renders
   * as a real `'lookupmulti'` (search-and-actions `cm-dictionarymultr`, the same control every native
   * `SelectMultipleFromLookup` field already uses) instead of the generic `'grid'`'s plain text cells,
   * which have no way to search a dictionary at all. The value is this dictionary's own `Dictionary`
   * enum id, needed for `cm-dictionarymultr`'s own typeahead — omit it (leaving the row as a plain
   * `'grid'`) for a column that isn't a lookup, or where this id isn't known yet.
   */
  lookupDictionary?: Dictionary;
  /**
   * The row's own single key, wrapping each term (e.g. `ExcludedOrganization` for structuredKey
   * `ExcludedOrganizations` — confirmed real responses show this is *not* always the same word as the
   * structuredKey, singular vs. plural or otherwise). Only load-bearing when there are zero rows to infer
   * it from (a brand-new term, `buildBlankStructuredResponse`'s empty array) — `injectStructuredGrids`
   * prefers the real row's own key whenever at least one row exists, and falls back to this only then.
   * Required alongside `lookupDictionary` for exactly that reason: without it, an empty grid can't be told
   * apart from a plain multi-column one and silently renders as the wrong kind (`'grid'` instead of
   * `'lookupmulti'`) whenever the term has no existing rows yet — the Add Term bug this was written for.
   */
  lookupItemKey?: string;
  /**
   * Set when this grid's rows are a single *plain-text* column (`[{ Key: string }]`, not a term) — renders
   * as a real `'textmulti'` (`cm-multitext`, the same repeating-text control every native `TextMultiple`
   * field already uses, e.g. Agency's own Region/Services) instead of the generic `'grid'`'s framed rows
   * with their own delete button per cell. Agency's "Other Names" is exactly this: plain strings, no
   * lookup — `lookupDictionary`/`columnDictionaries` don't apply, there's nothing to search.
   */
  textMultiItemKey?: string;
  /**
   * For a genuine multi-column grid (unlike `lookupDictionary` above, which replaces the whole grid):
   * which of its own columns are themselves a dictionary lookup, and which dictionary each searches —
   * e.g. Provider's Facility Restrictions is `{ RestrictToFacility, FacilityService, FacilitySpecialty }`,
   * three separate lookups sharing one row, not three plain text cells. A column left out of this map
   * keeps the generic `'grid'` cell's plain-text/`.Name`-only behaviour.
   */
  columnDictionaries?: Partial<Record<string, Dictionary>>;
  /**
   * Human-readable label for a column not already covered by `summaryHeaders` (which only names the
   * collapsed row's own subset) — `gridCellLabel` falls back to the raw structured key otherwise (e.g.
   * Provider's own `ProviderEmail`/`ProviderZIP`), which is legacy's real property name, not a caption
   * meant for display.
   */
  columnLabels?: Partial<Record<string, string>>;
  /**
   * Renders this multi-column grid's rows as collapsible `sympl-accordion-item`s (one summary line per
   * row, expand to edit every column) instead of the generic `'grid'`'s always-expanded flat rows —
   * CredAttendeesOthers' own CME history can run long, and the request was specifically to make that one
   * collapsible, not every multi-column grid on every dictionary. Requires `summaryKeys`.
   */
  expandable?: boolean;
  /** Which columns make up the collapsed row's own header line, and in what order — e.g. CME's own
   * `['CMECourseDate', 'CMECourse']` reads as "10/10/2018 — TAT - New CME Course...". Ignored unless
   * `expandable` is set. */
  summaryKeys?: string[];
  /** Human-readable column headers for `summaryKeys`, same order and length — printed above the list as
   * its own header row (e.g. "Date" / "CME Course"), matching the reference design's "FACILITY" /
   * "SERVICE" column headers. Spelled out explicitly rather than derived from the raw key, since
   * `CMECourseDate`/`CMECourse` aren't reliably humanizable by any general rule. */
  summaryHeaders?: string[];
  /**
   * The grid's full column set, every key a row can carry — not just `summaryKeys`' own subset for the
   * collapsed header line. `injectStructuredGrids` falls back to this (over `columnDictionaries`'/
   * `summaryKeys`' own keys alone) to seed an *empty* grid's column shape — Add Term, where there is no
   * real row yet to derive columns from (`describeItemKeys`). Without it, a column absent from both
   * `columnDictionaries` and `summaryKeys` (e.g. Provider's Office Address 2/State/ZIP/Phone/Fax/E-Mail,
   * Facility Restrictions' own Status) never gets a control on Add Term even though Edit shows it fine
   * once a real row exists.
   */
  emptyRowKeys?: string[];
  /**
   * Which of `emptyRowKeys`' own columns are booleans — a real row (Edit) infers this from the value's
   * own type (`describeItemKeys`, `typeof value === 'boolean'`), but an empty grid (Add Term) has no
   * value to type-check, so a checkbox column has to be named explicitly here or it falls back to plain
   * text.
   */
  checkboxKeys?: string[];
  /**
   * Which of `emptyRowKeys`' own columns are dropdowns, and their fixed option list — a real row (Edit)
   * has no type signal that distinguishes "dropdown" from "text" the way it does for a boolean or a
   * `DictTerm`, so this has to be named explicitly for *both* Add Term and Edit, unlike `checkboxKeys`.
   */
  dropdownColumns?: Partial<Record<string, { key: string; text: string }[]>>;
  /**
   * Columns that hold a number — no type signal tells a numeric string apart from free text, so these are
   * named explicitly. The cell gets `kind: 'numeric'` and its own format check (`buildGridRowGroup`).
   */
  numericColumns?: string[];
  /**
   * Columns that must not be blank, keyed to their own message — checked per cell (`buildGridRowGroup`)
   * so the error shows under the row's own field rather than once for the whole grid.
   */
  requiredColumns?: Partial<Record<string, string>>;
  /**
   * Whole-grid validators, set on the grid's own `FormArray` (`buildGridControl`) — for rules that span
   * rows (overlaps, gaps, first/last row), which no single row's own `FormGroup` can see. A violation shows
   * once below the grid, in the field's own error slot.
   */
  gridValidators?: (validators: CMValidators) => ValidatorFn[];
}

/**
 * Per-dictionary map from a generic `'unsupported'`/`Grid`-type `BaseField`'s own `Label` to the
 * structured API's top-level property holding its real row data. Everything else on these dictionaries'
 * legacy tabs is deliberately *not* listed here — it already renders correctly from `dictMaintGet` alone.
 */
/**
 * CredSpecialty's own Major-Privilege-Category/Individual-Privilege pair, flattened into one row set with
 * the category alongside each privilege — the same treatment Payer's nested `Versions` gets
 * (`buildPayerVersionRows`), for the same reason: nothing else on this panel does an interactive
 * master/detail split. Synthetic on the way in (`mergeSpecialtyPrivilegeRows`) and on the way out
 * (`buildSpecialtyCategories` rebuilds the real nested `Categories` from it), so this key is never sent.
 */
const SPECIALTY_PRIVILEGE_ROWS_KEY = 'SpecialtyPrivilegeRows';

/** The originally loaded `Categories` array, carried alongside the flattened rows so a category's own
 * non-privilege data survives a round trip through the flat grid. Never sent. */
const SPECIALTY_CATEGORIES_ORIGINAL_KEY = '__SpecialtyCategoriesOriginal';

/**
 * One row per existing `Categories` entry, wrapped `{ Category: DictTerm }` — the shape
 * `autoMultiStructuredKeyFor`/`DICT_EXISTING_FIELD_STRUCTURED_MAP`'s own `wrapperKey` branch already
 * knows how to read/write for a native `'lookupmulti'` field (`SelectMultipleFromLookup`). Lets the
 * dictionary's own real "Major Privilege Category" field — a native `dictMaintGet` field distinct from
 * the "Qualified Privilege" accordion — pick which categories exist at all, independent of whether they
 * have any Individual Privilege rows yet. Synthetic, never sent (`finalizeStructuredPayload` merges its
 * picks into `Categories` and strips this key).
 */
const MAJOR_PRIVILEGE_CATEGORIES_KEY = 'MajorPrivilegeCategoryRows';

const DICT_GRID_FIELD_MAP: Partial<Record<Dictionary, GridFieldSpec[]>> = {
  Agency_513: [
    // Collapsible, matching the reference design (same pattern as CME/Facility Restrictions). Row shape
    // (`{ Contact, ContactType: DictTermRef, ContactPhone, ContactFax }`) confirmed from a real
    // `maintAgencyGet` response. `label` is needed here despite this usually having a real `BaseField`:
    // confirmed live that a term with an empty Contacts array drops the field from dictMaintGet's own
    // response entirely — `dictMaintGet`'s separate, real flat "Contact"/"Contact Type"/"Contact Phone"/
    // "Contact Fax" fields are a degraded single-value duplicate of the same data (hidden below,
    // `DICT_HIDDEN_FIELD_LABELS`) and must not be counted as "the real grid already exists" just because
    // they also match this label pattern — `buildMissingStructuredFields`'s own existing-field check
    // only counts a real `Grid`-type match, precisely because of this.
    {
      label: 'Agency Contacts',
      labelPattern: /contacts?/i,
      structuredKey: 'Contacts',
      expandable: true,
      summaryKeys: ['Contact', 'ContactType'],
      summaryHeaders: ['Contact', 'Type'],
      emptyRowKeys: ['Contact', 'ContactType', 'ContactPhone', 'ContactFax'],
      columnDictionaries: { ContactType: 'AgencyContactType_549' as Dictionary },
      columnLabels: { ContactPhone: 'Phone', ContactFax: 'Fax' },
    },
    // Row shape confirmed live: `{ ContractID, Contracts: DictTermRef }` — the term column's own wrapper
    // key is literally "Contracts", the *same* word as the structuredKey, not "Contract" (singular) as
    // guessed earlier. `Contracts` is a searchable lookup (`Contract_32`), not a read-only term — so
    // `columnDictionaries` must specify it, or `buildGridRowGroup` assumes only the `.Name` is editable,
    // stripping OID/Code on reconstruction. `label` is "Contract List", not "Contract" — legacy's own
    // real, separate "Contract" lookupmulti field (same pattern as Services/Region, confirmed live) shares
    // the exact label "Contract" this grid would otherwise use, which both broke the existing-field check
    // (looked like the real grid already existed) and, once that was fixed, broke the hide pattern for
    // that duplicate field (matched the synthesized grid too). A label no real field uses sidesteps both
    // at once — same fix as "Agency Contacts" vs. plain "Contact" above.
    {
      label: 'Contract List',
      labelPattern: /contracts?/i,
      structuredKey: 'Contracts',
      columnDictionaries: { Contracts: 'Payer_31' as Dictionary },
      expandable: true,
      summaryKeys: ['Contracts', 'ContractID'],
      summaryHeaders: ['Contract', 'Contract ID'],
    },
    // Genuinely absent from dictMaintGet (like Facility's Other Identifiers) — maintAgencyGet's own
    // `OtherName` is a single-column repeating array (`[{ OtherName: string }]`), not a scalar.
    // Confirmed row shape is `[{ OtherName: string }]` — plain text, not a lookup — so this renders as
    // the native repeating-text control, matching how Region/Services already look, rather than the
    // generic grid's own framed rows.
    { label: 'Other Names', labelPattern: /other\s*names?/i, structuredKey: 'OtherName', textMultiItemKey: 'OtherName' },
    // Row shape confirmed live: `[{ Accreditation: DictTermRef }]` — a single lookup column, renders as
    // the native multi-select picker (cm-dictionarymulti), matching how Services/Region/Contract already look.
    { label: 'Accreditation', labelPattern: /accreditatio/i, structuredKey: 'Accreditation', lookupDictionary: 'Accreditation_518' as Dictionary, lookupItemKey: 'Accreditation' },
  ],
  Facility_501: [
    // Legacy's own two columns are "Identifier Name" (`OtherIDType`, a lookup term) and "Identifier"
    // (`OtherID`, the plain value) — both confirmed from the real row shape, so both make the summary.
    {
      label: 'Other Identifiers',
      labelPattern: /other\s*identifiers?/i,
      structuredKey: 'OtherIds',
      // `FacilityIDTypes_508` — a strong name match ("Facility [Other] ID Types"), not independently
      // confirmed live against a real `DictLookupExecute` call the way most other lookups in this file
      // are; no other candidate in the `Dictionary` enum matches this field's own name as closely.
      columnDictionaries: { OtherIDType: 'FacilityIDTypes_508' as Dictionary },
      expandable: true,
      summaryKeys: ['OtherIDType', 'OtherID'],
      summaryHeaders: ['Identifier Name', 'Identifier'],
      // Without this, a brand-new term (Add Term, no rows yet) had no column set at all to derive from
      // (`describeItemKeys` only reads a real row's own keys) — "Add" created a row with nowhere for
      // either value to go, which is why neither ever reached the save.
      emptyRowKeys: ['OtherIDType', 'OtherID'],
    },
  ],
  // Genuinely absent from dictMaintGet, same as Agency/Facility's own missing grids — confirmed absent
  // from a real dictMaintGet response (10 fields, none of these three). The top-level property names
  // below are **not yet confirmed** against a real `maintProviderGet` response (its shape wasn't
  // available when this was written) — each row's own column keys are read from whatever the server
  // actually returns (`describeItemKeys`), so only these three property names need correcting if a grid
  // comes back empty.
  Providers_1: [
    // Confirmed from the real row's own keys (RestrictToFacility/FacilityService/FacilitySpecialty, seen
    // rendered as the generic grid's per-cell labels) — all three columns are lookups, not free text, and
    // their dictionaries are the same ones this same dictionary's own generic fields already use
    // (Facility (Primary) -> Facility_501, Primary Service -> Services_2, Specialty -> Specialties_4).
    {
      label: 'Facility Restrictions',
      labelPattern: /facility\s*restrictions?/i,
      structuredKey: 'FacilityRestrictions',
      columnDictionaries: {
        RestrictToFacility: 'Facility_501' as Dictionary,
        FacilityService: 'Services_2' as Dictionary,
        FacilitySpecialty: 'Specialties_4' as Dictionary,
      },
      columnLabels: {
        FacilitySpecialty: 'Specialty',
        FacilityStartDate: 'Start Date',
        FacilityEndDate: 'End Date',
        FacilityStatit: 'Statit',
      },
      // Matches the reference design's own "FACILITY" / "SERVICE" summary columns exactly — same pattern
      // as CME/Agency Contacts/Contract, and these two column keys are already confirmed above.
      expandable: true,
      summaryKeys: ['RestrictToFacility', 'FacilityService'],
      summaryHeaders: ['Facility', 'Service'],
      // Full column set, unioned into *every* row's own itemKeys now (`injectStructuredGrids`), not just
      // an empty grid's: confirmed live that a real row's own first sample can itself omit
      // FacilityStartDate/FacilityEndDate/FacilityStatit (blank values dropped from the response), which
      // used to mean "Add" on a row *within* an existing Edit term inherited that same incomplete shape
      // even though "Add" on a brand-new term (no rows yet) already got every column from this list.
      // `FacilityStartDate`/`FacilityEndDate`/`FacilityStatit` — not the bare `StartDate`/`EndDate`/
      // `Status` this used to list — confirmed live from the legacy XML's own row shape
      // (`<FacilityStartDate/><FacilityEndDate/><FacilityStatit>false</FacilityStatit>`). The bare names
      // never matched a real row's own keys, so they silently unioned in as extra, disconnected columns
      // with no data behind them — the reported "field data is not saved" for exactly these three.
      emptyRowKeys: ['RestrictToFacility', 'FacilityService', 'FacilitySpecialty', 'FacilityStartDate', 'FacilityEndDate', 'FacilityStatit'],
      checkboxKeys: ['FacilityStatit'],
    },
    // Confirmed live: the top-level key is `Numbers`, not `ProviderNumbers` as first guessed, and each
    // row is `{ ProviderNumberType: DictTermRef, ProviderNumber: string }` — no wrapper around the row
    // itself the way the XML-style rendering's own repeated "Providers_Numbers" element suggested (same
    // XML-serializer notation quirk seen elsewhere this session — the real JSON is flatter than that
    // rendering implies). `CredNumberType_644` is a name match (`cm-core/classes/dictionaries.ts`), not
    // confirmed by a test-data hint the way `CredStaffType_281`'s own was.
    {
      label: 'Provider Numbers',
      labelPattern: /provider\s*numbers?/i,
      structuredKey: 'Numbers',
      columnDictionaries: { ProviderNumberType: 'ProviderNumberType_439' as Dictionary },
      expandable: true,
      summaryKeys: ['ProviderNumberType', 'ProviderNumber'],
      summaryHeaders: ['Number Type', 'Number'],
    },
    // Column keys (`OfficeAddress1`/`City`) are a guess by name correspondence with the visible legacy
    // columns (Office Address 1/Office Address 2/City/State/ZIP) — this dictionary's real row shape was
    // never confirmed the way Facility Restrictions' own columns were. The grid's own cells render
    // correctly regardless (`describeItemKeys` reads whatever the server actually sends), so a wrong
    // guess here only means a blank collapsed summary line, not broken data.
    {
      label: 'Office Addresses',
      labelPattern: /office.?address|^addresses?$/i,
      structuredKey: 'Addresses',
      columnDictionaries: { ProviderState: 'StateAbbreviations_163' as Dictionary },
      expandable: true,
      summaryKeys: ['ProviderAddress1', 'ProviderCity'],
      summaryHeaders: ['Office Address 1', 'City'],
      columnLabels: {
        ProviderAddress2: 'Office Address 2',
        ProviderState: 'State',
        ProviderZIP: 'Zip',
        ProviderPhone: 'Phone',
        ProviderFax: 'Fax',
        ProviderEmail: 'Email',
      },
      // Full column set, for Add Term's blank row — a real row (Edit) derives every column from the
      // server's own response regardless (`describeItemKeys`), so a wrong guess here only affects a
      // brand-new row's own field set, not existing data.
      // `ProviderZIP`, not `ProviderZip` — confirmed live (`maintProviderGet`'s own `<ProviderZIP/>`);
      // the casing mismatch used to union in a second, separate key alongside the real one, showing the
      // field twice on a populated row.
      emptyRowKeys: [
        'ProviderAddress1',
        'ProviderAddress2',
        'ProviderCity',
        'ProviderState',
        'ProviderZIP',
        'ProviderPhone',
        'ProviderFax',
        'ProviderEmail',
      ],
    },
    // Never configured before this — legacy's own Payers tab (`SPECIAL_DICT_SECTION_PATTERNS`'
    // `/^payer/i`) never had a grid mapping at all. `structuredKey`/row shape (`{ Payer: DictTermRef,
    // PayerID: string }`) are guesses by name correspondence with the visible legacy columns — this
    // dictionary's real row shape for this grid was never confirmed the way Provider Numbers' own was.
    // `Payer_31` for the lookup is a confirmed exact match (`cm-core/classes/dictionaries.ts`) — it's the
    // same Payer dictionary used throughout this session.
    // `labelPattern` has no `$` anchor: `injectStructuredGrids` matches against `renderField.label`,
    // which `buildRenderFields` always suffixes with a colon ("Payers:") — an end-anchored pattern
    // never matches that and the field was silently left as "Unsupported field type 'Grid'" (confirmed
    // live). Office Addresses' own `/office.?address/i` above never had this bug only because it was
    // never end-anchored to begin with.
    {
      label: 'Payers',
      labelPattern: /^payers?\b/i,
      structuredKey: 'Payers',
      columnDictionaries: { Payer: 'Payer_31' as Dictionary },
      expandable: true,
      summaryKeys: ['Payer', 'PayerID'],
      summaryHeaders: ['Payer', 'Payer ID'],
    },
  ],
  Payer_31: [
    // Confirmed from a real `maintPayerGet` response: `FacilityRestrictions` is `[{ RestrictToFacility:
    // DictTermRef }]` — a single-column lookupmulti, same treatment as Individual Priv's own
    // `ExcludedOrganizations`. `Facility_501` is confirmed elsewhere this session (Provider's own
    // Facility (Primary) field).
    {
      label: 'Restrict to Facilities',
      labelPattern: /restrict\s*to\s*facilit/i,
      structuredKey: 'FacilityRestrictions',
      lookupDictionary: 'Facility_501' as Dictionary,
      lookupItemKey: 'RestrictToFacility',
    },
    // Confirmed from a real `maintPayerGet` response: `BaseRate` is `[{ BaseRate, Facility: DictTermRef,
    // StartDate, EndDate }]`, genuinely absent from dictMaintGet. Has a real save endpoint
    // (`saveDictMaintPayer`), so it's fully editable like every other grid here. `Facility` gets a real
    // lookup — `Facility_501` is confirmed elsewhere this session (Provider's own Facility (Primary)
    // field, Facility Restrictions' own `RestrictToFacility` column) — same collapsible pattern as
    // Provider's own grids.
    {
      label: 'Base Rate',
      labelPattern: /base\s*rate/i,
      structuredKey: 'BaseRate',
      columnDictionaries: { Facility: 'Facility_501' as Dictionary },
      columnLabels: { StartDate: 'Start Date', EndDate: 'End Date' },
      expandable: true,
      // Collapsed header shows only the identifying pair (Facility/Base Rate); Start/End Date still get
      // a control in the expanded row via `emptyRowKeys` below.
      summaryKeys: ['Facility', 'BaseRate'],
      summaryHeaders: ['Facility', 'Base Rate'],
      emptyRowKeys: ['StartDate', 'EndDate', 'Facility', 'BaseRate'],
      // Legacy `ValidateFacilityBaseRateGrid` (DictMaintPayer.vb): numeric Base Rate and Facility required
      // are per cell; per-facility date ranges with no gap/overlap — see `payerBaseRateGridValidator`.
      numericColumns: ['BaseRate'],
      requiredColumns: { Facility: PAYER_FACILITY_REQUIRED_MESSAGE, BaseRate: PAYER_BASE_RATE_REQUIRED_MESSAGE },
      gridValidators: () => [payerBaseRateGridValidator]
    },
    // These two are `mergePayerVersionRows`' own flattened rows, spliced onto the `maintPayerGet`
    // response before it reaches this pipeline — not from `maintPayerGet` itself. Editable: confirmed
    // paired save call is `PayerVersionDataSet` (`savePayerVersions`), reconstructed from these same flat
    // rows by `buildPayerVersionSavePayload`, not round-tripped through `saveDictMaintPayer` at all.
    //
    // `lookupDictionary: 'VersionedDictionaries'` — confirmed live (`DictLookupExecute`'s own `DictNum`)
    // as the fixed set of master dictionaries eligible for version tracking (DRG, ICD9AndCPT4, ...).
    // Previously guessed as `Versions_514`, which turned out to search *version releases* instead
    // (confirmed live: picking through it wrote a version release where a dictionary type belonged,
    // corrupting the whole Payer Versions save — `VersionedDictionaries`/`DictionaryVersions` are now
    // real `DictionaryEnum` members, promoted out of the commented mmEnum.mac block for the same reason
    // `HCMAssignWorkByRulesRuleDef` was).
    // `lookupItemKey: 'Dictionary'` is confirmed from `buildPayerVersionRows`' own row shape
    // (`{ Dictionary: entry.Dictionary }`) — deliberately not the same word as the structuredKey.
    //
    // `lookupDictionary` was left as `PayerVersionMap_512` here despite the doc comment above already
    // naming the confirmed value — `PayerVersionMap_512` is `VersionMap`'s own dictionary (a payer-specific
    // mapping name/code, e.g. "AARP-DRG"/"1-20"), a different concept entirely from which master
    // dictionary a version belongs to. Searching it here handed the picker payer-mapping entries instead
    // of master dictionaries, and whichever one the user picked landed in `Dictionary` on save — not
    // `VersionMap`, which stayed blank. Corrected to the real enum below — legacy `DictMaintPayer.resx` binds this column to
    // `VersionedDictionaries` and the Version column to `DictionaryVersions`.
    { label: 'Versioned Dictionary', labelPattern: /versioned\s*dictionar(y|ies)/i, structuredKey: 'VersionedDictionaries', lookupDictionary: 'VersionedDictionaries' as Dictionary, lookupItemKey: 'Dictionary' },
    {
      label: 'Version Items',
      labelPattern: /version\s*items?/i,
      structuredKey: 'VersionItems',
      // `Version`'s own value ("Medicare Severity 2009") is a real dictionary term — `DictionaryVersions`,
      // confirmed live (`DictLookupExecute`'s own `DictNum` for this exact column's own picker) — see
      // `VersionedDictionaries`' own doc comment for the pair these two form.
      //
      // `Dictionary` on each row is which master dictionary (e.g. "DRG") this version belongs to —
      // internal grouping data `buildPayerVersionSavePayload` needs to reconstruct `PayerVersionDataSet`'s
      // own nested shape, not something a user picks per version row (that's "Versioned Dictionary"
      // above, one level up). It still needs a real `lookupDictionary` (not just `isTerm`) even though
      // hidden, or the row control collapses the whole `{OID, Name, Code}` down to a bare `.Name` string
      // on build (`buildGridRowGroup`'s `isTerm`-without-`lookupDictionary` branch) and
      // `reconstructGridRow` has to rebuild the object from the *original row at that same array index* —
      // which desyncs the moment a row is added (`addGridRow` patches the whole object straight onto the
      // control, bypassing that string-collapse) or the array is reordered, corrupting the OID
      // `buildPayerVersionSavePayload` groups by and emptying `Versions` on save. Giving it a real
      // `lookupDictionary` here makes the control hold (and round-trip) the whole object unconditionally,
      // the same as `Version` above, with no index dependency. Same wrong-enum mixup as `VersionedDictionaries`'
      // own field just above (`PayerVersionMap_512`, VersionMap's own dictionary, not the master-dictionary
      // set) — `Dictionary` here is that same master-dictionary picker, so it takes the same corrected enum.
      // `Version`'s own column was likewise `Versions_514` (version *releases* generically, confirmed wrong —
      // see `VersionedDictionaries`' own doc comment above), not `DictionaryVersions` (this exact column,
      // confirmed live).
      columnDictionaries: { Version: 'DictionaryVersions' as Dictionary, Dictionary: 'VersionedDictionaries' as Dictionary },
      columnLabels: { EndDate: 'End Date' },
      excludeKeys: ['Dictionary'],
      expandable: true,
      // Same fix as Base Rate above: collapsed header shows only the identifying column (Version);
      // Start/End Date still get a control in the expanded row via `emptyRowKeys` below.
      summaryKeys: ['Version', 'StartDate'],
      summaryHeaders: ['Version', 'Start Date'],
      emptyRowKeys: ['Version', 'StartDate', 'EndDate', 'Dictionary'],
      // Legacy `DatesOK` (DictMaintPayer.vb) — see `payerVersionItemsGridValidator`.
      gridValidators: () => [payerVersionItemsGridValidator]
    },
  ],
  // Confirmed from a real `maintPrivacyProfileGet` response: dictMaintGet supplies nothing at all for
  // this dictionary (the user's own words), so every grid here is genuinely absent, not merely
  // `Grid`-typed-and-unsupported — all seven need `label` to be synthesized. `IDTypesForLookup`,
  // `ProviderTypesToBlock` and `UsersWithThisProfile` are confirmed keys; the Seeker tab's own three grids
  // (`ProviderStaffTypesToBlock`/`PrimarySvcDeptsToBlock`/`SpecialtiesToBlock`) and `IDTypesToBlock` were
  // empty on the one response seen (a serializer typically omits a null/empty collection rather than
  // sending `[]`), so their names are a best-effort guess by symmetry with the confirmed ones — pending
  // verification against a profile that actually has rows in one of them.
  // `lookupDictionary` renders these as a real search-and-actions lookup multi-select, matching Agency's
  // Region/Services, instead of the plain-text grid cells every other structured grid here uses (right
  // for a genuine multi-column row, wrong for a single lookup column with nothing to disambiguate).
  // `IDType_500`/`ProviderType_516` are confirmed dictionary ids (`cm-core/classes/dictionaries.ts`); no
  // plain "system users" dictionary exists there at all — `Employees_7` (this app's own Employee Lookup
  // modal already searches it) is a lower-confidence guess, not a name match like the others, on the
  // theory that a profile is assigned to an employee's own login. The Seeker tab's own three
  // (`CredStaffType_281`/`CredService_244`/`CredSpecialty_245`) are confirmed a different way: legacy's
  // own test data names its source dictionary directly in the row's own value text ("...Staff Type
  // 281_Cred-...", "...Specialty 245_Cred-sp...") for two of them; `CredService_244`'s own OID sits right
  // between those two, same "Cred" prefix, and is a strong inference from that rather than a name match —
  // and corrects an earlier guess of `Specialties_4` for "Specialties", which was the *patient*-side
  // specialty dictionary, not this credentialing/Seeker-side one.
  PrivacyProfile_558: [
    // `lookupItemKey` mirrors each spec's own `structuredKey` for the two confirmed from a real
    // response (`IDTypesForLookup`, `ProviderTypesToBlock`) — same-name wrapper, unlike Payer's or
    // CredIndividualPriv's. The Seeker tab's three were empty in the one response seen, so their own
    // wrapper key is a guess by that same symmetry, not confirmed.
    { label: 'ID Types for Patient Lookup', labelPattern: /id\s*types?\s*for\s*patient\s*lookup/i, structuredKey: 'IDTypesForLookup', lookupDictionary: 'IDType_500' as Dictionary, lookupItemKey: 'IDTypesForLookup' },
    { label: 'ID Types to Block', labelPattern: /id\s*types?\s*to\s*block/i, structuredKey: 'IDTypesToBlock', lookupDictionary: 'IDType_500' as Dictionary, lookupItemKey: 'IDTypesToBlock' },
    { label: 'Provider Types to Block', labelPattern: /provider\s*types?\s*to\s*block/i, structuredKey: 'ProviderTypesToBlock', lookupDictionary: 'ProviderType_516' as Dictionary, lookupItemKey: 'ProviderTypesToBlock' },
    // `UserDefn_2006`, not `Employees_7` — confirmed live: picking through `Employees_7` returned a
    // different row shape (string `OID`, extra `Dept`/`Hosp` fields) than every pre-existing entry
    // (numeric `OID`, no `Dept`/`Hosp`), which is the System Users dictionary's own shape instead.
    { label: 'Users with This Profile', labelPattern: /users\s*with\s*this\s*profile/i, structuredKey: 'UsersWithThisProfile', lookupDictionary: 'UserDefn_2006' as Dictionary, lookupItemKey: 'UsersWithThisProfile' },
    { label: 'Provider Staff Types', labelPattern: /provider\s*staff\s*type/i, structuredKey: 'SkrProviderTypesToBlock', lookupDictionary: 'CredStaffType_281' as Dictionary, lookupItemKey: 'SkrProviderTypesToBlock' },
    { label: 'Primary Svc./Depts.', labelPattern: /primary\s*svc/i, structuredKey: 'SkrProvPrimSvcDeptBlock', lookupDictionary: 'CredService_244' as Dictionary, lookupItemKey: 'SkrProvPrimSvcDeptBlock' },
    { label: 'Specialties', labelPattern: /^specialties/i, structuredKey: 'SkrProviderSpecToBlock', lookupDictionary: 'CredSpecialty_245' as Dictionary, lookupItemKey: 'SkrProviderSpecToBlock' },
  ],
  // Confirmed from a real `maintAttendeesOthersGet` response: `CME` is genuinely absent from
  // dictMaintGet, same as every other field on this dictionary — `label` is needed here so
  // `buildMissingStructuredFields` synthesizes the placeholder `injectStructuredGrids` then replaces.
  // The pattern is unanchored on purpose, matching every other entry in this map — it runs against
  // `renderField.label`, which `buildRenderFields` always suffixes with a colon ("CME:"); a fully
  // anchored `/^cme$/i` never matches that, which is why this stayed stuck as unsupported.
  // `CMECategory`/`CMECourse`/`CME` columns are all real lookups with confirmed dictionary ids
  // (`cm-core/classes/dictionaries.ts`: `CMECategory_266`, `CMECourses_18`, `CME_96`).
  CredAttendeesOthers_81: [
    {
      label: 'CME',
      labelPattern: /^cme/i,
      structuredKey: 'CME',
      columnDictionaries: {
        CMECategory: 'CMECategory_266' as Dictionary,
        CMECourse: 'CMECourses_18' as Dictionary,
        CME: 'CME_96' as Dictionary,
      },
      // Collapsible rows, one summary line ("10/10/2018 — TAT - New CME Course...") per entry — this
      // history can run long, and the request was specifically for this grid, not every multi-column one.
      expandable: true,
      summaryKeys: ['CMECourseDate', 'CMECourse'],
      summaryHeaders: ['Date', 'CME Course'],
      columnLabels: { CMECategory: 'Category', CMECredits: 'Credits', CMETitle: 'Title' },
      emptyRowKeys: ['CMECourseDate', 'CMECourse', 'CMETitle', 'CMECredits', 'CMECategory', 'CME'],
    },
  ],
  // `Requirements` never appeared in the real `maintContractTypeGet` response at all (no key, not even
  // empty) — its own structuredKey is a guess by direct name correspondence, pending verification against
  // a contract type that actually has rows in it. `CredContractRequirement_760` (`cm-core/classes/
  // dictionaries.ts`) is a strong name match for this exact field on this exact dictionary, though not
  // confirmed the way the Seeker-tab ones were (no test data hint available for this one); `lookupItemKey`
  // is a guess by the same-name-wrapper symmetry every other unconfirmed one here uses.
  CredContractType_651: [
    {
      label: 'Requirements',
      labelPattern: /requirements?/i,
      structuredKey: 'ContractRequirements',
      lookupDictionary: 'CredContractRequirement_760' as Dictionary,
      lookupItemKey: 'ContractRequirement',
    },
  ],
  // Confirmed from a real `maintIndividualPrivilegeGet` response: `ExcludedOrganizations` is genuinely
  // absent from dictMaintGet (System/Major Privileges Category/CM ICD Procedure are all real native
  // fields already rendering correctly; this one alone is missing). A single term-typed column
  // (`[{ ExcludedOrganization: { OID, Name, Code } }]`), so it renders as a real lookup multi-select —
  // `CredOrganization_249` is a guess by domain match (the credentialing-organization dictionary this
  // whole area already uses elsewhere), not a confirmed name-exact match like `CMECategory_266` was.
  CredIndividualPriv_126: [
    {
      label: 'Excluded Organizations',
      labelPattern: /excluded\s*organizations?/i,
      structuredKey: 'ExcludedOrganizations',
      lookupDictionary: 'CredOrganization_249' as Dictionary,
      // Confirmed from the real response: singular, not the plural structuredKey.
      lookupItemKey: 'ExcludedOrganization',
    },
  ],
  // `Categories`/`IndividualPrivileges` below is still a best-effort placeholder pending a real nested-row
  // mechanism (see the comment on that entry) — but `Taxonomy` is now confirmed live: the real array is
  // `TaxonomyCodes`, each row wrapping the term under `TaxonomyCode`, not `Taxonomy`/`Taxonomy` as first
  // guessed with no data behind it.
  CredSpecialty_245: [
    {
      label: 'Taxonomy',
      labelPattern: /taxonom(y|ies)/i,
      structuredKey: 'TaxonomyCodes',
      lookupDictionary: 'CredTaxonomyCode_2115' as Dictionary,
      lookupItemKey: 'TaxonomyCode',
    },
    // `SPECIALTY_PRIVILEGE_ROWS_KEY` rather than a top-level `IndividualPrivileges`: the generated model
    // (`projects/cm-midas-api/model/credSpecialty.ts`) has no such top-level array at all. The real shape
    // is nested — `Categories: [{ Category: DictTerm, IndividualPrivileges: [{ IndividualPrivilege,
    // SpecialtyType, MinNumOfProcedures }] }]` — so both the flat rows read here and the flat rows written
    // back on save are synthetic (`mergeSpecialtyPrivilegeRows` / `buildSpecialtyCategories`), the same
    // master/detail flattening Payer's own Dictionary Versions tab already uses. Writing to a top-level
    // `IndividualPrivileges` with columns `CoreOrExemption`/`NumberOfProcedures` — none of which the model
    // has — is why nothing on this tab persisted.
    {
      label: 'Qualified Privilege',
      labelPattern: /qualified\s*privilege(s)?/i,
      structuredKey: SPECIALTY_PRIVILEGE_ROWS_KEY,
      columnDictionaries: {
        IndividualPrivilege: 'CredIndividualPriv_126' as Dictionary,
        // `Category` was hidden — legacy's own "Major Privilege Category" multi-select
        // (`MAJOR_PRIVILEGE_CATEGORIES_KEY`) was assumed to be the only place a category is picked, on
        // the theory that one specialty has one category. Confirmed live wrong with more than one
        // category picked: `buildSpecialtyCategories` groups rows by this column's own OID, so with no
        // picker here every row a brand-new term's privileges belong to was ambiguous between them and
        // got dropped (`finalizeStructuredPayload`'s own single-pick fallback only resolves the
        // one-category case). `CredMajorPrivilege_127` is confirmed by the row data's own label text
        // ("... 127_Cred-major Privilege Qcs").
        Category: 'CredMajorPrivilege_127' as Dictionary,
      },
      // `SpecialtyType` is legacy's own Core/Exemption flag. `MinNumOfProcedures` is a free-text string on
      // the model, so it stays a text cell rather than an invented fixed 1-10 option list.
      dropdownColumns: {
        SpecialtyType: [
          { key: 'Core', text: 'Core' },
          { key: 'Exemption', text: 'Exemption' },
        ],
      },
      expandable: true,
      summaryKeys: [ 'IndividualPrivilege', 'SpecialtyType'],
      summaryHeaders: [ 'Individual Privilege', 'Core/Exemption'],
      emptyRowKeys: ['Category', 'IndividualPrivilege', 'SpecialtyType', 'MinNumOfProcedures'],
    },
  ],
};

/**
 * One structured-API property that has **no** corresponding `BaseField` at all in `dictMaintGet`'s own
 * response — not merely `Grid`-typed and unsupported (see `DICT_GRID_FIELD_MAP` above this), genuinely
 * absent. Facility's whole Address tab is like this: dictMaintGet returns nothing for it, while the
 * structured GET carries every one of these fields as a plain scalar or lookup, not a repeating row.
 */
interface MissingFieldSpec {
  label: string;
  structuredKey: string;
  kind: 'text' | 'numeric' | 'checkbox' | 'dropdown' | 'lookup' | 'date';
  /** The structured value is a lookup reference (`{OID, Name, Code}`) — only `.Name` is shown/edited. */
  isTerm?: boolean;
  /** Dropdown options: `{ key: string; text: string }[]` for `kind: 'dropdown'`. */
  options?: Array<{ key: string; text: string }>;
  /** Dictionary ID for `kind: 'lookup'` fields — e.g., `'CredContractRequirement_760' as Dictionary`. */
  dictionaryId?: Dictionary;
}

const MISSING_FIELD_TAG = '__missing__';

const DICT_MISSING_FIELD_MAP: Partial<Record<Dictionary, MissingFieldSpec[]>> = {
  Agency_513: [],
  // Confirmed from a real `maintPayerGet` response: `Comments` is genuinely absent from dictMaintGet's
  // own Fields array, and the address block's real keys are `Insadr1`/`Insadr2`/`Insadr3`/`Inscty`/
  // `Insst`/`Inszip`/`Insphon`/`Insfax`/`PayerUrl` — not `Address`/`City`/`State`/`Zip`/`Phone`/`Fax`/`URL`,
  // which is why the section-pattern-matched labels of those names never had anywhere to write to.
  //
  // `Zip` here (not `Zip Code`) has to match the real field's own label exactly, or two things go wrong
  // at once: `buildMissingStructuredFields`'s existing-label check never sees the real field as already
  // present, so it synthesizes a *second*, duplicate zip field alongside it; and
  // `DICT_EXISTING_FIELD_STRUCTURED_MAP.Payer_31`'s own `Zip` entry, which is what actually wires the
  // real field to `Inszip`, never matches either — so the real field stays unbound and writes nowhere,
  // while only the synthesized duplicate round-trips (confirmed live: both showed on the panel at once).
  Payer_31: [
    { label: 'Comments', structuredKey: 'Comments', kind: 'text' },
    { label: 'Address', structuredKey: 'Insadr1', kind: 'text' },
    { label: 'Address Line 2', structuredKey: 'Insadr2', kind: 'text' },
    { label: 'Address Line 3', structuredKey: 'Insadr3', kind: 'text' },
    { label: 'City', structuredKey: 'Inscty', kind: 'text' },
    { label: 'State', structuredKey: 'Insst', kind: 'lookup', isTerm: true, dictionaryId: 'StateAbbreviations_163' as Dictionary },
    { label: 'Zip', structuredKey: 'Inszip', kind: 'text' },
    { label: 'Phone', structuredKey: 'Insphon', kind: 'text' },
    { label: 'Fax', structuredKey: 'Insfax', kind: 'text' },
    { label: 'URL', structuredKey: 'PayerUrl', kind: 'text' },
  ],
  Facility_501: [
    { label: 'Address Line 1', structuredKey: 'Address1', kind: 'text' },
    { label: 'Address Line 2', structuredKey: 'Address2', kind: 'text' },
    { label: 'City', structuredKey: 'City', kind: 'text' },
    { label: 'State', structuredKey: 'State', kind: 'lookup', isTerm: true, dictionaryId: 'StateAbbreviations_163' as Dictionary },
    { label: 'Zip Code', structuredKey: 'ZIP', kind: 'text' },
    { label: 'Phone', structuredKey: 'Phone', kind: 'text' },
    { label: 'Fax', structuredKey: 'FacilityFax', kind: 'text' },
    { label: 'E-mail', structuredKey: 'FacilityEmail', kind: 'text' },
    { label: 'Alias', structuredKey: 'FacilityAlias', kind: 'text' },
    { label: 'Website/URL', structuredKey: 'Website', kind: 'text' },
    { label: 'Standard UTC Offset Hours', structuredKey: 'StandardUtcOffsetHours', kind: 'lookup', isTerm: true, dictionaryId: 'StandardUtcOffsetHours_2200' as Dictionary },
    { label: 'Daylight Savings Time Observed', structuredKey: 'DaylightTime', kind: 'checkbox' },
    // Confirmed live (`"MidasLive": false` on a real `dictMaintFacilityGet` response) — genuinely
    // absent from `dictMaintGet` like every other field in this list, so it needs synthesizing the same
    // way; `SPECIAL_DICT_SECTION_PATTERNS.Facility_501`'s own `/midas\s*live/i` pattern was already
    // waiting for a field with this label, but nothing ever added one.
    { label: 'Midas Live', structuredKey: 'MidasLive', kind: 'checkbox' },
    // Start Date/End Date removed from General per explicit request ("not required") — they were
    // synthesized here with no confirmed real use on this dictionary's own General section.
  ],
  // Confirmed live from a real `maintProviderGet`/`dictMaintGet` pair: this term's own generic Fields
  // array has exactly 10 dynamic fields (Code, Name, Specialty, Other No., Primary Service, Group, Payer,
  // Facility (Primary), Payer ID, Soc Sec No.) — `Pager No.`/`National Provider ID` are genuinely among
  // neither, so `PagerNumber`/`Npi` really are missing and belong here. `SSN` does not: legacy's real
  // field is labelled "Soc Sec No.", not "SSN" — see `DICT_EXISTING_FIELD_STRUCTURED_MAP.Providers_1`
  // instead, or this synthesizes a second, always-blank "SSN" field alongside the real one (the same
  // duplicate-field bug Agency's Region/Service Type had, just from a label mismatch instead of a
  // key mismatch). `Provider Email` belongs in the Address object, not here — see the note on the list
  // itself.
  Providers_1: [
    // Confirmed live from a real `maintProviderGet` XML response: `<ProfessionalSuffix>risuffix</ProfessionalSuffix>`
    // is a plain string, not a term — an earlier guess that it was a `CredProfessionalSuffix_78` lookup
    // was wrong (there is no `{OID, Name, Code}` nesting here) and read the field's own value through
    // a lookup control that could never bind a bare string, which is why it showed blank.
    { label: 'Professional Suffix', structuredKey: 'ProfessionalSuffix', kind: 'text' },
    // Confirmed live from the same response: there IS a genuine top-level `<ProviderEmail>rk@gmail.com</ProviderEmail>`,
    // distinct from the per-row one inside `<Providers_Addresses>` (`DICT_GRID_FIELD_MAP.Providers_1`'s
    // own "Office Addresses" mapping) — an earlier assumption that no top-level key existed was wrong,
    // and kept this off the panel entirely.
    { label: 'Provider Email', structuredKey: 'ProviderEmail', kind: 'text' },
    { label: 'Pager No.', structuredKey: 'PagerNumber', kind: 'text' },
    { label: 'National Provider ID', structuredKey: 'Npi', kind: 'text' },
  ],
  // Confirmed from a real `maintPrivacyProfileGet` response: dictMaintGet supplies nothing at all for
  // this dictionary. Only the two non-boolean numeric pairs are listed here — the "Block the following:"
  // tree itself is `SystemSecurity` (see `DICT_CHECKLIST_FIELD_MAP`), not a fixed set of scalar fields.
  PrivacyProfile_558: [
    // 'numeric' (not 'text'): legacy's own bounds are 2-99 for Last Name, 0-99 for First Name — enforced
    // by label pattern in `dynamicValidators`, since both share this same synthesized `kind`.
    { label: 'Minimum Characters Required for Last Name Lookup', structuredKey: 'MinCharsForLastnameLookup', kind: 'numeric' },
    { label: 'Minimum Characters Required for First Name Lookup', structuredKey: 'MinCharsForFirstnameLookup', kind: 'numeric' },
    // The Seeker-qualified pair (`SkrMinCharsFor{Fstnm,Lstnm}Lookup`) removed per explicit request —
    // only the General pair above should show at all, not a second, Seeker-specific pair alongside it.
  ],
  // Confirmed from a real `maintHCMRuleGet` response: dictMaintGet supplies nothing at all for this
  // dictionary beyond Code/Name. `AssignVar1`/`AssignVar2`/`AssignVar3`/`AssignVar4` are lookup terms
  // (`{OID, Name, Code}`), all four of dictionary type. The correct dictionary is `HCMStaffAssignMethodAssignment`
  // (not in the generated enum, but passed directly to the API as DictNum).
  HCMAssignMethodRules_172: [
    { label: 'Field 1', structuredKey: 'AssignVar1', kind: 'lookup', isTerm: true, dictionaryId: 'HCMStaffAssignMethodAssignment' as Dictionary },
    { label: 'Field 2', structuredKey: 'AssignVar2', kind: 'lookup', isTerm: true, dictionaryId: 'HCMStaffAssignMethodAssignment' as Dictionary },
    { label: 'Field 3', structuredKey: 'AssignVar3', kind: 'lookup', isTerm: true, dictionaryId: 'HCMStaffAssignMethodAssignment' as Dictionary },
    { label: 'Field 4', structuredKey: 'AssignVar4', kind: 'lookup', isTerm: true, dictionaryId: 'HCMStaffAssignMethodAssignment' as Dictionary },
  ],
  // Confirmed from a real `maintAttendeesOthersGet` response: dictMaintGet supplies nothing at all for
  // this dictionary beyond Code/Name. `State` is a plain string here (`"AZ"`), not a lookup term the way
  // Facility's own State field is — confirmed from the response, not assumed by analogy.
  CredAttendeesOthers_81: [
    { label: 'Address Line 1', structuredKey: 'Addr1', kind: 'text' },
    { label: 'Address Line 2', structuredKey: 'Addr2', kind: 'text' },
    { label: 'City', structuredKey: 'City', kind: 'text' },
    { label: 'State', structuredKey: 'State', kind: 'text' },
    { label: 'Zip Code', structuredKey: 'ZIP', kind: 'text' },
    { label: 'Phone', structuredKey: 'Phone', kind: 'text' },
    { label: 'Cell Phone', structuredKey: 'Cellphone', kind: 'text' },
    { label: 'Fax', structuredKey: 'Fax', kind: 'text' },
    { label: 'E-Mail', structuredKey: 'EMail', kind: 'text' },
    {
      label: 'Send Format',
      structuredKey: 'SendFormat',
      kind: 'dropdown',
      options: [
        { key: 'Letter', text: 'Letter' },
        { key: 'Email', text: 'Email' },
        { key: 'Fax', text: 'Fax' },
      ],
    },
    { label: 'Non-Physician Attendee', structuredKey: 'NonPhysicianAttendees', kind: 'checkbox' },
  ],
  // Contract Type fields that are ONLY in the structured `maintContractTypeGet` response, not in generic
  // `dictMaintGet`. These must be synthesized for rendering, but they also need structuredKey so
  // `collectStructuredPayload` reads them into the save. Real dictMaintGet fields that also need
  // structured save are in DICT_EXISTING_FIELD_STRUCTURED_MAP instead (Address Data section).
  CredContractType_651: [
    // Present in `DICT_EXISTING_FIELD_STRUCTURED_MAP` (below) but never here — dead code with nothing
    // to tag until now, same story as Provider Email/Professional Suffix had.
    { label: 'Online Verification Other Info.', structuredKey: 'OnlineVerificationOtherInfo', kind: 'text' },
    { label: 'Credentialing Contact Title', structuredKey: 'CredentialingContactTitle', kind: 'text' },
    { label: 'Credentialing Contact Fax', structuredKey: 'CredentialingContactFax', kind: 'text' },
  {
      label: 'Send Format',
      structuredKey: 'SendFormat',
      kind: 'dropdown',
      options: [
        { key: 'Letter', text: 'Letter' },
        { key: 'Email', text: 'Email' },
        { key: 'Fax', text: 'Fax' },
      ],
    },
    { label: 'Secondary Contact', structuredKey: 'SecondaryContact', kind: 'text' },
    { label: 'Secondary Phone', structuredKey: 'SecondaryPhone', kind: 'text' },
    { label: 'Secondary Phone Ext.', structuredKey: 'SecondaryPhoneExt', kind: 'text' },
    { label: 'Secondary E-Mail', structuredKey: 'SecondaryEMail', kind: 'text' },
    { label: 'Secondary Fax', structuredKey: 'SecondaryFax', kind: 'text' },
    {
      label: 'Secondary Send Format',
      structuredKey: 'SecondarySendFormat',
      kind: 'dropdown',
      options: [
        { key: 'Letter', text: 'Letter' },
        { key: 'Email', text: 'Email' },
        { key: 'Fax', text: 'Fax' },
      ],
    },
    { label: 'Tax ID', structuredKey: 'TaxIDNo', kind: 'text' },
    { label: 'Turnaround', structuredKey: 'Turnaround',  kind: 'lookup', isTerm: true, dictionaryId: 'CredTurnaround_758' as Dictionary },
  ],
};

/**
 * One structured-API array that renders as a flat "one checkbox per item" list rather than a grid — see
 * `buildPrivacyProfileTreeRows` for where its rows actually come from (PrivacyProfile's own two branches
 * are cross-referenced from two separate APIs, not read off one array the way every other grid here is).
 */
interface ChecklistFieldSpec {
  label: string;
  labelPattern: RegExp;
  /** The synthetic per-branch array `mergePrivacyProfileTreeRows` produces (e.g.
   * `CareManagementChecklist`) — read here, never sent to the server as its own key. */
  structuredKey: string;
  /**
   * Where a save writes this checklist's currently-checked rows back to. Shared across more than one
   * checklist on the same dictionary — PrivacyProfile's Care Management and Seeker checklists both write
   * into the one combined `SystemSecurity` legacy keeps — `collectStructuredPayload` resets each distinct
   * `targetKey` once before any checklist appends to it, so the second one does not stack onto stale data
   * left over from the first.
   */
  targetKey: string;
}

const DICT_CHECKLIST_FIELD_MAP: Partial<Record<Dictionary, ChecklistFieldSpec[]>> = {
  PrivacyProfile_558: [
    {
      label: 'Care Management Block List',
      labelPattern: /care\s*management\s*block\s*list/i,
      structuredKey: 'CareManagementChecklist',
      targetKey: 'SystemSecurity',
    },
    {
      label: 'Seeker Block List',
      labelPattern: /seeker\s*block\s*list/i,
      structuredKey: 'SeekerChecklist',
      targetKey: 'SystemSecurity',
    },
  ],
};

/** One resolved row of a PrivacyProfile checklist — already reduced to exactly what the template and
 * save need, cross-referenced once by `buildPrivacyProfileTreeRows` rather than read live from either
 * source API's own shape. */
interface ChecklistRow {
  OID: number;
  Label: string;
  Group: string;
  Code: string;
  Checked: boolean;
}

/** asArray tolerates a value that may come back as a bare object rather than an array — the
 * XML-serializer quirk seen elsewhere in these APIs (`PayerVersionsGet`'s own doc history) — or the
 * XML-style `{ int: [...] }` wrapper `TreeBranchOIDs` uses in its documentation rendering. */
const asArray = <T>(value: unknown): T[] => {
  if (Array.isArray(value)) {
    return value as T[];
  }
  const wrapped = (value as { int?: unknown })?.int;
  if (Array.isArray(wrapped)) {
    return wrapped as T[];
  }
  return value ? [value as T] : [];
};

/** normalizeTreeNodes tolerates either a flat `{ TreeNodeDefinition: [...] }` — the shape the equivalent
 * `PayerVersionsGet` turned out to actually use once confirmed — or the nested `{ ReturnType: {
 * TreeNodeDefinition: { UserDefn_TreeNodeDefinition: [...] } } }` its own documentation-style XML
 * rendering describes; `PrivacyProfTreeDefsGet`'s real shape was never captured from a live call. */
const normalizeTreeNodes = (response: PrivacyProfTreeDefsResponse | null): PrivacyProfTreeNode[] => {
  const direct = (response as { TreeNodeDefinition?: unknown } | null)?.TreeNodeDefinition;
  const nested = (
    response as unknown as { ReturnType?: { TreeNodeDefinition?: { UserDefn_TreeNodeDefinition?: unknown } } }
  )?.ReturnType?.TreeNodeDefinition?.UserDefn_TreeNodeDefinition;
  return asArray<PrivacyProfTreeNode>(direct ?? nested);
};

/**
 * buildPrivacyProfileTreeRows resolves `PrivacyProfTreeDefsGet`'s tree (every possible checkbox and its
 * own hierarchy) against `maintPrivacyProfileGet`'s `SystemSecurity` (which of them are actually checked
 * for this term — presence of an OID with `SubLevelSecurity: "Y"`, confirmed by the user) into two flat
 * row sets, one per top-level branch this dictionary's own screen actually shows (`Care Management`,
 * `Seeker`) — the tree API also returns a third root, "System Manager", that never appears on this
 * dictionary's own screen, so its rows are dropped rather than guessed into a section.
 *
 * A node can legitimately appear more than once with the same `ChildOID` under a *different* parent — the
 * real API does this (e.g. "Provider ID" is listed under both "Provider Header" and "Functions") — both
 * occurrences share the same checked state (the same OID) and both render, one row per occurrence, since
 * that is what the legacy tree itself shows.
 */
export const buildPrivacyProfileTreeRows = (
  treeDefs: PrivacyProfTreeDefsResponse | null,
  systemSecurity: unknown
): { CareManagementChecklist: ChecklistRow[]; SeekerChecklist: ChecklistRow[] } => {
  const nodes = normalizeTreeNodes(treeDefs);
  if (!nodes.length) {
    return { CareManagementChecklist: [], SeekerChecklist: [] };
  }

  const nameByOid = new Map(nodes.map((n) => [n.ChildOID, n.ChildName]));
  const hasChildren = new Set(nodes.map((n) => n.ParentOID));

  const checked = new Map<number, string>();
  for (const entry of asArray<{ Security?: DictTermRef; SubLevelSecurity?: string }>(systemSecurity)) {
    if (entry?.SubLevelSecurity === 'Y' && entry.Security?.OID != null) {
      checked.set(entry.Security.OID, entry.Security.Code ?? '');
    }
  }

  const careManagement: ChecklistRow[] = [];
  const seeker: ChecklistRow[] = [];

  for (const node of nodes) {
    // A root (`ParentOID -1`) or a grouping node (something else lists it as a parent) is a heading in
    // the tree, not a checkbox itself.
    if (node.ParentOID === -1 || hasChildren.has(node.ChildOID)) {
      continue;
    }

    const branch = asArray<number>(node.TreeBranchOIDs);
    const rootOid = branch.length > 0 ? branch[branch.length - 1] : node.ParentOID;
    const rootName = nameByOid.get(rootOid);
    if (rootName !== 'Care Management' && rootName !== 'Seeker') {
      continue;
    }

    const row: ChecklistRow = {
      OID: node.ChildOID,
      Label: node.ChildName,
      Group: node.ParentName ?? '',
      Code: checked.get(node.ChildOID) ?? '',
      Checked: checked.has(node.ChildOID),
    };
    (rootName === 'Care Management' ? careManagement : seeker).push(row);
  }

  return { CareManagementChecklist: careManagement, SeekerChecklist: seeker };
};

/** PrivacyProfile's seeker data is optional, and when it is absent the legacy UI should not show any
 * seeker tabs/checklists at all — only the care-management portion remains. */
export const privacyProfileHasSeekerData = (structured: StructuredDictResponse | null): boolean => {
  if (!structured) {
    return false;
  }

  const seekerChecklist = asArray<ChecklistRow>(structured.SeekerChecklist);
  if (seekerChecklist.length) {
    return true;
  }

  const seekerFieldKeys = ['SkrProviderTypesToBlock', 'SkrProvPrimSvcDeptBlock', 'SkrProviderSpecToBlock'];
  return seekerFieldKeys.some((key) => Array.isArray((structured as Record<string, unknown>)[key]) && ((structured as Record<string, unknown>)[key] as unknown[]).length > 0);
};

/** mergePrivacyProfileTreeRows splices `getPrivacyProfTreeDefs`' two branches (cross-referenced against
 * `structured.SystemSecurity`) onto the `maintPrivacyProfileGet` response so both flow through the one
 * structured-source pipeline every other special dictionary already uses — see
 * `buildPrivacyProfileTreeRows`. A no-op wherever `treeDefs` came back null (endpoint down, or not this
 * dictionary). */
export const mergePrivacyProfileTreeRows = (
  structured: StructuredDictResponse | null,
  treeDefs: PrivacyProfTreeDefsResponse | null
): StructuredDictResponse | null => {
  if (!treeDefs) {
    return structured;
  }

  const rows = buildPrivacyProfileTreeRows(treeDefs, structured?.SystemSecurity);
  const result = {
    ...(structured ?? ({} as StructuredDictResponse)),
  } as StructuredDictResponse;

  if (rows.CareManagementChecklist.length) {
    result.CareManagementChecklist = rows.CareManagementChecklist;
  }
  if (rows.SeekerChecklist.length) {
    result.SeekerChecklist = rows.SeekerChecklist;
  }

  return result;
};

/**
 * buildBlankStructuredResponse produces an empty template of every key `DICT_MISSING_FIELD_MAP`/a missing
 * grid in `DICT_GRID_FIELD_MAP`/`DICT_CHECKLIST_FIELD_MAP` reference for a dictionary — for Add Term
 * (`oid=0`), where the structured GET's own support for a blank/nonexistent record was never confirmed
 * the way the generic `dictMaintGet`'s is (its doc comment explicitly calls out `oid=0` as "the blank
 * field set"; the structured endpoints' own doc comments make no such claim). Meant to be merged in as a
 * *fallback* — real data, wherever the structured GET did come back with something, should win — so every
 * field this session added still shows up blank and ready to fill in even when that GET fails outright
 * for `oid=0`, rather than silently vanishing the way it did before this existed.
 */
export const buildBlankStructuredResponse = (dictNum: Dictionary): StructuredDictResponse => {
  const response: StructuredDictResponse = { OID: 0, LockID: 0, Code: '', Name: '' };

  for (const spec of DICT_MISSING_FIELD_MAP[dictNum] ?? []) {
    response[spec.structuredKey] = spec.kind === 'checkbox' ? false : spec.isTerm ? { OID: 0, Name: '', Code: '' } : '';
  }
  for (const spec of DICT_GRID_FIELD_MAP[dictNum] ?? []) {
    if (spec.label) {
      response[spec.structuredKey] = [];
    }
  }
  for (const spec of DICT_CHECKLIST_FIELD_MAP[dictNum] ?? []) {
    response[spec.structuredKey] = [];
  }

  return response;
};

const extractMissingFieldValue = (spec: MissingFieldSpec, response: StructuredDictResponse): string => {
  const raw = response[spec.structuredKey];
  if (spec.kind === 'checkbox') {
    return raw ? 'Y' : 'N';
  }
  if (spec.isTerm) {
    return (raw as { Name?: string })?.Name ?? '';
  }
  return raw != null ? String(raw) : '';
};

/**
 * buildMissingStructuredFields synthesizes one plain `BaseField` per configured scalar/lookup property
 * that has no match at all among `existingFields` — carrying real `Values`, exactly like a server-sent
 * field, so `buildRenderFields` and the rest of the generic panel need no special case to render or
 * validate it — plus one placeholder `Grid`-type `BaseField` per configured grid mapping that is not
 * merely `Grid`-typed-and-unsupported but entirely absent (a `GridFieldSpec` with a `label`), so
 * `injectStructuredGrids` has something to find and replace with the real row data next.
 * `injectSpecialDictSections` classifies all of these the same as any other field, by their own `Label`;
 * only the save path treats them differently (`Tag: '__missing__'`, excluded from `saveDictionaryEntry`'s
 * payload and collected by `collectStructuredPayload` instead).
 */
export const buildMissingStructuredFields = (
  dictNum: Dictionary,
  structuredResponse: StructuredDictResponse | null,
  existingFields: BaseField[]
): BaseField[] => {
  if (!structuredResponse) {
    return [];
  }

  const existingLabels = new Set(existingFields.map((f) => normalizeLabel(f.Label)));

  const scalarFields = (DICT_MISSING_FIELD_MAP[dictNum] ?? [])
    .filter((spec) => !existingLabels.has(normalizeLabel(spec.label)))
    .map((spec) => {
      // For lookup fields, the value is a full term object {OID, Name, Code}, not just a string
      const fieldValue = spec.kind === 'lookup'
        ? (structuredResponse[spec.structuredKey] as DictTerm | null) ?? { OID: 0, Name: '', Code: '' }
        : extractMissingFieldValue(spec, structuredResponse);

      const base = {
        FieldType: (spec.kind === 'checkbox' ? 'CheckBox' : spec.kind === 'dropdown' ? 'Categorical' : spec.kind === 'lookup' ? 'SelectSingleFromLookup' : spec.kind === 'date' ? 'DateField' : spec.kind === 'numeric' ? 'Numeric' : 'TextSingle') as BaseFieldTypes,
        Label: spec.label,
        Tag: MISSING_FIELD_TAG,
        SQLColumn: spec.structuredKey,
        Values: spec.kind === 'lookup' ? [fieldValue] : [{ Name: fieldValue }],
      };
      // For dropdown fields, add SelectItems array so optionsFor() can extract and render them
      if (spec.kind === 'dropdown' && spec.options) {
        return {
          ...base,
          SelectItems: spec.options.map((opt) => ({
            InternalValue: opt.key,
            ExternalValue: opt.text,
          })),
        };
      }
      // For lookup fields, add Dictionary so the field renders as a searchable dictionary picker
      if (spec.kind === 'lookup' && spec.dictionaryId) {
        return {
          ...base,
          Dictionary: spec.dictionaryId,
        };
      }
      return base;
    });

  // No `Array.isArray(structuredResponse[spec.structuredKey])` requirement here — confirmed live that
  // Agency's own `Contacts` key isn't just empty but omitted entirely for a term with zero rows,
  // matching the same "omit rather than send []" behaviour already seen from other structured responses
  // this session. `injectStructuredGrids` already defaults a missing key to `[]`, so a genuinely-absent
  // key still produces a real, empty, addable grid instead of nothing rendering at all.
  // The existing-field check only counts a real *Grid*-type field as "already there" — Agency's own
  // "Contact" is a real, separate flat field (not Grid-typed) that also matches this label pattern, and
  // counting it here wrongly concluded the real grid already existed, skipping synthesis of the
  // "Agency Contacts" placeholder entirely even on a term where the actual grid field is missing.
  const gridFields = (DICT_GRID_FIELD_MAP[dictNum] ?? [])
    .filter(
      (spec) =>
        !!spec.label &&
        !existingFields.some((f) => f.FieldType === ('Grid' as BaseFieldTypes) && spec.labelPattern.test(f.Label ?? ''))
    )
    .map((spec) => ({
      FieldType: 'Grid' as BaseFieldTypes,
      Label: spec.label,
      Tag: MISSING_FIELD_TAG,
      SQLColumn: spec.structuredKey,
      ReadOnly: !!spec.readOnly,
    }));

  const checklistFields = (DICT_CHECKLIST_FIELD_MAP[dictNum] ?? [])
    .filter((spec) => {
      const rows = structuredResponse[spec.structuredKey];
      return Array.isArray(rows) && rows.length > 0 && !existingFields.some((f) => spec.labelPattern.test(f.Label ?? ''));
    })
    .map((spec) => ({
      FieldType: 'Grid' as BaseFieldTypes,
      Label: spec.label,
      Tag: MISSING_FIELD_TAG,
      SQLColumn: spec.structuredKey,
    }));

  return [...scalarFields, ...gridFields, ...checklistFields];
};

/**
 * One real `dictMaintGet` field (matched by its own, unmodified `BaseField.Label` — no colon, that's
 * `buildRenderFields`' own `renderField.label`) that also has to round-trip through a special-maintenance
 * dictionary's *structured* SAVE, alongside — not instead of — the generic one. Unlike
 * `DICT_MISSING_FIELD_MAP` (fields the structured GET has and `dictMaintGet` doesn't), every field listed
 * here is a real, already-rendered `BaseField`; only its `structuredKey` is missing, which is what stops
 * `collectStructuredPayload` from ever reading the live control value back into the structured payload —
 * without it, `{...basePayload}` just resends whatever the structured GET originally returned for that
 * key, silently dropping every edit.
 */
interface ExistingFieldStructuredSpec {
  /** The real `BaseField.Label`, exactly as `dictMaintGet` sends it — no trailing colon. */
  label: string;
  structuredKey: string;
  /**
   * Only for a native `'lookupmulti'` field (Agency's own "Region"/"Services", confirmed live as the same
   * `SelectMultipleFromLookup` pattern as its "Contract" field): the row's own wrapper key, e.g. `Region`
   * for `ServiceRegions: [{ Region: DictTerm }]`. Fed into `collectStructuredPayload`'s existing
   * `'lookupmulti'` branch via a synthetic one-entry `gridItemKeys`, the same way `injectStructuredGrids`
   * derives it from real row data — here there is no row data to derive it from, since the field is
   * native, not synthesized, so it has to be configured instead.
   */
  wrapperKey?: string;
  /**
   * True when the structured API's own value for this field is a real boolean, but the native
   * `dictMaintGet` field is a `'radio'`/`'tristate'` control storing a string domain (`'Y'`/`'N'`/`'U'`/
   * `''`) — Payer's own Priority Class/Precert Required/Report Missing HCM Data, confirmed live: the
   * structured GET sends `Priority`/`Precert`/`MissingHCMData` as `true`/`false`, but without this the
   * raw `'Y'`/`'N'` string went into the structured payload unconverted, and the server read anything
   * that wasn't a real boolean as `false` — every option saved as whichever was `'N'` (`YesNo`'s own
   * second position), regardless of what the user picked.
   */
  structuredBoolean?: boolean;
}

/**
 * Confirmed live from a real `maintAgencyGet`/`saveDictMaintAgency` pair (`agency.ts`'s own generated
 * model): `Adr1`/`Adr2`/`Adr3`/`Phone`/`Fax`/`LastVisitBy`/`DateLastVisit`/`TotalBeds`/`MedicareBeds`/
 * `PrivateBeds`/`IndigentBeds`/`ExternalCode` are plain scalars on the structured payload, and
 * `ServiceRegions`/`ServiceTypes`/`SupportServices` are `[{ Region: DictTerm }]`/`[{ Type: DictTerm }]`/
 * `[{ SupportServices: DictTerm }]` — but every one of these is *also* a real `dictMaintGet` field already
 * rendered by the generic panel, under "Type/Region" (see `SPECIAL_DICT_SECTION_PATTERNS.Agency_513`'s own
 * section patterns, matched against these exact labels). None of them belong in `DICT_MISSING_FIELD_MAP`
 * — that map is for fields `dictMaintGet` never sends at all — only here, so their already-rendered
 * control's value also reaches `saveDictMaintAgency`.
 */
const DICT_EXISTING_FIELD_STRUCTURED_MAP: Partial<Record<Dictionary, ExistingFieldStructuredSpec[]>> = {
  Agency_513: [
    { label: 'External Code', structuredKey: 'ExternalCode' },
    { label: 'Address Line 1', structuredKey: 'Adr1' },
    { label: 'Address Line 2', structuredKey: 'Adr2' },
    { label: 'Address Line 3', structuredKey: 'Adr3' },
    { label: 'Phone', structuredKey: 'Phone' },
    { label: 'Fax', structuredKey: 'Fax' },
    { label: 'Last Visit By', structuredKey: 'LastVisitBy' },
    { label: 'Date', structuredKey: 'DateLastVisit' },
    // Not "Accredited By" — that real native field never worked (confirmed live: showed up twice
    // alongside the working "Accreditation" grid, renamed to the same display label by
    // `DICT_LABEL_OVERRIDES`, and only the grid's own save actually persisted anything). Removed here
    // and hidden below (`DICT_HIDDEN_FIELD_LABELS`) rather than kept — this map only adds a
    // `structuredKey`, it does not explain why the field itself never saved.
    { label: 'Total Beds', structuredKey: 'TotalBeds' },
    { label: 'Medicare Beds', structuredKey: 'MedicareBeds' },
    { label: 'Private Beds', structuredKey: 'PrivateBeds' },
    { label: 'Indigent Beds', structuredKey: 'IndigentBeds' },
    // Confirmed live from a real `maintAgencyGet` response and the drawer's own three lookupmulti
    // fields under "Type/Region": "Services" (picker titled "Support Service Dictionary", real values
    // "ADL assistance"/"cane") is `SupportServices`, *not* `ServiceTypes` — that's the separate "Service
    // Type" field below it ("Acute Care"/"Assisted Living"). All three are distinct, real fields; the
    // earlier guess that "Services" meant `ServiceTypes` conflated two of them under one key.
    //
    // `label` here is matched against the server's own unmodified `BaseField.Label` (see
    // `attachMissingFieldMetadata`'s own normalized-label match) — it must stay "Services"/"Region", the
    // real wording `dictMaintGet` sends, or this stops finding the field and the structured save silently
    // drops the edit. The on-screen rename to "Service"/"Service Region" is display-only and lives in
    // `DICT_LABEL_OVERRIDES` below instead, which runs after every label-pattern-matching step that still
    // needs legacy's real wording.
    { label: 'Service Type', structuredKey: 'ServiceTypes', wrapperKey: 'Type' },
    { label: 'Region', structuredKey: 'ServiceRegions', wrapperKey: 'Region' },
    { label: 'Services', structuredKey: 'SupportServices', wrapperKey: 'SupportServices' },
  ],
  // Confirmed live from a real `maintProviderGet`/`dictMaintGet` pair: `Specialty`/`PrimaryService`/
  // `FacilityPrimary` are single lookups (`Values[0]` the whole term, `SelectSingleFromLookup` — no
  // `wrapperKey`, same as a native `'lookup'` field already saves through the generic panel unmodified).
  // `Groups`/`OtherNos` are real arrays (`SelectMultipleFromLookup`/`TextMultiple`), each row wrapped in
  // its own single key — `Group`/`OtherNos` respectively, confirmed from the row shape itself, not by
  // symmetry with the structuredKey the way Agency's did (`Group` singular, `Groups` plural structuredKey;
  // `OtherNos` happens to be both). `SSN`'s real label is "Soc Sec No.", not "SSN" — see
  // `DICT_MISSING_FIELD_MAP.Providers_1`'s own note on why that distinction matters here.
  Providers_1: [
    { label: 'Facility (Primary)', structuredKey: 'FacilityPrimary' },
    { label: 'Specialty', structuredKey: 'Specialty' },
    { label: 'Primary Service', structuredKey: 'PrimaryService' },
    { label: 'Group', structuredKey: 'Groups', wrapperKey: 'Group' },
    { label: 'Other No.', structuredKey: 'OtherNos', wrapperKey: 'OtherNos' },
    { label: 'Soc Sec No.', structuredKey: 'SSN' },
    { label: 'Provider Email', structuredKey: 'ProviderEmail' },
    { label: 'Professional Suffix', structuredKey: 'ProfessionalSuffix' },
  ],
  // Facility is a special-maintenance dictionary (`STRUCTURED_DICT_HANDLERS.Facility_501`) that saves
  // *only* through its own structured SET call (`saveDictMaintFacility`) — the generic
  // `saveDictionaryEntry` is never called for it at all (see `saveSidebarPayload`'s own comment). Every
  // one of these is a real, already-rendering `dictMaintGet` field (confirmed by
  // `SPECIAL_DICT_SECTION_PATTERNS.Facility_501`'s own section patterns), which is exactly why they
  // looked fine on screen but never actually saved: with no `structuredKey`, the edited value never
  // reached the structured body, in Add Term *or* Edit Term alike. Every key below confirmed live from a
  // real `dictMaintFacilityGet` response. The `structuredBoolean` entries are `'radio'`/`'tristate'`
  // controls (`'Y'`/`'N'` string domain) whose structured counterpart is a real boolean — same bug and
  // same fix as `Payer_31`'s own Priority Class/Precert Required/Report Missing HCM Data, just below.
  // Confirmed live for "Block Dx...ALL Functions" too: without it, the server rejected the save outright
  // ("Could not convert string to boolean: Y") rather than silently keeping the old value.
  Facility_501: [
    { label: 'Default ID Type for Lookup', structuredKey: 'DefaultLookupIDType' },
    { label: 'First Patient ID Type Displayed', structuredKey: 'FirstPatientIDDisplayed' },
    { label: 'Second Patient ID Type Displayed', structuredKey: 'SecondPatientIDDisplayed' },
    { label: 'Encounter ID Type Displayed', structuredKey: 'EncounterIDTypeToDisplay' },
    { label: 'First Provider Type Displayed', structuredKey: 'FirstProviderTypeToDisplay' },
    { label: 'Second Provider Type Displayed', structuredKey: 'SecondProviderTypeToDisplay' },
    { label: 'Block Dx in Pt./Enc. Lookup, ALL Functions', structuredKey: 'BlockDxEncLookupAllFuncts', structuredBoolean: true },
    { label: 'Facility ID on Report Headers', structuredKey: 'FacilityIDForReports' },
    // "JCAHO" is the Joint Commission on Accreditation of Healthcare Organizations' old name — legacy's
    // own field label is "The Joint Commission ID Number".
    { label: 'The Joint Commission ID Number', structuredKey: 'JCAHOIDNumber' },
    // Same "IDs" section, same bug — added proactively rather than waiting for another report, since
    // both are confirmed top-level keys on the same response and match
    // `SPECIAL_DICT_SECTION_PATTERNS.Facility_501`'s own "IDs" patterns exactly.
    { label: 'National Provider Identifier', structuredKey: 'NationalProviderIdentifier' },
    { label: 'Medicare Provider Number', structuredKey: 'MedicareProviderNumber' },
    { label: 'Facility is a Health Plan', structuredKey: 'HealthPlan', structuredBoolean: true },
    { label: 'Create Encounter from Auth. Interface', structuredKey: 'CreateEncFromAuthInterface', structuredBoolean: true },
    { label: 'Create Encounter from Auth. Entry', structuredKey: 'CreateEncFromAuthEntry', structuredBoolean: true },
    // Confirmed live: `AuthInterfaceEncounterTypes` is `[{ AuthInterfaceEncounterTypes: DictTerm }]` — a
    // native `SelectMultipleFromLookup` field, wrapped for the structured save the same way Provider's
    // own "Group"/"Other No." are (`wrapperKey`), just with the row's own wrapper key identically named
    // to the top-level array key rather than a shorter one.
    { label: 'Auth. Interface Encounter Types', structuredKey: 'AuthInterfaceEncounterTypes', wrapperKey: 'AuthInterfaceEncounterTypes' },
    // Confirmed live: the top-level key is `Functions`, not a name matching the field's own label the
    // way `AuthInterfaceEncounterTypes` above happened to — each row wraps its term as
    // `{ BlockDxInEncounterLookUp: DictTerm }`, the specific-functions-list counterpart to "...ALL
    // Functions" above.
    { label: 'Block Dx in Pt./Enc. Lookup in Functions', structuredKey: 'Functions', wrapperKey: 'BlockDxInEncounterLookUp' },
  ],
  // Payer's own "Facility (Primary)" is a real `dictMaintGet` field (matched by
  // `SPECIAL_DICT_SECTION_PATTERNS.Payer_31`'s own `/facility\s*\(primary\)/i`), same single-lookup shape
  // as Provider's — without this entry the control's value never reached `saveDictMaintPayer`'s own
  // payload, saving blank. Comments/Address fields need the same treatment — see
  // `DICT_MISSING_FIELD_MAP.Payer_31`'s own comment for their real structuredKeys.
  Payer_31: [
    { label: 'Facility (Primary)', structuredKey: 'FacilityPrimary' },
    { label: 'Comments', structuredKey: 'Comments' },
    { label: 'Address', structuredKey: 'Insadr1' },
    { label: 'Address Line 2', structuredKey: 'Insadr2' },
    { label: 'Address Line 3', structuredKey: 'Insadr3' },
    { label: 'City', structuredKey: 'Inscty' },
    { label: 'State', structuredKey: 'Insst' },
    { label: 'Zip', structuredKey: 'Inszip' },
    { label: 'Phone', structuredKey: 'Insphon' },
    { label: 'Fax', structuredKey: 'Insfax' },
    { label: 'URL', structuredKey: 'PayerUrl' },
    // Confirmed live: these three real `dictMaintGet` radio/tristate fields ('Y'/'N' string domain) each
    // have a real *boolean* structured counterpart (`Priority`/`Precert`/`MissingHCMData`) — without
    // `structuredBoolean`, the raw 'Y'/'N' string went into the structured payload unconverted and the
    // server read it as `false` regardless of which option was picked (`YesNo`'s own second position).
    { label: 'Priority Class', structuredKey: 'Priority', structuredBoolean: true },
    { label: 'Pre-Cert required?', structuredKey: 'Precert', structuredBoolean: true },
    { label: 'Report Missing HCM Data?', structuredKey: 'MissingHCMData', structuredBoolean: true },
  ],
  // CredIndividualPriv's own "System" is a real, already-rendering `dictMaintGet` field (unlike
  // `ExcludedOrganizations`, which is genuinely absent — see `DICT_GRID_FIELD_MAP` above) — but its true
  // persistence is `saveDictMaintIndividualPrivilege`, not the generic save: confirmed live, the
  // structured payload's own `System` key round-trips its original blank value even after a successful
  // generic save, because nothing wrote the edited value into *that* key before this map existed.
  // `SQLTableOrView`/`SQLColumn` are both empty strings on every field this dictionary's `dictMaintGet`
  // sends (confirmed live), so `autoStructuredKeyFor`'s own column/collapsed-label auto-bind can never
  // fire for any of them — every real field here needs an explicit entry, not just the ones that were
  // already known to be absent from the generic response. There is no field labelled "Comments" at all
  // on this dictionary — the free-text field is "Description from notes" (`WordProcessing`), which the
  // structured GET/SET calls the same `Comments` a plain "Comments" label would use elsewhere in this
  // file. "Major Privileges Category" is `Category` in the structured response (confirmed blank —
  // `{OID:0,Name:"",Code:""}` — the collapsed label "MajorPrivilegesCategory" auto-bind would have
  // guessed never matches it).
  CredIndividualPriv_126: [
    { label: 'System', structuredKey: 'System' },
    { label: 'Excluded Organizations', structuredKey: 'ExcludedOrganizations' },
    { label: 'Description from notes', structuredKey: 'Comments' },
    { label: 'Major Privileges Category', structuredKey: 'Category' },
  ],
  // HCM Rule fields are lookup terms that must round-trip through `saveDictMaintHCMRule`.
  HCMAssignMethodRules_172: [
    { label: 'Field 1', structuredKey: 'AssignVar1' },
    { label: 'Field 2', structuredKey: 'AssignVar2' },
    { label: 'Field 3', structuredKey: 'AssignVar3' },
    { label: 'Field 4', structuredKey: 'AssignVar4' },
  ],
  // Privacy Profile's grid/lookupmulti fields need structuredKey set for save.
  PrivacyProfile_558: [
    { label: 'ID Types for Patient Lookup', structuredKey: 'IDTypesForLookup' },
    { label: 'ID Types to Block', structuredKey: 'IDTypesToBlock' },
    { label: 'Provider Types to Block', structuredKey: 'ProviderTypesToBlock' },
    { label: 'Users with This Profile', structuredKey: 'UsersWithThisProfile' },
    { label: 'Provider Staff Types', structuredKey: 'SkrProviderTypesToBlock' },
    { label: 'Primary Svc./Depts.', structuredKey: 'SkrProvPrimSvcDeptBlock' },
    { label: 'Specialties', structuredKey: 'SkrProviderSpecToBlock' },
  ],
  // CredSpecialty's Taxonomy grid needs structuredKey set for save. "Individual Privilege" is deliberately
  // **not** listed: it is a synthesized grid over the flattened `Categories` rows
  // (`SPECIALTY_PRIVILEGE_ROWS_KEY`), not a real `dictMaintGet` field, and `injectStructuredGrids` already
  // tags it — listing it here as a plain scalar key wrote a top-level `IndividualPrivileges` the model has
  // no property for. "Major Privilege Category" is the dictionary's own real, native lookupmulti field
  // (`SelectMultipleFromLookup`) — bound to the synthetic `MAJOR_PRIVILEGE_CATEGORIES_KEY` wrapper array
  // (`mergeSpecialtyPrivilegeRows`) rather than a top-level `Categories` scalar, since `Categories` is a
  // nested master/detail array with no single wrapper key of its own. `finalizeStructuredPayload` merges
  // this field's picks back into the real `Categories` on the way out.
  CredSpecialty_245: [
    { label: 'Taxonomy', structuredKey: 'TaxonomyCodes' },
    { label: 'Major Privilege Category', structuredKey: MAJOR_PRIVILEGE_CATEGORIES_KEY, wrapperKey: 'Category' },
  ],
  // Address Data fields are real `dictMaintGet` fields that also need to round-trip through
  // `saveDictMaintContractType`. Contact Data and Details fields that are only in the structured
  // response are in `DICT_MISSING_FIELD_MAP` (synthesized for rendering).
  CredContractType_651: [
    { label: 'Address Line 1', structuredKey: 'AddressLine1' },
    { label: 'Address Line 2', structuredKey: 'AddressLine2' },
    { label: 'City', structuredKey: 'City' },
    { label: 'State', structuredKey: 'State' },
    { label: 'Zip Code', structuredKey: 'ZIP' },
    { label: 'Country', structuredKey: 'Country' },
    { label: 'County', structuredKey: 'County' },
    { label: 'Phone', structuredKey: 'Phone' },
    { label: 'Phone Ext.', structuredKey: 'PhoneExt' },
    { label: 'Direct Line', structuredKey: 'DirectLine' },
    { label: 'Fax', structuredKey: 'Fax' },
    { label: 'E-Mail', structuredKey: 'EMail' },
    { label: 'Online Verification URL', structuredKey: 'OnlineVerificationUrl' },
    { label: 'Online Verification Other Info.', structuredKey: 'OnlineVerificationOtherInfo' },
    { label: 'Contact', structuredKey: 'Contact' },
    { label: 'Credentialing Contact', structuredKey: 'CredentialingContact' },
    { label: 'Credentialing Contact Phone', structuredKey: 'CredentialingContactPhone' },
    { label: 'Credentialing Contact Phone Ext.', structuredKey: 'CredContactPhoneExt' },
    { label: 'Credentialing Contact E-Mail', structuredKey: 'CredentialingContactEMail' },
    { label: 'Support Contact', structuredKey: 'SupportContact' },
    // { label: 'Tax ID', structuredKey: 'TaxIDNo' },
  ],
};

/**
 * existingFieldStructuredValues re-derives one `DICT_EXISTING_FIELD_STRUCTURED_MAP` field's *initial*
 * `Values` from the structured GET instead of `dictMaintGet`'s own — the structured response is this
 * field's actual source of truth (confirmed live: a save that only round-trips the generic `BaseField`
 * does not persist here, the dictionary's own structured SAVE endpoint is the one that does), so
 * `dictMaintGet`'s own copy of it can be — and, confirmed live, is — stale the moment the structured save
 * has run once. Without this, the control keeps showing whatever `dictMaintGet` sent even after a
 * successful save: right after saving, reopening the same term.
 *
 * Shape depends on the render field's own `kind`, since `wrapperKey`-bearing rows come back differently
 * for a lookup row (`{ [wrapperKey]: DictTerm }`, e.g. Provider's `Groups: [{ Group: DictTerm }]`) than a
 * plain-text one (`{ [wrapperKey]: string }`, e.g. Provider's `OtherNos: [{ OtherNos: string }]`) —
 * `multiRows` reads a `'lookupmulti'` field's `Values` as `DictTerm[]` but a `'textmulti'` field's as
 * `{ Name: string }[]`, the same convention every scalar field's `Values[0].Name` already uses.
 */
const existingFieldStructuredValues = (
  spec: ExistingFieldStructuredSpec,
  kind: DictMaintRenderKind,
  structuredResponse: StructuredDictResponse | null
): { Name: string }[] | DictTerm[] | undefined => {
  if (!structuredResponse) {
    return undefined;
  }
  const raw = structuredResponse[spec.structuredKey];

  if (spec.wrapperKey) {
    const rows = (raw as Record<string, unknown>[]) ?? [];
    if (kind === 'lookupmulti') {
      return rows.map((row) => row?.[spec.wrapperKey as string]).filter((term): term is DictTerm => !!term);
    }
    // 'textmulti': each row's wrapped value is a plain string, not a term.
    return rows
      .map((row) => row?.[spec.wrapperKey as string])
      .filter((value): value is string => value != null)
      .map((value) => ({ Name: String(value) }));
  }

  if (kind === 'lookup') {
    // A single lookup field's whole Values[0] is the term itself, not a { Name } wrapper.
    return [(raw as DictTerm | null) ?? { OID: 0, Name: '', Code: '' }];
  }

  if (spec.structuredBoolean) {
    // A real boolean read as a `'radio'`/`'tristate'` control's own string domain — `String(raw)` would
    // otherwise produce `"true"`/`"false"`, which matches none of that control's own `'Y'`/`'N'` options,
    // leaving nothing selected on load.
    return [{ Name: raw ? 'Y' : 'N' }];
  }

  return [{ Name: raw != null ? String(raw) : '' }];
};

/**
 * isTermLike recognises a lookup reference — every one of these APIs points at a dictionary term the same
 * way (`DictTerm { OID, Name, Code }`), so a plain object carrying either field is treated as one rather
 * than as raw sub-fields — the object itself is never a value worth typing into by hand.
 */
const isTermLike = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && ('Name' in value || 'OID' in value);

/** Render kinds `autoStructuredKeyFor` will bind. Everything left out has no value of its own to save — a
 * heading, a spacer, an unsupported type — or is a `'grid'`/`'checklist'`, which only ever gets its key from
 * its own configured spec. The two repeating kinds go through `autoMultiStructuredKeyFor`. */
const AUTO_STRUCTURED_KIND: DictMaintRenderKind[] = [
  'text',
  'numeric',
  'date',
  'time',
  'staticlist',
  'checkbox',
  'comment',
  'lookup',
  'lookupmulti',
  'textmulti',
];

/** Keys the structured payload owns itself — never bound to a dynamic field, however its column is named. */
const RESERVED_STRUCTURED_KEYS = new Set(['OID', 'LockID', 'LockMessage', 'Code', 'Name']);

/** A SQL column name that can be used as a JSON property name as-is. Anything else — a computed column, a
 * FileMan-style reference, a joined expression — is not a property name and is never bound. */
const PLAIN_COLUMN_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/**
 * autoMultiStructuredKeyFor is `autoStructuredKeyFor` for a repeating field (`'lookupmulti'`/`'textmulti'`) —
 * CredIndividualPriv's own System, Provider's Payers, and the other repeating native fields whose values
 * were reaching no structured key at all.
 *
 * These need one thing a scalar does not: the key each row wraps its single value in
 * (`{ ServiceType: {...} }`), which `collectStructuredPayload` re-wraps with on the way out. It is read off
 * the response's own first row rather than guessed, which is why — unlike the scalar case — a key the
 * response does not carry, or carries as an empty array, is left unbound: there is nothing to read it from.
 */
const autoMultiStructuredKeyFor = (
  renderField: DictMaintRenderField,
  structuredResponse: StructuredDictResponse,
  match: string | undefined
): { key: string; isTerm: boolean; wrapperKey: string } | undefined => {
  const rows = match ? structuredResponse[match] : undefined;
  if (!match || !Array.isArray(rows) || !rows.length) {
    return undefined;
  }

  const firstRow = rows[0] as Record<string, unknown>;
  if (!firstRow || typeof firstRow !== 'object' || Array.isArray(firstRow)) {
    return undefined;
  }
  const rowKeys = Object.keys(firstRow);
  if (rowKeys.length !== 1) {
    return undefined;
  }

  const isTerm = isTermLike(firstRow[rowKeys[0]]);
  return isTerm === (renderField.kind === 'lookupmulti')
    ? { key: match, isTerm, wrapperKey: rowKeys[0] }
    : undefined;
};

/**
 * autoStructuredKeyFor binds one native `dictMaintGet` field to the structured payload property that holds
 * the same value, by name: these APIs name their own properties after the same SQL columns `dictMaintGet`
 * reports for them (confirmed on Agency, whose `Adr1`/`Adr2`/`TotalBeds`/`DateLastVisit`/`ExternalCode` are
 * both), so `BaseField.SQLColumn` *is* the property name.
 *
 * This is what makes a special-maintenance dictionary savable at all now that its structured SET is the
 * only call made for it (`saveSidebarPayload`): a field that reaches no structured key writes nowhere.
 *
 * The field's own label, with everything that is not a letter or digit removed ("Professional Suffix" ->
 * `ProfessionalSuffix`), is tried as a second name — but only ever against a key the response *already*
 * carries, since a collapsed label is a guess where a column name is not.
 *
 * A key the GET response does not carry is still bound, on the column name — a property whose value is null
 * is omitted from the response entirely, so requiring it to be present meant a field that was *empty when
 * the term loaded* could never be filled in, which is most of the reported "not saved" fields. Every one of
 * these APIs ignores a property it does not know, so the cost of a column name that turns out not to be one
 * is a spare key in the body, not a rejected save.
 */
const autoStructuredKeyFor = (
  renderField: DictMaintRenderField,
  structuredResponse: StructuredDictResponse | null,
  claimedKeys: Set<string>
): { key: string; isTerm: boolean } | undefined => {
  const column = renderField.field?.SQLColumn ?? '';
  const collapsedLabel = (renderField.field?.Label ?? '').replace(/[^A-Za-z0-9]+/g, '');
  const candidates = [column, collapsedLabel].filter((name) => !!name && !RESERVED_STRUCTURED_KEYS.has(name));
  if (
    !structuredResponse ||
    !candidates.length ||
    !renderField.hasControl ||
    renderField.field?.Tag === MISSING_FIELD_TAG ||
    !AUTO_STRUCTURED_KIND.includes(renderField.kind)
  ) {
    return undefined;
  }

  const lowered = candidates.map((name) => name.toLowerCase());
  const match = Object.keys(structuredResponse).find((name) => lowered.includes(name.toLowerCase()));
  const bindable = PLAIN_COLUMN_NAME.test(column) && !RESERVED_STRUCTURED_KEYS.has(column) ? column : undefined;
  const key = match ?? bindable;
  if (!key) {
    return undefined;
  }
  // Never a key another field already owns: two dynamic fields writing one property means whichever runs
  // last silently wins, and a configured mapping (`DICT_MISSING_FIELD_MAP`, a grid, a checklist) is always
  // the more reliable of the two.
  if (claimedKeys.has(key) || RESERVED_STRUCTURED_KEYS.has(key)) {
    return undefined;
  }

  if (isMultiKind(renderField.kind)) {
    return autoMultiStructuredKeyFor(renderField, structuredResponse, match);
  }

  if (match === undefined) {
    return { key, isTerm: renderField.kind === 'lookup' };
  }

  // The value shapes have to agree, or the save writes the wrong one: a `'lookup'` control holds a whole
  // term, so it can only be bound to a property that already holds one, and every other kind here holds a
  // scalar, so it can only be bound to a property that does not. An array property belongs to a grid or a
  // repeating field, never to one of these scalar kinds.
  if (Array.isArray(structuredResponse[key])) {
    return undefined;
  }
  const isTerm = isTermLike(structuredResponse[key]);
  return isTerm === (renderField.kind === 'lookup') ? { key, isTerm } : undefined;
};


/**
 * attachMissingFieldMetadata runs after `buildRenderFields`, once each synthetic field from
 * `buildMissingStructuredFields` has a real render kind — it tags the matching render field with the
 * `structuredKey`/`isTermField` `collectStructuredPayload` needs at save time, the same way
 * `injectStructuredGrids` tags a `'grid'` field.
 *
 * `structuredKey` is read straight off `field.SQLColumn` — stashed there at synthesis time by
 * `buildMissingStructuredFields` for every kind it produces — rather than re-derived from the label.
 *
 * Also tags real `dictMaintGet` fields configured in `DICT_EXISTING_FIELD_STRUCTURED_MAP` — a disjoint
 * set from the synthetic ones above, so neither branch needs to guard against the other's fields — and
 * overwrites their initial `Values` from the structured response (see `existingFieldStructuredValues`).
 */
export const attachMissingFieldMetadata = (
  dictNum: Dictionary,
  renderFields: DictMaintRenderField[],
  structuredResponse: StructuredDictResponse | null = null
): DictMaintRenderField[] => {
  const specs = DICT_MISSING_FIELD_MAP[dictNum];
  const existingFieldSpecs = DICT_EXISTING_FIELD_STRUCTURED_MAP[dictNum];

  // Every structured key already spoken for before the auto-binding below gets a turn: the grids and
  // checklists injected earlier in the pipeline, and both configured maps.
  const claimedKeys = new Set<string>([
    ...renderFields.map((rf) => rf.structuredKey).filter((key): key is string => !!key),
    ...(specs ?? []).map((spec) => spec.structuredKey),
    ...(existingFieldSpecs ?? []).map((spec) => spec.structuredKey),
  ]);

  return renderFields.map((renderField) => {
    if (renderField.structuredKey) {
      return renderField;
    }

    // Synthetic missing fields — tagged by their own stashed SQLColumn.
    if (renderField.field?.Tag === MISSING_FIELD_TAG) {
      const structuredKey = renderField.field?.SQLColumn;
      if (!structuredKey) {
        return renderField;
      }
      const spec = specs?.find((s) => s.structuredKey === structuredKey);
      return { ...renderField, structuredKey, isTermField: !!spec?.isTerm };
    }

    // Real dictMaintGet fields that also need to round-trip through the structured save. Matched by
    // normalized label (case/punctuation-insensitive), same as `buildMissingStructuredFields`'s own
    // existing-field check — an exact-string match silently misses a field over a casing/spacing
    // difference the generic panel doesn't otherwise care about.
    const existingSpec = existingFieldSpecs?.find((s) => normalizeLabel(s.label) === normalizeLabel(renderField.field?.Label));
    if (existingSpec) {
      const structuredValues = existingFieldStructuredValues(existingSpec, renderField.kind, structuredResponse);
      // `gridItemKeys` needed for lookupmulti/textmulti only — a scalar lookup/text field has no wrapper.
      // For lookupmulti, `isTerm: true` so the wrapper's value is read as a DictTerm; for textmulti, plain
      // `isTerm: false` so it's treated as free text. Both are needed for `collectStructuredPayload`'s
      // re-wrapping logic (line 1973 / 1987) to work correctly.
      const gridItemKeys = existingSpec.wrapperKey
        ? [{ key: existingSpec.wrapperKey, isTerm: renderField.kind === 'lookupmulti' }]
        : renderField.gridItemKeys;
      return {
        ...renderField,
        structuredKey: existingSpec.structuredKey,
        structuredBoolean: existingSpec.structuredBoolean,
        gridItemKeys,
        field: structuredValues ? { ...renderField.field, Values: structuredValues } : renderField.field,
      };
    }

    // Everything this dictionary's config never mapped, bound by SQL column name — the structured SET is the
    // only save call these dictionaries make, so a field that gets no key here writes nowhere at all
    // (Payer's own Comments/Address/City/State/ZIP/Phone/Fax, CredIndividualPriv's System, and most of the
    // other reported "value is not set after save" fields are exactly this case). See `autoStructuredKeyFor`.
    const auto = autoStructuredKeyFor(renderField, structuredResponse, claimedKeys);
    if (auto) {
      claimedKeys.add(auto.key);
      const wrapperKey = (auto as { wrapperKey?: string }).wrapperKey;
      return {
        ...renderField,
        structuredKey: auto.key,
        // A repeating field's value is carried by its row wrapper, not by `isTermField` — the same split
        // `DICT_EXISTING_FIELD_STRUCTURED_MAP`'s own `wrapperKey` branch above makes.
        isTermField: wrapperKey ? false : auto.isTerm,
        gridItemKeys: wrapperKey ? [{ key: wrapperKey, isTerm: auto.isTerm }] : renderField.gridItemKeys,
      };
    }

    return renderField;
  });
};

/**
 * Per-dictionary labels the legacy screen never shows at all, even though the generic `dictMaintGet`
 * response carries a real `BaseField` for them — HCM's own "Number of assignment variables"/"Assignment
 * 1-3" duplicate what its structured `AssignVar1`/`AssignVar2` already surface as "Field 1"/"Field 2"
 * (`DICT_MISSING_FIELD_MAP`). `hideConfiguredFields` uses these to mark the render field `hidden` rather
 * than drop it — see that field's own doc comment for why.
 */
const DICT_HIDDEN_FIELD_LABELS: Partial<Record<Dictionary, RegExp[]>> = {
  HCMAssignMethodRules_172: [/number\s*of\s*assignment\s*variables/i, /^assignment\s*\d+$/i],
  // "Contact"/"Contact Type"/"Contact Phone"/"Contact Fax" are real, separate flat fields dictMaintGet
  // also carries — a degraded, single-value duplicate of the same data the "Agency Contacts" grid (its
  // own `Grid`-type field, converted by `injectStructuredGrids`) already shows in full, confirmed live.
  // "Contract"/"Contract ID" are the same story for legacy's own real "Contract" lookupmulti field
  // (confirmed live — same pattern as Services/Region) and a real flat "Contract ID" field, both
  // duplicating the same data the "Contract List" grid now shows in full. Hiding by these exact labels
  // is now safe: the grid's own label was changed to "Contract List" specifically so it can never collide
  // with them (see `DICT_GRID_FIELD_MAP.Agency_513`'s own comment) — the first attempt at this hid the
  // grid too, because both it and the real field were then labeled plain "Contract".
  // "Accredited By" is a real native `dictMaintGet` field that confirmed live never actually saved,
  // duplicating the working "Accreditation" grid (renamed to the same display label — see
  // `DICT_LABEL_OVERRIDES.Agency_513`). Matched here against the raw label ("Accredited By"), before
  // that rename runs, so it can never catch the grid's own raw label ("Accreditation") instead.
  Agency_513: [
    /^contact$/i,
    /^contact\s*type$/i,
    /^contact\s*phone$/i,
    /^contact\s*fax$/i,
    /^contract$/i,
    /^contract\s*id$/i,
    /^accredited\s*by$/i,
  ],
  // "Payer"/"Payer ID" are the same story on Providers' own Payers tab — real, separate flat fields
  // dictMaintGet also carries, duplicating the same two columns the "Payers" grid (DICT_GRID_FIELD_MAP)
  // now shows in full. No label-collision risk here the way Agency's "Contract" had: the grid's own
  // label is plural ("Payers"), distinct from both of these singular field labels.
  Providers_1: [/^payer$/i, /^payer\s*id$/i],
  // "Qualified Privilege" flat field from dictMaintGet duplicates the grid data from the accordion
  CredSpecialty_245: [/^qualified\s*privilege(s)?$/i],
  // Payer's own "Restrict to Facilities" is a real, separate native `dictMaintGet` field (confirmed
  // live: it rendered a second time, with its own save not reaching `FacilityRestrictions` at all) —
  // same duplicate-field story as Agency's "Contact"/Providers' "Payer" above. The synthetic grid
  // (`DICT_GRID_FIELD_MAP.Payer_31`) already has `structuredKey` set by the time this runs, so only the
  // real, unmapped duplicate — the one this hides — matches.
  // Two more real, blank-labeled `dictMaintGet` fields — a degraded duplicate of Address Line 2/3
  // (`Insadr2`/`Insadr3`, already rendered with real labels via `DICT_MISSING_FIELD_MAP`). An empty
  // `Label` never matches any section pattern, so `injectSpecialDictSections` fell back to General —
  // matched here by the blank label itself, since there is no text to match otherwise.
  Payer_31: [/^restrict\s*to\s*facilit/i, /^$/],
  // Legacy's own real "Tax ID No." flat field duplicates `DICT_MISSING_FIELD_MAP.CredContractType_651`'s
  // own synthesized "Tax ID" (`TaxIDNo`) — same duplicate-field story as above. The synthetic one already
  // has `structuredKey` set, so only the real, unmapped duplicate matches here.
  CredContractType_651: [/^tax\s*id\s*no\.?$/i],
};

/**
 * hideConfiguredFields marks every render field matching `DICT_HIDDEN_FIELD_LABELS` as `hidden` — kept
 * in the array (so it still gets a control and still saves), just skipped by the template.
 *
 * Never a field that already has `structuredKey` set (`injectStructuredGrids`/`injectStructuredChecklists`/
 * `attachMissingFieldMetadata`, all of which run before this) — Agency's real "Contacts" grid and the
 * genuinely-separate flat field this was written to hide share the *exact same label* ("Contact"), so
 * matching by label alone hid both, not just the duplicate.
 */
export const hideConfiguredFields = (dictNum: Dictionary, renderFields: DictMaintRenderField[]): DictMaintRenderField[] => {
  const patterns = DICT_HIDDEN_FIELD_LABELS[dictNum];
  if (!patterns?.length) {
    return renderFields;
  }

  return renderFields.map((renderField) =>
    !renderField.structuredKey && patterns.some((pattern) => pattern.test(renderField.field?.Label ?? ''))
      ? { ...renderField, hidden: true }
      : renderField
  );
};

/**
 * Purely cosmetic display-name requests against legacy's own field wording — e.g. Agency's
 * "Accreditation" read better as "Accredited By" on the new panel. Matched against `renderField.label`
 * (already colon-suffixed by `buildRenderFields`), which is why every pattern here ends `:?$` rather than
 * `$` — anchoring the *word*, not the colon `buildRenderFields` always appends.
 */
const DICT_LABEL_OVERRIDES: Partial<Record<Dictionary, { labelPattern: RegExp; newLabel: string }[]>> = {
  Agency_513: [
    { labelPattern: /^accreditation:?$/i, newLabel: 'Accredited By' },
    { labelPattern: /^total\s*beds:?$/i, newLabel: 'Total' },
    { labelPattern: /^medicare\s*beds:?$/i, newLabel: 'Medicare' },
    { labelPattern: /^private\s*beds:?$/i, newLabel: 'Private' },
    { labelPattern: /^indigent\s*beds:?$/i, newLabel: 'Indigent' },
    // Type/Region's own "Region"/"Services" read better as "Service Region"/"Service" next to their
    // sibling "Service Type" — anchored to the bare label so this never touches "Service Type" itself.
    { labelPattern: /^region:?$/i, newLabel: 'Service Region' },
    { labelPattern: /^services:?$/i, newLabel: 'Service' },
  ],
  Providers_1: [
    { labelPattern: /^primary\s*service:?$/i, newLabel: 'Default Service' },
    { labelPattern: /^facility\s*\(primary\):?$/i, newLabel: 'Default Facility' },
    { labelPattern: /^specialty:?$/i, newLabel: 'Default Specialty' },
    { labelPattern: /^group:?$/i, newLabel: 'Groups' },
    { labelPattern: /^other\s*no\.?:?$/i, newLabel: 'Other Nos.' },
  ],
  Payer_31: [
    { labelPattern: /^pre-?cert\s*required\?:?$/i, newLabel: 'Precert required' },
    { labelPattern: /^restrict\s*to\s*facilities:?$/i, newLabel: 'Restrict to Facility' },
  ],
  // The version's master dictionary is stored as its number (e.g. 20 for DRG); it reads as "Dictionary".
  Versions_514: [{ labelPattern: /^dictionary\s*number:?$/i, newLabel: 'Dictionary' }],
};

/**
 * applyLabelOverrides renames `renderField.label` per `DICT_LABEL_OVERRIDES` — display-only, and run last
 * in `acceptSidebarPayload`'s own pipeline so every label-pattern-driven mechanism before it
 * (`injectSpecialDictSections`, `injectStructuredGrids`/`Checklists`, `attachMissingFieldMetadata`,
 * `hideConfiguredFields`) still matches against legacy's own real wording, not the renamed one.
 */
export const applyLabelOverrides = (dictNum: Dictionary, renderFields: DictMaintRenderField[]): DictMaintRenderField[] => {
  const overrides = DICT_LABEL_OVERRIDES[dictNum];
  if (!overrides?.length) {
    return renderFields;
  }

  return renderFields.map((renderField) => {
    const match = overrides.find((o) => o.labelPattern.test(renderField.label));
    return match ? { ...renderField, label: `${match.newLabel}:` } : renderField;
  });
};

/** Versions_514's terms all belong to DRG: "Dictionary Number" always saves 20 and reads as "DRG". */
const VERSIONS_DICTIONARY_NUMBER = '20';
const VERSIONS_DICTIONARY_NAME = 'DRG';

/**
 * applyVersionsDictionaryName fixes Versions_514's "Dictionary Number" for Add and Edit alike: the field's
 * value is set to 20 before the form is built (so the control, and therefore the save, carry 20) and the
 * panel shows "DRG" in its place. A no-op for every other dictionary.
 */
export const applyVersionsDictionaryName = (
  dictNum: Dictionary,
  renderFields: DictMaintRenderField[]
): DictMaintRenderField[] => {
  if (dictNum !== 'Versions_514') {
    return renderFields;
  }

  return renderFields.map((renderField) =>
    /^dictionary\s*number:?$/i.test(renderField.field?.Label?.trim() ?? '')
      ? {
          ...renderField,
          field: { ...renderField.field, Values: [{ Name: VERSIONS_DICTIONARY_NUMBER }] },
          displayValue: VERSIONS_DICTIONARY_NAME,
        }
      : renderField
  );
};

/** Versions_514's server labels for the version's date range. */
export const isVersionsStartDateField = (renderField: DictMaintRenderField): boolean =>
  /^start\s*date:?$/i.test(renderField.field?.Label?.trim() ?? '');
export const isVersionsEndDateField = (renderField: DictMaintRenderField): boolean =>
  /^end\s*date:?$/i.test(renderField.field?.Label?.trim() ?? '');

/**
 * versionsEndDateFor — a Versions_514 version runs one year less a day from its Start Date
 * (10/01/2020 → 09/30/2021). '' for a blank or invalid start date.
 */
export const versionsEndDateFor = (startDate: string): string => {
  const start = moment(String(startDate ?? '').trim(), ['MM/DD/YYYY', 'M/D/YYYY'], true);
  return start.isValid() ? start.clone().add(1, 'year').subtract(1, 'day').format('MM/DD/YYYY') : '';
};

/* ----------------------------------------------------------------------------------------------
 * The special-maintenance dictionaries' *grid* data — legacy `DoRightClickSpecialMaintenance`, all 12:
 * Agency, Providers, PrivacyProfile, HCMAssignMethodRules, CredAttendeesOthers, CredPractice,
 * CredMajorPrivilege, CredIndividualPriv, Payer, Facility, CredOrganization, CredContractType. Each has
 * its own GET/SAVE endpoint, but almost none of it is actually needed: a `Grid`-type `BaseField` carries
 * no column definition (see `DICT_MAINT_FIELD_KIND`'s doc comment), so it is the *only* thing
 * `dictMaintGet` cannot render on its own — every other field on these dictionaries' legacy tabs is a
 * single-column lookup/text field the generic panel already renders correctly. `injectStructuredGrids`
 * below substitutes real row data for exactly those `Grid` fields, in place in the same `renderFields`
 * array `injectSpecialDictSections` already sectioned — one field list, one form, one panel, matching
 * `DynamicPanelComponent`'s own `'grid'` case.
 * ---------------------------------------------------------------------------------------------- */

/**
 * One sub-field of a repeating `'grid'` row. `isTerm` means the raw value is a lookup reference
 * (`{OID, Name, Code}`, e.g. `AgencyContacts.ContactType`) rather than a plain scalar.
 *
 * Without a configured `lookupDictionary` (`GridFieldSpec.columnDictionaries`), the control shows and
 * edits only `.Name` as plain text, and the save reconstructs the object around whatever `.Name`
 * becomes — the original behaviour, kept as the default since most of these dictionaries' own lookup
 * columns have no confirmed dictionary id yet. With one configured, the control holds the whole term
 * (`DictTerm | null`) and renders as a real `cm-dictionary` search field, matching how a *single*
 * `SelectSingleFromLookup` field already renders — Provider's own Facility Restrictions columns
 * (Facility/Service/Specialty) are genuinely searchable lookups, not free text, and read that way.
 */
export interface StructuredItemKey {
  key: string;
  isTerm: boolean;
  lookupDictionary?: Dictionary;
  /** Field kind for non-lookup columns (e.g. 'date' for date fields). Default: 'text'. */
  kind?: 'text' | 'date' | 'numeric' | 'checkbox' | 'dropdown';
  /** `kind: 'dropdown'` only: the fixed option list — e.g. CredSpecialty's own "Core or Exemption". */
  options?: { key: string; text: string }[];
  /**
   * Still gets a real control in the row's own `FormGroup` (`buildGridRowGroup`) and still round-trips
   * on save — just skipped by the template. Unlike dropping the key from `itemKeys` outright (which
   * would leave the row with no control at all for it), this keeps the value attached to its own row,
   * so it survives Add/Remove without depending on positional bookkeeping against the original rows —
   * Cred Specialty's own `Category` is exactly this: master/detail data every row still carries for the
   * save-side rebuild (`buildSpecialtyCategories`), just not a column this accordion shows.
   */
  hidden?: boolean;
  /** `GridFieldSpec.requiredColumns`: the cell's own blank-value message, shown under the cell itself. */
  requiredMessage?: string;
}

const isDateFieldName = (key: string): boolean =>
  /date|time/i.test(key);

const describeItemKeys = (
  sample: Record<string, unknown>,
  columnDictionaries?: Partial<Record<string, Dictionary>>,
  dropdownColumns?: Partial<Record<string, { key: string; text: string }[]>>
): StructuredItemKey[] =>
  Object.keys(sample).map((key) => {
    const isTerm = isTermLike(sample[key]);
    const options = columnDictionaries?.[key] ? undefined : dropdownColumns?.[key];
    const kind = columnDictionaries?.[key]
      ? undefined
      : options
        ? 'dropdown'
        : typeof sample[key] === 'boolean'
          ? 'checkbox'
          : isDateFieldName(key)
            ? 'date'
            : undefined;
    return {
      key,
      isTerm,
      lookupDictionary: columnDictionaries?.[key],
      kind,
      options,
    };
  });

/** buildGridRowGroup builds one grid row's FormGroup — a lookup column with no configured dictionary
 * edits only `.Name`; one with a dictionary holds the whole term, for `cm-dictionary` to bind to. */
const buildGridRowGroup = (itemKeys: StructuredItemKey[], values?: Record<string, unknown>, validators?: CMValidators): UntypedFormGroup => {
  const controls = itemKeys.reduce((acc, { key: itemKey, isTerm, lookupDictionary, kind, requiredMessage }) => {
    const raw = values?.[itemKey];
    const validators_list: ValidatorFn[] = [];

    // Add field-specific validators for grid columns (text-based fields with email/zip patterns)
    // Default to 'text' if kind is not specified, since most grid columns are text-based
    const fieldKind = kind ?? 'text';
    if (validators && fieldKind === 'text') {
      // Every other free-typed field in this panel carries this check (`dynamicValidators`); a grid/
      // accordion row's own text cell — including a lookup-backed one with no `lookupDictionary`, which
      // edits `.Name` as plain text too (see the `value` branch above) — had no such thing until now.
      validators_list.push(validators.noInvalidCacheCharacters());
      if (/zip/i.test(itemKey)) {
        validators_list.push((control) => {
          const val = control.value?.trim();
          return val ? Validators.pattern(/^\d{5}(-\d{4})?$/)(control) : null;
        });
      } else if (/e-?mail/i.test(itemKey)) {
        validators_list.push(validators.emailValidator());
      }
    }

    // Date fields: apply syntax validation
    if (fieldKind === 'date' && validators) {
      validators_list.push(validators.dateSyntaxValidator(itemKey));
    }

    // Numeric fields (`GridFieldSpec.numericColumns`, Payer's own Base Rate so far): legacy's own format
    // check, shown under the cell as soon as it's typed — blank is left to `requiredMessage` below. The
    // pattern allows only digits and a dot, so it already rules out `noInvalidCacheCharacters`' own set.
    if (fieldKind === 'numeric' && validators) {
      validators_list.push((control) => {
        const val = String(control.value ?? '').trim();
        return val && !PAYER_BASE_RATE_PATTERN.test(val) ? { message: PAYER_BASE_RATE_FORMAT_MESSAGE } : null;
      });
    }

    // `GridFieldSpec.requiredColumns`: a lookup cell holds the whole term, so blank means no `.Name`.
    if (requiredMessage && validators) {
      validators_list.push((control) => {
        const value = control.value as unknown;
        const text = value && typeof value === 'object' ? (value as { Name?: string }).Name : value;
        return String(text ?? '').trim() ? null : { message: requiredMessage };
      });
    }

    acc[itemKey] = new UntypedFormControl(
      {
        value: lookupDictionary
          ? (raw ?? null)
          : isTerm
            ? ((raw as { Name?: string })?.Name ?? '')
            : kind === 'checkbox'
              ? !!raw
              : (raw ?? ''),
        disabled: false,
      },
      validators_list
    );
    return acc;
  }, {} as Record<string, UntypedFormControl>);

  // Determine group validators upfront: check if both StartDate and EndDate fields exist in this row
  let groupValidator: ValidatorFn | undefined;
  if (validators) {
    const startDateKey = itemKeys.find((k) => /start\s*date/i.test(k.key))?.key;
    const endDateKey = itemKeys.find((k) => /end\s*date/i.test(k.key))?.key;
    if (startDateKey && endDateKey) {
      groupValidator = validators.startNotAfterEndValidator(startDateKey, endDateKey);
    }
  }

  // Create FormGroup with group validator for date range checking
  // Use updateOn: 'change' to ensure group validators run immediately when any field changes
  const group = new UntypedFormGroup(controls, { validators: groupValidator, updateOn: 'change' });
  return group;
};

/** reconstructGridRow rebuilds one row from its form values. A lookup column with no configured
 * dictionary restores its `term` sub-field's `OID`/`Code` from the original object, since the form only
 * ever showed and edited that sub-field's `.Name`; one with a dictionary already holds the whole
 * (possibly newly picked) term as-is. */
const reconstructGridRow = (
  itemKeys: StructuredItemKey[],
  original: Record<string, unknown>,
  formRow: Record<string, unknown>
): Record<string, unknown> => {
  const row: Record<string, unknown> = { ...original };
  for (const { key: itemKey, isTerm, lookupDictionary } of itemKeys) {
    if (lookupDictionary) {
      row[itemKey] = formRow[itemKey];
    } else if (isTerm) {
      const originalTerm = (original[itemKey] as { OID?: number; Name?: string; Code?: string }) ?? {};
      row[itemKey] = { ...originalTerm, Name: formRow[itemKey] };
    } else {
      row[itemKey] = formRow[itemKey];
    }
  }
  return row;
};

/**
 * injectStructuredGrids replaces every `'unsupported'`/`Grid`-type entry in `renderFields` that has a
 * configured mapping with a synthetic `'grid'` entry carrying that structured property's real row data —
 * in place, so it keeps whatever section `injectSpecialDictSections` already put it in. A dictionary with
 * no configured mapping, or a field with no match, is returned unchanged.
 */
export const injectStructuredGrids = (
  dictNum: Dictionary,
  renderFields: DictMaintRenderField[],
  structuredResponse: StructuredDictResponse | null
): DictMaintRenderField[] => {
  const mappings = DICT_GRID_FIELD_MAP[dictNum];
  if (!mappings?.length || !structuredResponse) {
    return renderFields;
  }

  return renderFields.map((renderField) => {
    if (renderField.kind !== 'unsupported' || renderField.field?.FieldType !== ('Grid' as BaseFieldTypes)) {
      return renderField;
    }

    const mapping = mappings.find((m) => m.labelPattern.test(renderField.label));
    if (!mapping) {
      // A field `DICT_CHECKLIST_FIELD_MAP` already claims for this dictionary (PrivacyProfile's own
      // "Care Management Block List"/"Seeker Block List", both `SQLColumn: 'SystemSecurity'` — the same
      // key `mergePrivacyProfileTreeRows` populates) must be left untouched here, or the fallback below
      // grabs it first and renders it as a raw OID/Label/Group/Code/Checked grid instead of the intended
      // one-checkbox-per-item list — `injectStructuredChecklists` runs after this and only converts a
      // field still `'unsupported'`, so once the fallback claims it, the checklist never gets a turn.
      const checklistSpecs = DICT_CHECKLIST_FIELD_MAP[dictNum];
      if (checklistSpecs?.some((spec) => spec.labelPattern.test(renderField.label))) {
        return renderField;
      }

      // Fallback: if a Grid-type field has no mapping, still try to render it as a grid using
      // SQLColumn as the structuredKey, so it at least has a form control and can be collected.
      // This handles edge cases where Grid fields exist but aren't in DICT_GRID_FIELD_MAP.
      const fallbackStructuredKey = renderField.field?.SQLColumn;
      if (fallbackStructuredKey && structuredResponse && structuredResponse[fallbackStructuredKey] != null) {
        const fallbackRows = Array.isArray(structuredResponse[fallbackStructuredKey])
          ? structuredResponse[fallbackStructuredKey]
          : [];
        return {
          ...renderField,
          kind: 'grid' as DictMaintRenderKind,
          hasControl: true,
          gridItemKeys: fallbackRows.length > 0 ? describeItemKeys(fallbackRows[0]) : [],
          gridRows: fallbackRows,
          structuredKey: fallbackStructuredKey,
          gridExpandable: false,
        };
      }
      return renderField;
    }

    const rows = (structuredResponse[mapping.structuredKey] as Record<string, unknown>[]) ?? [];
    let itemKeys =
      rows.length > 0 ? describeItemKeys(rows[0], mapping.columnDictionaries, mapping.dropdownColumns) : [];

    // `emptyRowKeys` is the mapping's own full column list — always unioned in, not just when there are
    // no rows yet: a real row's own keys can be missing one the *value* happens to be blank/omitted for
    // (confirmed live, Provider's own Facility Restrictions — the first real row omitted StartDate/
    // EndDate/Status entirely), and without this, a row added via "Add" in Edit mode inherits that same
    // incomplete shape even though "Add" on a brand-new term (no rows yet, the `itemKeys.length === 0`
    // case below) already gets every column.
    const missingFromSample = (mapping.emptyRowKeys ?? []).filter(
      (key) => !itemKeys.some((itemKey) => itemKey.key === key)
    );
    if (missingFromSample.length > 0) {
      itemKeys = [
        ...itemKeys,
        ...missingFromSample.map((key) => {
          const options = mapping.columnDictionaries?.[key] ? undefined : mapping.dropdownColumns?.[key];
          return {
            key,
            isTerm: mapping.columnDictionaries?.[key] ? true : false,
            lookupDictionary: mapping.columnDictionaries?.[key],
            kind: mapping.columnDictionaries?.[key]
              ? undefined
              : options
                ? ('dropdown' as const)
                : mapping.checkboxKeys?.includes(key)
                  ? ('checkbox' as const)
                  : isDateFieldName(key)
                    ? ('date' as const)
                    : undefined,
            options,
          };
        }),
      ];
    }

    // If no data rows yet (empty grid), infer column structure from the mapping's own full column list
    // (`emptyRowKeys`) where configured, falling back to `columnDictionaries`/`summaryKeys`' own keys —
    // so Add Row still creates a control for every expected column, not just the ones a lookup or the
    // collapsed summary line happens to need.
    if (itemKeys.length === 0) {
      const keysFromDictionaries = Object.keys(mapping.columnDictionaries || {});
      const keysFromSummary = mapping.summaryKeys || [];
      const allKeys = new Set([...(mapping.emptyRowKeys ?? []), ...keysFromDictionaries, ...keysFromSummary]);

      itemKeys = Array.from(allKeys).map((key) => {
        const options = mapping.columnDictionaries?.[key] ? undefined : mapping.dropdownColumns?.[key];
        return {
          key,
          isTerm: mapping.columnDictionaries?.[key] ? true : false,
          lookupDictionary: mapping.columnDictionaries?.[key],
          kind: mapping.columnDictionaries?.[key]
            ? undefined
            : options
              ? ('dropdown' as const)
              : mapping.checkboxKeys?.includes(key)
                ? ('checkbox' as const)
                : isDateFieldName(key)
                  ? ('date' as const)
                  : undefined,
          options,
        };
      });
    }

    // Marked `hidden`, not dropped: the row still needs a real control for this key so the value travels
    // with its own row on Add/Remove — see `StructuredItemKey.hidden`'s own doc comment for why. Applied
    // last, after every branch above that can add a `missingFromSample`/`emptyRowKeys`-derived entry for
    // an excluded key — marking earlier left those entries visible on a brand-new (zero-row) grid, since
    // neither branch re-applies `hidden` to the keys it adds.
    const excludeKeys = mapping.excludeKeys;
    if (excludeKeys?.length) {
      itemKeys = itemKeys.map((itemKey) => (excludeKeys.includes(itemKey.key) ? { ...itemKey, hidden: true } : itemKey));
    }

    // Same "applied last" reasoning as `excludeKeys` just above: one pass here covers every branch that
    // infers a column's own `kind` (`describeItemKeys` and both `emptyRowKeys` branches).
    const { numericColumns, requiredColumns } = mapping;
    if (numericColumns?.length || requiredColumns) {
      itemKeys = itemKeys.map((itemKey) => ({
        ...itemKey,
        kind: numericColumns?.includes(itemKey.key) ? 'numeric' : itemKey.kind,
        requiredMessage: requiredColumns?.[itemKey.key] ?? itemKey.requiredMessage,
      }));
    }

    // A single term-typed column renders as a real lookup multi-select (search + actions) — see
    // `GridFieldSpec.lookupDictionary`'s own doc comment. The real row's own key wins whenever at least
    // one exists; `lookupItemKey` is the fallback for zero rows (Add Term's blank template), where there
    // is nothing to infer a column shape from at all.
    const wrapperKey = itemKeys.length === 1 && itemKeys[0].isTerm ? itemKeys[0].key : mapping.lookupItemKey;
    if (mapping.lookupDictionary && wrapperKey) {
      return {
        ...renderField,
        kind: 'lookupmulti' as DictMaintRenderKind,
        hasControl: true,
        gridItemKeys: [{ key: wrapperKey, isTerm: true }],
        gridRows: rows,
        structuredKey: mapping.structuredKey,
        field: {
          ...renderField.field,
          Dictionary: mapping.lookupDictionary,
          Values: rows.map((row) => row[wrapperKey] as DictTerm),
        },
      };
    }

    // A single plain-text column renders as a real repeating-text field (search icon aside, the same
    // "one row, one delete button, an Add at the bottom" control every native `TextMultiple` field
    // already uses) — see `GridFieldSpec.textMultiItemKey`'s own doc comment.
    const textWrapperKey =
      itemKeys.length === 1 && !itemKeys[0].isTerm ? itemKeys[0].key : mapping.textMultiItemKey;
    if (mapping.textMultiItemKey && textWrapperKey) {
      return {
        ...renderField,
        kind: 'textmulti' as DictMaintRenderKind,
        hasControl: true,
        gridItemKeys: [{ key: textWrapperKey, isTerm: false }],
        gridRows: rows,
        structuredKey: mapping.structuredKey,
        field: {
          ...renderField.field,
          Values: rows.map((row) => ({ Name: String(row[textWrapperKey] ?? '') }) as DictTerm),
        },
      };
    }

    // `summaryKeys`' own order wins for whichever columns it covers — e.g. Other Identifiers'
    // "Identifier Name" before "Identifier" — with the rest following in whatever order the row itself
    // sent them, rather than always deferring to the raw row's own key order (which need not match the
    // summary line/header row above the expanded fields at all).
    const summaryKeys = mapping.summaryKeys;
    const orderedItemKeys = summaryKeys?.length
      ? [
          ...summaryKeys
            .map((key) => itemKeys.find((itemKey) => itemKey.key === key))
            .filter((itemKey): itemKey is StructuredItemKey => !!itemKey),
          ...itemKeys.filter((itemKey) => !summaryKeys.includes(itemKey.key)),
        ]
      : itemKeys;

    return {
      ...renderField,
      kind: 'grid' as DictMaintRenderKind,
      hasControl: true,
      gridItemKeys: orderedItemKeys,
      gridRows: rows,
      structuredKey: mapping.structuredKey,
      gridExpandable: !!mapping.expandable,
      gridSummaryKeys: mapping.summaryKeys,
      gridSummaryHeaders: mapping.summaryHeaders,
      gridColumnLabels: mapping.columnLabels,
      gridValidators: mapping.gridValidators,
    };
  });
};

/**
 * injectStructuredChecklists replaces every `'unsupported'`/`Grid`-type entry in `renderFields` that has
 * a configured `DICT_CHECKLIST_FIELD_MAP` mapping with a synthetic `'checklist'` entry — the counterpart
 * to `injectStructuredGrids` for an array that renders as one checkbox per item rather than a multi-column
 * grid. In place, so it keeps whatever section `injectSpecialDictSections` already put it in.
 */
export const injectStructuredChecklists = (
  dictNum: Dictionary,
  renderFields: DictMaintRenderField[],
  structuredResponse: StructuredDictResponse | null
): DictMaintRenderField[] => {
  const specs = DICT_CHECKLIST_FIELD_MAP[dictNum];
  if (!specs?.length || !structuredResponse) {
    return renderFields;
  }

  return renderFields.map((renderField) => {
    if (renderField.kind !== 'unsupported' || renderField.field?.FieldType !== ('Grid' as BaseFieldTypes)) {
      return renderField;
    }

    const spec = specs.find((s) => s.labelPattern.test(renderField.label));
    if (!spec) {
      return renderField;
    }

    const rows = (structuredResponse[spec.structuredKey] as unknown as ChecklistRow[]) ?? [];
    if (!rows.length) {
      return renderField;
    }

    return {
      ...renderField,
      kind: 'checklist' as DictMaintRenderKind,
      hasControl: true,
      gridRows: rows as unknown as Record<string, unknown>[],
      checklistItems: rows.map((row) => ({ label: row.Label, group: row.Group, checked: row.Checked })),
      // The *target* key (shared across more than one checklist on this dictionary), not `spec`'s own
      // source key — `collectStructuredPayload` writes every checklist's checked rows there.
      structuredKey: spec.targetKey,
    };
  });
};

/** buildGridControl builds one `'grid'` field's `UntypedFormArray`, called from `addDynamicControls`. */
const buildGridControl = (renderField: DictMaintRenderField, validators?: CMValidators): UntypedFormArray =>
  new UntypedFormArray(
    (renderField.gridRows ?? []).map((row) => buildGridRowGroup(renderField.gridItemKeys ?? [], row, validators)),
    validators ? renderField.gridValidators?.(validators) : undefined
  );

/** addGridRow/removeGridRow — `DynamicPanelComponent`'s Add/Remove buttons for a `'grid'` field. */
export const addGridRow = (array: UntypedFormArray, renderField: DictMaintRenderField, validators?: CMValidators): void => {
  array.push(buildGridRowGroup(renderField.gridItemKeys ?? [], undefined, validators));
};

/**
 * collectStructuredPayload reads every structured-sourced field's current value back into the payload
 * it belongs to — the counterpart to `injectStructuredGrids` and `attachMissingFieldMetadata`, run just
 * before the structured SAVE call. `basePayload` is the dictionary's own structured GET response, so
 * anything none of these fields touch (OID, LockID, ...) is carried forward unchanged.
 */
export const collectStructuredPayload = (
  renderFields: DictMaintRenderField[],
  form: UntypedFormGroup,
  basePayload: StructuredDictResponse
): StructuredDictResponse => {
  const result: StructuredDictResponse = { ...basePayload };

  // A checklist's *target* key is reset once, up front, rather than inside the loop below: two
  // checklists (PrivacyProfile's Care Management and Seeker) can share one target (`SystemSecurity`),
  // and each has to contribute only its own currently-checked rows, not append onto whatever the
  // original response had there.
  const checklistTargets = new Set(
    renderFields.filter((rf) => rf.kind === 'checklist' && rf.structuredKey).map((rf) => rf.structuredKey as string)
  );
  for (const key of checklistTargets) {
    result[key] = [];
  }

  for (const renderField of renderFields) {
    if (!renderField.structuredKey) {
      continue;
    }

    if (renderField.kind === 'grid') {
      const formControl = form.get(renderField.key);
      const formRows = (formControl?.value as Record<string, unknown>[]) ?? [];
      const originalRows = renderField.gridRows ?? [];
      // Safeguard: if form control doesn't exist and we have original rows, use them.
      // Otherwise trust the form (even if empty, as user might have intentionally deleted rows).
      const rowsToSave = !formControl && originalRows.length > 0 ? originalRows : formRows;
      result[renderField.structuredKey] = rowsToSave.map((row, i) =>
        reconstructGridRow(renderField.gridItemKeys ?? [], originalRows[i] ?? {}, row)
      );
      continue;
    }

    if (renderField.kind === 'checklist') {
      const checkedFlags = (form.get(renderField.key)?.value as boolean[]) ?? [];
      const rows = (renderField.gridRows as unknown as ChecklistRow[]) ?? [];
      const checkedRows = rows
        .filter((_, i) => !!checkedFlags[i])
        .map((row) => ({ Security: { OID: row.OID, Name: row.Label, Code: row.Code ?? '' }, SubLevelSecurity: 'Y' }));
      const existing = (result[renderField.structuredKey] as Record<string, unknown>[]) ?? [];
      result[renderField.structuredKey] = [...existing, ...checkedRows];
      continue;
    }

    // A structured-sourced `'lookupmulti'` — see `GridFieldSpec.lookupDictionary` — round-trips through
    // `cm-dictionarymultr`'s own row shape (`{ [valueKey]: DictTerm, [nameKey]: string }`), the same as a
    // native lookupmulti's own save (`applyValueToField`), then re-wraps each term in its own row's
    // original single key so the structured payload's shape matches what it was read as.
    if (renderField.kind === 'lookupmulti') {
      const wrapperKey = renderField.gridItemKeys?.[0]?.key ?? renderField.structuredKey;
      const valueKey = renderField.multi?.valueKey ?? renderField.key;
      const rows = (form.get(renderField.key)?.value as Record<string, unknown>[]) ?? [];
      result[renderField.structuredKey] = rows
        .map((row) => row?.[valueKey] as { OID?: number; Name?: string } | null)
        .filter((term): term is { OID?: number; Name?: string } => !!term && (!!term.OID || !!term.Name))
        .map((term) => ({ [wrapperKey]: term }));
      continue;
    }

    // A structured-sourced `'textmulti'` — see `GridFieldSpec.textMultiItemKey` — round-trips through
    // `cm-multitext`'s own row shape (`{ [valueKey]: string }`), then re-wraps each string in its own
    // row's original single key, the plain-text counterpart to the `'lookupmulti'` branch above.
    if (renderField.kind === 'textmulti') {
      const wrapperKey = renderField.gridItemKeys?.[0]?.key ?? renderField.structuredKey;
      const valueKey = renderField.multi?.valueKey ?? renderField.key;
      const rows = (form.get(renderField.key)?.value as Record<string, unknown>[]) ?? [];
      result[renderField.structuredKey] = rows
        .map((row) => String(row?.[valueKey] ?? '').trim())
        .filter((text) => !!text)
        .map((text) => ({ [wrapperKey]: text }));
      continue;
    }

    const formValue = form.get(renderField.key)?.value;
    if (renderField.isTermField) {
      // Form value for a lookup field is either a full term {OID, Name, Code} or a plain string (from text-only editing).
      // If it's already a term object, use it as-is; otherwise wrap the string in the original term's structure.
      if (formValue && typeof formValue === 'object' && ('OID' in formValue || 'Name' in formValue || 'Code' in formValue)) {
        result[renderField.structuredKey] = formValue;
      } else {
        const originalTerm = (basePayload[renderField.structuredKey] as { OID?: number; Name?: string; Code?: string }) ?? {};
        result[renderField.structuredKey] = { ...originalTerm, Name: formValue };
      }
    } else if (renderField.kind === 'checkbox') {
      result[renderField.structuredKey] = !!formValue;
    } else if (renderField.structuredBoolean) {
      // See `ExistingFieldStructuredSpec.structuredBoolean`'s own doc comment — the control's own value
      // is `'Y'`/`'N'`/`'U'`/`''` (its string domain), not a real boolean.
      result[renderField.structuredKey] = formValue === 'Y';
    } else if (renderField.kind === 'staticlist') {
      // Dropdown (staticlist) values are plain strings (e.g., "Letter", "Email", "Fax")
      result[renderField.structuredKey] = formValue ?? '';
    } else {
      result[renderField.structuredKey] = formValue;
    }
  }

  return result;
};

/**
 * Most of these dictionaries' structured payload names its own Code/Name fields exactly that — `Code`
 * and `Name` — but not all of them: Facility's is `Code`/`Facility`. Set at save time via
 * `applyTermNameToStructuredPayload`, keyed by whatever this map says, `Name`/`Code` otherwise.
 */
const DICT_STRUCTURED_NAME_CODE_KEYS: Partial<Record<Dictionary, { name: string; code: string }>> = {
  Facility_501: { name: 'Facility', code: 'Code' },
};

/**
 * applyTermNameToStructuredPayload writes the sidebar's current Description/Code onto whichever
 * properties this dictionary's structured payload actually uses for them (see
 * `DICT_STRUCTURED_NAME_CODE_KEYS`) — `structuredFormToPayload`'s generic `Name`/`Code` assumption does
 * not hold for every one of these APIs.
 */
export const applyTermNameToStructuredPayload = (
  dictNum: Dictionary,
  payload: StructuredDictResponse,
  description: string,
  code: string
): StructuredDictResponse => {
  const keys = DICT_STRUCTURED_NAME_CODE_KEYS[dictNum] ?? { name: 'Name', code: 'Code' };
  return { ...payload, [keys.name]: description, [keys.code]: code };
};

/**
 * buildPayerVersionRows flattens `PayerVersionsGet`'s nested per-dictionary/per-version structure
 * (confirmed from a real response: `{ Versions: [{ Dictionary, VersionItems: [...], VersionMap }] }`,
 * with no XML-style wrapper element around either array) into two flat row sets
 * `DICT_GRID_FIELD_MAP.Payer_31` reads by structuredKey — legacy's own master/detail pair (pick a
 * Versioned Dictionary row, see its Version rows below) isn't reproduced here; every version item is
 * flattened into one table instead, with its own dictionary alongside it, since nothing else on this
 * panel does an interactive master/detail split either.
 */
export const buildPayerVersionRows = (
  response: PayerVersionsResponse | null
): { VersionedDictionaries: Record<string, unknown>[]; VersionItems: Record<string, unknown>[] } => {
  const entries = response?.Versions ?? [];
  return {
    VersionedDictionaries: entries.map((entry) => ({ Dictionary: entry.Dictionary })),
    VersionItems: entries.flatMap((entry) =>
      (entry.VersionItems ?? []).map((item) => ({
        Dictionary: entry.Dictionary,
        Version: item.Version,
        StartDate: item.StartDate ?? '',
        EndDate: item.EndDate ?? '',
      }))
    ),
  };
};

/** The originally loaded nested `Versions` array, carried on the merged structured payload under a key
 * with no `BaseField`/section counterpart — never rendered, read back only by
 * `buildPayerVersionSavePayload` to recover each entry's own `VersionMap` (dropped by the flattened rows
 * `DICT_GRID_FIELD_MAP` reads, since nothing on the panel needs to show it). */
const PAYER_VERSIONS_ORIGINAL_KEY = '__PayerVersionsOriginal';

/** mergePayerVersionRows splices `getPayerVersions`' flattened rows onto the `maintPayerGet` response so
 * both flow through the one structured-source pipeline every other special dictionary already uses — see
 * `buildPayerVersionRows`. A no-op wherever `versions` came back null (endpoint down, or not Payer). */
export const mergePayerVersionRows = (
  structured: StructuredDictResponse | null,
  versions: PayerVersionsResponse | null
): StructuredDictResponse | null => {
  if (!versions) {
    return structured;
  }
  return {
    ...(structured ?? ({} as StructuredDictResponse)),
    ...buildPayerVersionRows(versions),
    [PAYER_VERSIONS_ORIGINAL_KEY]: versions.Versions ?? [],
  };
};

/**
 * buildPayerVersionSavePayload reconstructs `PayerVersionDataSet`'s nested request shape from the
 * (possibly edited) flat `VersionedDictionaries`/`VersionItems` rows `collectStructuredPayload` already
 * wrote back onto `basePayload` — the inverse of `buildPayerVersionRows`. Grouped by `Dictionary.OID`;
 * each entry's `VersionMap` is recovered from the originally loaded data (`PAYER_VERSIONS_ORIGINAL_KEY`) —
 * a dictionary added through the grid rather than already mapped has none yet, so it goes out as `OID: 0`
 * for the server to assign.
 */
/**
 * A freshly picked term from a lookup control's own typeahead response comes back shaped differently
 * than the same term pre-loaded from a GET response's own JSON: `OID` arrives as a *string* rather than
 * a number, and the object can carry extra fields the typeahead's own dictionary attaches (confirmed
 * live: `DictionaryVersions`' own picker returns `VersionedDictionary` — which master dictionary that
 * version release belongs to — alongside `OID`/`Name`/`Code`, `PayerVersionMap_512` likely does the
 * same). Neither survives the server's own strict `DictTermRef` deserialization the same way:
 *  - `buildPayerVersionSavePayload` groups `VersionedDictionaries`/`VersionItems` rows by `Dictionary.OID`
 *    via `Set`/`===` — a numeric `2` and a string `"2"` never match, so a version item whose own
 *    `Dictionary` was just picked (string OID) silently formed its own, unmatched group, and a
 *    `VersionedDictionaries` row for a *freshly* picked dictionary never found any of its version items
 *    at all (confirmed live: `VersionItems` came back `[]` for a dictionary the user had just added).
 *  - A `Version` sent with `VersionedDictionary` still attached where the server's own `DictTermRef`
 *    model expects exactly `{OID, Name, Code}` came back accepted by the client but wrote nothing
 *    server-side (confirmed live) — normalizing to the bare three fields is what the *pre-loaded* shape
 *    already was, and what the round trip needs to match again on save.
 */
const normalizeTermRef = (term: DictTermRef | undefined): DictTermRef | undefined => {
  if (!term) {
    return term;
  }
  const numeric = typeof term.OID === 'string' ? Number(term.OID) : term.OID;
  return { OID: Number.isNaN(numeric) ? term.OID : numeric, Name: term.Name ?? '', Code: term.Code ?? '' };
};

export const buildPayerVersionSavePayload = (
  basePayload: StructuredDictResponse,
  payerOid: number
): PayerVersionSaveRequest => {
  const original = (basePayload[PAYER_VERSIONS_ORIGINAL_KEY] as PayerVersionData[]) ?? [];
  const dictionaryRows = ((basePayload.VersionedDictionaries as { Dictionary: DictTermRef }[]) ?? []).map((row) => ({
    ...row,
    Dictionary: normalizeTermRef(row.Dictionary),
  }));
  const itemRows = (
    (basePayload.VersionItems as { Dictionary: DictTermRef; Version: DictTermRef; StartDate?: string; EndDate?: string }[]) ??
    []
  ).map((row) => ({ ...row, Dictionary: normalizeTermRef(row.Dictionary), Version: normalizeTermRef(row.Version) }));

  const dictionaryOids = new Set(
    [...dictionaryRows.map((row) => row.Dictionary?.OID), ...itemRows.map((row) => row.Dictionary?.OID)].filter(
      (oid): oid is number => oid != null
    )
  );

  const versions: PayerVersionData[] = Array.from(dictionaryOids)
    .map((oid) => {
      const versionItems = itemRows
        .filter((row) => row.Dictionary?.OID === oid)
        .map((row) => ({ Version: row.Version, StartDate: row.StartDate ?? '', EndDate: row.EndDate ?? '' }));

      // Only include dictionaries that have version items — don't send empty VersionItems arrays
      if (!versionItems.length) {
        return null as unknown;
      }

      const dictionary =
        dictionaryRows.find((row) => row.Dictionary?.OID === oid)?.Dictionary ??
        (itemRows.find((row) => row.Dictionary?.OID === oid)?.Dictionary as DictTermRef);

      return {
        Dictionary: dictionary,
        VersionItems: versionItems,
        VersionMap: original.find((entry) => entry.Dictionary?.OID === oid)?.VersionMap ?? { OID: 0, Name: '', Code: '' },
      };
    })
    .filter((v) => v !== null) as PayerVersionData[];

  return { PayerOID: payerOid, Data: { Versions: versions } };
};

/**
 * mergeSpecialtyPrivilegeRows flattens `maintSpecialtiesGet`'s nested `Categories` (confirmed shape in
 * `projects/cm-midas-api/model/credSpecialty.ts`: `[{ Category, IndividualPrivileges: [{
 * IndividualPrivilege, SpecialtyType, MinNumOfProcedures }] }]`) into one flat row set the generic grid can
 * render, each row carrying its own category — the same treatment `mergePayerVersionRows` gives Payer's own
 * nested `Versions`. A category with no privileges yet still contributes one row, so it isn't silently
 * dropped by the round trip. A no-op for every other dictionary.
 */
export const mergeSpecialtyPrivilegeRows = (
  dictNum: Dictionary,
  structured: StructuredDictResponse | null
): StructuredDictResponse | null => {
  if (dictNum !== 'CredSpecialty_245' || !structured) {
    return structured;
  }

  const categories = (structured.Categories as SpecialtyCategory[]) ?? [];
  const rows = categories.flatMap((category) => {
    const privileges = category?.IndividualPrivileges ?? [];
    if (!privileges.length) {
      return [{ Category: category?.Category, IndividualPrivilege: null, SpecialtyType: '', MinNumOfProcedures: '' }];
    }
    return privileges.map((privilege) => ({
      Category: category?.Category,
      IndividualPrivilege: privilege?.IndividualPrivilege,
      SpecialtyType: privilege?.SpecialtyType ?? '',
      MinNumOfProcedures: privilege?.MinNumOfProcedures ?? '',
    }));
  });

  return {
    ...structured,
    [SPECIALTY_PRIVILEGE_ROWS_KEY]: rows,
    [SPECIALTY_CATEGORIES_ORIGINAL_KEY]: categories,
    // One row per category, wrapped for the native "Major Privilege Category" lookupmulti field —
    // see `MAJOR_PRIVILEGE_CATEGORIES_KEY`'s own doc comment.
    [MAJOR_PRIVILEGE_CATEGORIES_KEY]: categories
      .filter((category) => !!category?.Category?.OID)
      .map((category) => ({ Category: category.Category })),
  };
};

/** One nested `Categories` entry — the local shape of `CredSpecialtyCategory`, kept here so this file does
 * not depend on the generated model for a structure it only ever reads through `StructuredDictResponse`. */
interface SpecialtyCategory {
  Category?: DictTermRef;
  IndividualPrivileges?: { IndividualPrivilege?: DictTermRef; SpecialtyType?: string; MinNumOfProcedures?: string }[];
}

/**
 * buildSpecialtyCategories is the inverse of `mergeSpecialtyPrivilegeRows`: it rebuilds the real nested
 * `Categories` array from the (possibly edited) flat rows `collectStructuredPayload` wrote back, grouped by
 * the row's own category OID. Rows are kept in grid order within each category, and a row whose category is
 * blank is dropped rather than grouped under OID 0 — a half-filled "Add" row is not a category. Anything
 * else a category carried originally (`SPECIALTY_CATEGORIES_ORIGINAL_KEY`) is preserved around the
 * privileges the grid rewrites.
 */
export const buildSpecialtyCategories = (payload: StructuredDictResponse): SpecialtyCategory[] => {
  const original = (payload[SPECIALTY_CATEGORIES_ORIGINAL_KEY] as SpecialtyCategory[]) ?? [];
  const rows =
    (payload[SPECIALTY_PRIVILEGE_ROWS_KEY] as {
      Category?: DictTermRef;
      IndividualPrivilege?: DictTermRef;
      SpecialtyType?: string;
      MinNumOfProcedures?: string;
    }[]) ?? [];

  const byCategory = new Map<number, SpecialtyCategory>();
  for (const row of rows) {
    const oid = row?.Category?.OID;
    if (!oid) {
      continue;
    }
    if (!byCategory.has(oid)) {
      byCategory.set(oid, {
        ...(original.find((entry) => entry.Category?.OID === oid) ?? {}),
        Category: row.Category,
        IndividualPrivileges: [],
      });
    }
    // A category row with no privilege picked yet is the category itself, not an empty privilege.
    if (row.IndividualPrivilege?.OID) {
      byCategory.get(oid).IndividualPrivileges.push({
        IndividualPrivilege: row.IndividualPrivilege,
        SpecialtyType: row.SpecialtyType ?? '',
        MinNumOfProcedures: row.MinNumOfProcedures ?? '',
      });
    }
  }

  return Array.from(byCategory.values());
};

/**
 * Keys this file splices onto a structured GET response for rendering that the dictionary's own SET body
 * has no property for — a flattened master/detail row set, a cross-referenced checklist, or the original
 * nested data kept for the inverse rebuild. `collectStructuredPayload` starts from `{ ...basePayload }`, so
 * without this they would all be posted back as unknown members alongside the real ones.
 */
const SYNTHETIC_STRUCTURED_KEYS: string[] = [
  PAYER_VERSIONS_ORIGINAL_KEY,
  'VersionedDictionaries',
  'VersionItems',
  SPECIALTY_PRIVILEGE_ROWS_KEY,
  SPECIALTY_CATEGORIES_ORIGINAL_KEY,
  MAJOR_PRIVILEGE_CATEGORIES_KEY,
  ...(DICT_CHECKLIST_FIELD_MAP.PrivacyProfile_558 ?? []).map((spec) => spec.structuredKey),
];

/**
 * mergeMajorPrivilegeCategoryPicks folds the "Major Privilege Category" multi-select's own current picks
 * (`MAJOR_PRIVILEGE_CATEGORIES_KEY`, written back by `collectStructuredPayload`'s `'lookupmulti'` branch)
 * into `Categories` — additive only: a pick not already present (by OID) from the privilege rows becomes
 * a new bare `{ Category, IndividualPrivileges: [] }` entry, so unchecking a category here never deletes
 * privilege data an edit to the "Qualified Privilege" accordion put there. This is the *only* place a
 * category with no privileges yet can be added — the accordion's own rows have no category picker of
 * their own (see the "Qualified Privilege" `GridFieldSpec`'s own comment).
 */
const mergeMajorPrivilegeCategoryPicks = (
  categories: SpecialtyCategory[],
  picks: { Category?: DictTermRef }[]
): SpecialtyCategory[] => {
  const existingOids = new Set(categories.map((category) => category.Category?.OID).filter((oid): oid is number => !!oid));
  const additions = picks
    .filter((pick): pick is { Category: DictTermRef } => !!pick.Category?.OID && !existingOids.has(pick.Category.OID))
    .map((pick) => ({ Category: pick.Category, IndividualPrivileges: [] }));
  return [...categories, ...additions];
};

/**
 * finalizeStructuredPayload turns `collectStructuredPayload`'s output into the body the dictionary's own SET
 * endpoint actually accepts: whatever nested structure a flattened row set has to be rebuilt into first
 * (CredSpecialty's `Categories`), then every synthetic render-only key removed. Payer's own version rows are
 * saved through a separate call (`buildPayerVersionSavePayload`), so they are read off the *collected*
 * payload before this runs, not after.
 */
export const finalizeStructuredPayload = (
  dictNum: Dictionary,
  collected: StructuredDictResponse
): StructuredDictResponse => {
  const payload: StructuredDictResponse = { ...collected };

  if (dictNum === 'CredSpecialty_245') {
    const picks = (collected[MAJOR_PRIVILEGE_CATEGORIES_KEY] as { Category?: DictTermRef }[]) ?? [];
    // A "Qualified Privilege" row has no category picker of its own (see that `GridFieldSpec`'s own
    // comment) — its `Category` only ever arrives pre-filled from *existing* server data
    // (`mergeSpecialtyPrivilegeRows`). On a brand-new term (Add Term) there is no existing data, so every
    // row the user adds carries no `Category` at all, and `buildSpecialtyCategories` — correctly, for the
    // case where a row's own category really is ambiguous — drops any row without one. Confirmed live:
    // this silently discarded every "Qualified Privilege" row on Add Term. With exactly one category
    // picked (the common case: one specialty, one privilege category), that's unambiguous — fall back to
    // it for any row missing its own `Category` before grouping, rather than dropping the row.
    const rows = (collected[SPECIALTY_PRIVILEGE_ROWS_KEY] as { Category?: DictTermRef }[] | undefined) ?? [];
    const fallbackCategory = picks.length === 1 ? picks[0]?.Category : undefined;
    const patchedCollected =
      fallbackCategory && rows.some((row) => !row?.Category?.OID)
        ? {
            ...collected,
            [SPECIALTY_PRIVILEGE_ROWS_KEY]: rows.map((row) => (row?.Category?.OID ? row : { ...row, Category: fallbackCategory })),
          }
        : collected;
    const rowDrivenCategories = buildSpecialtyCategories(patchedCollected);
    payload.Categories = mergeMajorPrivilegeCategoryPicks(rowDrivenCategories, picks);
  }

  for (const key of SYNTHETIC_STRUCTURED_KEYS) {
    delete payload[key];
  }

  return payload;
};

/**
 * STRUCTURED_DICT_HANDLERS maps each special-maintenance dictionary to its GET/SAVE pair. Agency and
 * Providers are included here too — their structured data goes through the same generic mechanism as
 * everything else rather than a hand-written per-dictionary panel.
 */
export const STRUCTURED_DICT_HANDLERS: Partial<
  Record<
    Dictionary,
    {
      get: (service: DictionaryService, oid: number, inquiry: boolean) => Observable<StructuredDictResponse>;
      save: (service: DictionaryService, payload: StructuredDictResponse) => Observable<StructuredDictResponse>;
    }
  >
> = {
  Agency_513: {
    get: (service, oid) => service.dictMaintAgencyGet(oid),
    save: (service, payload) => service.saveDictMaintAgency(payload),
  },
  Providers_1: {
    get: (service, oid) => service.dictMaintProviderGet(oid),
    save: (service, payload) => service.saveDictMaintProvider(payload),
  },
  PrivacyProfile_558: {
    get: (service, oid) => service.dictMaintPrivacyProfileGet(oid),
    save: (service, payload) => service.saveDictMaintPrivacyProfile(payload),
  },
  HCMAssignMethodRules_172: {
    get: (service, oid) => service.dictMaintHCMRuleGet(oid),
    save: (service, payload) => service.saveDictMaintHCMRule(payload),
  },
  CredAttendeesOthers_81: {
    get: (service, oid) => service.dictMaintAttendeesOthersGet(oid),
    save: (service, payload) => service.saveDictMaintAttendeesOthers(payload),
  },
  CredPractice_271: {
    get: (service, oid, inquiry) => service.dictMaintPracticeGet(oid, inquiry),
    save: (service, payload) => service.saveDictMaintPractice(payload),
  },
  CredMajorPrivilege_127: {
    get: (service, oid, inquiry) => service.dictMaintMajorPrivilegeGet(oid, inquiry),
    save: (service, payload) => service.saveDictMaintMajorPrivilege(payload),
  },
  CredIndividualPriv_126: {
    get: (service, oid) => service.dictMaintIndividualPrivilegeGet(oid),
    save: (service, payload) => service.saveDictMaintIndividualPrivilege(payload),
  },
  Payer_31: {
    get: (service, oid, inquiry) => service.dictMaintPayerGet(oid, inquiry),
    save: (service, payload) => service.saveDictMaintPayer(payload),
  },
  Facility_501: {
    get: (service, oid) => service.dictMaintFacilityGet(oid),
    save: (service, payload) => service.saveDictMaintFacility(payload),
  },
  CredOrganization_249: {
    get: (service, oid, inquiry) => service.dictMaintOrganizationGet(oid, inquiry),
    save: (service, payload) => service.saveDictMaintOrganization(payload),
  },
  CredSpecialty_245: {
    get: (service, oid, inquiry) => service.dictMaintSpecialtiesGet(oid, inquiry),
    save: (service, payload) => service.saveDictMaintSpecialties(payload),
  },
  CredContractType_651: {
    get: (service, oid) => service.dictMaintContractTypeGet(oid),
    save: (service, payload) => service.saveDictMaintContractType(payload),
  },
};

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
  'checklist',
  'comment',
  'grid',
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

/**
 * descriptionFieldIndexFor resolves which `Fields[]` slot actually holds the description text for one
 * response. `DESCRIPTION_FIELD_INDEX` is right for almost every dictionary regardless of that slot's own
 * `Label` — but on Agency, `Fields[1]` is a genuine field of its own, "External Code" (FieldID 15,
 * confirmed from a real `maintget` response), and Description was one slot further along on that term.
 * Nothing here assumes it stays at that slot on every term: a field literally labelled "Description"
 * anywhere past `Code` wins over the fixed position, the same "classify by label, not position"
 * rule `SPECIAL_DICT_SECTION_PATTERNS` already applies to every other field on these dictionaries.
 */
export const descriptionFieldIndexFor = (fields: BaseField[] | undefined): number => {
  const labelled = (fields ?? []).findIndex(
    (f, index) => index !== CODE_FIELD_INDEX && normalizeLabel(f?.Label) === 'description'
  );
  return labelled >= 0 ? labelled : DESCRIPTION_FIELD_INDEX;
};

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

/** Fields whose Y/N radio must also offer a Blank option, matched on label (the server sends no distinct type). */
const BLANK_OPTION_LABELS = ['denial term'];

const needsBlankOption = (field: BaseField): boolean => {
  const label = (field?.Label ?? '').trim().toLowerCase();
  return BLANK_OPTION_LABELS.some((prefix) => label.startsWith(prefix));
};

/** baseOptionsFor prefers the server's SelectItems and only then the per-type fallback. */
const baseOptionsFor = (field: BaseField, kind: DictMaintRenderKind): { key: string; text: string }[] => {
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
 * optionsFor resolves the option list, then appends Blank for the label-listed fields that lack one,
 * so the user can clear a previously answered Y/N.
 */
const optionsFor = (field: BaseField, kind: DictMaintRenderKind): { key: string; text: string }[] => {
  const options = baseOptionsFor(field, kind);
  if ((kind === 'tristate' || kind === 'radio') && needsBlankOption(field) && !options.some((option) => option.key === '')) {
    return [...options, { key: '', text: 'Blank' }];
  }
  return options;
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
    case 'numeric': {
      // Set default value of 2 for Minimum Characters Required for Last Name Lookup when no value or value is 0
      const fieldValue = value?.Name ?? '';
      if (renderField.structuredKey === 'MinCharsForLastnameLookup' && (!fieldValue || fieldValue === '0')) {
        return '2';
      }
      return fieldValue;
    }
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
 * applyPendingMultiRowValues seeds a restored repeating field's *source* data — `field.Values` for
 * `'lookupmulti'`/`'textmulti'`, `gridRows` for `'grid'` — before `buildDynamicFieldsForm` runs.
 * `patchValue` alone can't grow the empty `FormArray` these three kinds start with: the rendering control
 * (`cm-dictionarymultr`/`cm-multitext`) or `buildGridControl` is what actually creates each row's
 * controls, reading straight from this source data, so the restored rows have to land there first.
 * `'checklist'` needs no entry here — its `FormArray` is already the right length at build time (one
 * control per `checklistItems` row, from server metadata), so a plain post-build `patchValue` reaches it.
 *
 * Only ever called from a legitimate session-storage restore (`pendingSidebarFormValuesReady` gates the
 * caller); `pendingValues` is `null` on every other path, in which case this is a no-op.
 */
export const applyPendingMultiRowValues = (
  renderFields: DictMaintRenderField[],
  pendingValues: Record<string, unknown> | null
): void => {
  if (!pendingValues) {
    return;
  }
  for (const renderField of renderFields) {
    const stored = pendingValues[renderField.key];
    if (!Array.isArray(stored)) {
      continue;
    }
    const rows = stored as Record<string, unknown>[];
    if (renderField.kind === 'lookupmulti' || renderField.kind === 'textmulti') {
      const valueKey = renderField.key;
      renderField.field = {
        ...renderField.field,
        Values: rows.map((row) =>
          renderField.kind === 'lookupmulti'
            ? ((row?.[valueKey] as DictTerm | null) ?? { OID: 0, Name: '' })
            : { OID: 0, Name: (row?.[valueKey] as string) ?? '' }
        ),
      };
    } else if (renderField.kind === 'grid') {
      renderField.gridRows = rows;
    }
  }
};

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
        ? // The whole DictTerm lands in the value column, so it starts null rather than ''. The name
          // column still needs the cache-character check: it holds whatever the user actually typed
          // into the picker until a real dictionary term is selected over it (`cm-dictionarymultr`'s own
          // `dictDisplayValue`, built from this same key — see `DynamicPanelComponent.multiRowError`,
          // which is where this surfaces, since that control's own file carries no error display today).
          { [valueKey]: [null], [nameKey]: ['', validators.noInvalidCacheCharacters()] }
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

  // Structured-*only* data has nowhere real to go here — a repeating row set (`'grid'`/`'checklist'`,
  // which has no `Values` shape at all) and a field with no `BaseField` counterpart at all
  // (`buildMissingStructuredFields`, `Tag: '__missing__'`, excluded from the generic payload) both save
  // through the structured endpoint instead (`collectStructuredPayload`), so whatever synthetic or
  // original `Values` they carry round-trip through here untouched, same as `'unsupported'` always has.
  //
  // A *real* `dictMaintGet` field that merely also round-trips through the structured save
  // (`DICT_EXISTING_FIELD_STRUCTURED_MAP`) does not belong in that set: it is in the generic payload too,
  // and skipping it here sent the value the structured GET originally returned instead of the edited one.
  const isStructuredOnly =
    renderField.kind === 'grid' ||
    renderField.kind === 'checklist' ||
    renderField.field?.Tag === MISSING_FIELD_TAG;
  if (renderField.structuredKey && isStructuredOnly) {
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

/**
 * Per-dictionary override of the Description max length above. Requested per dictionary: Privacy
 * Profile's own Description is 50 characters, Agency's is 60 — both narrower than legacy's generic
 * 200, so they need their own entry rather than sharing the default.
 */
const DICT_DESCRIPTION_MAX_LENGTH: Partial<Record<Dictionary, number>> = {
  Providers_1: 60,
  Employees_7: 200,
  Payer_31: 60,
  Formulary_47: 60,
  CredAttendeesOthers_81: 60,
  CredIndividualPriv_126: 200,
  CredMajorPrivilege_127: 200,
  HCMAssignMethodRules_172: 60,
  CredSpecialty_245: 60,
  CredOrganization_249: 200,
  CredPractice_271: 200,
  CredDocumentGroup_273: 30,
  CredDocumentDefns_284: 30,
  Facility_501: 60,
  Agency_513: 60,
  PrivacyProfile_558: 50,
  CredContractType_651: 60,
};

/** descriptionMaxLengthFor resolves one dictionary's own Description max length, falling back to the
 * legacy default (`DESCRIPTION_MAX_LENGTH`) for every dictionary with no override configured above. */
export const descriptionMaxLengthFor = (dictNum: Dictionary | undefined): number =>
  (dictNum && DICT_DESCRIPTION_MAX_LENGTH[dictNum]) || DESCRIPTION_MAX_LENGTH;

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

  // Field-specific validators based on label patterns — apply only if value is non-empty (allow blanks
  // for optional fields) and only when there's actual content to validate.
  const label = renderField.field?.Label ?? '';
  if (renderField.kind === 'text' && label) {
    if (/zip\s*code|zip/i.test(label)) {
      // Zip code: allow empty for optional, validate format when present
      result.push((control) => {
        const val = control.value?.trim();
        return val ? Validators.pattern(/^\d{5}(-\d{4})?$/)(control) : null;
      });
    } else if (/e-?mail/i.test(label)) {
      result.push(validators.emailValidator());
    } else if (/^url$/i.test(label)) {
      // Exact label match — Payer's URL field only, not Facility's "Website/URL" or similar.
      result.push(validators.validateURL());
    }
  }

  // Numeric field validation - only allow numeric characters
  if (renderField.kind === 'numeric') {
    result.push((control) => {
      const val = control.value;
      if (val === '' || val === null || val === undefined) {
        return null;
      }
      const str = String(val).trim();
      // Check if it contains only numeric characters (and optional decimal point)
      if (!/^\d+(\.\d+)?$/.test(str)) {
        return { message: 'Only numeric values are allowed' };
      }
      const num = Number(str);
      return Number.isFinite(num) && num >= 0
        ? null
        : { message: 'Negative values are not allowed' };
    });
  }

  // PrivacyProfile's own two "Minimum Characters Required for ... Lookup" fields:
  // MinCharsForLastnameLookup: bounds 2-99, MinCharsForFirstnameLookup: bounds 0-99
  const structuredKey = renderField.structuredKey ?? '';
  if (renderField.kind === 'numeric' && /^MinCharsFor(Lastname|Firstname)Lookup$/.test(structuredKey)) {
    const range = structuredKey === 'MinCharsForLastnameLookup' ? { min: 2, max: 99 } : { min: 0, max: 99 };
    result.push((control) => {
      const val = control.value;
      if (val === '' || val === null || val === undefined) {
        return null;
      }
      const num = Number(val);
      return Number.isFinite(num) && num >= range.min && num <= range.max
        ? null
        : { message: `Enter a number from ${range.min} to ${range.max}` };
    });
  }

  // Bed count fields (TotalBeds, MedicareBeds, PrivateBeds) - maxlength 8 characters
  if (renderField.kind === 'numeric' && /^(TotalBeds|MedicareBeds|PrivateBeds)$/.test(renderField.structuredKey ?? '')) {
    result.push((control) => {
      const val = control.value;
      if (val === '' || val === null || val === undefined) {
        return null;
      }
      const str = String(val);
      return str.length <= 8
        ? null
        : { message: 'Maximum 8 characters allowed' };
    });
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
    // check), and registering it here is what carries the mandatory/duplicate validators across that
    // rebuild — Angular composes the array below into one `.validator` function, which is exactly what
    // `cm-dictionarymultr`/`cm-multitext` read back and reapply to the FormArray they rebuild.
    if (isMultiKind(renderField.kind)) {
      prepareMultiValue(renderField, validators);
      const multiValidators: ValidatorFn[] = [];
      if (renderField.field?.Mandatory) {
        multiValidators.push(multiRequired);
      }
      // Only a lookup row carries a DictTerm (`noDuplicateValidator` reads `item[key]?.OID`) — a
      // `'textmulti'` row is a plain string, so duplicate text entries aren't in scope here.
      if (renderField.kind === 'lookupmulti') {
        multiValidators.push(validators.noDuplicateValidator(renderField.key));
      }
      group.addControl(renderField.key, new UntypedFormArray([], multiValidators));
      continue;
    }

    // Unlike the repeating kinds above, a `'grid'` field's rows come from `injectStructuredGrids`, not
    // from a control that rebuilds itself — the array is populated here, once, from that data.
    if (renderField.kind === 'grid') {
      group.addControl(renderField.key, buildGridControl(renderField, validators));
      continue;
    }

    // A `'checklist'` field is a plain `boolean[]`, one entry per `checklistItems` row — no row shape to
    // build a `FormGroup` from, unlike `'grid'`.
    if (renderField.kind === 'checklist') {
      group.addControl(
        renderField.key,
        new UntypedFormArray((renderField.checklistItems ?? []).map((item) => new UntypedFormControl(item.checked)))
      );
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
 * @param descriptionMaxLength this dictionary's own Description max length — see `descriptionMaxLengthFor`;
 * defaults to the legacy constant for a caller that has none to pass
 */
export const buildTermForm = (
  renderFields: DictMaintRenderField[],
  description: string,
  code: string,
  maximumCodeLength: number,
  validators: CMValidators,
  descriptionMaxLength: number = DESCRIPTION_MAX_LENGTH
): UntypedFormGroup => {
  const group = new UntypedFormGroup({
    [CODE_KEY]: new UntypedFormControl(code ?? '', [
      Validators.required,
      validators.noInvalidCacheCharacters(),
      ...(maximumCodeLength > 0 ? [Validators.maxLength(maximumCodeLength)] : []),
    ]),
    [DESCRIPTION_KEY]: new UntypedFormControl(description ?? '', [
      Validators.required,
      Validators.maxLength(descriptionMaxLength),
      validators.noInvalidCacheCharacters(),
    ]),
  });

  addDynamicControls(group, renderFields, validators);

  return group;
};
