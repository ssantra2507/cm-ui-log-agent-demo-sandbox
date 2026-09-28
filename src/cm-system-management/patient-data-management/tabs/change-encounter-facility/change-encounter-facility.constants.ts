/**
 * Copy and message strings for the Change Encounter Facility tab (legacy
 * `SystemManager/EncFacilityChange.vb`, function code `CFAC`).
 *
 * Every string that legacy still shows on screen is reproduced **byte for byte**, including its own
 * irregular spacing. The panel's caution banner is the one exception — see
 * {@link CHANGE_FACILITY_WARNING} for why it is a condensed rewrite and where the verbatim legacy text
 * is preserved.
 */

/**
 * Legacy `EncFacilityChange.vb:311-313` builds `txtWarning` from these two paragraphs — kept here **as
 * this comment** for anyone comparing against the WinForms client, since the web screen condenses them:
 *
 * "Indicators may be affected by a change in facility. If a facility is changed on an encounter over 3
 * months old, use Indicator Processing to reprocess the weekly update for the number of months needed
 * to include that encounter. The weekly update is resource-intensive so it is recommended that you run
 * it outside normal working hours.
 *
 * Note that an encounter on which the facility has been changed may not automatically qualify under a
 * rule that selects by facility."
 *
 * The banner below is a confirmed-design rewrite of the two legacy paragraphs into two shorter ones —
 * a `Design`-authority divergence, not a verbatim reproduction. Rendered as two separate paragraphs
 * (no bold lead-in); see `change-encounter-facility-sidebar.component.html`.
 */
export const CHANGE_FACILITY_WARNING_HEADER =
  'Changing the facility may affect indicators. Encounters older than 3 months require manual reprocessing in Indicator Processing.';
export const CHANGE_FACILITY_WARNING = 'This encounter may no longer qualify under facility-based selection rules.';

/** Success toast for a completed facility change. Header follows the standard success pattern. */
export const CHANGE_FACILITY_SUCCEEDED_HEADER = 'Change Success!';
export const CHANGE_FACILITY_SUCCEEDED_MESSAGE = 'Encounter\'s facility has been changed.';

/**
 * Legacy `EncFacilityChange.vb:333` `FormDataSave`, **verbatim**. Also enforced server-side as
 * `ChangeEncounterFacilityCommand.SameFacilityMessage` with the identical wording, so an API caller
 * cannot bypass the client-side gate.
 */
export const SAME_FACILITY_MESSAGE = 'New Facility must be different from Current Facility.';

/**
 * Inline error under the New Facility field when the action is attempted with nothing picked.
 *
 * Legacy raises this through `CheckMandatoryFields` on the mandatory `dicNewFacility`
 * (`EncFacilityChange.vb:200-203`), which produces the standard mandatory-field message rather than a
 * bespoke one — so the web shows the codebase's standard required-field wording in the standard inline
 * position instead of a modal.
 */
export const NEW_FACILITY_REQUIRED_MESSAGE = 'New Facility is required.';

/** Raised when the action is attempted with no encounter selected (CF-024's client-side half). */
export const NO_ENCOUNTER_SELECTED_MESSAGE = 'No Encounter has been selected.';

/**
 * Raised when the action is attempted while this session holds no record lock — a zero lock id means
 * the load never succeeded, so the write would be unauthorised (CF-024). The server refuses the same
 * case independently (`ChangeEncounterFacilityCommand`'s `LockID <= 0` guard).
 */
export const NO_LOCK_HELD_MESSAGE =
  'This encounter is not locked by your session and its facility cannot be changed. Select the encounter again and retry.';

/** Modal / toast titles. */
export const CHANGE_FACILITY_TITLE = 'Change Encounter Facility';

/** The "Clear" button's own Yes/No confirmation, before it resets the tab. */
export const CLEAR_CONFIRM_TITLE = 'Do you want to clear the data?';
export const CLEAR_CONFIRM_MESSAGE =
  'This will clear the selected patient and reset the Change Encounter Facility tab. This cannot be undone.';

/** The panel's own title, and the label of its single action. */
export const CHANGE_FACILITY_PANEL_TITLE = 'Change Encounter Facility';
export const CHANGE_FACILITY_ACTION_LABEL = 'Change Facility';

/** Shown when the load reports the encounter is locked by another session, app or the legacy client. */
export const LOCK_CONTENTION_PREFIX = 'This encounter is in use and its facility cannot be changed right now.';

/**
 * The sentinel the patient-lookup payload puts in a field the user's privacy profile hides — the same
 * value `fieldMarkupText` (`cm-core/classes/utilities.ts`) blanks and the lookup modal's own grids test
 * against. It is data, not copy, so it is never translated or reworded.
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';

/** Tooltip on a blocked cell, matching the patient-lookup modal's grids. */
export const BLOCKED_FIELD_TOOLTIP = 'Private';
