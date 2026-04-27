export interface GetTabularReportRequest {
    ReportName?: string;
    OutputDevice?: string;
    userPrompts?: { [key: string]: string; };
    sessionID?: number;
    UserName?: string;
}
