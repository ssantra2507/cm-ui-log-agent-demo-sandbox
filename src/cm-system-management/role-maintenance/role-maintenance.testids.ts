/**
 * Test ids for Role Maintenance component.
 * Imported by the component and by its e2e page object.
 *
 * Follows the pattern: 'role-maintenance-{element-identifier}'
 */
export const RoleMaintenanceTestIds = {
  // Container
  container: 'role-maintenance-container',

  // Header
  pageTitle: 'role-maintenance-page-title',
  readOnlyBadge: 'role-maintenance-read-only-badge',
  readOnlyIcon: 'role-maintenance-read-only-icon',
  readOnlyMessage: 'role-maintenance-read-only-message',

  // Instruction area
  instructionText: 'role-maintenance-instruction-text',

  // Search toolbar
  searchToolbar: 'role-maintenance-search-toolbar',
  searchInput: 'role-maintenance-search-input',
  searchIcon: 'role-maintenance-search-icon',
  searchClearBtn: 'role-maintenance-search-clear-btn',
  selectedBadge: 'role-maintenance-selected-badge',

  // Loading state
  loadingContainer: 'role-maintenance-loading-container',
  loadingText: 'role-maintenance-loading-text',

  // Role grid
  roleGridContainer: 'role-maintenance-role-grid-container',
  roleGrid: 'role-maintenance-role-grid',
  roleGridHeader: 'role-maintenance-role-grid-header',
  roleGridBody: 'role-maintenance-role-grid-body',

  // Table headers
  selectAllCheckbox: 'role-maintenance-select-all-checkbox',
  roleIdHeader: 'role-maintenance-role-id-header',
  roleIdSortIcon: 'role-maintenance-role-id-sort-icon',
  roleNameHeader: 'role-maintenance-role-name-header',
  roleNameSortIcon: 'role-maintenance-role-name-sort-icon',
  lastResetHeader: 'role-maintenance-last-reset-header',

  // Table rows
  roleRow: 'role-maintenance-role-row',
  roleRowCheckbox: 'role-maintenance-role-row-checkbox',
  roleRowCode: 'role-maintenance-role-row-code',
  roleRowName: 'role-maintenance-role-row-name',
  roleRowLastReset: 'role-maintenance-role-row-last-reset',

  // Empty state
  emptyRow: 'role-maintenance-empty-row',
  emptyStateMessage: 'role-maintenance-empty-state-message',

  // Action buttons
  bottomActionBar: 'role-maintenance-bottom-action-bar',
  resetBtn: 'role-maintenance-reset-btn',
  cancelBtn: 'role-maintenance-cancel-btn',
} as const;

/**
 * Helper function to generate test IDs for specific role rows
 * @param roleID - The role ID to generate test IDs for
 */
export const RoleMaintenanceRowTestIds = (roleID: string) => ({
  row: `role-maintenance-role-row-${roleID}`,
  checkbox: `role-maintenance-role-row-checkbox-${roleID}`,
  code: `role-maintenance-role-row-code-${roleID}`,
  name: `role-maintenance-role-row-name-${roleID}`,
  lastReset: `role-maintenance-role-row-last-reset-${roleID}`,
});
