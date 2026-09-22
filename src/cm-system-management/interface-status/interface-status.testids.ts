/**
 * Test hooks for System Management → Interface Status.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 */
export const InterfaceStatusTestIds = {
  page: 'interface-status-page',
  header: 'interface-status-header',
  noAccess: 'interface-status-no-access',

  // Page header buttons (Alloy tertiary with icons - prototype pattern)
  msgQueueBtn: 'interface-status-msg-queue-btn',
  helpBtn: 'interface-status-help-btn',

  // Search form
  editSearchBtn: 'interface-status-edit-search-btn',
  refreshIntervalSelect: 'interface-status-refresh-interval',
  refreshBtn: 'interface-status-refresh-btn',

  // Search card
  searchCard: 'interface-status-search-card',
  interfaceSelect: 'interface-status-interface-select',
  search1Input: 'interface-status-search1-input',
  search2Input: 'interface-status-search2-input',
  conditionalSelect: 'interface-status-conditional-select',
  hl7SegmentSelect: 'interface-status-hl7-segment-select',
  startDateInput: 'interface-status-start-date-input',
  endDateInput: 'interface-status-end-date-input',
  problemsOnlyCheck: 'interface-status-problems-only-check',
  rejectedOnlyCheck: 'interface-status-rejected-only-check',
  searchBtn: 'interface-status-search-btn',
  clearBtn: 'interface-status-clear-btn',
  resetBtn: 'interface-status-reset-btn',

  // Legend card
  legendCard: 'interface-status-legend-card',
  legendHideBtn: 'interface-status-legend-hide-btn',

  // Tree
  tree: 'interface-status-tree',
  treeRow: 'interface-status-tree-row',
  treeEmpty: 'interface-status-tree-empty',
  limitReached: 'interface-status-limit-reached',
  searchError: 'interface-status-search-error',

  // Filter chips (prototype pattern)
  filterAll: 'interface-status-filter-all',
  filterChip: 'interface-status-filter-chip',

  // Detail panel
  detailPanel: 'interface-status-detail-panel',
  detailClose: 'interface-status-detail-close',
  detailRawToggle: 'interface-status-detail-raw-toggle',
  detailSegmentedToggle: 'interface-status-detail-segmented-toggle',
  detailMessage: 'interface-status-detail-message',
  detailProblems: 'interface-status-detail-problems',
  detailHighlightFrom: 'interface-status-detail-highlight-from',
  detailHighlightTo: 'interface-status-detail-highlight-to',
  detailHighlightError: 'interface-status-detail-highlight-error',
} as const;
