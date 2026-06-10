import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportsRequest } from 'projects/cm-midas-api/model/schedReportsRequest';
import { SchedReports } from 'projects/cm-midas-api/model/schedReports';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { ReportRecurrenceSet } from 'projects/cm-midas-api/model/reportRecurrenceSet';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';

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
}

/** One recipient picked in the schedule sidebar (mirrors RecipientMultiselectComponent.Recipient). */
export interface ScheduleRecipient {
  id: number;
  name: string;
  sendEmail: boolean;
}

/** Inputs needed to create a new (one-time) scheduled report — the legacy DataSaveNew contract. */
export interface ScheduleReportRequest {
  reportName: string;
  userReportName: string;
  reportType: string;
  startDate: string;
  startTime: string;
  recipients: ScheduleRecipient[];
  reportGroup?: boolean;
  groupReportNames?: string[];
  params?: SchedReportParams[];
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

  /**
   * Creates a new one-time scheduled report (legacy Report_Schedule.DataSaveNew).
   * Builds a single-occurrence recurrence and posts it via ReportRecurrenceSet.
   * Returns the new recurrence-pattern OID (legacy SchedRecurrenceOID).
   *
   * Recurrence patterns are out of scope for now; the report is scheduled to run once
   * at the supplied start date/time. Multiple recipients and their per-recipient
   * mail-alert flags are tilde-encoded the same way the legacy form did.
   */
  scheduleReport(request: ScheduleReportRequest): Observable<number> {
    const validRecipients = (request.recipients ?? []).filter((r) => r.id > 0);
    const recipientOIDs = validRecipients.map((r) => r.id);

    // Legacy encoding: Recipient.Name carries tilde-joined OIDs, Recipient.OID the last OID,
    // and MailAlert tilde-joined True/False send-email flags (one per recipient).
    const recipient = {
      OID: recipientOIDs[recipientOIDs.length - 1] ?? 0,
      Name: recipientOIDs.join('~'),
    };
    const mailAlert = validRecipients.map((r) => (r.sendEmail ? 'True' : 'False')).join('~');

    // Single-occurrence pattern, mirrors legacy mbrecurrenceCreate. Start/End time live
    // on the recurrence object; the date list carries the run date only (legacy DataSaveNew).
    const recurrence: RecurrencePatternDefn = {
      StartDate: request.startDate,
      EndDate: request.startDate,
      StartTime: request.startTime,
      EndTime: request.startTime,
      EndAfterOccurences: 1,
      IntervalTime: 1,
    };

    const body: ReportRecurrenceSet = {
      Recrobj: recurrence,
      ListOfDates: { Strings: [request.startDate] },
      ReportType: request.reportType,
      ReportName: request.reportName,
      Recipient: recipient,
      UserReportName: request.userReportName,
      ReportGroup: request.reportGroup ?? false,
      MailAlert: mailAlert,
      GroupReportNames: { Strings: request.groupReportNames ?? [] },
      SessionId: this.commonPropertiesService.getMidasUser()?.SessionID ?? 0,
      Params: request.params ?? [],
    };

    return this.scheduleReportingService.reportRecurrenceSet(body) as Observable<number>;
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
