/**
 * Verbatim legacy message text for the Suspected Duplicate tab (legacy
 * `SystemManager/SuspectDuplicate.vb`, function code `SDUP`).
 *
 * Copied byte-for-byte from the WinForms source so both clients say the same thing to the reviewer. Line
 * breaks that are `vbCrLf & vbCrLf` in legacy do NOT become `\n\n` here — `MessageComponent` renders this
 * text via `[innerHTML]`, which collapses literal `\n`. AB#1776173: `confirmMergeMessage` below uses
 * `<br><br>` instead, which actually renders as a line break under `[innerHTML]`. Any other message in
 * this file that still uses `\n\n` (e.g. `PENDING_REQUESTS_ON_EXIT_MESSAGE`) has the same latent
 * rendering gap, not yet reported/fixed.
 */

/**
 * Modal/message title. The app's own convention, replacing legacy's bare `"Midas"` MessageBox caption.
 * Plural, matching the tab's own name ("Suspected Duplicates") — every popup/message on this screen uses
 * this same wording rather than the singular "Suspected Duplicate".
 */
export const SUSPECT_DUPLICATE_TITLE = 'Suspected Duplicates';

/** Title for the queue-lock refusal — the one-time modal AND the persistent banner share this title. */
export const SUSPECT_DUPLICATE_LOCKED_TITLE = 'Suspected Duplicates is locked';

/**
 * Suffix appended to the server's own lock message in the one-time modal, matching Move Encounter /
 * Change Encounter Facility's own `showLockContentionModal` convention exactly (their suffix names the
 * one escape hatch each of those panels has — "disabled except Cancel"). This screen has no equivalent
 * panel to back out of; the queue itself is simply unusable until the lock clears.
 */
export const LOCK_CONTENTION_MODAL_SUFFIX = 'Every action on this screen is disabled.';

/**
 * Verbatim — `SuspectDuplicate.vb:581`, shown with an Information icon when
 * `NumberOfPatients = 0`. A normal outcome on a clean system, not an error.
 */
export const NO_SUSPECTED_DUPLICATES_MESSAGE = 'No suspected duplicates found.';

/**
 * Verbatim — `SuspectDuplicate.vb:631-633`, `MessageBoxButtons.YesNoCancel` with **No as the default
 * button**. Raised by Exit review while either queue is non-empty.
 *
 * The three answers are genuinely distinct and all three must be preserved:
 * Yes → commit the queue, then close · No → close, discarding every queued decision ·
 * Cancel → stay on the screen.
 */
export const PENDING_REQUESTS_ON_EXIT_MESSAGE = 'There are pending merge/remove requests.\n\nDo you wish to do them?';

/**
 * Verbatim — `SuspectDuplicate.vb:964-974`, `MessageBoxButtons.YesNo`, raised **before** a merge
 * decision is queued.
 *
 * `{from}` is the patient being retired and `{to}` the one being kept, resolved from which card's
 * "Merge keeping this record" was clicked (see `SetMergeQueue`, which also strips a leading `*` from
 * either name before composing this text).
 *
 * The closing NOTE is load-bearing and must not be dropped: it is the whole reason a single click here
 * is safe, since nothing is written until Process Requests.
 *
 * AB#1776173. Uses `<br><br>` rather than `\n\n` for the paragraph breaks — this text is rendered via
 * `MessageComponent`'s `[innerHTML]="message"` binding, which (correctly, per standard HTML whitespace
 * rules) collapses literal `\n` characters instead of rendering them as line breaks. `\n\n` here looked
 * right in source but rendered as one continuous paragraph, including the NOTE line running on from the
 * sentence before it.
 */
export const confirmMergeMessage = (from: string, to: string): string =>
  `You've indicated that you wish to merge:<br><br>${from} to ${to}<br><br>` +
  `Patient demographics for ${to} will be retained.` +
  ` Patient level data and encounters for ${from}` +
  ` will be linked to ${to}.` +
  ` Some patient data will be deleted.<br><br>` +
  'NOTE: This merge will not occur until the Process Requests button is pressed.<br><br>' +
  'Do you want to continue?';

/** Header for the merge confirmation modal. */
export const CONFIRM_MERGE_HEADER = 'Confirm Merge Request';

/**
 * Verbatim — `SuspectDuplicate.vb:985` / `:830`. The standing banner shown on a pair with a queued
 * merge decision, red in legacy.
 */
export const queuedMergeMessage = (from: string, to: string): string => `Merge Requested: ${from} to ${to}`;

/**
 * Verbatim — `SuspectDuplicate.vb:1240` / `:838`. The standing banner shown on a pair with a queued
 * "mark as different" decision, blue in legacy.
 */
export const QUEUED_REMOVE_MESSAGE = 'Patient not duplicate. Remove from list.';

/**
 * Raised when a queue action is attempted on a candidate that already carries a queued decision.
 *
 * Legacy has **no message for this** — it disables the buttons instead (`SetButtonStatus`, :892-946).
 * This tab keeps its action links clickable and explains the refusal rather than silently doing
 * nothing, per the form-specific standards note (CF-001 in selection-prerequisite form).
 *
 * AB#1776173. The key is the **candidate** (patient + `SuspectedDupNumOID` together) — a different
 * candidate of the same patient may carry its own independent queued decision without tripping this
 * guard; see `suspect-duplicate-tab.component.ts`'s class doc, point 3, and legacy's own
 * `btnPrevDup_Click`/`btnNextDup_Click` (:1041-1056, :1082-1097), which re-check per candidate rather
 * than per patient.
 */
export const REQUEST_ALREADY_QUEUED_MESSAGE =
  'This patient already has a pending request. Cancel it before queueing a different one.';

/** Raised by Process Requests / Clear All Requests when nothing is queued. */
export const NO_PENDING_REQUESTS_MESSAGE = 'There are no pending requests to process.';

/** Header + body of the "all queued decisions committed" success toast (CF-004). */
export const PROCESS_SUCCEEDED_HEADER = 'Requests processed';
export const processSucceededMessage = (count: number): string =>
  count === 1 ? '1 request was processed.' : `${count} requests were processed.`;

/** Title/body for a failed commit. */
export const PROCESS_FAILED_TITLE = 'Requests not processed';
export const PROCESS_FAILED_MESSAGE = 'The pending requests could not be processed. No change has been made.';

/** Clear All Requests confirmation — this tab's own, mirroring the Merge Patient sibling's Clear. */
export const CLEAR_REQUESTS_TITLE = 'Clear all requests';
export const CLEAR_REQUESTS_MESSAGE =
  'Do you want to clear every pending merge and remove request?\n\nNothing will be processed.';

/** Shown when the queue could not be read at all. */
export const QUEUE_LOAD_FAILED_TITLE = 'Unable to read the queue';
export const QUEUE_LOAD_FAILED_MESSAGE = 'The suspected duplicates queue could not be read. Try the Filter again.';

/**
 * Shown when the reviewer clicks View but the pair's real patient records could not be resolved.
 * Legacy has no equivalent — `btnView_Click` traverses with whatever came back, including 0.
 */
export const VIEW_UNRESOLVED_MESSAGE =
  'The patient record for that card could not be opened. Reload the queue and try again.';

/**
 * Shown when the reviewer holds `SDUP` but not Navigator (`NAV`), so the View affordance cannot be
 * honoured (CF-026 — permission asymmetry gated on the *target's* code, not this screen's).
 */
export const VIEW_NO_PERMISSION_MESSAGE =
  'You do not have access to Patient Explorer, so this record cannot be opened.';

/**
 * The shared legend below the two cards. The asterisk/highlight it explains is **client-computed** —
 * a value-by-value comparison between the two cards, not legacy's own unexplained server-authored `*`
 * on `SuspectedDupPatName` (divergence D-9, still unconfirmed).
 */
export const FIELD_DIFFERS_LEGEND = '*Item is different';
