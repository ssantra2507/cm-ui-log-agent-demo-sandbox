/**
 * `data-testid` constants for the Report & Document Definition grid surface (17.13).
 *
 * A separate file from the host's, one per component, per the repo's testids convention — the grid is
 * reusable independently of this host and must not depend on the host's id file.
 */
export const ReportDocumentListTestIds = {
  list: 'report-document-list',
  table: 'report-document-list-table',
  rowName: 'report-document-list-row-name',
  rowTracer: 'report-document-list-row-tracer',
  rowType: 'report-document-list-row-type',
  rowLastModified: 'report-document-list-row-last-modified',
  rowOpen: 'report-document-list-row-open',
  rowDuplicate: 'report-document-list-row-duplicate',
  rowExport: 'report-document-list-row-export',
  rowDelete: 'report-document-list-row-delete',
  empty: 'report-document-list-empty',
  paginator: 'report-document-list-paginator',
} as const;
