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
  [key: string]: number | string | boolean | null | undefined;
}

export interface ReportItem {
  recipientId: number;
  recipientName: string;
  reportName: string;
  date: Date;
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
