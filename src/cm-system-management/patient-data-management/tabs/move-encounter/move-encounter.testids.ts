/**
 * Test hooks for the Move Encounter tab.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 */
export const MoveEncounterTestIds = {
  tab: 'move-encounter-tab',
  sourcePatientCard: 'move-encounter-source-patient-card',
  selectSourcePatientBtn: 'move-encounter-select-source-patient-btn',
  changeSourcePatientBtn: 'move-encounter-change-source-patient-btn',
  clearSourcePatientBtn: 'move-encounter-clear-source-patient-btn',
  patientExplorerLink: 'move-encounter-patient-explorer-link',
  encountersHeading: 'move-encounter-encounters-heading',
  encountersTable: 'move-encounter-encounters-table',
  encountersEmpty: 'move-encounter-encounters-empty',
  encounterRow: 'move-encounter-encounter-row',
  encounterMoveLink: 'move-encounter-encounter-move-link',
  panel: 'move-encounter-panel',
  lockBanner: 'move-encounter-lock-banner',
  warningBanner: 'move-encounter-warning-banner',
  sourceSummary: 'move-encounter-source-summary',
  destinationCard: 'move-encounter-destination-card',
  selectDestinationBtn: 'move-encounter-select-destination-btn',
  clearDestinationBtn: 'move-encounter-clear-destination-btn',
  /** The panel's own Move Encounter button — the screen's single mutating action. */
  moveBtn: 'move-encounter-move-btn',
} as const;
