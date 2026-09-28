/**
 * Test hooks for the Merge Encounter tab (task 18.26b).
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting — the same convention as
 * `../move-encounter/move-encounter.testids.ts`.
 */
export const MergeEncounterTestIds = {
  tab: 'merge-encounter-tab',
  instruction: 'merge-encounter-instruction',
  /** Stage 0 — the patient picker, opened automatically on first entry (legacy's patient-first flow). */
  selectPatientBtn: 'merge-encounter-select-patient-btn',
  changePatientBtn: 'merge-encounter-change-patient-btn',
  clearPatientBtn: 'merge-encounter-clear-patient-btn',
  /** The patient chip. Read-only once set; re-picking is an explicit *Change patient* click. */
  patientCard: 'merge-encounter-patient-card',
  patientExplorerLink: 'merge-encounter-patient-explorer-link',
  duplicateCard: 'merge-encounter-duplicate-card',
  keeperCard: 'merge-encounter-keeper-card',
  selectDuplicateBtn: 'merge-encounter-select-duplicate-btn',
  changeDuplicateBtn: 'merge-encounter-change-duplicate-btn',
  selectKeeperBtn: 'merge-encounter-select-keeper-btn',
  changeKeeperBtn: 'merge-encounter-change-keeper-btn',
  duplicateExplorerLink: 'merge-encounter-duplicate-explorer-link',
  keeperExplorerLink: 'merge-encounter-keeper-explorer-link',
  warningBanner: 'merge-encounter-warning-banner',
  /** The standing pre-check / lock / Explorer-open refusal. */
  refusalBanner: 'merge-encounter-refusal-banner',
  /** The persistent D-13 post-merge reconciliation notice. */
  reconciliationBanner: 'merge-encounter-reconciliation-banner',
  /** The primary merge action button, inside the tab content area. */
  mergeBtn: 'merge-encounter-merge-btn',
} as const;
