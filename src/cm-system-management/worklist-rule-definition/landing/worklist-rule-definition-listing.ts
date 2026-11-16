import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import {
  Dictionary,
  DictDisplayFields,
  DictFilter,
  DictLookupParameters,
  DictLookupResults,
  DictSearchIndices,
  DictTerm,
  SmarTrackRules,
} from 'projects/cm-midas-api';
import {
  buildSmarTrackFilterParameter,
  buildSmarTrackSearch,
  mapSmarTrackListRows,
  SMARTRACK_ALL_STATUSES_KEY,
  SMARTRACK_ALL_TYPES_KEY,
  SMARTRACK_STATUS_FILTER_OPTIONS,
  smarTrackStatusSeverity,
  stashSessionValue,
  takeSessionValue,
} from 'src/cm-core/classes/smartrack-definition-listing';
import { ListingColumn } from 'src/cm-core/layout/listing-page/listing-page.types';
import {
  WorklistRuleAssignee,
  WorklistRuleCopyHandoff,
  WorklistRuleListFilters,
  WorklistRuleListRow,
  WorklistRulePreLoad,
} from 'src/cm-model/worklist-rule-definition';

/**
 * Worklist / Rule Definition (STDW) listing — the pure pieces of the landing: the lookup parameters, the response →
 * row mapping, the columns and the hand-offs to the editor. The Worklist configuration of the shared SmarTrack
 * definition listing helpers (`src/cm-core/classes/smartrack-definition-listing.ts`), which Indicator Definition
 * also uses.
 *
 * **Contract (ADO US 1776379, deployed and verified on CMDEV1 / Q97MDHIDBCM32):** the list reads the generic
 * `POST api/Core/dictionarylookup` — the same call the Indicator Definition listing makes — with
 * `{ DictNum: SmarTrackRules_136, Filter: WorklistDefnList, DisplayFields: WorklistDefnList,
 * FilterParameter: "TypeCode^Status", Input, PageSize, MaxToReturn }`. Paging rides the lookup's `WorkID` cursor
 * (`dictionary/page`), as Indicator Definition pages. It replaces legacy's "Rule to Edit:" lookup
 * (`WorklistRuleDefn.vb` L298-300; D-24).
 */

/**
 * The rules dictionary. The US image calls it "SmarTrackActions (dict 236)" — that did not work on CMDEV1; FileMan
 * file 236 is the `SmarTrackRules_136` `Dictionary` enum member (`_236` is `CMESponsors_236`), as Indicator
 * Definition found by test.
 */
export const WORKLIST_RULE_LIST_DICT: Dictionary = Dictionary.SmarTrackRules136;

export const WORKLIST_RULE_LIST_PAGE_SIZES = [10, 25, 50, 100];
export const WORKLIST_RULE_LIST_DEFAULT_PAGE_SIZE = 25;

export const ALL_TYPES_KEY = SMARTRACK_ALL_TYPES_KEY;
export const ALL_STATUSES_KEY = SMARTRACK_ALL_STATUSES_KEY;
export const WORKLIST_RULE_STATUS_FILTER_OPTIONS = SMARTRACK_STATUS_FILTER_OPTIONS;

/**
 * The Type filter's radio buttons, keys hard-coded per US 1776379 ("W = Worklist, F = Focus, P = Patient Tracking");
 * the text matches the Type column's wording (`ruleTypeText`).
 */
export const WORKLIST_RULE_TYPE_FILTER_OPTIONS: ISymplRadioGroupOption[] = [
  { key: ALL_TYPES_KEY, text: 'All types' },
  { key: 'W', text: 'Worklist rule' },
  { key: 'F', text: 'Focus rule' },
  { key: 'P', text: 'Patient tracking list' },
];

export const NO_WORKLIST_RULE_FILTERS: WorklistRuleListFilters = { type: '', status: '' };

/**
 * `TypeCode^Status[^AssigneeOID]` — the shared two-piece parameter, plus the assignee's OID as piece 3 when one is
 * picked. With no assignee the two-piece form is sent unchanged (verified on CMDEV1 to list every assignee).
 */
export const buildWorklistRuleFilterParameter = (filters: WorklistRuleListFilters): string => {
  const base = buildSmarTrackFilterParameter(filters);
  return filters.assigneeOid && filters.assigneeOid > 0 ? `${base}^${filters.assigneeOid}` : base;
};

/** Set above the expected count of assignees; the dropdown filters server-side as the user types. */
export const WORKLIST_ASSIGNEE_MAX_TO_RETURN = 1000;
export const WORKLIST_ASSIGNEE_DICT: Dictionary = Dictionary.WorklistAssignees;

/**
 * The "Search by assignee" lookup: `WorklistAssignees` / `WorklistAssignee` (ENUM -918, added on CMDEV1), indexed
 * on `Name`. `Input` is the typed text as a `[`-prefixed *contains* term (`buildSmarTrackSearch`), so a first name
 * matches "Last,First" too — a bare term is a starts-with on the index (AB#1788922). A blank box lists every
 * assignee that owns a rule.
 *
 * `FilterParameter` narrows the list and its rule counts to what the grid shows (AB#1788922): `Type^Status^Search`,
 * never the grid's own `Type^Status^AssigneeOID` — the picked assignee is not sent, or the list would collapse to
 * that one person. Piece 3 is the grid's search exactly as the grid sends it as `Input` (`buildSmarTrackSearch`,
 * `?` for all), so the server matches the same rules the grid lists.
 */
export const buildWorklistAssigneeFilterParameter = (filters: WorklistRuleListFilters, gridSearch: string): string =>
  `${buildSmarTrackFilterParameter(filters)}^${buildSmarTrackSearch(gridSearch)}`;

export const worklistAssigneeParameters = (
  term: string,
  filters: WorklistRuleListFilters = NO_WORKLIST_RULE_FILTERS,
  gridSearch = ''
): DictLookupParameters => {
  const text = `${term ?? ''}`.trim();
  return {
    DisplayFields: DictDisplayFields.WorklistAssignee,
    SearchIndices: DictSearchIndices.Name,
    Input: text ? buildSmarTrackSearch(text) : '',
    FilterParameter: buildWorklistAssigneeFilterParameter(filters, gridSearch),
    PageSize: WORKLIST_ASSIGNEE_MAX_TO_RETURN,
    MaxToReturn: WORKLIST_ASSIGNEE_MAX_TO_RETURN,
  };
};

/** Maps the assignee lookup (`Results.Dict[]`: `OID`, `Assignee`, `Rules`) to dropdown entries; blank names drop out. */
export const toWorklistAssignees = (response: DictLookupResults | null | undefined): WorklistRuleAssignee[] => {
  const dict = (response?.Results as { Dict?: Record<string, unknown>[] } | null)?.Dict ?? [];
  return dict
    .map((entry) => ({
      OID: Number(entry?.OID) || 0,
      Name: `${entry?.Assignee ?? entry?.DisplayValue ?? ''}`.trim(),
      Rules: Number(entry?.Rules) || 0,
    }))
    .filter((assignee) => assignee.OID > 0 && !!assignee.Name);
};

/** "3 rules" / "1 rule" — the dropdown's right-hand text. */
export const assigneeRulesText = (rules: number): string => `${rules} ${rules === 1 ? 'rule' : 'rules'}`;

/**
 * The `DictLookupParameters` the landing sends. **No `FunctionCode`**: for Indicator Definition it made the server
 * answer with the default Code/Description columns instead of the custom set. `Input` is the search text as a
 * contains term on Name + Code (`?` for all).
 *
 * **`SearchIndices`:** an unsearched list (`Input` `?`) is sent on the `Name` index. Left to the server's default
 * it walks the Name and the Code index and returns every rule twice (same OID, once per index; verified on CMDEV1:
 * 555 rows against 282), so `NumResults` and the grid are doubled. A typed term is sent on `NameCode` so it matches
 * a rule's Name or its Code, as Indicator Definition searches.
 */
export const worklistRuleListParameters = (
  term: string,
  pageSize: number,
  filters: WorklistRuleListFilters = NO_WORKLIST_RULE_FILTERS,
  maxToReturn?: number
): DictLookupParameters => {
  const input = buildSmarTrackSearch(term);
  return {
    Filter: DictFilter.WorklistDefnList,
    FilterParameter: buildWorklistRuleFilterParameter(filters),
    DisplayFields: DictDisplayFields.WorklistDefnList,
    Input: input,
    SearchIndices: input === '?' ? DictSearchIndices.Name : DictSearchIndices.NameCode,
    PageSize: pageSize,
    ...(maxToReturn ? { MaxToReturn: maxToReturn } : {}),
  };
};

/** `ColumnHeaders` name → row field. Mapped by name, never by position. */
const HEADER_FIELDS: Readonly<Record<string, keyof WorklistRuleListRow>> = {
  Name: 'Name',
  Code: 'Code',
  Type: 'Type',
  Assignee: 'Assignee',
  Monitoring: 'Monitoring',
  // Matches `AutoComplete` / `Auto-complete` / `AutocompleteWL` too (normalized, prefix match).
  'Auto Complete': 'AutoComplete',
  Status: 'Status',
  'Last Modified': 'LastModified',
};

const emptyRow = (): WorklistRuleListRow => ({
  OID: 0,
  Name: '',
  Code: '',
  Type: '',
  Assignee: '',
  Monitoring: '',
  AutoComplete: '',
  Status: '',
  LastModified: '',
});

/** Maps a lookup page to rows; `fallbackHeaders` are the first page's, for a page response that omits them. */
export const toWorklistRuleRows = (
  response: DictLookupResults | null | undefined,
  fallbackHeaders: readonly string[] = []
): WorklistRuleListRow[] =>
  mapSmarTrackListRows<WorklistRuleListRow>(response, HEADER_FIELDS, emptyRow, fallbackHeaders, 'Worklist / Rule Definition listing');

const dash = (value: unknown): string => `${value ?? ''}`.trim() || '—';

/** The Type column's wording for the lookup's Type value; anything else shows verbatim. */
const TYPE_TEXT: Readonly<Record<string, string>> = {
  worklist: 'Worklist Rule',
  focus: 'Focus Rule',
  'patient tracking': 'Patient Tracking List',
};

export const ruleTypeText = (value: unknown): string => {
  const text = `${value ?? ''}`.trim();
  return TYPE_TEXT[text.toLowerCase()] ?? text;
};

/**
 * The `AutocompleteWL` flag as Yes / No. IRIS leaves the flag blank on a rule never saved with the box ticked, so a
 * blank on a Worklist rule is No (the editor reads it the same way, `!!rule.AutocompleteWL`). Focus / Patient Tracking
 * rules have no such setting (`showAutoComplete: isWorklist`) and always show a dash, even when the lookup sends a
 * flag for them — as does a blank or unknown type, since the setting only exists on Worklist rules. Any other flag
 * value on a Worklist rule shows verbatim.
 */
export const autoCompleteText = (value: unknown, type?: unknown): string => {
  if (`${type ?? ''}`.trim().toLowerCase() !== 'worklist') {
    return '—';
  }
  const text = `${value ?? ''}`.trim();
  const flag = text.toLowerCase();
  if (['1', 'y', 'yes', 'true'].includes(flag)) {
    return 'Yes';
  }
  if (['0', 'n', 'no', 'false'].includes(flag)) {
    return 'No';
  }
  return text || 'No';
};

/** The landing columns: Name, Code, Type, Assignee, Monitoring, Auto-complete, Status, Last Modified (US 1776379 response + the assignee filter's column). */
export const WORKLIST_RULE_LIST_COLUMNS: ListingColumn[] = [
  { field: 'Name', header: 'Name', type: 'link', dataType: 'string' }, // no width: absorbs what the other columns and the fixed Actions column leave (as Indicator Definition)
  { field: 'Code', header: 'Code', type: 'text', width: '7%', dataType: 'string' },
  {
    field: 'Type',
    header: 'Type',
    type: 'text',
    width: '11%',
    dataType: 'string',
    value: (row: unknown) => ruleTypeText((row as WorklistRuleListRow)?.Type),
  },
  {
    field: 'Assignee',
    header: 'Assignee',
    type: 'text',
    width: '12%',
    dataType: 'string',
    // Unassigned rules come back blank.
    value: (row: unknown) => dash((row as WorklistRuleListRow)?.Assignee),
  },
  {
    field: 'Monitoring',
    header: 'Monitoring',
    type: 'text',
    width: '8%',
    dataType: 'string',
    // Registrant / Encounter / Module / Multiples, or blank (IRIS lists Indicator / Elapsed Time rules blank).
    value: (row: unknown) => dash((row as WorklistRuleListRow)?.Monitoring),
  },
  {
    field: 'AutoComplete',
    header: 'Auto-complete',
    type: 'text',
    // Wider than Monitoring / Status: the longer caption plus the sort icon overflows 8%.
    width: '10%',
    dataType: 'string',
    value: (row: unknown) => autoCompleteText((row as WorklistRuleListRow)?.AutoComplete, (row as WorklistRuleListRow)?.Type),
  },
  {
    field: 'Status',
    header: 'Status',
    type: 'status-tag',
    width: '8%',
    dataType: 'string',
    tagSeverity: (value: unknown) => smarTrackStatusSeverity(value),
    emptyText: '—',
  },
  { field: 'LastModified', header: 'Last Modified', type: 'date', width: '10%', dataType: 'date' },
];

/** Whether the row's server-supplied Status column indicates an active rule. */
export const isActiveWorklistRuleRow = (row: WorklistRuleListRow | null | undefined): boolean =>
  `${row?.Status ?? ''}`.trim().toLowerCase() === 'active';

// ---------------------------------------------------------------------------
// Hand-offs (landing → editor pill). Session storage, not a query param: the query string is stripped on
// pill restore, and the editor reads each one once on init.
// ---------------------------------------------------------------------------

const COPY_KEY_PREFIX = 'WorklistRuleDefinitionCopy|';
const PRE_LOAD_KEY_PREFIX = 'WorklistRuleDefinitionPreLoad|';

export const stashWorklistRuleCopy = (nonce: number, source: SmarTrackRules, from: DictTerm | null = null): void =>
  stashSessionValue(COPY_KEY_PREFIX, nonce, { source: source ?? {}, from } as WorklistRuleCopyHandoff);

export const takeWorklistRuleCopy = (nonce: number): WorklistRuleCopyHandoff | null =>
  nonce ? takeSessionValue<WorklistRuleCopyHandoff>(COPY_KEY_PREFIX, nonce) : null;

export const stashWorklistRulePreLoad = (oid: number, data: WorklistRulePreLoad): void =>
  stashSessionValue(PRE_LOAD_KEY_PREFIX, oid, data);

export const takeWorklistRulePreLoad = (oid: number): WorklistRulePreLoad | null =>
  oid > 0 ? takeSessionValue<WorklistRulePreLoad>(PRE_LOAD_KEY_PREFIX, oid) : null;
