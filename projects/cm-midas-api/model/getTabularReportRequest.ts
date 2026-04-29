import { ReporTrackReportParameter } from './reporTrackReportParameter';

export interface GetTabularReportRequest {
    ReportName?: string;
    OutputDevice?: string;
    SelectionCriteria?: { Parameters: Array<ReporTrackReportParameter>; };
    sessionID?: number;
    UserName?: string;
}
