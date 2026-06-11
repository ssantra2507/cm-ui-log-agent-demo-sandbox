import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportsRequest } from 'projects/cm-midas-api/model/schedReportsRequest';
import { SchedReports } from 'projects/cm-midas-api/model/schedReports';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';

export interface ScheduledReport {
  oid: string;
  recipientOID: string;
  recipientName: string;
  reportName: string;
  userReportName: string;
  scheduledStart: Date;
  processingStarted: Date | null;
  reportType: string;
  recurrencePatternOID: string;
  reportStyle: number;
  compress: boolean;
  lockID: number;
  reportGroupComplete: boolean;
  isSchedReportInFuture: boolean;
  resultDataFile: string;
}

@Injectable({
  providedIn: 'root',
})
export class ScheduledReportService {
  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private commonPropertiesService: CommonPropertiesService
  ) {}

  getScheduledReports(includeAllReports = false, startDate?: Date, endDate?: Date): Observable<ScheduledReport[]> {
    const formatDate = (d: Date): string =>
      `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    const payload: SchedReportsRequest = {
      UserOID: includeAllReports ? 0 : this.commonPropertiesService.getMidasUser()?.OID ?? 0,
      Comp: 'Yes',
      StartDate: startDate ? formatDate(startDate) : '01/01/0001',
      EndDate: endDate ? formatDate(endDate) : '12/31/9999',
    };

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return (this.scheduleReportingService.schedReportsPost(payload) as Observable<SchedReports>).pipe(
      map((response) => this.mapResponse(response))
    );
  }

  openSchedReport(schedReportOID: string): Observable<Blob> {
    return this.scheduleReportingService.schedReportOpen(schedReportOID) as Observable<Blob>;
  }

  private mapResponse(response: SchedReports): ScheduledReport[] {
    const reportsArray = response?.SchedReport || [];
    return reportsArray.map((r: SchedReport) => ({
      oid: r.OID || '',
      recipientOID: String(r.Recipient?.OID || ''),
      recipientName: r.Recipient?.Name || '',
      reportName: r.ReportName || '',
      userReportName: r.UserReportName || '',
      scheduledStart: this.parseApiDate(r.ScheduledStart || ''),
      processingStarted: r.ProcessingStarted ? this.parseApiDate(r.ProcessingStarted) : null,
      reportType: r.ReportType || '',
      recurrencePatternOID: String(r.RecurrencePatternOID || ''),
      reportStyle: r.ReportStyle ?? 0,
      compress: r.Compress ?? false,
      lockID: r.LockID ?? 0,
      reportGroupComplete: r.ReportGroupComplete ?? false,
      isSchedReportInFuture: r.IsSchedReportInFuture ?? false,
      resultDataFile: r.ResultDataFile || '',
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
