/**
 * `data-testid` constants for the Import Report/Document dialog (17.13, `RTKI`).
 *
 * Colocated as a sibling and imported by the component, so a rename breaks the TypeScript build in both
 * the template and any page object rather than drifting silently. Same convention and slug-prefix shape as
 * `report-document-definition.testids.ts` and `report-document-list.testids.ts`.
 */
export const ImportReportDocumentTestIds = {
  // ---- Shell
  dialog: 'import-report-document-dialog',
  close: 'import-report-document-close',
  cancel: 'import-report-document-cancel',

  // ---- Step 1: file selection
  fileInput: 'import-report-document-file-input',
  browse: 'import-report-document-browse',
  fileName: 'import-report-document-file-name',
  error: 'import-report-document-error',

  // ---- Step 2: version gate
  versionMessage: 'import-report-document-version-message',
  versionContinue: 'import-report-document-version-continue',

  // ---- Step 3: name
  nameInput: 'import-report-document-name-input',
  nameError: 'import-report-document-name-error',
  confirm: 'import-report-document-confirm',
} as const;
