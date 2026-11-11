/**
 * `data-testid` constants for the User Definition screen.
 *
 * One file for the shell **and** its seven tabs, rather than the usual one-file-per-component: the tabs
 * are thin slices of a single form and their ids are only ever meaningful together (an e2e page object
 * walks header -> tab -> field in one flow). The purpose the convention exists for still holds — every id
 * is referenced from TypeScript, so a rename breaks the build in both the component and the page object
 * instead of drifting silently.
 */
export const UserDefinitionTestIds = {
  list: {
    root: 'user-definition-list',
    search: 'user-definition-list-search',
    searchButton: 'user-definition-list-search-button',
    clearButton: 'user-definition-list-clear-button',
    create: 'user-definition-list-create',
    table: 'user-definition-list-table',
    resultCount: 'user-definition-list-result-count',
    row: 'user-definition-list-row',
    duplicate: 'user-definition-list-duplicate',
    pager: 'user-definition-list-pager',
  },
  detail: {
    root: 'user-definition',
    header: 'user-definition-header',
    footer: 'user-definition-footer',
    tabs: 'user-definition-tabs',
    tab: 'user-definition-tab',
    lockMessage: 'user-definition-lock-message',
    distributedEARoleMessage: 'user-definition-distributed-ea-role-message',
    deactivate: 'user-definition-deactivate',
    activate: 'user-definition-activate',
    help: 'user-definition-help',
    name: 'user-definition-name',
    userId: 'user-definition-user-id',
    password: 'user-definition-password',
    employee: 'user-definition-employee',
    provider: 'user-definition-provider',
    lockedOut: 'user-definition-locked-out',
    ssoLogin: 'user-definition-sso-login',
    eumLogin: 'user-definition-eum-login',
  },
  userTab: {
    root: 'user-definition-user-tab',
    privacyProfile: 'user-definition-privacy-profile',
    email: 'user-definition-email',
    networkId: 'user-definition-network-id',
    canChangePassword: 'user-definition-can-change-password',
    patientLevelSecurity: 'user-definition-patient-level-security',
    roles: 'user-definition-roles',
    dashboards: 'user-definition-dashboards',
  },
  systemTab: {
    root: 'user-definition-system-tab',
    systemManager: 'user-definition-system-manager',
    emergencyAccess: 'user-definition-emergency-access',
    tree: 'user-definition-system-tree',
  },
  facilitiesTab: {
    root: 'user-definition-facilities-tab',
    grid: 'user-definition-facilities-grid',
  },
  payersTab: {
    root: 'user-definition-payers-tab',
    grid: 'user-definition-payers-grid',
  },
  indicatorsTab: {
    root: 'user-definition-indicators-tab',
    indicators: 'user-definition-indicators-grid',
    focus: 'user-definition-focus-grid',
  },
  worklistTab: {
    root: 'user-definition-worklist-tab',
    tree: 'user-definition-worklist-tree',
    reviewers: 'user-definition-reviewers-grid',
  },
  emailGroupsTab: {
    root: 'user-definition-email-groups-tab',
    grid: 'user-definition-email-groups-grid',
  },
} as const;
