/**
 * `data-testid` constants for the Report Definition editor host (§5, 17.16 / 17.17). Colocated and imported by the
 * component so a rename breaks the build in both the template and any page object.
 */
export const ReportDefinitionEditorTestIds = {
  page: 'report-definition-editor-page',
  fileStructureExplorer: 'report-definition-editor-file-structure-explorer',
  reportName: 'report-definition-editor-report-name',
  sqlTypeChip: 'report-definition-editor-sql-type-chip',
  titleChip: 'report-definition-editor-title-chip',
  tracerChip: 'report-definition-editor-tracer-chip',

  // ---- State 1: the name gate
  nameGate: 'report-definition-editor-name-gate',
  nameInput: 'report-definition-editor-name-input',
  nameCounter: 'report-definition-editor-name-counter',
  nameError: 'report-definition-editor-name-error',
  nameConfirm: 'report-definition-editor-name-confirm',
  nameGateEmpty: 'report-definition-editor-name-gate-empty',

  // ---- The 8-item action bar (§3.4: exactly these, in this order)
  actionReportDetails: 'report-definition-editor-action-report-details',
  actionFormulas: 'report-definition-editor-action-formulas',
  actionLayoutSettings: 'report-definition-editor-action-layout-settings',
  actionDataSources: 'report-definition-editor-action-data-sources',
  actionRecordSelection: 'report-definition-editor-action-record-selection',
  actionSchedule: 'report-definition-editor-action-schedule',
  actionExport: 'report-definition-editor-action-export',
  actionExportMenu: 'report-definition-editor-action-export-menu',
  actionCompile: 'report-definition-editor-action-compile',
  actionCompileMenu: 'report-definition-editor-action-compile-menu',

  // ---- States 2 / 3
  noSources: 'report-definition-editor-no-sources',
  openDataSources: 'report-definition-editor-open-data-sources',
  addDataSource: 'report-definition-editor-add-data-source',
  canvasPending: 'report-definition-editor-canvas-pending',
  schedulePanel: 'report-definition-editor-schedule-panel',
  loadFailed: 'report-definition-editor-load-failed',

  // ---- Footer
  footerCancel: 'report-definition-editor-cancel',
  footerSave: 'report-definition-editor-save',
  footerSaveAs: 'report-definition-editor-save-as',
  footerSaveClose: 'report-definition-editor-save-close',
  footerClose: 'report-definition-editor-close',
} as const;
