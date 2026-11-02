import { DictTerm, ModifyPatientTrackingPatients } from 'projects/cm-midas-api';
import { PillEntity } from 'src/cm-model/core';

/**
 * Session-storage shape for the Modify Patient Tracking List pill.
 *
 * `Rows` IS persisted, specifically for the dirty-restore path. The server-side `^TPO` staging
 * scratch does NOT survive a pill switch either way — `mmModifyPatTracking.MAC`'s `Get` tag
 * unconditionally re-`LINIT`s it from the rule's COMMITTED state on every first-page call
 * (`LastPatientOID=0`, which is every call this client ever makes), independent of whether `cancel()`
 * ran first. So a plain re-`GET` on restore always comes back with the original list, silently
 * dropping any staged add/remove — the component's restore branch must skip `loadRule()` and restore
 * `Rows` (plus the still-held lock, via the generic `DataLockID`/`isDirty` `PillEntity` fields)
 * directly instead whenever the pill was switched away from dirty.
 */
export interface ModifyPatientTrackingStorageEntity extends PillEntity {
  /** Pill title, kept for parity with the other storage entities. */
  Title?: string;
  /** The rule whose patient list was loaded when the pill was switched away from. */
  SelectedRule?: DictTerm;
  /** The grid's rows at the moment of switching away — read back only on the dirty-restore path. */
  Rows?: ModifyPatientTrackingPatients[];
  /** The highlighted row at the moment of switching away. */
  SelectedPatientOID?: number;
}

/**
 * User-facing copy for Modify Patient Tracking List, kept in one place so the component and any
 * later spec reference the same literal rather than duplicating strings.
 */
export const MODIFY_PATIENT_TRACKING_MESSAGES = {
  /** Page title — the Cache menu caption, not the legacy form caption (`PatTrackMod.vb:195`). D-5. */
  pageTitle: 'Modify Patient Tracking List',

  /**
   * Shown only once a rule has been picked and returned zero patients (D-15). Before any rule is
   * picked the grid body stays blank with NO message, otherwise it reads as "this rule has no
   * patients" when no rule has been chosen at all.
   */
  emptyList: 'No patients are being tracked by this rule.',

  /** Lock-contention modal title, matching `Navigation.showRecordIsLockedMessage`. */
  lockedTitle: 'Record is Locked',

  /** Appended to the server's LockMessage so the user knows what state the screen is now in. */
  lockedReadOnlySuffix: 'The list is shown read-only.',

  /** Raised when Save is pressed with no rule selected (D-6 / CF-001). */
  noRuleTitle: 'Cannot Save Form',
  noRuleMessage: 'Select a rule before saving.',

  /**
   * D-7 (revised 2026-10-13, product-confirmed): the Rule field is never disabled for dirtiness.
   * Picking a different rule while edits are staged shows this modal instead — same three-button
   * shape as `ModuleComponent.cancelForm()`'s own "Unsaved Changes" modal (`modulecomponent.ts:960-977`),
   * scoped to switching rules rather than leaving the page.
   */
  unsavedChangesTitle: 'Unsaved Changes',
  unsavedChangesRuleSwitchMessage:
    'You have unsaved changes to this rule\'s patient list. Would you like to save your changes before switching to a different rule?',
} as const;
