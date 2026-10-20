import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupResults } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { messageHtml } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.messages';
import { ListingTagSeverity } from 'src/cm-core/layout/listing-page/listing-page.types';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

/**
 * Shared pieces of the SmarTrack definition landings — Indicator Definition (STDF) and Worklist / Rule
 * Definition (STDW). Both list `SmarTrackRules_136` through an IRIS list routine with the same shape
 * (`mmDictLU` display + filter, `FilterParameter = TypeCode^Status`), so the search grammar, the filter
 * parameter, the header-name → row mapping and the hand-off helpers are one implementation.
 */

/**
 * The search box's text as a lookup `Input`, following legacy's `DictLookup` grammar (`DLUcontrol.vb`,
 * `frmExpandedDLU.vb BuildInputString`): `?` (or `/`, or a blank box) lists everything; a `[` anywhere
 * (`[x` contains, `A[B` starts with A and contains B) and a leading `]` (is-like) are the user's own syntax and
 * pass through; any other text is sent as a `[`-prefixed *contains* term (contains on Name+Code).
 */
export const buildSmarTrackSearch = (term: string | null | undefined): string => {
  const value = `${term ?? ''}`.trim();
  if (!value || value === '/' || value === '?') {
    return '?';
  }
  return value.includes('[') || value.startsWith(']') ? value : `[${value}`;
};

/** "All types" gets a real key so the radio group shows it selected; it maps to a blank `TypeCode`. */
export const SMARTRACK_ALL_TYPES_KEY = 'all';

/** Alloy's dropdown shows no selection for an empty key, so "all" has a real key that maps to a blank `Status`. */
export const SMARTRACK_ALL_STATUSES_KEY = 'all';

/** The Status filter's options; `Active` / `Inactive` are sent as-is. */
export const SMARTRACK_STATUS_FILTER_OPTIONS: ISymplDropdownOption[] = [
  { key: SMARTRACK_ALL_STATUSES_KEY, text: 'All statuses' },
  { key: 'Active', text: 'Active' },
  { key: 'Inactive', text: 'Inactive' },
];

/** A listing's filter selection; an empty string means "all". */
export interface SmarTrackListFilters {
  type: string;
  status: string;
}

/** `TypeCode^Status` — e.g. `W^`, `^Active`, `W^Active`; `^` for all. */
export const buildSmarTrackFilterParameter = (filters: SmarTrackListFilters): string =>
  `${filters?.type ?? ''}^${filters?.status ?? ''}`;

/** The status tag's severity: Active is success, anything else primary. */
export const smarTrackStatusSeverity = (value: unknown): ListingTagSeverity =>
  `${value ?? ''}`.trim().toLowerCase() === 'active' ? 'success' : 'primary';

const normalizeHeader = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Headers already reported missing, so a missing column warns once per session rather than once per page. */
const warnedMissing = new Set<string>();

/**
 * Maps a lookup page to listing rows. Each `Results.Dict[]` row carries `OID`, `DisplayValue` and one key per
 * `ColumnHeaders` entry. Columns are mapped by header name, never by position; a header the server does not send
 * renders an empty column. A row whose `Name` stays blank falls back to `DisplayValue`.
 *
 * @param response the lookup page
 * @param headerFields `ColumnHeaders` name → row field
 * @param emptyRow a blank row (its `OID` is overwritten)
 * @param fallbackHeaders the headers of the first page, for a `dictionary/page` response that omits them
 * @param label the screen name used in the missing-column warning
 */
export const mapSmarTrackListRows = <R>(
  response: DictLookupResults | null | undefined,
  headerFields: Readonly<Record<string, keyof R>>,
  emptyRow: () => R,
  fallbackHeaders: readonly string[] = [],
  label = 'SmarTrack listing'
): R[] => {
  const headers = response?.ColumnHeaders?.length ? response.ColumnHeaders : fallbackHeaders;
  for (const expected of Object.keys(headerFields)) {
    const key = `${label}|${expected}`;
    if (headers.length && !headers.includes(expected) && !warnedMissing.has(key)) {
      warnedMissing.add(key);
      console.warn(`${label}: the lookup returned no "${expected}" column. Headers sent:`, headers);
    }
  }
  const dict = (response?.Results as { Dict?: Record<string, unknown>[] } | null)?.Dict ?? [];
  return dict.map((entry) => {
    const row = emptyRow();
    const record = row as unknown as Record<string, unknown>;
    record.OID = Number(entry?.OID) || 0;
    const entryKeys = Object.keys(entry ?? {});
    for (const [header, field] of Object.entries(headerFields)) {
      // Exact header first, then the entry's own key spelled differently (case/spacing/punctuation).
      const key = entryKeys.includes(header)
        ? header
        : entryKeys.find((k) => normalizeHeader(k) === normalizeHeader(header)) ??
          entryKeys.find((k) => normalizeHeader(k).startsWith(normalizeHeader(header)));
      const value = key ? entry[key] : undefined;
      record[field as string] =
        value === null || value === undefined ? '' : typeof value === 'object' ? `${(value as { Name?: string }).Name ?? ''}` : `${value}`;
    }
    if ('Name' in record && !record.Name) {
      record.Name = `${entry?.DisplayValue ?? ''}`;
    }
    return row;
  });
};

/** Stores a value for the next page to pick up (landing → editor pill hand-offs). Session storage, not a query param. */
export const stashSessionValue = (prefix: string, key: string | number, value: unknown): void => {
  sessionStorage.setItem(`${prefix}${key}`, JSON.stringify(value));
};

/** Reads and removes a stashed value; null when absent or malformed. */
export const takeSessionValue = <T>(prefix: string, key: string | number): T | null => {
  const storageKey = `${prefix}${key}`;
  const raw = sessionStorage.getItem(storageKey);
  if (raw === null) {
    return null;
  }
  sessionStorage.removeItem(storageKey);
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

/**
 * Shows a `cm-message` and emits the pressed button's value once it closes — for a host that is not a
 * `ModuleComponent`.
 */
export const askSmarTrackMessage = (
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
