export interface ActionButton {
  id: string;
  label: string;
  icon: string;
}

export const DATAVISION_ACTION_BUTTONS: Record<string, ActionButton> = {
  'indicator-graph': { id: 'indicator-graph', label: 'Indicator graph', icon: 'si-bar-chart-3' },
  'report-toolpack': { id: 'report-toolpack', label: 'Report tool pack', icon: 'si-package' },
  'report-data-transfer': { id: 'report-data-transfer', label: 'Report data transfer (Excel)', icon: 'si-file-spreadsheet' },
  'comparative-reports': { id: 'comparative-reports', label: 'Comparative reports', icon: 'si-file-bar-chart-2' },
  'measure-definition': { id: 'measure-definition', label: 'Measure definitions (PDF)', icon: 'si-file-bar-chart' },
  'indicator-profile': { id: 'indicator-profile', label: 'Indicator profile', icon: 'si-clipboard-edit' },
  'detail-profile': { id: 'detail-profile', label: 'Detail profile', icon: 'si-clipboard-list' },
  'radar-graph': { id: 'radar-graph', label: 'Radar graph', icon: 'si-radar' },
  'zynx-database': { id: 'zynx-database', label: 'Zynx database', icon: 'si-database' },
  'dvstandard-reports': { id: 'dvstandard-reports', label: 'DataVision standard reports', icon: 'si-bar-chart' }
};
