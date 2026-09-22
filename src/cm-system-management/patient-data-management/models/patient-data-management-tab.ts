import { MidasFunctions } from 'projects/cm-midas-api';
import { EncMove } from 'projects/cm-midas-api/model/encMove';
import { IDEntity, PillEntity } from 'src/cm-model/core';

import { DeleteScope, DeleteScopeSource } from '../tabs/record-delete/delete-scope';

/**
 * Tabs of the **Patient / Encounter Data** shell (System Management), one per legacy System Manager
 * data-correction utility. `MoveEncounter` is implemented by task 18.27 and `RecordDelete` by task
 * 18.25 (`SystemManager/PatDelete.vb`); the remaining three are reserved scaffolding owned by their own
 * tasks (18.28 `EncFacilityChange`, 18.26 `PatEncMerge`, and Merge Encounter), per divergence D-2.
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
    functionCode: null,
    implemented: false,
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
    functionCode: null,
    implemented: false,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.MergeEncounter,
    label: 'Merge Encounter',
    functionCode: null,
    implemented: false,
    helpDocumentKey: '',
  },
  {
    id: PatientDataManagementTabId.RecordDelete,
    label: 'Record Delete',
    functionCode: MidasFunctions.PTDEL,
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
  /** Move Encounter tab state that has to survive a pill round-trip. */
  moveEncounter?: MoveEncounterState;
  /** Record Delete tab state that has to survive a pill round-trip. */
  recordDelete?: RecordDeleteState;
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
  /** Source patient MRN/ID, as the info card's `MRN/ID:` field. */
  sourcePatientMRN: string;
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
  /** Destination patient MRN/ID, as the "Moving to" card's `MRN / ID` field. */
  destinationPatientMRN: string;
  /** True while the side panel is open. */
  panelOpen: boolean;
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
  /** Patient MRN/ID, as the info card's `MRN/ID:` field. */
  patientMRN: string;
  /**
   * The `p-tree` key of the selected node (`'n-0-3-1'`), `''` when none.
   *
   * Positional, because nothing on `PatExplorerNode` is unique. That makes it valid only against a tree
   * built from the same payload — which is exactly the restore case, and why a changed record structure
   * simply fails to re-select rather than selecting the wrong node.
   */
  selectedNodeKey: string;
  /** Index of the selected episode row within the details payload, `-1` when none. */
  selectedRowIndex: number;
  /** Which pane the selection came from — legacy's `mbTreeHasFocus`. */
  source: DeleteScopeSource;
  /** The resolved scope, restored verbatim. `null` when nothing is selected. */
  scope: DeleteScope | null;
  /** The inline refusal currently displayed, `''` when none. */
  refusalMessage: string;
  /**
   * How many deletions this pill has performed.
   *
   * Legacy's `iNumberOfDeletions` (`PatDelete.vb:230`, `:257`): the *first* deletion reuses the entry
   * access log the form's load already wrote, and every subsequent one writes a fresh entry log of its
   * own. Persisted so a pill round-trip cannot reset the counter and silently drop an entry log.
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
