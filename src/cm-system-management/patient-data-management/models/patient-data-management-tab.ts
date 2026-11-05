import { MidasFunctions } from 'projects/cm-midas-api';
import { EncMove } from 'projects/cm-midas-api/model/encMove';
import { PatDemographicInfo } from 'projects/cm-midas-api/model/patDemographicInfo';
import { PatExplorerNode } from 'projects/cm-midas-api/model/patExplorerNode';
import { PatLUResultsEncounter } from 'projects/cm-midas-api/model/patLUResultsEncounter';
import { SuspectDuplicateMergeRequest } from 'projects/cm-midas-api/model/suspectDuplicateMergeRequest';
import { SuspectDuplicateRemoveRequest } from 'projects/cm-midas-api/model/suspectDuplicateRemoveRequest';
import { removeMarkup } from 'src/cm-core/classes/utilities';
import { IDEntity, PillEntity } from 'src/cm-model/core';

import { DeleteScope, DeleteScopeSource } from '../tabs/record-delete/delete-scope';

/**
 * Resolves the Patient Data Management tabs' dynamic "MRN / ID" label + value pair from a
 * `patientdemographics` response's `PrivacyProfileInfo`, mirroring `patheader.component.html`'s own
 * `isPrivate`/`fieldMarkup` pair: `patheader` reads every displayed demographic — including
 * `PatientID1`/`EncLevelID` — off `patientService.getPatient()?.PrivacyProfileInfo`, never off `.Info`,
 * because `.Info` is not privacy-filtered and `.PrivacyProfileInfo` is the one view that substitutes the
 * `'<Blocked>'` sentinel for a field the current user's privacy profile hides (CF-025). Callers must pass
 * `payload?.PrivacyProfileInfo`, not `payload?.Info` — passing the latter would risk showing a blocked
 * patient's real MRN/ID.
 *
 * Also mirrors patheader's own Patient-vs-Encounter switch (`PatientService.getPatientType`): with no
 * specific encounter in context (just a patient picked), the whole-patient `PatientID1Label`/`PatientID1`
 * pair is shown — the same pair patheader's own "Patient version" header uses. Once a specific encounter
 * is in context, `EncLevelIDLabel`/`EncLevelID` — the per-encounter identifier slot patheader's
 * "Encounter version" header uses — is shown instead.
 *
 * Supersedes the tabs' previous `EncMoveDataService.getDestinationPatient`/`MRNTo`-sourced value (the
 * AB#1763182 fix): that approach showed a fixed "MRN / ID" caption next to a value that was always
 * genuinely an MRN, but never surfaced what a site had actually configured that identifier slot to be.
 * Reading both the label and the value from the same `patientdemographics` field keeps the caption and
 * the data it names in sync, at the cost of showing whatever a site configured for that slot (which may
 * not literally be an MRN) — the same trade-off patheader's own header has always made. The caller's own
 * `isBlocked`/`cellText`/`cellTooltip` (or the sidebar's local `isBlocked`) then keep the `'<Blocked>'`
 * sentinel this may carry off the screen, the same way they already do for every other field.
 *
 * @param privacyProfileInfo the `PrivacyProfileInfo` object from a `patientdemographics` response
 *                           (`payload?.PrivacyProfileInfo`, never `payload?.Info`), or `undefined`/`null`
 *                           before one has landed
 * @param hasEncounterContext whether a specific encounter (not just the patient) is currently selected
 */
export const resolveMrnIdDisplay = (
  privacyProfileInfo: PatDemographicInfo | null | undefined,
  hasEncounterContext: boolean
): { label: string; value: string } => {
  const label = removeMarkup(
    hasEncounterContext ? privacyProfileInfo?.EncLevelIDLabel : privacyProfileInfo?.PatientID1Label
  );
  const value = (hasEncounterContext ? privacyProfileInfo?.EncLevelID : privacyProfileInfo?.PatientID1) ?? '';
  return { label: label || 'MRN / ID', value };
};

/**
 * Tabs of the **Patient / Encounter Data** shell (System Management), one per legacy System Manager
 * data-correction utility.
 *
 * Implemented so far: `ChangeEncounterFacility` (task 18.28, legacy `EncFacilityChange.vb`),
 * `MoveEncounter` (task 18.27, legacy `EncMove.vb`), `MergeEncounter` (task 18.26b — the **encounter
 * half** of legacy `PatEncMerge.vb`), `MergePatient` (18.26a — the **patient half** of the same form)
 * and `RecordDelete` (task 18.25, `SystemManager/PatDelete.vb`).
 *
 * ⚠ The one legacy form `PatEncMerge.vb` becomes **two** tabs here (divergence D-1, 18.26a/18.26b),
 * so 18.26 is not a single task.
 *
 * String values, not a numeric enum: the id is also the session-storage key and the pill's stored
 * `activeTabId`, so a readable, stable literal survives a reorder that renumbering would silently
 * corrupt.
 */
export enum PatientDataManagementTabId {
  ChangeEncounterFacility = 'ChangeEncounterFacility',
  MoveEncounter = 'MoveEncounter',
  MergePatient = 'MergePatient',
  MergeEncounter = 'MergeEncounter',
  RecordDelete = 'RecordDelete',
  SuspectDuplicate = 'SuspectDuplicate',
}

/** One tab's static definition. */
export interface PatientDataManagementTabDescriptor {
  id: PatientDataManagementTabId;
  /** Tab caption, and the string `sympl-tabs` emits back on `selectedTabWithInfo`. */
  label: string;
  /**
   * The tab's own MIDAS function code, or `null` while the tab is reserved scaffolding.
   *
   * A `null` code means "no permission gate yet" — the tab renders for everyone who can reach the
   * shell and shows only the reserved-tab placeholder. It deliberately does **not** default to the
   * shell's own code: inheriting `MVENC` would make a future sibling's real gate look like it already
   * existed, and the placeholder must never be mistaken for an implemented, permission-checked tab.
   */
  functionCode: MidasFunctions | null;
  /**
   * The function code to use for access-log entries, when it differs from `functionCode`.
   * Only needed for Merge Encounter: `MGENC` is a routing discriminator only and does not exist
   * in the IRIS `FunctionList`, so access logs must use `MG` instead.
   */
  accessLogCode?: MidasFunctions;
  /**
   * The `PatientEncMerge` discriminator to include on the shell-level Access log entry.
   * Legacy uses `'P'` / `'E'` to make the server display "MERGE (Patient)" / "MERGE (Encounter)"
   * in the Function column of the access log report. Only set for the two merge tabs.
   */
  patientEncMerge?: string;
  /** True when this tab's implementation exists. `false` renders the reserved placeholder. */
  implemented: boolean;
  /** `HelpService` topic key, `''` while no topic is mapped (same as System Security's tabs). */
  helpDocumentKey: string;
}

/**
 * Every tab, in the fixed rendered order taken from the target layout box (Change Encounter Facility,
 * Move Encounter, Merge Patient, Merge Encounter, Record Delete). **Never re-sorted** — the rendered
 * index is the index the base class's `selectTab(index)` clicks.
 */
export const PATIENT_DATA_MANAGEMENT_TABS: readonly PatientDataManagementTabDescriptor[] = [
  {
    id: PatientDataManagementTabId.ChangeEncounterFacility,
    label: 'Change Encounter Facility',
    // CFAC has no inquiry sibling (there is no CFACI), exactly like MVENC — see
    // `EncFacilityChangeController`'s remarks. Setting the code here is also what registers CFAC with
    // `tabToFunctionCode` in the shell (it is derived from this array), so no second edit is needed for
    // the pill's sibling-tab switch to find this tab.
    functionCode: MidasFunctions.CFAC,
    implemented: true,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.MoveEncounter,
    label: 'Move Encounter',
    functionCode: MidasFunctions.MVENC,
    implemented: true,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.MergePatient,
    label: 'Merge Patient',
    functionCode: MidasFunctions.MG,
    implemented: true,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.MergeEncounter,
    label: 'Merge Encounter',
    // Uses MGENC for routing only (URL /patient-data-management/MGENC vs /MG for Merge Patient).
    // The API security uses MG (EncMergeController [RequiredPermissions(MG)]) — no separate IRIS
    // FunctionList entry is needed. MGENC here is purely a routing discriminator, not a new
    // permission boundary. Access is gated by getSubLevelSecurityLevelForFunction(MGENC) which maps
    // to MG via groupAuthFunctions(['MG'], 'MGENC') → both tabs accessible to any user with MG.
    functionCode: MidasFunctions.MGENC,
    accessLogCode: MidasFunctions.MG,
    patientEncMerge: 'E',
    implemented: true,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.RecordDelete,
    label: 'Record Delete',
    functionCode: MidasFunctions.PTDEL,
    implemented: true,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.SuspectDuplicate,
    label: 'Suspected Duplicates',
    // SDUP has no inquiry sibling (there is no SDUPI), exactly like MVENC/CFAC/MG/PTDEL — see
    // `SuspectDuplicateController`'s remarks. Setting the code here is also what registers SDUP with
    // `tabToFunctionCode` in the shell (derived from this array), so the pill's sibling-tab switch
    // finds this tab with no second edit.
    functionCode: MidasFunctions.SDUP,
    implemented: true,
    helpDocumentKey: '',
  },
];

/**
 * The shell's composite model. `ModuleComponent<T extends IDEntity, ...>` requires `OID` / `LockID` /
 * `LockMessage` on `T`; all three are structurally present but inert at the shell level:
 *
 * - `OID` is always 0. This screen edits no record of its own — it moves an encounter between two
 *   patients — so there is no record OID, which also keeps `logAccessOnSave`'s new-record test from
 *   ever firing Create.
 * - `LockID` / `LockMessage` are **not** the shell's lock state. The real lock is per selected
 *   encounter and is taken server-side by `EncMoveGetEncData`; it lives on `moveEncounter.encounter`
 *   below, and `cleanupPage` is overridden to release it.
 */
export interface PatientDataManagementEntity extends IDEntity {
  /** Change Encounter Facility tab state that has to survive a pill round-trip. */
  encFacilityChange?: EncFacilityChangeState;
  /** Move Encounter tab state that has to survive a pill round-trip. */
  moveEncounter?: MoveEncounterState;
  /** Merge Encounter tab state that has to survive a pill round-trip. */
  mergeEncounter?: MergeEncounterState;
  /** Record Delete tab state that has to survive a pill round-trip. */
  recordDelete?: RecordDeleteState;
  /** Merge Patient tab state that has to survive a pill round-trip. */
  mergePatient?: MergePatientState;
  /** Suspected Duplicate tab state that has to survive a pill round-trip. */
  suspectDuplicate?: SuspectDuplicateState;
}

/**
 * The Suspected Duplicate tab's restorable state (task 18.29, legacy
 * `SystemManager/SuspectDuplicate.vb`, function code `SDUP`).
 *
 * **No patient demographics are persisted — deliberately, and more strictly than any sibling tab.**
 * This screen's payload carries named `SelectedPatSSN` / `SuspectedDupPatSSN`, DOB, address and phone
 * for *two* patients. `getDataToStore` writes to unencrypted, client-writable session storage, so
 * persisting the pair would put two patients' SSNs there. The cards are therefore **re-fetched** on
 * restore from the anchor below. (Merge Encounter reaches the same conclusion for a weaker reason — its
 * card rows are server-authored `Prompt`/`Value` pairs whose sensitivity the client cannot assess; here
 * the fields are named outright, so there is nothing to assess.)
 *
 * What *is* persisted is the queue position, the filter, the lock id, and the pending decisions — all
 * flat, non-PHI values, and all unrecoverable if dropped:
 * - the **pending queues** are the entire point of the screen and exist nowhere else until Process
 *   Requests commits them (legacy holds them in two in-memory arrays that die with the form);
 * - the **lock id** is stored separately from everything else so a restored pill can release a lock it
 *   still holds even when the rest of the payload failed to restore — the same reason
 *   `MoveEncounterState.lockId` is stored apart from `encounter`.
 */
export interface SuspectDuplicateState {
  /**
   * The facility filter's picked OIDs, `[]` for no filter (legacy's own default of one unfiltered
   * queue). Multi-select (divergence D-6, resolved): 2+ entries routes the load through the WebAPI's
   * multi-facility aggregate query instead of the single-facility `SuspectDupGetDupMsg` call.
   */
  facilityOIDs: number[];
  /** Display names for {@link facilityOIDs}, in the same order, so the panel rehydrates without a round trip. */
  facilityNames: string[];
  /**
   * The queue lock this session holds, `0` when none.
   *
   * A real **lock id**, unlike either merge tab's session-keyed flag: `SuspectDupGetDupMsg` returns
   * `LockID`, so the release is `releaselock/{lockId}` and is ownership-checked server-side. Every
   * re-filter replaces it, which is why the previous one must be released first.
   */
  lockId: number;
  /** Queue-lock contention text, `''` when uncontended. Non-empty means the queue is refused. */
  lockMessage: string;
  /**
   * The displayed patient's 1-based queue position (`SelectedPatTPOOID`) — also the `N` in
   * "Patient N of M". `0` when nothing is loaded.
   */
  selectedPatTPOOID: number;
  /**
   * The displayed patient's name, kept **only** as the anchor the restore re-fetch needs
   * (`SuspectDupGetPatData` pages relative to a named patient, not to server cursor state).
   *
   * ⚠ This is the one piece of identifying text in this state. It is unavoidable: without it the
   * restore cannot ask the server for the same patient again, and re-landing the reviewer on patient 1
   * mid-review while their queued decisions still reference other patients would be worse.
   */
  anchorPatientName: string;
  /** Total patients in the queue (`NumberOfPatients`) — the `M` in "Patient N of M". */
  numberOfPatients: number;
  /** The 1-based index of the displayed candidate within the patient's list (legacy `miSuspDupNo`). */
  selectedDupNumOID: number;
  /** Every queued "merge, keeping one side" decision. Legacy's `MergeQ()`. */
  pendingMerge: SuspectDuplicateMergeRequest[];
  /** Every queued "not a duplicate" decision. Legacy's `RemoveQ()`. */
  pendingRemove: SuspectDuplicateRemoveRequest[];
  /**
   * Whether the one-time lock-contention modal (`showLockContentionModal`) has already been shown
   * for the CURRENT lock refusal. Without this in the round-trip, the component's own
   * `hasShownLockContentionModal` instance field — the only thing that used to guard it — reset to
   * `false` on every pill destroy/recreate (switching tabs, a Favorites reopen, leaving the module and
   * coming back), so the reviewer saw the same "this queue is locked" popup again on each return even
   * though they had already dismissed it once (AB#1771383). Reset to `false` whenever a load/re-filter
   * clears the lock, so a GENUINELY NEW contention (a later lock, not the one already acknowledged)
   * still interrupts once.
   */
  lockContentionModalShown: boolean;
}

/**
 * The Merge Patient tab's restorable state.
 *
 * Same principle as {@link MoveEncounterState}: only what cannot be recomputed. Both patients' cards
 * come back from `PatMergePatInfoGet`, so they are stored whole — unlike Move Encounter there is no
 * grid to rebuild, and the two cards *are* the screen.
 *
 * The tab never takes a merge-specific lock of its own — it only *checks* the ordinary `MPT`/`MENC`
 * record locks (the same ones any other Midas+ screen, web or legacy WinForms, takes while editing that
 * patient or encounter) via `LockingService.lockCheck`, and disables the merge action if either comes
 * back locked. `lockHeld` therefore always restores/persists as `false` — kept only so this interface's
 * shape stays stable for the shell's teardown code, which already no-ops when it is falsy.
 */
export interface MergePatientState {
  /** The patient being merged away (its records move to the destination). 0 when none selected. */
  sourcePatientOID: number;
  /** The source patient's card, as returned by `PatMergePatInfoGet`. */
  sourcePatient: MergePatientCard | null;
  /** The surviving patient. 0 when none selected. */
  destinationPatientOID: number;
  /** The destination patient's card. */
  destinationPatient: MergePatientCard | null;
  /** Always `false` — retained only for shape-compatibility with the shell's teardown code. */
  lockHeld: boolean;
  /** "In use by someone else" message from the `MPT`/`MENC` lock check; non-empty blocks the merge. */
  lockMessage: string;
}

/**
 * One patient's merge summary card — the client-side shape of `ServerClasses.PatMergeInfo`.
 *
 * `items` is the server-composed prompt/value demographic list the legacy screen shows under each
 * patient's name. It is rendered **as given** rather than reconstructed from named fields, which is
 * what keeps the web UI and the WinForms client showing the same comparison to the user deciding
 * whether to merge — the server owns which demographics matter, and it has changed over time.
 */
export interface MergePatientCard {
  /** `PatMergeInfo.PatientOID`. */
  patientOID: number;
  /** `PatMergeInfo.PatientName`. */
  patientName: string;
  /** `PatMergeInfo.Facility.Name`, flattened — the card shows the name, never the OID or code. */
  facilityName: string;
  /**
   * `PatientLookupDetails.BirthDate` — captured from the **patient-lookup pick**, not from
   * `PatMergeInfo.Items`. `PatMergePatInfoGet`'s `Items` list does not carry a DOB row (confirmed against
   * the Merge Encounter sibling, whose chip sources the same two fields from the lookup payload), so a
   * `Prompt`-text filter over `Items` can never find one.
   */
  dob: string;
  /**
   * MRN/ID value, from `patientdemographics`' `Info.PatientID1` — always the whole-patient pair, since
   * neither side of a patient merge is ever a specific encounter. See {@link resolveMrnIdDisplay}.
   */
  mrn: string;
  /** The card's dynamic MRN/ID label, paired with {@link mrn}. */
  mrnLabel: string;
  /** `PatMergeInfo.Items`, in server order. */
  items: MergePatientCardItem[];
  /**
   * `PatMergeInfo.EncounterOID`, `0` when the patient has none. Not displayed — carried so the tab can
   * also check the `MENC` lock on this patient's current encounter, not just the `MPT` lock on the
   * patient record itself, before allowing a merge.
   */
  encounterOID: number;
}

/** One prompt/value row of a merge card — `ServerClasses.ValueList`. */
export interface MergePatientCardItem {
  prompt: string;
  value: string;
}

/**
 * One row of the Change Encounter Facility encounters table.
 *
 * Structurally identical to {@link MoveEncounterRow} — both are fed from the same
 * `PatLUResultsEncounter` payload — but declared separately on purpose: the two tabs are independent
 * features whose columns are free to diverge, and a shared alias would make one tab's column change
 * silently alter the other's contract.
 *
 * ⚠ `PatLUResultsEncounter` carries the facility **name only, no OID** (see that generated model), which
 * is why {@link EncFacilityChangeState.currentFacilityOID} is sourced from patient demographics instead
 * of from the row.
 */
export interface EncFacilityChangeRow {
  OID: number;
  StartDate: string;
  EndDate: string;
  EncounterType: string;
  FacilityName: string;
  Diagnosis: string;
  AdmittingPhys: string;
  AttendingPhys: string;
}

/**
 * The Change Encounter Facility tab's restorable state (task 18.28, legacy
 * `SystemManager/EncFacilityChange.vb`, function code `CFAC`).
 *
 * Same principle as {@link MoveEncounterState}: only what cannot be recomputed, and `lockId` stored
 * separately from everything else so a restored pill can release a lock it still holds even when the
 * rest of the payload failed to restore.
 *
 * The new facility is persisted as an **OID + name pair** rather than as the `cm-dictionary` control's
 * `{ OID, Code, Name }` value object: this state round-trips through client-writable session storage,
 * and the control is rehydrated from the pair on restore so a tampered object can never be written
 * straight back into a form control.
 */
export interface EncFacilityChangeState {
  /** Source patient OID, 0 when none selected. */
  sourcePatientOID: number;
  /** Source patient name, as the info card's first field. */
  sourcePatientLabel: string;
  /** Source patient date of birth, as the info card's `DOB:` field. */
  sourcePatientDOB: string;
  /**
   * Source patient (or, once an encounter is selected, that encounter's) MRN/ID value, as the info
   * card's `{@link sourcePatientMrnLabel}:` field. See {@link resolveMrnIdDisplay}.
   */
  sourcePatientMRN: string;
  /** The info card's dynamic MRN/ID label, paired with {@link sourcePatientMRN}. See {@link resolveMrnIdDisplay}. */
  sourcePatientMrnLabel: string;
  /** The source patient's encounters, exactly as the lookup payload returned them. */
  encounters: EncFacilityChangeRow[];
  /** The encounter the user picked, 0 when none. */
  selectedEncounterOID: number;
  /** The lock this session holds on `selectedEncounterOID`, 0 when none. */
  lockId: number;
  /** Lock-contention text from `EncFacilityChangeGet`, `''` when uncontended. */
  lockMessage: string;
  /**
   * The facility the selected encounter is currently on — legacy's read-only `dicCurrentFacility`,
   * sourced exactly as legacy sources it (`MidasObj.CurrentPatient.DemographicInfo.EncFacility`,
   * `EncFacilityChange.vb:286-288`), i.e. from patient demographics for that encounter.
   */
  currentFacilityOID: number;
  /** Display text for {@link currentFacilityOID}. */
  currentFacilityName: string;
  /** The picked new facility's OID, 0 when none picked. */
  newFacilityOID: number;
  /** The picked new facility's display name. */
  newFacilityName: string;
  /** The picked new facility's dictionary code, needed to rehydrate the control on restore. */
  newFacilityCode: string;
  /**
   * The inline "New Facility is required" error text raised by a `changeFacility()` click with nothing
   * picked, `''` when there is none. Persisted (not just held on the tab component) so that navigating
   * away — e.g. to Home — and back doesn't silently drop a validation error the user has not yet
   * resolved; a restore that force-cleared it would make the panel look valid when it isn't.
   */
  newFacilityError: string;
  /** True while the side panel is open. */
  panelOpen: boolean;
}

/**
 * The Move Encounter tab's restorable state.
 *
 * Deliberately narrow: only what cannot be recomputed. The source patient's identity and its
 * encounter list come back from the lookup payload, and the currently-locked encounter comes back
 * from `EncMoveGetEncData` — which is also why `lockId` is stored separately from `encounter`, so a
 * restored pill can still release a lock it holds even if the payload itself failed to restore.
 */
export interface MoveEncounterState {
  /** Source patient OID, 0 when none selected. */
  sourcePatientOID: number;
  /** Source patient name, as the info card's first field. */
  sourcePatientLabel: string;
  /** Source patient date of birth, as the info card's `DOB:` field. */
  sourcePatientDOB: string;
  /**
   * Source patient (or, once an encounter is selected, that encounter's) MRN/ID value, as the info
   * card's `{@link sourcePatientMrnLabel}:` field. See {@link resolveMrnIdDisplay}.
   */
  sourcePatientMRN: string;
  /** The source card's dynamic MRN/ID label, paired with {@link sourcePatientMRN}. See {@link resolveMrnIdDisplay}. */
  sourcePatientMrnLabel: string;
  /** The source patient's encounters, exactly as the lookup modal returned them. */
  encounters: MoveEncounterRow[];
  /** The encounter the user picked, 0 when none. */
  selectedEncounterOID: number;
  /** `EncMoveGetEncData`'s payload for the selected encounter — carries the record lock, not display. */
  encounter: EncMove | null;
  /** The lock this session holds on `selectedEncounterOID`, 0 when none. */
  lockId: number;
  /** Lock-contention text from the payload, `''` when uncontended. */
  lockMessage: string;
  /** Destination patient OID, 0 when none selected. */
  destinationPatientOID: number;
  /** Destination patient name, as the "Moving to" card's first field. */
  destinationPatientLabel: string;
  /** Destination patient date of birth, as the "Moving to" card's `DOB` field. */
  destinationPatientDOB: string;
  /**
   * Destination patient MRN/ID value, as the "Moving to" card's `{@link destinationPatientMrnLabel}`
   * field. Always the whole-patient pair — no encounter is ever in context for this card. See
   * {@link resolveMrnIdDisplay}.
   */
  destinationPatientMRN: string;
  /** The "Moving to" card's dynamic MRN/ID label, paired with {@link destinationPatientMRN}. */
  destinationPatientMrnLabel: string;
  /** True while the side panel is open. */
  panelOpen: boolean;
}

/**
 * The Merge Encounter tab's restorable state (task 18.26b).
 *
 * Persists OIDs, verdicts, the patient's DOB / MRN (unavailable from `PatMergePatInfoGet`), and
 * the two encounter lookup payloads (source of StartDate / EncounterType / FacilityName / Diagnosis
 * displayed on the cards — `PatMergeEncInfoGet` does not return these named fields).
 * The unstructured `PatMergeInfo.Items` lists are **not** stored: the client cannot know which
 * server-authored row holds an SSN or a privacy-blocked value and therefore cannot sanitise them,
 * so those cards are re-fetched on restore.
 *
 * `merging` and `loadingCard` are deliberately absent for the reason `MoveEncounterState` omits
 * `moving` / `loadingEncounter`: a restored pill is by definition not mid-request, and persisting `true`
 * would leave the action permanently blocked.
 */
export interface MergeEncounterState {
  /** The duplicate encounter — the `FromEncOID` the merge sends. 0 when none picked. */
  duplicateEncounterOID: number;
  /** The encounter to keep — `ToEncOID`. 0 when none picked. */
  keeperEncounterOID: number;
  /**
   * The patient both encounters belong to, **derived** from the duplicate encounter's `PatientOID`
   * (divergence D-2) — never picked by the user.
   *
   * ⚠ Persisted explicitly rather than re-derived on restore. It is the OID the merge lock is taken
   * with, and `PatMergeLock(0, 0, …)` locks **nothing** — a card whose `PatientOID` failed to restore
   * would otherwise let the merge proceed entirely unguarded (D-10 / CF-024).
   */
  patientOID: number;
  /**
   * `PatMergeCheckEncounter`'s verdict: `true` means the facility has another encounter to merge with,
   * so the keeper pick may be offered.
   *
   * ⚠ Must be persisted. A restore that rebuilds both cards but leaves this `false` renders a populated
   * keeper card beside a disabled `Change encounter` link.
   */
  keeperPickAllowed: boolean;
  /** The standing pre-check / lock / Explorer-open refusal, `''` when none. */
  refusalMessage: string;
  /**
   * Whether this session may still be holding the merge lock.
   *
   * ⚠ **A flag, not an id — this tab's one real departure from `MoveEncounterState.lockId`.**
   * `PatMergeLock` returns a *message* (empty on success, else naming the holder), not a lock id, and
   * `PatMergeUnlock(SessionID)` takes only the session. So every release is argument-less and a session
   * can only ever release its own.
   */
  mergeLockHeld: boolean;
  /**
   * DOB from the patient lookup payload (`PatientLookupDetails.BirthDate`).
   * `PatMergePatInfoGet` does not return a DOB row, so this must be persisted to survive a pill
   * round-trip. Mirrors the pattern established by `MoveEncounterState.sourcePatientDOB`.
   */
  pickedPatientDOB: string;
  /**
   * MRN / ID value for the patient chip, from `patientdemographics`' `Info.PatientID1`. Must be
   * persisted for the same reason as {@link pickedPatientDOB} — there is nowhere else to recompute it
   * from on restore without re-issuing the fetch. See {@link resolveMrnIdDisplay}.
   */
  pickedPatientMRN: string;
  /** The patient chip's dynamic MRN/ID label, paired with {@link pickedPatientMRN}. */
  pickedPatientMrnLabel: string;
  /**
   * The lookup payload for the duplicate encounter. Provides StartDate / EncounterType / FacilityName /
   * Diagnosis for card display — `PatMergeEncInfoGet` does not expose these as named fields. `null`
   * when no duplicate has been picked.
   */
  selectedDuplicateLookup: PatLUResultsEncounter | null;
  /**
   * Same as {@link selectedDuplicateLookup} for the keeper encounter.
   */
  selectedKeeperLookup: PatLUResultsEncounter | null;
}

/**
 * One row of the encounters table.
 *
 * Maps 1:1 onto the fields of `PatLUResultsEncounter` the design uses (confirmed against the shipped
 * screen's own render) — the lookup payload already carries every one of these, so no per-row GET is
 * needed to populate the list. Legacy's `grdEncounterInfo` columns (Account No., Principal Payer) are
 * **not** part of this design and are not displayed anywhere on this tab; `EncMoveGetEncData` is still
 * called on row selection, but only for the record lock it takes server-side, not for display.
 */
export interface MoveEncounterRow {
  OID: number;
  StartDate: string;
  EndDate: string;
  EncounterType: string;
  FacilityName: string;
  Diagnosis: string;
  AdmittingPhys: string;
  AttendingPhys: string;
}

/**
 * The Record Delete tab's restorable state (task 18.25, legacy `SystemManager/PatDelete.vb`).
 *
 * Deliberately narrow, and narrower than Move Encounter's: the **tree and episode payloads are not
 * stored**. They are refetched on restore from `selectedNodeKey`, for two reasons — a patient's whole
 * record graph is unbounded (an inpatient with years of history runs to thousands of nodes, and session
 * storage is shared with every other open pill), and a *stale* tree on a delete screen is actively
 * dangerous: it would offer records a concurrent session may already have deleted.
 *
 * `scope` is stored even though the tree is not, so the "Selected for deletion:" line and the Delete
 * action are correct the instant the pill reopens rather than only after the refetch lands. It is a
 * flat, small value, and it carries every argument the delete call needs.
 *
 * There is **no `lockId`**. `PatMergeLock` is keyed by session id alone, so there is no per-record id to
 * persist and a release can only ever affect this session's own lock.
 */
export interface RecordDeleteState {
  /** Selected patient OID, 0 when none. */
  patientOID: number;
  /** Patient name, as the info card's first field. */
  patientLabel: string;
  /** Patient date of birth, as the info card's `DOB:` field. */
  patientDOB: string;
  /**
   * Patient MRN/ID value, as the info card's `{@link patientMrnLabel}:` field — always the
   * whole-patient `PatientID1` from `patientdemographics` (see {@link resolveMrnIdDisplay}). Persisted
   * so a pill round-trip does not need to re-fetch it.
   */
  patientMRN: string;
  /** The info card's dynamic MRN/ID label, paired with {@link patientMRN}. */
  patientMrnLabel: string;
  /**
   * The `p-tree` key of the selected node (`'n-0-3-1'`), `''` when none.
   *
   * Positional, because nothing on `PatExplorerNode` is unique. That makes it valid only against a tree
   * built from the same payload — which is exactly the restore case, and why a changed record structure
   * simply fails to re-select rather than selecting the wrong node.
   */
  selectedNodeKey: string;
  /**
   * The `p-tree` keys (parent and child, any depth) that were expanded, `[]` when none.
   *
   * Same positional-key contract as {@link selectedNodeKey} — valid only against a tree built from the
   * same payload. Without this, a user's own Expand All / Collapse All / individual node toggle was
   * silently discarded the moment the pill was torn down and restored (navigate away, then back) —
   * restoring `selectedNodeKey` alone re-selected the right node but always inside a tree that had
   * snapped back to its default shape.
   */
  expandedNodeKeys: string[];
  /**
   * The raw `PatExplorerGet` payload, `null` when none. AB#1778083.
   *
   * **Was** deliberately never persisted — a patient's whole record graph is unbounded, and a *stale*
   * tree on a delete screen could offer a record another session already removed. Caching it here,
   * matching Patient Explorer's own restore pattern (`pt-explorer.component.ts`'s `getDataToStore`/
   * `fromStorage`), was an explicit, informed trade-off: the always-refetch-and-rebuild round trip was
   * reproducing the exact same mass-mount freeze `applyExpandedKeys`/`setExpandedAll` were just fixed to
   * avoid, on every tab restore, for a patient with a large enough record graph (343 encounters in the
   * reported repro). The actual safety the old comment was protecting — never letting a stale record
   * get deleted — still holds: the delete call itself is a round trip to the server with its own lock/
   * concurrency check (see `RecordDeleteLockGuard`, AB#1774813's RCA), so attempting to delete a record
   * another session already removed fails there, not silently here.
   */
  tree: PatExplorerNode | null;
  /** Index of the selected episode row within the details payload, `-1` when none. */
  selectedRowIndex: number;
  /** Which pane the selection came from — legacy's `mbTreeHasFocus`. */
  source: DeleteScopeSource;
  /** The resolved scope, restored verbatim. `null` when nothing is selected. */
  scope: DeleteScope | null;
  /** The inline refusal currently displayed, `''` when none. */
  refusalMessage: string;
  /**
   * How many deletions this pill has performed. Legacy's `iNumberOfDeletions` (`PatDelete.vb:230`,
   * `:257`) gated which deletions wrote their own entry access log; this screen's access-log call is
   * now success-only and doesn't branch on this count (see `RecordDeleteTabComponent.logDeleteOutcome`),
   * so it is kept only as a running count, persisted across a pill round-trip like any other view state.
   */
  deletionCount: number;
}

/** Session-storage shape for the Patient / Encounter Data pill. */
export interface PatientDataManagementStorageEntity extends PillEntity {
  /**
   * The function code the pill was opened with. Declared here because `PillEntity` has none of its
   * own (`src/cm-model/core.ts`) — same reason `SystemSecurityStorageEntity` declares it.
   */
  functionCode: MidasFunctions;
  theData: PatientDataManagementEntity;
  /** The tab the user was on, so a pill round-trip lands back on it. */
  activeTabId: PatientDataManagementTabId;
  /** Mirrors `ModuleComponent.selectedTab` so `ngAfterViewInit` can re-select by label. */
  selectedTab: string;
}
