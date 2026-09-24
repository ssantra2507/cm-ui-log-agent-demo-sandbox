/**
 * Static copy for the Merge Patient tab.
 *
 * Extracted the way `move-encounter.constants.ts` extracts its own so the tab component, the sidebar and
 * the specs all assert against one string rather than three hand-typed copies that drift apart.
 */

/** Sidebar/modal title — also the title on every message modal this tab raises. */
export const MERGE_PATIENT_TITLE = 'Merge Patient';

/** Success toast. */
export const MERGE_SUCCEEDED_HEADER = 'Merge Success!';
export const MERGE_SUCCEEDED_MESSAGE = 'Patients have been merged.';

/**
 * Post-merge reconciliation notice — product requirement **R2**, whose second sentence puts a
 * *reconciliation duty* on the user: for the modules that support multiple records per patient, the merge
 * **retains both** records rather than combining them, so duplicates survive and a human has to reconcile them.
 *
 * Shown as its own modal rather than folded into {@link MERGE_SUCCEEDED_MESSAGE}: a toast auto-dismisses, and a
 * dismissed toast is indistinguishable from one that was never read — the wrong surface for telling someone they
 * still owe work on a record that has just changed irreversibly.
 *
 * ⚠ **Placeholder wording, pending D-10 sign-off.** The task file's open question 13 records that the phrasing is
 * not settled. It is deliberately written to be *honest about what the API cannot tell us*: the merge response
 * carries no per-module result, so this names the duty without claiming to know which modules actually retained
 * duplicates. Do not treat the current sentence as approved copy.
 */
export const MERGE_RECONCILE_HEADER = 'Review the merged patient';
export const MERGE_RECONCILE_MESSAGE =
  'Some modules keep both records instead of combining them, so the destination patient may now hold duplicate ' +
  'entries that need to be reviewed and reconciled manually. The merge does not report which modules were ' +
  'affected — open the destination patient to check.';

/** Refusals, mirrored from the server handler so both clients say the same thing. */
export const NO_SOURCE_SELECTED_MESSAGE = 'No source patient has been selected.';
export const NO_DESTINATION_SELECTED_MESSAGE = 'No destination patient has been selected.';
export const SAME_PATIENT_MESSAGE = 'Both patients are the same. Patient merge cannot occur.';

/** Prefix on the lock-contention banner, so the server's holder message reads as a sentence. */
export const LOCK_CONTENTION_PREFIX = 'These patients are in use and cannot be merged right now.';

/**
 * The final confirm before the irreversible write. Legacy `PatEncMerge.vb` asks for a confirmation too;
 * this keeps that gate rather than letting a single click commit.
 */
export const CONFIRM_MERGE_HEADER = 'Merge these patients?';
export const CONFIRM_MERGE_MESSAGE =
  'This permanently combines the source patient into the destination patient and cannot be undone.';

/**
 * Sentinel the server substitutes for a demographic the caller may not see, under sub-level or
 * condition-finetuned access. Identical to Move Encounter's — it is a server-side convention, not a
 * per-screen one — so a blocked value is rendered as an empty cell with a "Private" tooltip rather than
 * leaking the marker text itself (CF-025).
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';
export const BLOCKED_FIELD_TOOLTIP = 'Private';
