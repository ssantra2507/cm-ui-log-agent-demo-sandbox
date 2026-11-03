/**
 * Copy and message strings for the **Merge Encounter** tab (task 18.26b, the encounter half of legacy
 * `SystemManager/PatEncMerge.vb`, function code `MGENC`).
 *
 * Mirrors the convention of `../move-encounter/move-encounter.constants.ts`: every string sourced from
 * legacy and still rendered on screen is reproduced **byte for byte, irregular spacing included**, and a
 * legacy string that has been *replaced* is kept as a comment so the parity trail survives.
 */

/**
 * Legacy `PatEncMerge.vb:1228-1230` `lblEncounterWarning` — always visible on the encounter panel, and
 * reproduced verbatim below.
 *
 * ⚠ **The double space after the first sentence is legacy's and is deliberate.** Do not "tidy" it: the
 * only way a reviewer can confirm this banner still matches the WinForms client is a byte comparison.
 *
 * Split into a header + body the way the shipped sibling's banner is
 * (`move-encounter-sidebar.component.html`, `.warning-banner` markup), because the hand-built banner
 * renders a bold lead-in followed by the body. The **header is not legacy text** — legacy has one flat
 * label — so it is a `Codebase standard` addition, not a quote; the legacy sentence is carried whole in
 * `MERGE_ENCOUNTER_WARNING`.
 */
export const MERGE_ENCOUNTER_WARNING_HEADER = 'This action cannot be undone.';
export const MERGE_ENCOUNTER_WARNING =
  'Encounter demographics data for the correct encounter will be retained.  Most data for the incorrect encounter will be linked to the correct encounter. Some data will be deleted.';

/**
 * Legacy `PatEncMerge.vb:1887` — raised when `PatMergeCheckEncounter` reports the selected encounter's
 * facility has nothing to merge with. ⚠ **Double space** after the first sentence, preserved byte for
 * byte.
 *
 * Shown as a modal (matching legacy's MessageBox) **and** as a standing `sympl-message-bar`: the modal
 * announces the refusal once; the bar keeps it visible for as long as the selection does.
 */
export const NO_MERGEABLE_ENCOUNTER_MESSAGE =
  // The apostrophe is escaped rather than the string being double-quoted: the repo's `quotes` rule is
  // `singlequote` with no `avoidEscape`, and the character must stay a plain U+0027 to match legacy byte
  // for byte — a typographic ’ would be a silent text change.
  'There are no other encounters based on the selected encounter\'s facility.  A merge cannot be completed.';

/**
 * Legacy `PatEncMerge.vb:1897`, verbatim — kept **despite** D-9 relabelling the two cards to
 * "Duplicate encounter" / "Encounter to keep". A message is not a label, and rewording it would lose
 * the legacy-parity trail. Also enforced server-side
 * (`MergeEncounterCommand.SameEncounterMessage`) with the identical wording, so an API caller cannot
 * bypass the client-side gate.
 */
export const SAME_ENCOUNTER_MESSAGE = 'Correct Encounter may not be the same as Incorrect Encounter.';

/**
 * Selection-prerequisite refusals.
 *
 * Legacy has **none of these** — it merely leaves `btnSave` disabled (`FormDataLoad` :1273-1314), which
 * is exactly the failure mode **CF-001** names: a click that does nothing visible. These follow the
 * shipped sibling's wording shape (`NO_ENCOUNTER_SELECTED_MESSAGE` = `'No Encounter has been
 * selected.'`) adapted to the two cards, so they are `Codebase standard` strings, not legacy quotes.
 */
export const NO_DUPLICATE_SELECTED_MESSAGE = 'Please select one Encounter to merge';
export const NO_KEEPER_SELECTED_MESSAGE = 'No encounter to keep has been selected.';
/** Raised when the footer "Merge encounter" button is clicked before a patient has been selected. */
export const NO_PATIENT_FOR_MERGE_MESSAGE = 'Please select a Patient and continue';
/** Raised when e1 "Select encounter" is clicked before a duplicate encounter (d1) has been selected. */
export const SELECT_DUPLICATE_FIRST_MESSAGE = 'Please select \'Duplicate encounter\'';

/**
 * Gate 1 — other modules open for the same patient (client-side, before any server call).
 *
 * Legacy equivalent of `OpenFormsForPatientFind` (`PatEncMerge.vb:1665-1700`): refuses the merge
 * when another form is open for the patient, because a concurrent edit could corrupt data.
 * `{patientName}` is substituted at the call site.
 */
export const PATIENT_FORMS_OPEN_MESSAGE =
  'Close the other windows that are referencing Patient: {patientName} before attempting this procedure. Data could be corrupted or lost permanently.';

/**
 * D-12 — the Patient-Explorer-open gate.
 *
 * Legacy asks *"You cannot merge encounters while the Patient Explorer window for Patient: `<name>` is
 * open.\nWould you like to close it and proceed with the merge?"* as a **Yes/No**, and on Yes closes the
 * form on the user's behalf (`SystemManager/PatEncMerge.vb` `NavigatorOpenForPatient`, :1616-1618). This
 * string reproduces that prompt verbatim, and `MergeEncounterTabComponent.checkExplorerOpen` reproduces
 * the Yes/No close-and-proceed behaviour.
 *
 * **Kept character-for-character in step with Merge Patient's `EXPLORER_OPEN_MESSAGE`**
 * (`../merge-patient/merge-patient.constants.ts`), which differs only in the noun legacy itself varies —
 * "merge patients" there, "merge encounters" here (`PatEncMerge.vb:1616` vs. the patient-side prompt).
 * The two tabs are the two halves of one legacy form and a user moves straight between them, so a
 * divergence in wording or in button set reads as a bug. If one changes, change both.
 *
 * ⚠ This previously refused without offering to close, on the reasoning that a web pill can hold unsaved
 * edits an auto-close would discard. That diverged from both legacy and Merge Patient on three axes at
 * once — wording, substitution (pill title vs. patient name) and button set (Close vs. Yes/No) — and was
 * corrected to match. The unsaved-edits concern is real but is the *pill's* to own: `removeItem` is the
 * same soft-close the footer's own "×" performs, so it goes through whatever guard that path already has.
 *
 * `{name}` is substituted with the patient's name at render time — **not** the pill title.
 */
export const EXPLORER_OPEN_MESSAGE =
  'You cannot merge encounters while the Patient Explorer window for Patient: {name} is open. Would you ' +
  'like to close it and proceed with the merge?';

/**
 * D-13 — the post-merge reconciliation notice (product Scenario 5).
 *
 * Shown **only after a successful merge**, as a *persistent* success bar rather than a toast: the user
 * has an action to take after reading it, and an auto-dismissing toast can be missed.
 *
 * ⚠ Do **not** reword this into "the merge is incomplete". The merge *is* complete; reconciling the
 * retained episodes is a separate user task. Legacy shows nothing at all here, so this is a `Product`
 * -authority addition.
 *
 * `{encounter}` is substituted with the keeper encounter's label.
 */
export const MERGE_RECONCILIATION_NOTICE =
  'Encounter merged into {encounter}. Some modules keep episodes from both encounters. Review the merged encounter and delete any duplicate episodes.';

/** Success toast header/message, following the sibling's success pattern. */
export const MERGE_SUCCEEDED_HEADER = 'Merge Success!';
export const MERGE_SUCCEEDED_MESSAGE = 'Encounter has been merged.';

/** Modal / toast titles. */
export const MERGE_ENCOUNTER_TITLE = 'Merge Encounter';

/** The "Clear" button's own Yes/No confirmation, before it resets the tab. */
export const CLEAR_CONFIRM_TITLE = 'Do you want to clear the data?';
export const CLEAR_CONFIRM_MESSAGE =
  'This will clear the selected patient and encounter picks, and reset the Merge Encounter tab. This cannot be undone.';

/** Instruction line above the cards. Legacy has none; the same-patient constraint it states is one legacy
 * enforces silently (D-7). */
export const MERGE_ENCOUNTER_INSTRUCTION = 'Merges a duplicate encounter into the correct encounter record.';

/**
 * Lookup titles, matching legacy's `FunctionInfo.Name` on each `DoPatientLookup` call.
 *
 * Legacy `ButtonEncounter_Click` (`PatEncMerge.vb:1839-1844`) builds the lookup from
 * `FunctionInfo("MG")` — the **dictionary/function code is `MG`**, not `MGENC`, which did not exist —
 * and then *raises the level* on it, with this comment in the source:
 *
 *   ' MG is a level of 'none'
 *   ' in order to do  pt lookup, we need at least a patient level
 *
 * That is the same reason this tab hands the modal `'CMDL'` rather than `MGENC`: a `FeatureLevel.System`
 * code has no patient-level security configuration for the modal's own `userHasSecurityForPatient`
 * check to succeed against. Legacy solved it by overriding `FunctionInfo.Level`; the Angular lookup has
 * no such field, so the established codebase substitute is `'CMDL'` (see `openPatientLookup`).
 *
 * Legacy's own names are `"Select " & EncounterType & " Encounter"` → *Select Incorrect Encounter* /
 * *Select Correct Encounter*. D-9 relabels the two cards to *Duplicate* / *Keep*, so these titles follow
 * the cards rather than the legacy wording — a label, not a message (contrast
 * `SAME_ENCOUNTER_MESSAGE`, which keeps legacy's wording verbatim).
 */
export const PATIENT_LOOKUP_TITLE = 'Select Patient';
/** Legacy: `"Select " & "Incorrect" & " Encounter"` (`PatEncMerge.vb:1844`). */
export const DUPLICATE_LOOKUP_TITLE = 'Select Incorrect Encounter';
/** Legacy: `"Select " & "Correct" & " Encounter"` (`PatEncMerge.vb:1844`). */
export const KEEPER_LOOKUP_TITLE = 'Select Correct Encounter';

/**
 * Raised when the patient lookup returns without a patient.
 *
 * Legacy has no equivalent: its `ButtonEncounter_Click` merely `Exit Sub`s on a cancelled or empty
 * lookup (`:1869-1882`). This follows the shipped sibling's wording shape
 * (`NO_DESTINATION_SELECTED_MESSAGE`), so it is a `Codebase standard` string, not a legacy quote.
 */
export const NO_PATIENT_SELECTED_MESSAGE = 'No patient has been selected.';

/** Raised when the keeper pick returns an encounter belonging to a different patient. Legacy cannot hit
 * this — its keeper lookup is server-scoped to the patient — but the shared lookup modal has no
 * patient-scope option (the *Component gaps* item), so the scope is enforced client-side here. */
export const DIFFERENT_PATIENT_MESSAGE =
  'That encounter belongs to a different patient. Both encounters must belong to the same patient.';

/** Generic failure text when the merge POST returns `Succeeded: false` with no message of its own. */
export const MERGE_FAILED_MESSAGE = 'The encounter could not be merged.';

/**
 * Shown when `PatMergeLock` reports the patient is already locked. The server's returned string follows
 * this prefix **verbatim** — it names the holder, which may be another web session, another app, or the
 * legacy WinForms client sharing the same globref.
 */
export const LOCK_CONTENTION_PREFIX = 'This patient is in use and cannot be merged right now.';

/**
 * The sentinel the server puts in a field the user's privacy profile hides. `PatMergeInfo.Items` is a
 * server-authored `Prompt`/`Value` list whose values can carry it, so **every** rendered card row goes
 * through the blocked-value helpers. Data, not copy — never translated or reworded.
 *
 * Duplicated rather than imported from `move-encounter.constants.ts` so neither tab's copy can be
 * changed out from under the other; both are the same server sentinel.
 */
export const BLOCKED_FIELD_VALUE = '<Blocked>';

/** Tooltip on a blocked value, matching the patient-lookup modal's grids. */
export const BLOCKED_FIELD_TOOLTIP = 'Private';

/** Confirmation modal header before the irreversible merge write — mirrors Merge Patient. */
export const CONFIRM_MERGE_ENC_HEADER = 'Merge these encounters?';

/**
 * Names both encounters explicitly so the user can verify the pair before committing.
 * Mirrors `confirmMergeMessage` in `merge-patient.constants.ts`.
 */
export const confirmMergeEncounterMessage = (duplicateLead: string, keeperLead: string): string =>
  `This permanently merges ${duplicateLead} into ${keeperLead} and cannot be undone.`;
