export interface SchedReportApi {
  OID: string;
  ProcessingStarted: string;
  Recipient: {
    OID: string;
    Name: string;
  };
  RecurrencePatternOID: string;
  ReportName: string;
  ReportType: string;
  ScheduledStart: string;
  UserReportName?: string;
}

export interface ReportItem {
  recipientId: number;
  recipientName: string;
  reportName: string;
  date: Date;
}

export interface TimelineRow {
  id: number;
  recipientName: string;
  reportName?: string;
  reportCount?: number;
  isRecipient: boolean;
  parentId?: number;
  [key: string]: unknown;
}

export interface TimelineColumn {
  dataField: string;
  caption: string;
  width?: number;
  minWidth?: number;
  alignment?: string;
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
