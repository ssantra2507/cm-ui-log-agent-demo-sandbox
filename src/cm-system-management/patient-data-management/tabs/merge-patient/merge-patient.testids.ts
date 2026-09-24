/**
 * Test hooks for the Merge Patient tab.
 *
 * Colocated constants imported by the template and any page object, so a rename breaks the TypeScript
 * build in both places instead of silently drifting.
 */
export const MergePatientTestIds = {
  tab: 'merge-patient-tab',

  /** Duplicate record — the source patient, removed by the merge. */
  sourceCard: 'merge-patient-source-card',
  selectSourceBtn: 'merge-patient-select-source-btn',
  changeSourceBtn: 'merge-patient-change-source-btn',
  sourceExplorerLink: 'merge-patient-source-explorer-link',

  /** Record to keep — the destination patient, which survives. */
  destinationCard: 'merge-patient-destination-card',
  selectDestinationBtn: 'merge-patient-select-destination-btn',
  changeDestinationBtn: 'merge-patient-change-destination-btn',
  destinationExplorerLink: 'merge-patient-destination-explorer-link',

  /** The DOB / MRN-ID demographic lines rendered under each card. Suffixed with `-source`/`-destination`. */
  cardDob: 'merge-patient-card-dob',
  cardMrn: 'merge-patient-card-mrn',
  cardName: 'merge-patient-card-name',

  /** Lock-contention banner, in the tab's own content area. */
  lockBanner: 'merge-patient-lock-banner',
  /** The screen's single mutating action. */
  mergeBtn: 'merge-patient-merge-btn',
} as const;
