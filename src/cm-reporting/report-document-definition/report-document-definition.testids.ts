/**
 * `data-testid` constants for the Report & Document Definition host shell (17.13).
 *
 * Colocated as a sibling and imported by the component, so a rename breaks the TypeScript build in both
 * the template and any page object rather than drifting silently. Values are kebab-case and prefixed with
 * the screen slug; keys mirror `user-report-definition.testids.ts`'s grouping.
 */
export const ReportDocumentDefinitionTestIds = {
  // ---- Host / shell
  page: 'report-document-definition-page',
  helpButton: 'report-document-definition-help',

  // ---- Toolbar (host-owned: the filter predicate and the traverse/stub actions live here)
  search: 'report-document-definition-search',
  searchTrigger: 'report-document-definition-search-trigger',
  filterAll: 'report-document-definition-filter-all',
  filterReport: 'report-document-definition-filter-report',
  filterDocument: 'report-document-definition-filter-document',
  fileStructureExplorer: 'report-document-definition-file-structure-explorer',
  views: 'report-document-definition-views',
  import: 'report-document-definition-import',
  create: 'report-document-definition-create',
  createMenu: 'report-document-definition-create-menu',

  // ---- Result count line between toolbar and grid
  resultCount: 'report-document-definition-result-count',
} as const;
