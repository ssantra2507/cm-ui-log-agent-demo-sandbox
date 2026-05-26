import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

export interface ScheduledReport {
  recipientOID: string;
  recipientName: string;
  reportName: string;
  userReportName: string;
  scheduledStart: Date;
  processingStarted: Date | null;
  reportType: string;
  recurrencePatternOID: string;
}

interface SchedReportApiItem {
  OID: string;
  ProcessingStarted: string;
  Recipient: { OID: number; Name: string };
  RecurrencePatternOID: number;
  ReportName: string;
  ReportType: string;
  ScheduledStart: string;
  UserReportName: string;
}

interface SchedReportApiResponse {
  SchedReport?: SchedReportApiItem[] | SchedReportApiItem;
}

@Injectable({
  providedIn: 'root',
})
export class ScheduledReportService {
  constructor(private http: HttpClient, private environmentService: EnvironmentService) {}

  getScheduledReports(): Observable<ScheduledReport[]> {
    const baseUrl = this.environmentService.Config.ApiUrl;
    const payload = {
      UserOID: 0,
      Comp: 'Yes',
      StartDate: '01/01/0001',
      EndDate: '12/31/9999',
    };

    return this.http
      .post<SchedReportApiResponse>(`${baseUrl}/api/ScheduleReporting/SchedReportsPost`, payload)
      .pipe(map((response) => this.mapResponse(response)));
  }

  private mapResponse(response: SchedReportApiResponse): ScheduledReport[] {
    const schedReports = response?.SchedReport || [];
    const reportsArray = Array.isArray(schedReports) ? schedReports : [schedReports];
    return reportsArray.map((r: SchedReportApiItem) => ({
      recipientOID: String(r.Recipient?.OID || ''),
      recipientName: r.Recipient?.Name || '',
      reportName: r.ReportName || '',
      userReportName: r.UserReportName || '',
      scheduledStart: this.parseApiDate(r.ScheduledStart),
      processingStarted: r.ProcessingStarted ? this.parseApiDate(r.ProcessingStarted) : null,
      reportType: r.ReportType,
      recurrencePatternOID: String(r.RecurrencePatternOID),
    }));
  }

  private parseApiDate(dateStr: string): Date {
    if (!dateStr) return new Date();
    const [datePart, timePart] = dateStr.split(',');
    const [month, day, year] = datePart.split('/').map((s) => parseInt(s, 10));
    let hours = 0;
    let minutes = 0;
    if (timePart) {
      const trimmed = timePart.trim();
      const isPm = trimmed.toUpperCase().includes('PM');
      const cleanTime = trimmed.replace(/\s*(AM|PM)/i, '');
      const [h, m] = cleanTime.split(':').map((s) => parseInt(s, 10));
      hours = h % 12;
      if (isPm) hours += 12;
      minutes = m || 0;
    }
    return new Date(year, month - 1, day, hours, minutes);
  }
}
