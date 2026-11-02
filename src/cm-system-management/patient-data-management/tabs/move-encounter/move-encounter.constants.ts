/**
 * Copy and message strings for the Move Encounter tab.
 *
 * Every string sourced from legacy that is still rendered on screen is reproduced **byte for byte**,
 * including its own irregular spacing. The panel's warning banner is the one exception — see
 * `MOVE_ENCOUNTER_WARNING` below for why it is a confirmed rewrite, not a verbatim reproduction.
 */

/**
 * Legacy `EncMove.vb:733-735` `txtWarning` — kept **only as this comment**, for anyone comparing
 * against the WinForms client, since it is no longer rendered on screen:
 *
 * "Indicators may be affected by a change in encounter. If a patient is changed on an encounter over 3
 * months old, use Indicator Processing to reprocess the weekly update for the number of months needed
 * to include that encounter. The weekly update is resource-intensive so it is recommended  that you
 * run it outside normal working hours.
 *
 * Note that an encounter on which the patient has been changed may not automatically qualify under a
 * rule that selects by patient."
 *
 * Divergence D-6 (revised): the confirmed design replaces this two-paragraph legacy text and the
 * separate "cannot be undone" line with **one** condensed banner — `MOVE_ENCOUNTER_WARNING` below —
 * that keeps both concerns (irreversibility, indicator reprocessing) in one sentence each. This is a
 * `Design`-authority rewrite, not a verbatim reproduction; the legacy wording above is preserved here
 * only as the citation trail for what it replaces.
 */
export const MOVE_ENCOUNTER_WARNING_HEADER = 'This action cannot be undone.';
export const MOVE_ENCOUNTER_WARNING =
  'The encounter and all its data will be permanently moved to the destination patient. Indicators may need reprocessing afterward.';

/** Success toast for a completed move. Header follows the standard success pattern, message preserves
 * legacy `EncMove.vb:820` text. */
export const MOVE_SUCCEEDED_HEADER = 'Move Success!';
export const MOVE_SUCCEEDED_MESSAGE = 'Encounter has been moved.';

/** Legacy `EncMove.vb` `FormDataSave` presence checks. */
export const NO_ENCOUNTER_SELECTED_MESSAGE = 'No Encounter has been selected.';
/** Legacy `EncMove.vb` `FormDataSave` presence checks. */
export const NO_DESTINATION_SELECTED_MESSAGE = 'No Destination Patient has been selected.';

/**
 * Legacy `EncMove.vb:948-964` `ValidPatient`. Also enforced server-side in
 * `MoveEncounterCommand.SamePatientMessage` with the identical wording, so an API caller cannot
 * bypass the client-side gate.
 */
export const SAME_PATIENT_MESSAGE = 'Both patients are the same. Encounter move cannot occur.';

/** Modal / toast titles. */
export const MOVE_ENCOUNTER_TITLE = 'Move Encounter';

/** The "Clear" button's own Yes/No confirmation, before it resets the tab. */
export const CLEAR_CONFIRM_TITLE = 'Do you want to clear the data?';
export const CLEAR_CONFIRM_MESSAGE =
  'This will clear the selected patient and reset the Move Encounter tab. This cannot be undone.';

/** Shown when the GET reports the encounter is locked by another session, app or the legacy client. */
export const LOCK_CONTENTION_PREFIX = 'This encounter is in use and cannot be moved right now.';

/**
 * The sentinel the patient-lookup payload puts in a field the user's privacy profile hides — the same
 * value `fieldMarkupText` (`cm-core/classes/utilities.ts`) blanks and the lookup modal's own grids test
 * against. It is data, not copy, so it is never translated or reworded.
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';

/** Tooltip on a blocked cell, matching the patient-lookup modal's grids. */
export const BLOCKED_FIELD_TOOLTIP = 'Private';
