/**
 * Test-automation ids for the User Report Definition screen (17.1, function code `RPD`).
 *
 * Per the `test-ready-angular` convention: one colocated constants file per component tree, imported
 * by BOTH the component templates and the e2e page object, so a rename breaks the TypeScript build in
 * both places instead of silently drifting.
 *
 * Bound with `[attr.data-testid]` rather than `[testId]` — the universal form, legal on native tags,
 * on unknown `sympl-*` custom elements and on a `cm-*` component host alike. Adding a `testId` input
 * to a shared `cm-core` control is a separate, opt-in enhancement and is deliberately not a
 * prerequisite here.
 */
export const UserReportDefinitionTestIds = {
  // ---- Host / shell -------------------------------------------------------------------------
  page: 'user-report-definition-page',
  helpButton: 'user-report-definition-help',

  // ---- Surface 1: the landing list ---------------------------------------------------------
  listSearch: 'user-report-definition-list-search',
  listSearchTrigger: 'user-report-definition-list-search-trigger',
  listNew: 'user-report-definition-list-new',
  listTable: 'user-report-definition-list-table',
  listRowName: 'user-report-definition-list-row-name',
  listRowCode: 'user-report-definition-list-row-code',
  listRowReportType: 'user-report-definition-list-row-report-type',
  listRowMenu: 'user-report-definition-list-row-menu',
  listPaginator: 'user-report-definition-list-paginator',
  listEmpty: 'user-report-definition-list-empty',

  // ---- Surface 2: the maintenance form -----------------------------------------------------
  detailName: 'user-report-definition-detail-name',
  detailCode: 'user-report-definition-detail-code',
  detailReportType: 'user-report-definition-detail-report-type',
  detailReportName: 'user-report-definition-detail-report-name',
  detailGroup: 'user-report-definition-detail-group',
  detailSqlTypeKb: 'user-report-definition-detail-sql-type-kb',
  detailSqlTypeC: 'user-report-definition-detail-sql-type-c',
  detailReportsPanel: 'user-report-definition-detail-reports-panel',
  detailUsersPanel: 'user-report-definition-detail-users-panel',
  detailQuestionsGrid: 'user-report-definition-detail-questions-grid',
  detailPreview: 'user-report-definition-detail-preview',
  detailFileMaintenance: 'user-report-definition-detail-file-maintenance',

  // ---- Footer -------------------------------------------------------------------------------
  footerCancel: 'user-report-definition-footer-cancel',
  footerSave: 'user-report-definition-footer-save',
  footerSaveClose: 'user-report-definition-footer-save-close',

  // ---- Crystal File Maintenance drawer ------------------------------------------------------
  fileDrawer: 'user-report-definition-file-drawer',
  fileDrawerSearch: 'user-report-definition-file-drawer-search',
  fileDrawerImport: 'user-report-definition-file-drawer-import',
  fileDrawerExport: 'user-report-definition-file-drawer-export',
  fileDrawerClose: 'user-report-definition-file-drawer-close',
  fileDrawerRow: 'user-report-definition-file-drawer-row',
  fileDrawerRowMenu: 'user-report-definition-file-drawer-row-menu',

  // ---- Preview modal ------------------------------------------------------------------------
  previewModal: 'user-report-definition-preview-modal',
  previewClose: 'user-report-definition-preview-close',
} as const;
