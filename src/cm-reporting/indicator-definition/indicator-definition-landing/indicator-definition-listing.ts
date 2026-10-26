import { ISymplDropdownOption, ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  Dictionary,
  DictDisplayFields,
  DictTerm,
  DictFilter,
  DictLookupParameters,
  DictLookupResults,
  DictSearchIndices,
  SmarTrackRules,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { messageHtml } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.messages';
import { ListingColumn, ListingTagSeverity } from 'src/cm-core/layout/listing-page/listing-page.types';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { IndicatorListRow } from 'src/cm-model/indicator-definition';

/**
 * Indicator Definition (STDF) listing (15.10b) — the pure pieces of the landing: the lookup parameters, the
 * response → row mapping, the column config and the Copy hand-off to the editor.
 *
 * The list replaces legacy's "Indicator to Edit:" `DictLookup` (`IndicatorRuleDefn.vb:236-285`) and reads the
 * same generic lookup, `DictLookupExecute`, with the backend's new display-field set.
 */

/**
 * The indicator dictionary. Legacy `dicIndicator.Dictionary = SmarTrackRules_136` (`IndicatorRuleDefn.vb:258`).
 * The user story said "236", but `_236` is `CMESponsors_236` in every `Dictionary` enum, and a bare `236` is
 * read by the WebAPI as an enum *position*. Resolved by test on 2026-10-13 (engg-task D-11 / OQ-1).
 */
export const INDICATOR_LIST_DICT: Dictionary = Dictionary.SmarTrackRules136;

/** Page sizes offered by the pager; 25 is the default (engg-task OQ-4). */
export const INDICATOR_LIST_PAGE_SIZES = [10, 25, 50, 100];
export const INDICATOR_LIST_DEFAULT_PAGE_SIZE = 25;

/**
 * The search box's text as a lookup `Input`, following legacy's `DictLookup` grammar (`DLUcontrol.vb`,
 * `frmExpandedDLU.vb BuildInputString`): `?` (or `/`, or a blank box) lists everything; a `[` anywhere
 * (`[x` contains, `A[B` starts with A and contains B) and a leading `]` (is-like) are the user's own syntax and
 * pass through; any other text is sent as a `[`-prefixed *contains* term, because one box searches name **or**
 * code (backend note: `[searchText` is contains on Name+Code). `SearchColumn: 'Both'` is deliberately NOT sent:
 * `CoreController.dictionarylookup` then re-sorts only the first page's rows and overwrites `NumResults` with that
 * page's row count, so the pager showed "1 - 10 of 10" and could never reach page 2.
 */
export const buildIndicatorSearch = (term: string | null | undefined): string => {
  const value = `${term ?? ''}`.trim();
  if (!value || value === '/' || value === '?') {
    return '?';
  }
  return value.includes('[') || value.startsWith(']') ? value : `[${value}`;
};

/** Like `ALL_STATUSES_KEY`, "all types" gets a real key so the radio group shows it selected; it maps to a blank `TypeCode`. */
export const ALL_TYPES_KEY = 'all';

/** The Type filter's radio buttons. Hardcoded, not a dictionary lookup (backend note); `key` is the `TypeCode`. */
export const INDICATOR_TYPE_FILTER_OPTIONS: ISymplRadioGroupOption[] = [
  { key: ALL_TYPES_KEY, text: 'All types' },
  { key: 'C', text: 'Count' },
  { key: 'S', text: 'Sum' },
  { key: 'R', text: 'Rate' },
  { key: 'D', text: 'Days at Risk' },
  { key: 'M', text: 'Manual' },
];

/** Rate and Manual indicators show no status, so the Status filter is not offered for them (AB#1786742). */
const STATUSLESS_INDICATOR_TYPES = ['R', 'M'];

export const indicatorTypeHasStatus = (type: string): boolean => !STATUSLESS_INDICATOR_TYPES.includes(type);

/** Alloy's dropdown shows no selection for an empty key, so "all" has a real key that maps to a blank `Status`. */
export const ALL_STATUSES_KEY = 'all';

/** The Status filter's options; `Active` / `Inactive` are sent as-is. */
export const INDICATOR_STATUS_FILTER_OPTIONS: ISymplDropdownOption[] = [
  { key: ALL_STATUSES_KEY, text: 'All statuses' },
  { key: 'Active', text: 'Active' },
  { key: 'Inactive', text: 'Inactive' },
];

/** The listing's filter selection; an empty string means "all". */
export interface IndicatorListFilters {
  type: string;
  status: string;
}

export const NO_INDICATOR_FILTERS: IndicatorListFilters = { type: '', status: '' };

export const hasIndicatorFilters = (filters: IndicatorListFilters): boolean => !!(filters.type || filters.status);

/** `TypeCode^Status` — e.g. `C^`, `^Active`, `C^Active`; `^` for all (backend note). */
export const buildIndicatorFilterParameter = (filters: IndicatorListFilters): string =>
  `${filters.type ?? ''}^${filters.status ?? ''}`;

/**
 * The `DictLookupParameters` the listing sends (engg-task A1; verified on CMDEV1 2026-10-13). No `FunctionCode`:
 * the verified request omits it (legacy's `dicIndicator` sets none), and with it the server answered with the
 * default Code/Description columns instead of the `IndicatorDefnList` set. The Type/Status filters ride in
 * `FilterParameter` under the `IndicatorDefnList` filter.
 */
export const indicatorListParameters = (
  term: string,
  pageSize: number,
  maxToReturn?: number,
  filters: IndicatorListFilters = NO_INDICATOR_FILTERS
): DictLookupParameters => {
  const input = buildIndicatorSearch(term);
  return {
    Filter: DictFilter.IndicatorDefnList,
    FilterParameter: buildIndicatorFilterParameter(filters),
    DisplayFields: DictDisplayFields.IndicatorDefnList,
    Input: input,
    // A blank search lists by Name; typed text/code searches Name+Code (`NameCode`).
    SearchIndices: input === '?' ? DictSearchIndices.Name : DictSearchIndices.NameCode,
    PageSize: pageSize,
    ...(maxToReturn ? { MaxToReturn: maxToReturn } : {}),
  };
};

/** `ColumnHeaders` name → row field. Mapped by name, never by position (engg-task A1). */
const HEADER_FIELDS: Readonly<Record<string, keyof IndicatorListRow>> = {
  Description: 'Name',
  Code: 'Code',
  Type: 'Type',
  Monitoring: 'Monitoring',
  Status: 'Status',
  'Last Modified': 'LastModified',
};

const normalizeHeader = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Headers already reported missing, so a missing column warns once per session rather than once per page. */
const warnedMissing = new Set<string>();

/**
 * Maps a lookup page to listing rows. Each `Results.Dict[]` row carries `OID`, `DisplayValue` and one key per
 * `ColumnHeaders` entry. A header the server does not send renders an empty column — it never shifts the others.
 *
 * @param response the lookup page
 * @param fallbackHeaders the headers of the first page, for a `dictionary/page` response that omits them
 */
export const toIndicatorRows = (
  response: DictLookupResults | null | undefined,
  fallbackHeaders: readonly string[] = []
): IndicatorListRow[] => {
  const headers = response?.ColumnHeaders?.length ? response.ColumnHeaders : fallbackHeaders;
  for (const expected of Object.keys(HEADER_FIELDS)) {
    if (headers.length && !headers.includes(expected) && !warnedMissing.has(expected)) {
      warnedMissing.add(expected);
      console.warn(`Indicator Definition listing: the lookup returned no "${expected}" column. Headers sent:`, headers);
    }
  }
  const dict = (response?.Results as { Dict?: Record<string, unknown>[] } | null)?.Dict ?? [];
  return dict.map((entry) => {
    const row: IndicatorListRow = {
      OID: Number(entry?.OID) || 0,
      Name: '',
      Code: '',
      Type: '',
      Monitoring: '',
      Status: '',
      LastModified: '',
    };
    const entryKeys = Object.keys(entry ?? {});
    for (const [header, field] of Object.entries(HEADER_FIELDS)) {
      // Exact header first, then the entry's own key spelled differently (case/spacing/punctuation).
      const key = entryKeys.includes(header)
        ? header
        : entryKeys.find((k) => normalizeHeader(k) === normalizeHeader(header)) ??
          entryKeys.find((k) => normalizeHeader(k).startsWith(normalizeHeader(header)));
      const value = key ? entry[key] : undefined;
      (row as unknown as Record<string, unknown>)[field] =
        value === null || value === undefined ? '' : typeof value === 'object' ? `${(value as { Name?: string }).Name ?? ''}` : `${value}`;
    }
    if (!row.Name) {
      row.Name = `${entry?.DisplayValue ?? ''}`;
    }
    return row;
  });
};

/** Manual Entry rows: no legacy "Copy from" filter (`IndicatorRuleDefn.vb:2945-2957`), and Open uses the modal. */
export const isManualIndicatorRow = (row: IndicatorListRow | null | undefined): boolean =>
  /^manual/i.test(`${row?.Type ?? ''}`.trim());

/** Whether the row's server-supplied Status column indicates an active indicator. */
export const isActiveIndicatorRow = (row: IndicatorListRow | null | undefined): boolean =>
  `${row?.Status ?? ''}`.trim().toLowerCase() === 'active';

/**
 * Only Count, Sum and Days at Risk carry an `Active` flag — Rate and Manual Entry do not
 * (`IndicatorDefinitionEditorComponent.buildPayload` omits `Active` for those two types).
 * The Activate / Deactivate row action is therefore hidden for Rate and Manual Entry rows.
 */
export const supportsActiveToggle = (row: IndicatorListRow | null | undefined): boolean =>
  !isManualIndicatorRow(row) && !/^rate/i.test(`${row?.Type ?? ''}`.trim());

const statusSeverity = (value: unknown): ListingTagSeverity =>
  `${value ?? ''}`.trim().toLowerCase() === 'active' ? 'success' : 'primary';

/**
 * The target spec's columns. Widths are percentages, as the Focus Study Definition list sets them, so the long
 * Name gets the room; the ~6% left over is the Actions column, which is just the "…" menu.
 */
export const INDICATOR_LIST_COLUMNS: ListingColumn[] = [
  { field: 'Name', header: 'Name', type: 'link', dataType: 'string' }, // no width: absorbs what the other columns and the fixed Actions column leave,
  { field: 'Code', header: 'Code', type: 'text', width: '9%', dataType: 'string' },
  { field: 'Type', header: 'Type', type: 'text', width: '9%', dataType: 'string' },
  {
    field: 'Monitoring',
    header: 'Monitoring',
    type: 'text',
    width: '9%',
    sortable: false,
    // A Rate has no monitor level in legacy (`cboMonitor` is Count-only, `:1344`), so the server sends blank.
    value: (row: unknown) => `${(row as IndicatorListRow)?.Monitoring ?? ''}`.trim() || '—',
  },
  {
    field: 'Status',
    header: 'Status',
    type: 'status-tag',
    width: '9%',
    sortable: false,
    tagSeverity: (value: unknown) => statusSeverity(value),
    // Rate and Manual Entry carry no Active flag, so the server sends a blank Status — show a dash like Monitoring.
    emptyText: '—',
  },
  { field: 'LastModified', header: 'Last Modified', type: 'date', width: '13%', dataType: 'date' },
];

// ---------------------------------------------------------------------------
// Copy hand-off (landing → new editor pill)
// ---------------------------------------------------------------------------

const COPY_KEY_PREFIX = 'IndicatorDefinitionCopy|';

/** A pending copy: the `SmarTrackDefnCopy` result plus the indicator it came from (legacy's locked "Copy from" box). */
export interface IndicatorCopyHandoff {
  source: SmarTrackRules;
  from: DictTerm | null;
}

/**
 * Hands a `SmarTrackDefnCopy` result to the editor pill opened for `new-<Type>-<nonce>`. Session storage, not a
 * query param: the query string is stripped on pill restore (15.10a), and the editor reads it once on init.
 */
export const stashIndicatorCopySource = (nonce: number, source: SmarTrackRules, from: DictTerm | null = null): void => {
  const handoff: IndicatorCopyHandoff = { source: source ?? {}, from };
  sessionStorage.setItem(`${COPY_KEY_PREFIX}${nonce}`, JSON.stringify(handoff));
};

/** Reads and removes the pending copy for an editor nonce; null when there is none. */
export const takeIndicatorCopySource = (nonce: number): IndicatorCopyHandoff | null => {
  if (!nonce) {
    return null;
  }
  const key = `${COPY_KEY_PREFIX}${nonce}`;
  const raw = sessionStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  sessionStorage.removeItem(key);
  try {
    return JSON.parse(raw) as IndicatorCopyHandoff;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// Pre-navigation open stash (landing → new editor pill, §6.2)
// ---------------------------------------------------------------------------

const PRE_LOAD_KEY_PREFIX = 'IndicatorDefinitionPreLoad|';

/**
 * Data the landing stashes after its pre-navigation `SmarTrackDefnGet` call so that the editor
 * can skip its own Get and avoid taking a duplicate lock on the same record (§6.2).
 */
export interface IndicatorPreLoad {
  /** LockID returned by the Get; 0 for the read-only path (no lock was taken). */
  lockId: number;
  /**
   * Full record from the Get; null for the read-only path — the editor re-fetches without a lock
   * via `loadExisting(true)` rather than using a partial locked response.
   */
  rule: SmarTrackRules | null;
  /** True when another session held the lock and the user chose "Open as Read-Only". */
  readOnly: boolean;
}

/** Stashes the pre-navigation lock result for the editor to pick up on its first open. */
export const stashIndicatorPreLoad = (oid: number, data: IndicatorPreLoad): void => {
  sessionStorage.setItem(`${PRE_LOAD_KEY_PREFIX}${oid}`, JSON.stringify(data));
};

/** Reads and removes the pending pre-load for `oid`; null when absent or malformed. */
export const takeIndicatorPreLoad = (oid: number): IndicatorPreLoad | null => {
  if (!(oid > 0)) {
    return null;
  }
  const key = `${PRE_LOAD_KEY_PREFIX}${oid}`;
  const raw = sessionStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  sessionStorage.removeItem(key);
  try {
    return JSON.parse(raw) as IndicatorPreLoad;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

/**
 * Shows a `cm-message` and emits the pressed button's value once it closes — the shape
 * `ManualIndicatorModalComponent.ask` uses, for a host that is not a `ModuleComponent`.
 */
export const askIndicatorMessage = (
  modalService: BsModalService,
  title: string,
  message: string,
  buttons: ModalResponseButton[],
  icon: MessageIcon = MessageIcon.warning
): Observable<string> => {
  const options = Utilities.getModalOptions<MessageComponent>(
    { title, message: messageHtml(message), icon, responseButtons: buttons },
    'message-dialog'
  );
  options.ignoreBackdropClick = true;
  const ref = modalService.show(MessageComponent, options);
  return new Observable<string>((subscriber) => {
    const sub = ref.onHidden.pipe(take(1)).subscribe(() => {
      subscriber.next(`${(ref.content as { value?: string })?.value ?? ''}`);
      subscriber.complete();
    });
    return () => sub.unsubscribe();
  });
};
