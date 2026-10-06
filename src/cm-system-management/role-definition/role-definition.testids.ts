/**
 * `data-testid` constants for the Role Definition screen.
 *
 * One file for the shell **and** its seven tabs, rather than the usual one-file-per-component: the tabs
 * are thin slices of a single form and their ids are only ever meaningful together (an e2e page object
 * walks header -> tab -> field in one flow). The purpose the convention exists for still holds — every id
 * is referenced from TypeScript, so a rename breaks the build in both the component and the page object
 * instead of drifting silently.
 */
export const RoleDefinitionTestIds = {
  list: {
    root: 'role-definition-list',
    search: 'role-definition-list-search',
    searchButton: 'role-definition-list-search-button',
    create: 'role-definition-list-create',
    table: 'role-definition-list-table',
    resultCount: 'role-definition-list-result-count',
    row: 'role-definition-list-row',
    duplicate: 'role-definition-list-duplicate',
    prevPage: 'role-definition-list-prev-page',
    nextPage: 'role-definition-list-next-page',
  },
  detail: {
    root: 'role-definition',
    header: 'role-definition-header',
    footer: 'role-definition-footer',
    tabs: 'role-definition-tabs',
    tab: 'role-definition-tab',
    lockMessage: 'role-definition-lock-message',
    deactivate: 'role-definition-deactivate',
    activate: 'role-definition-activate',
    help: 'role-definition-help',
    name: 'role-definition-name',
    roleId: 'role-definition-role-id',
  },
  usersTab: {
    root: 'role-definition-users-tab',
    grid: 'role-definition-users-grid',
  },
  systemTab: {
    root: 'role-definition-system-tab',
    systemManager: 'role-definition-system-manager',
    emergencyAccess: 'role-definition-emergency-access',
    tree: 'role-definition-system-tree',
  },
  facilitiesTab: {
    root: 'role-definition-facilities-tab',
    grid: 'role-definition-facilities-grid',
  },
  payersTab: {
    root: 'role-definition-payers-tab',
    grid: 'role-definition-payers-grid',
  },
  indicatorsTab: {
    root: 'role-definition-indicators-tab',
    indicators: 'role-definition-indicators-grid',
    focus: 'role-definition-focus-grid',
  },
  worklistTab: {
    root: 'role-definition-worklist-tab',
    tree: 'role-definition-worklist-tree',
    reviewers: 'role-definition-reviewers-grid',
  },
  emailGroupsTab: {
    root: 'role-definition-email-groups-tab',
    grid: 'role-definition-email-groups-grid',
  },
} as const;
