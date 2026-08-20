import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';

export interface SchedReportApi {
  OID: string;
  ProcessingStarted: string;
  Recipient: { OID: string; Name: string };
  RecurrencePatternOID: string;
  ReportName: string;
  ReportType: string;
  ScheduledStart: string;
  UserReportName: string;
}

export interface TimelineRow {
  id: number;
  recipientName: string;
  reportName?: string;
  reportCount?: number;
  parentId?: number;
  isRecipient: boolean;
  reportOidsByColumn?: { [columnKey: string]: string[] };
  [key: string]: number | string | boolean | null | undefined | { [key: string]: string[] };
}

export interface ReportItem {
  oid: string;
  recipientId: number;
  recipientName: string;
  recipientOID: string;
  reportName: string;
  userReportName: string;
  date: Date;
  scheduledStart: Date;
  processingStarted: Date | null;
  /** Server-time compiled datetime — processingStarted (user) or scheduledStart (maintenance). */
  compiledServerDate: Date | null;
  /** compiledServerDate converted to the browser's local timezone (display value). */
  compiledLocalDate: Date | null;
  reportType: string;
  recurrencePatternOID: string;
  reportStyle: number;
  compress: boolean;
  lockID: number;
  reportGroupComplete: boolean;
  reportGroupIdentifier: string;
  isSchedReportInFuture: boolean;
  resultDataFile: string;
  recipientList: RecipientDetail[];
  message: string;
}

export interface SidebarReportDetailItem {
  oid: string;
  recipientName: string;
}

export interface SidebarReportDetail {
  oid: string;
  items: SidebarReportDetailItem[];
  reportName: string;
  userReportName: string;
  recipientName: string;
  recipientOID: string;
  scheduledStart: Date;
  processingStarted: Date | null;
  /** Server-time compiled datetime — processingStarted (user) or scheduledStart (maintenance). */
  compiledServerDate: Date | null;
  /** compiledServerDate converted to the browser's local timezone (display value). */
  compiledLocalDate: Date | null;
  reportType: string;
  recurrencePatternOID: string;
  reportStyle: number;
  compress: boolean;
  lockID: number;
  reportGroupComplete: boolean;
  reportGroupIdentifier: string;
  isSchedReportInFuture: boolean;
  resultDataFile: string;
}

export interface TimelineColumn {
  dataField: string;
  caption: string;
  minWidth?: number;
  width?: number;
  alignment: string;
  cssClass?: string;
  monthName?: string;
  weekStartDate?: Date;
}

export interface RowPreparedEvent {
  rowType: string;
  data?: TimelineRow;
  rowElement: HTMLElement;
}

export interface CellTemplateOptions {
  value: number | null;
  data: TimelineRow;
}

export interface DateRange {
  start: Date;
  end: Date;
}

export interface SidebarStateSnapshot {
  showSidebar: boolean;
  sidebarDate: Date | null;
  viewMode: 'week' | 'month' | 'quarter';
  activeRecipientName: string | null;
  filterRecipientName?: string;
  filterReportName?: string;
  cellReportOids?: string[];
}

export interface TimelineGroupBySnapshot {
  showGroupDropdown: boolean;
  groupBy: string;
  thenBy1: string;
  thenBy2: string;
  groupBySortAsc: boolean;
  thenBy1SortAsc: boolean;
  thenBy2SortAsc: boolean;
}

export interface TimelineStateSnapshot {
  viewMode: 'week' | 'month' | 'quarter';
  currentDate: Date;
  expandedRowIds: number[];
  expandedRowContent?: Array<{ recipientName: string; reportName?: string }>;
  lastClickedCellKey: string | null;
  sidebar: SidebarStateSnapshot | null;
  columnSortOrder?: Array<{ selector: string; desc: boolean }>;
  groupBy: TimelineGroupBySnapshot | null;
}

export interface CalendarFilterOptionSnapshot {
  name: string;
  count: number;
  checked: boolean;
}

export interface CalendarFilterSnapshot {
  showFilterPopup: boolean;
  recipientFilters: CalendarFilterOptionSnapshot[];
  reportTypeFilters: CalendarFilterOptionSnapshot[];
}

export interface CalendarStateSnapshot {
  currentDate: Date;
  selectedDate: Date | null;
  sidebar: SidebarStateSnapshot | null;
  filter: CalendarFilterSnapshot | null;
}

export interface TableStateSnapshot {
  currentPage: number;
  pageSize: number;
  sortColumn: string;
  sortAsc: boolean;
}

export interface ScheduledReportsState {
  formValues: {
    dateRange: string;
    includeAllReports: boolean;
    fromDate: string;
    toDate: string;
    fromDateTouched: boolean;
    fromDateDirty: boolean;
    toDateTouched: boolean;
    toDateDirty: boolean;
  };
  scheduledDateRange: string;
  includeAllReports: boolean;
  customRange: DateRange | null;
  /**
   * Date range committed on the last "Load reports" — frozen until the next load, drives data fetches.
   * Optional for backward compatibility with state persisted before this field existed.
   */
  loadedDateRange?: DateRange | null;
  reportsLoaded: boolean;
  dateRangeLabel: string;
  viewMode: 'table' | 'calendar' | 'timeline' | '';
  reports: ReportItem[];
  reportCount: number;
  timeline: TimelineStateSnapshot | null;
  calendar: CalendarStateSnapshot | null;
  table: TableStateSnapshot | null;
}
