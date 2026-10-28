/**
 * Static copy for the Merge Patient tab.
 *
 * Extracted the way `move-encounter.constants.ts` extracts its own so the tab component, the sidebar and
 * the specs all assert against one string rather than three hand-typed copies that drift apart.
 */

/** Sidebar/modal title — also the title on every message modal this tab raises. */
export const MERGE_PATIENT_TITLE = 'Merge Patient';

/** Title for the lock/referencing windows error message. */
export const MERGE_PATIENT_LOCKED_TITLE = 'Merge patient is locked';

/** The "Clear" button's own Yes/No confirmation, before it resets the tab. */
export const CLEAR_CONFIRM_TITLE = 'Do you want to clear the data?';
export const CLEAR_CONFIRM_MESSAGE =
  'This will clear both selected patients and reset the Merge Patient tab. This cannot be undone.';

/** Success toast. */
export const MERGE_SUCCEEDED_HEADER = 'Merge Success!';
export const MERGE_SUCCEEDED_MESSAGE = 'Patients have been merged.';

/** Refusals, mirrored from the server handler so both clients say the same thing. */
export const NO_PATIENTS_SELECTED_MESSAGE = 'Please select both a duplicate record and a record to keep before merging.';
export const NO_SOURCE_SELECTED_MESSAGE = 'Please select a duplicate record to merge.';
export const NO_DESTINATION_SELECTED_MESSAGE = 'Please select a record to keep.';
/**
 * AB#1767619: shown when "Record to keep" is clicked before a duplicate record is picked. Matches the
 * Merge Encounter sibling's own `SELECT_DUPLICATE_FIRST_MESSAGE` wording.
 */
export const SELECT_DUPLICATE_FIRST_MESSAGE = 'Please select \'Duplicate record\'';
export const SAME_PATIENT_MESSAGE ='The duplicate record and record to keep must be different patients. Please select two different patients.';

/**
 * Shown when clicking Merge finds either patient (or its current encounter) is locked or referenced by
 * another open window. This can happen when:
 * 1. Another open pill in this session has the patient open (client-side check)
 * 2. The server's merge API returns a lock error because another user/session has the patient locked
 *
 * Wording matches legacy `PatEncMerge.vb`'s own refusal so both clients say the same thing. `{name}` is
 * replaced with whichever patient's name.
 */
export const REFERENCING_WINDOWS_MESSAGE =
  'Close the other windows that are referencing Patient: {name} before attempting this procedure. Data could be corrupted or lost permanently.';

/**
 * Shown when clicking Merge finds either the source or destination patient is currently selected in
 * another tab of the Patient Data Management module (Move Encounter, Change Encounter Facility,
 * Merge Encounter, or Record Delete).
 *
 * Matches Record Delete's `activeSiblingTabsMessage` pattern. Names the specific tabs so the user knows
 * which ones to clear. This check runs BEFORE the merge API call to protect against data corruption.
 */
export const activeSiblingTabsMessage = (tabNames: string[]): string =>
  `To protect against data corruption, please clear the following Patient Data Management tab(s) before merging: ${tabNames.join(', ')}.`;

/**
 * Shown when either patient has a Patient Explorer pill open in this session. Matches legacy
 * `PatEncMerge.vb`'s own `NavigatorOpenForPatient` prompt (~:1604-1633): a Yes/No offer to close that pill
 * for the user and proceed, not a bare refusal — see `explorer-open-gate.ts` for the pill lookup and the
 * closing mechanics. `{name}` is replaced with that side's patient name.
 */
export const EXPLORER_OPEN_MESSAGE =
  'You cannot merge patients while the Patient Explorer window for Patient: {name} is open. Would you ' +
  'like to close it and proceed with the merge?';

/**
 * The final confirm before the irreversible write. Legacy `PatEncMerge.vb` asks for a confirmation too;
 * this keeps that gate rather than letting a single click commit.
 */
export const CONFIRM_MERGE_HEADER = 'Merge these patients?';

/**
 * Names both patients explicitly rather than saying "the source patient"/"the destination patient" — the
 * whole point of a confirm on an irreversible action is that the user can check it names the pair they
 * actually picked before committing.
 */
export const confirmMergeMessage = (sourcePatientName: string, destinationPatientName: string): string =>
  `This permanently combines ${sourcePatientName} into ${destinationPatientName} and cannot be undone.`;

/**
 * Sentinel the server substitutes for a demographic the caller may not see, under sub-level or
 * condition-finetuned access. Identical to Move Encounter's — it is a server-side convention, not a
 * per-screen one — so a blocked value is rendered as an empty cell with a "Private" tooltip rather than
 * leaking the marker text itself (CF-025).
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';
export const BLOCKED_FIELD_TOOLTIP = 'Private';
