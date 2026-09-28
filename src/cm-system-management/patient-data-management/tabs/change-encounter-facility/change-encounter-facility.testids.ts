/**
 * Test hooks for the Change Encounter Facility tab.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 */
export const ChangeEncounterFacilityTestIds = {
  tab: 'change-encounter-facility-tab',
  sourcePatientCard: 'change-encounter-facility-source-patient-card',
  selectSourcePatientBtn: 'change-encounter-facility-select-source-patient-btn',
  changeSourcePatientBtn: 'change-encounter-facility-change-source-patient-btn',
  clearSourcePatientBtn: 'change-encounter-facility-clear-source-patient-btn',
  patientExplorerLink: 'change-encounter-facility-patient-explorer-link',
  encountersHeading: 'change-encounter-facility-encounters-heading',
  encountersTable: 'change-encounter-facility-encounters-table',
  encountersEmpty: 'change-encounter-facility-encounters-empty',
  encounterRow: 'change-encounter-facility-encounter-row',
  encounterChangeLink: 'change-encounter-facility-encounter-change-link',
  panel: 'change-encounter-facility-panel',
  lockBanner: 'change-encounter-facility-lock-banner',
  warningBanner: 'change-encounter-facility-warning-banner',
  encounterSummary: 'change-encounter-facility-encounter-summary',
  currentFacility: 'change-encounter-facility-current-facility',
  newFacility: 'change-encounter-facility-new-facility',
  newFacilityError: 'change-encounter-facility-new-facility-error',
  /** The panel's own Change Facility button — the screen's single mutating action. */
  changeBtn: 'change-encounter-facility-change-btn',
} as const;
