/**
 * Name rules shared by every surface that names a ReporTrack report/document (17.13) — the Import dialog's
 * rename field and the Duplicate dialog's copy name. One owner so the two can never drift apart.
 */

/**
 * Legacy `ReportName.vb:111` sets `txtReportName.MaxLength = 25`; the web Import/Duplicate name field is
 * intentionally tighter at 20 (product decision, not a legacy port).
 */
export const REPORT_DOCUMENT_NAME_MAX_LENGTH = 20;

/** Punctuation/symbols `CheckReport()` substitutes to `_` (`ReportName.vb:322`). */
const SUBSTITUTED_CHARS = new Set('~`@#$%^&*()-{};\':"/<>,.=|\\!?[]'.split(''));

/**
 * Legacy uppercases and restricts to letters/digits/underscore in real time via `txtReportName`'s
 * `KeyPress` handler (`ReportName.vb:791-834`), then re-applies the same substitution on Save in
 * `CheckReport()` (`:315-401`) — identical for Report and Document modes.
 */
export const normalizeReportDocumentName = (value: string): string => {
  let result = '';
  for (const char of value ?? '') {
    if (/[a-zA-Z0-9]/.test(char)) {
      result += char.toUpperCase();
    } else if (char === '_' || /\s/.test(char) || SUBSTITUTED_CHARS.has(char)) {
      result += '_';
    }
    // Anything else (e.g. control characters) is dropped, matching `KeyPress`'s `e.Handled = True`.
  }
  return result.slice(0, REPORT_DOCUMENT_NAME_MAX_LENGTH);
};

/** Legacy strips trailing underscores only at save time (`CheckReport`, `ReportName.vb:334-336`), not while typing. */
export const stripTrailingUnderscores = (value: string): string => (value ?? '').trim().replace(/_+$/, '');
