/**
 * Test hooks for the PDM record tree / episode split pane.
 *
 * Colocated constants imported by both the template and any page object, so a rename breaks the
 * TypeScript build in both places instead of silently drifting.
 */
export const PdmRecordTreeTestIds = {
  root: 'pdm-record-tree',
  treePane: 'pdm-record-tree-pane',
  treeHeader: 'pdm-record-tree-header',
  patientTitle: 'pdm-record-tree-patient-title',
  expandAllBtn: 'pdm-record-tree-expand-all',
  collapseAllBtn: 'pdm-record-tree-collapse-all',
  tree: 'pdm-record-tree-tree',
  treeEmpty: 'pdm-record-tree-empty',
  treeLoading: 'pdm-record-tree-loading',
  treeNode: 'pdm-record-tree-node',
  episodesPane: 'pdm-record-tree-episodes-pane',
  episodesHeader: 'pdm-record-tree-episodes-header',
  episodesTable: 'pdm-record-tree-episodes-table',
  episodesEmpty: 'pdm-record-tree-episodes-empty',
  episodesLoading: 'pdm-record-tree-episodes-loading',
  noEpisodeList: 'pdm-record-tree-no-episode-list',
  episodeRow: 'pdm-record-tree-episode-row',
  securedIndicator: 'pdm-record-tree-secured-indicator',
} as const;
