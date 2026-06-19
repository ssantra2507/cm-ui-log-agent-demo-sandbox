import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay, map } from 'rxjs/operators';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportsRequest } from 'projects/cm-midas-api/model/schedReportsRequest';
import { SchedReports } from 'projects/cm-midas-api/model/schedReports';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { ReportRecurrenceSet } from 'projects/cm-midas-api/model/reportRecurrenceSet';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';
import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { SmarTrackCompileInput } from 'projects/cm-midas-api/model/smarTrackCompileInput';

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

const MOCK_SCHEDULED_REPORTS: ScheduledReport[] = [
  { oid: 'm-1', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'ptr-ar-2026-0302', userReportName: 'Avoidable Days - HD', scheduledStart: new Date('2026-01-02T02:15:00'), processingStarted: new Date('2026-01-02T10:15:00'), reportType: 'ReportTrack Report', recurrencePatternOID: 'rp-1', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-2', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'AD_32_2026', userReportName: 'HCM_Avoidable_Day', scheduledStart: new Date('2026-02-19T04:36:00'), processingStarted: new Date('2026-02-19T12:22:00'), reportType: 'Standard Report', recurrencePatternOID: 'rp-2', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-3', recipientOID: 'r-2', recipientName: 'Smith, John', reportName: 'dia-ar-2026-0302', userReportName: 'Length of Stay - LS', scheduledStart: new Date('2026-02-22T18:33:00'), processingStarted: new Date('2026-02-22T12:22:00'), reportType: 'ReportTrack Report', recurrencePatternOID: 'rp-3', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-4', recipientOID: 'r-3', recipientName: 'Johnson, Maria  Williams, Tom  Davis, Karen', reportName: 'buu-ar-2026-0302', userReportName: 'Care Coordination - CC', scheduledStart: new Date('2026-01-07T09:42:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'Crystal Report', recurrencePatternOID: 'rp-4', reportStyle: 2, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-5', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'cco-ar-2026-0302', userReportName: 'Bed Utilization - BU', scheduledStart: new Date('2026-02-01T15:51:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'ReportTrack Document', recurrencePatternOID: 'rp-5', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-6', recipientOID: 'r-2', recipientName: 'Smith, John', reportName: 'fac-ar-2026-0302', userReportName: 'Discharge Analysis - DA', scheduledStart: new Date('2026-03-01T11:00:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'Crystal Report', recurrencePatternOID: 'rp-6', reportStyle: 2, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-7', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'hr-ar-2026-0302', userReportName: 'Patient Transfers - PT', scheduledStart: new Date('2026-01-29T01:18:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'ReportTrack Report', recurrencePatternOID: 'rp-7', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-8', recipientOID: 'r-4', recipientName: 'Wilson, Sarah', reportName: 'fa-sh-2026-0302', userReportName: 'Facility Acquired - SH', scheduledStart: new Date('2026-03-08T20:27:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'Standard Report', recurrencePatternOID: 'rp-8', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-9', recipientOID: 'r-2', recipientName: 'Smith, John', reportName: 'dc-ar-2026-0302', userReportName: 'Daily Census - DC', scheduledStart: new Date('2026-02-14T19:09:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'Standard Report', recurrencePatternOID: 'rp-9', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-10', recipientOID: 'r-5', recipientName: 'Brown, Alex', reportName: 'los-ar-2026-0302', userReportName: 'Length of Stay Summary', scheduledStart: new Date('2026-03-10T08:00:00'), processingStarted: new Date('2026-03-15T12:22:00'), reportType: 'Indicator Graph', recurrencePatternOID: 'rp-10', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-11', recipientOID: 'r-3', recipientName: 'Johnson, Maria', reportName: 'ip-ar-2026-0302', userReportName: 'Indicator Profile - IP', scheduledStart: new Date('2026-03-12T14:30:00'), processingStarted: null, reportType: 'Indicator Profile', recurrencePatternOID: 'rp-11', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: true, resultDataFile: '' },
  { oid: 'm-12', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'rpt-ar-2026-0312', userReportName: 'Monthly Summary Report', scheduledStart: new Date('2026-03-12T06:00:00'), processingStarted: new Date('2026-03-12T06:05:00'), reportType: 'ReportTrack Report', recurrencePatternOID: 'rp-12', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: true, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-13', recipientOID: 'r-4', recipientName: 'Wilson, Sarah', reportName: 'rpt-ar-2026-0313', userReportName: 'Quarterly Review - QR', scheduledStart: new Date('2026-03-13T09:15:00'), processingStarted: new Date('2026-03-13T09:20:00'), reportType: 'Crystal Report', recurrencePatternOID: 'rp-13', reportStyle: 2, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-14', recipientOID: 'r-5', recipientName: 'Brown, Alex', reportName: 'rpt-ar-2026-0314', userReportName: 'Weekly Ops Report', scheduledStart: new Date('2026-03-14T07:00:00'), processingStarted: new Date('2026-03-14T07:03:00'), reportType: 'Standard Report', recurrencePatternOID: 'rp-14', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-15', recipientOID: 'r-2', recipientName: 'Smith, John', reportName: 'rpt-ar-2026-0315', userReportName: 'Compliance Dashboard', scheduledStart: new Date('2026-03-15T10:30:00'), processingStarted: null, reportType: 'ReportTrack Document', recurrencePatternOID: 'rp-15', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: true, resultDataFile: '' },
  { oid: 'm-16', recipientOID: 'r-1', recipientName: 'Rodriguez, Emily', reportName: 'rpt-ar-2026-0316', userReportName: 'ER Throughput - ET', scheduledStart: new Date('2026-03-16T05:45:00'), processingStarted: new Date('2026-03-16T05:50:00'), reportType: 'ReportTrack Report', recurrencePatternOID: 'rp-16', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: false, resultDataFile: '' },
  { oid: 'm-17', recipientOID: 'r-3', recipientName: 'Johnson, Maria', reportName: 'rpt-ar-2026-0317', userReportName: 'Readmission Rate - RR', scheduledStart: new Date('2026-03-17T08:00:00'), processingStarted: null, reportType: 'Indicator Graph', recurrencePatternOID: 'rp-17', reportStyle: 1, compress: false, lockID: 0, reportGroupComplete: false, isSchedReportInFuture: true, resultDataFile: '' },
];

@Injectable({
  providedIn: 'root',
})
export class ScheduledReportService {
  useMockData = false;

  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private commonPropertiesService: CommonPropertiesService
  ) {}

  getScheduledReportsPaged(
    includeAllReports = false,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    pageSize = 25
  ): Observable<{ reports: ScheduledReport[]; totalCount: number; pageCount: number }> {
    if (this.useMockData) {
      const start = (page - 1) * pageSize;
      const paged = MOCK_SCHEDULED_REPORTS.slice(start, start + pageSize);
      const totalCount = MOCK_SCHEDULED_REPORTS.length;
      const pageCount = Math.ceil(totalCount / pageSize);
      return of({ reports: paged, totalCount, pageCount }).pipe(delay(300));
    }

    const formatDate = (d: Date): string =>
      `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    const payload: SchedReportsRequest = {
      UserOID: includeAllReports ? 0 : this.commonPropertiesService.getMidasUser()?.OID ?? 0,
      Comp: 'Yes',
      StartDate: startDate ? formatDate(startDate) : '01/01/0001',
      EndDate: endDate ? formatDate(endDate) : '12/31/9999',
      CurPage: page,
      PageSize: pageSize,
      Product: 'Angular',
    };

    return this.scheduleReportingService.schedReportsPost(payload).pipe(
      map((response) => {
        const typed = response as SchedReports;
        const reports = this.mapResponse(typed);
        const totalCount = typed?.TotalCount ?? reports.length;
        const pageCount = typed?.PageCount ?? Math.max(1, Math.ceil(totalCount / pageSize));
        return { reports, totalCount, pageCount };
      })
    );
  }

  getScheduledReports(includeAllReports = false, startDate?: Date, endDate?: Date): Observable<ScheduledReport[]> {
    if (this.useMockData) {
      return of(MOCK_SCHEDULED_REPORTS).pipe(delay(300));
    }

    const formatDate = (d: Date): string =>
      `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    const payload: SchedReportsRequest = {
      UserOID: includeAllReports ? 0 : this.commonPropertiesService.getMidasUser()?.OID ?? 0,
      Comp: 'Yes',
      StartDate: startDate ? formatDate(startDate) : '01/01/0001',
      EndDate: endDate ? formatDate(endDate) : '12/31/9999',
    };

    return this.scheduleReportingService.schedReportsPost(payload).pipe(
      map((response) => this.mapResponse(response as SchedReports))
    );
  }

  openSchedReport(schedReportOID: string): Observable<Blob> {
    return this.scheduleReportingService.schedReportOpen(schedReportOID) as Observable<Blob>;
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

  /**
   * Step 2 for indicator graph scheduling (legacy InsertIndicatorGraphData).
   * Called after reportRecurrenceSet returns the OID. Attaches the indicator data
   * (indicators, facilities, trend, dates, fiscal-year flag) to the schedule.
   */
  insertIndicatorGraphData(
    payload: SmarTrackCompileGINDInput,
    schedRecurrenceOID: number,
    indicatorReportName: string,
    indicatorReportType: string,
    indicatorDatesRelative: boolean
  ): Observable<unknown> {
    // SmarTrackCompileGINDInput has SchedRecurrenceOID/IndicatorDatesRelative but not
    // IndicatorReportName/Type. Cast to append all 4 legacy fields.
    const body = {
      ...payload,
      SchedRecurrenceOID: schedRecurrenceOID,
      IndicatorDatesRelative: indicatorDatesRelative,
      IndicatorReportName: indicatorReportName,
      IndicatorReportType: indicatorReportType,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;
    return this.scheduleReportingService.insertIndicatorGraphData(body);
  }

  /**
   * Step 2 for indicator profile scheduling (legacy InsertIndicatorProfileData).
   * Called after reportRecurrenceSet returns the OID. Attaches the profile data
   * (profile OID, indicators, facilities, crosstabs, providers, trend, dates) to the schedule.
   */
  insertIndicatorProfileData(
    payload: SmarTrackCompileInput,
    schedRecurrenceOID: number,
    indicatorReportName: string,
    indicatorReportType: string,
    indicatorDatesRelative: boolean
  ): Observable<unknown> {
    // The generated SmarTrackCompileInput model doesn't type the scheduling fields,
    // but the backend accepts them (legacy sets them). Cast to any to append.
    const body = {
      ...payload,
      SchedRecurrenceOID: schedRecurrenceOID,
      IndicatorDatesRelative: indicatorDatesRelative,
      IndicatorReportName: indicatorReportName,
      IndicatorReportType: indicatorReportType,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;
    return this.scheduleReportingService.insertIndicatorProfileData(body);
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
