/**
 * Test hooks for the Suspected Duplicate tab.
 *
 * Colocated constants imported by the template and any page object, so a rename breaks the TypeScript
 * build in both places instead of silently drifting — the same convention
 * `merge-patient.testids.ts` / `move-encounter.testids.ts` follow.
 *
 * Ids that identify a *card* are suffixed `-patient` / `-duplicate` at the binding site rather than
 * duplicated here, matching Merge Patient's own `-source` / `-destination` suffixing of `cardDob` etc.
 * Per-field-row ids are suffixed with the field key (`…-row-ssn`) the same way.
 */
export const SuspectDuplicateTestIds = {
  tab: 'suspect-duplicate-tab',

  /**
   * Facility filter — legacy's `dicFilterFacility`, extended to multi-select (D-6, resolved) via the
   * same trigger-button + `sympl-overlay-panel` checkbox-list + Clear/Apply shape
   * `cm-reporting/scheduled-report-tab/report-calendar`'s own "Filters" dropdown already ships.
   */
  facilityFilterButton: 'suspect-duplicate-facility-filter-button',
  facilityFilterPanel: 'suspect-duplicate-facility-filter-panel',
  facilityFilterCheckbox: 'suspect-duplicate-facility-filter-checkbox',
  facilityFilterClear: 'suspect-duplicate-facility-filter-clear',
  facilityFilterApply: 'suspect-duplicate-facility-filter-apply',

  /** The `← Patient N of M →` queue pager. Legacy's `btnPrevPat` / `btnNextPat`. */
  patientPager: 'suspect-duplicate-patient-pager',
  prevPatientBtn: 'suspect-duplicate-prev-patient-btn',
  nextPatientBtn: 'suspect-duplicate-next-patient-btn',
  patientPosition: 'suspect-duplicate-patient-position',
  /** Legacy's `lblNumPats` review message, kept alongside the pager rather than replaced (D-8). */
  reviewMessage: 'suspect-duplicate-review-message',

  /** The selected-patient card (left). */
  patientCard: 'suspect-duplicate-patient-card',
  patientCardTitle: 'suspect-duplicate-patient-card-title',
  patientCardName: 'suspect-duplicate-patient-card-name',
  patientViewLink: 'suspect-duplicate-patient-view-link',
  patientMergeKeepLink: 'suspect-duplicate-patient-merge-keep-link',
  /** Replaces `patientMergeKeepLink` once a decision is queued; resets it back to no-decision. */
  patientChangeLink: 'suspect-duplicate-patient-change-link',

  /** The suspected-duplicate card (right). */
  duplicateCard: 'suspect-duplicate-duplicate-card',
  duplicateCardTitle: 'suspect-duplicate-duplicate-card-title',
  duplicateCardName: 'suspect-duplicate-duplicate-card-name',
  duplicateViewLink: 'suspect-duplicate-duplicate-view-link',
  duplicateMergeKeepLink: 'suspect-duplicate-duplicate-merge-keep-link',
  markDifferentLink: 'suspect-duplicate-mark-different-link',
  /** Replaces both `duplicateMergeKeepLink` and `markDifferentLink` once a decision is queued. */
  duplicateChangeLink: 'suspect-duplicate-duplicate-change-link',

  /** The within-patient candidate pager — legacy's `btnPrevDup` / `btnNextDup`, client-side only. */
  duplicatePager: 'suspect-duplicate-duplicate-pager',
  prevDuplicateBtn: 'suspect-duplicate-prev-duplicate-btn',
  nextDuplicateBtn: 'suspect-duplicate-next-duplicate-btn',

  /**
   * One label/value row per demographic, on either card. Suffixed with the field key at the binding
   * site (`…-row-ssn`) plus `-patient`/`-duplicate`, so a diff-highlighted row is addressable.
   */
  fieldRow: 'suspect-duplicate-row',
  fieldValue: 'suspect-duplicate-row-value',

  /** `SuspectedDupMPIRule`, rendered uppercase below both cards (D-10). */
  matchRule: 'suspect-duplicate-match-rule',
  /** The `*Item is different` footnote beside it. */
  differsLegend: 'suspect-duplicate-differs-legend',

  /** Queue-lock refusal bar (CF-024) — never a silent degrade. */
  lockBar: 'suspect-duplicate-lock-bar',
  /** The "nothing to review" bar for an empty queue. */
  emptyQueueBar: 'suspect-duplicate-empty-queue-bar',
} as const;
