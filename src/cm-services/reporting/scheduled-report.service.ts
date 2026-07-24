import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportsRequest } from 'projects/cm-midas-api/model/schedReportsRequest';
import { SchedReports } from 'projects/cm-midas-api/model/schedReports';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { ReportRecurrenceSet } from 'projects/cm-midas-api/model/reportRecurrenceSet';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';
import { SchedReportPreviewResponse } from 'projects/cm-midas-api/model/schedReportPreviewResponse';
import { SchedReportGroupInfoResponse } from 'projects/cm-midas-api/model/schedReportGroupInfoResponse';
import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { SmarTrackCompileInput } from 'projects/cm-midas-api/model/smarTrackCompileInput';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import {
  RecurrenceScopeModalComponent,
  RecurrenceScopeMode,
} from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { LockingService } from 'src/cm-services/core/locking.service';

export interface SchedReportGroupItem {
  Index: number;
  Name: string;
  Type: string; // "tabular" or "document"
}
import { SmarTrackCompileGetIndGrpProfResult } from 'projects/cm-midas-api/model/smarTrackCompileGetIndGrpProfResult';
import { SmarTrackCompileGetIndProfileResults } from 'projects/cm-midas-api/model/smarTrackCompileGetIndProfileResults';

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
  reportGroupIdentifier: string;
  isSchedReportInFuture: boolean;
  resultDataFile: string;
  recipientList: RecipientDetail[];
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
  /** Fully-built recurrence pattern (Recrobj). When present, overrides the single-occurrence
   * default. Mirrors legacy Utilities.Recurrence output (mbrecurrence). */
  recurrence?: RecurrencePatternDefn;
  /** Pre-computed run dates (legacy Recurrence.ScheduleDates → mblist). M/D/YYYY strings. */
  scheduleDates?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class ScheduledReportService {
  useMockData = false;

  /** Browser UTC offset in hours (e.g. -5 for EST). Negated because getTimezoneOffset() is inverted. */
  private readonly clientUtcOffset = -new Date().getTimezoneOffset() / 60;

  /** Cached server UTC offset (hours). Fetched once and shared across all callers. */
  private serverUtcOffset$?: Observable<number | null>;

  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private commonPropertiesService: CommonPropertiesService,
    private modalService: BsModalService,
    private lockingService: LockingService
  ) {}

  /**
   * Server's UTC offset in hours (from Caché), fetched once and cached.
   * Emits null when the offset can't be resolved (falls back to no conversion).
   */
  getServerUtcOffset(): Observable<number | null> {
    if (!this.serverUtcOffset$) {
      this.serverUtcOffset$ = this.scheduleReportingService.serverTimeGet().pipe(
        map((offsetStr) => {
          const parsed = parseFloat(offsetStr);
          return Number.isNaN(parsed) ? null : parsed;
        }),
        catchError(() => of(null)),
        shareReplay(1)
      );
    }
    return this.serverUtcOffset$;
  }

  /**
   * Convert a server-time datetime to the browser's local timezone.
   * The stored Date's wall-clock fields represent server time; we shift by the
   * difference between the server and client UTC offsets. When the offset is
   * unknown or identical, the original date is returned unchanged.
   */
  convertServerTimeToLocal(serverDate: Date | null, serverUtcOffset: number | null): Date | null {
    if (!serverDate) return null;
    if (serverUtcOffset === null || serverUtcOffset === this.clientUtcOffset) {
      return new Date(serverDate.getTime());
    }
    const shiftMs = (this.clientUtcOffset - serverUtcOffset) * 3600000;
    return new Date(serverDate.getTime() + shiftMs);
  }

  getScheduledReportsPaged(
    includeAllReports = false,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    pageSize = 25,
    comp: 'Yes' | 'No' = 'Yes'
  ): Observable<{ reports: ScheduledReport[]; totalCount: number; pageCount: number }> {
    const formatDate = (d: Date): string =>
      `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    const payload: SchedReportsRequest = {
      UserOID: includeAllReports ? 0 : this.commonPropertiesService.getMidasUser()?.OID ?? 0,
      Comp: comp,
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

  getScheduledReports(
    includeAllReports = false,
    startDate?: Date,
    endDate?: Date,
    comp: 'Yes' | 'No' = 'Yes'
  ): Observable<ScheduledReport[]> {
    const formatDate = (d: Date): string =>
      `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;

    const payload: SchedReportsRequest = {
      UserOID: includeAllReports ? 0 : this.commonPropertiesService.getMidasUser()?.OID ?? 0,
      Comp: comp,
      StartDate: startDate ? formatDate(startDate) : '01/01/0001',
      EndDate: endDate ? formatDate(endDate) : '12/31/9999',
    };

    return this.scheduleReportingService
      .schedReportsPost(payload)
      .pipe(map((response) => this.mapResponse(response as SchedReports)));
  }

  openSchedReport(schedReportOID: string): Observable<Blob> {
    return this.scheduleReportingService.schedReportOpen(schedReportOID) as Observable<Blob>;
  }

  exportSchedReportToExcel(schedReportOID: string): Observable<Blob> {
    return this.scheduleReportingService.schedReportExportExcel(schedReportOID) as Observable<Blob>;
  }

  exportSchedReportToText(schedReportOID: string, delimiter = '\t'): Observable<Blob> {
    return this.scheduleReportingService.schedReportExportText(schedReportOID, delimiter) as Observable<Blob>;
  }

  openSchedReportGroup(schedReportOID: string): Observable<SchedReportPreviewResponse> {
    return this.scheduleReportingService.schedReportOpenGroup(schedReportOID) as Observable<SchedReportPreviewResponse>;
  }

  getSchedReportGroupInfo(schedReportOID: string): Observable<SchedReportGroupInfoResponse> {
    return this.scheduleReportingService.schedReportGroupInfo(
      schedReportOID
    ) as Observable<SchedReportGroupInfoResponse>;
  }

  openSchedReportGroupItem(schedReportOID: string, index: number): Observable<Blob> {
    return this.scheduleReportingService.schedReportOpenGroupItem(schedReportOID, index) as Observable<Blob>;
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

    // Use the caller-supplied recurrence when a recurrence pattern was set up in the UI;
    // otherwise fall back to a single-occurrence pattern (legacy mbrecurrenceCreate). Start/End
    // time live on the recurrence object; the date list carries the computed run dates.
    const recurrence: RecurrencePatternDefn = request.recurrence ?? {
      StartDate: request.startDate,
      EndDate: request.startDate,
      StartTime: request.startTime,
      EndTime: request.startTime,
      EndAfterOccurences: 1,
      IntervalTime: 1,
    };
    const scheduleDates = request.scheduleDates?.length ? request.scheduleDates : [request.startDate];

    const body: ReportRecurrenceSet = {
      Recrobj: recurrence,
      ListOfDates: { Strings: scheduleDates },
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

  /**
   * Load the compiled graph input payload for a scheduled IndGraph report
   * (legacy IndicatorGraphCompileGINDDataGet).
   */
  getSchedIndicatorGraph(
    schedReportOID: string,
    reportName: string,
    reportType: string
  ): Observable<SmarTrackCompileGetIndGrpProfResult> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.scheduleReportingService.schedIndicatorGraphGet(schedReportOID, reportName, reportType);
  }

  /**
   * Load the compiled profile input payload for a scheduled IndProfile report
   * (legacy IndicatorProfileCompileDataGet).
   */
  getSchedIndicatorProfile(
    schedReportOID: string,
    reportName: string,
    reportType: string
  ): Observable<SmarTrackCompileGetIndProfileResults> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.scheduleReportingService.schedIndicatorProfileGet(schedReportOID, reportName, reportType);
  }

  /**
   * Orchestrates the full edit flow for a scheduled report:
   * 1. SchedReportGet(lock=true) — evaluates ProcessingStarted and LockID:
   *    - ProcessingStarted >= 2 chars → compiling: release lock if held, show info popup, emit null.
   *    - LockID === 0 → could not acquire lock: show "locked" popup, emit null.
   *    - LockID > 0 and not compiling → proceed to recurrence check.
   * 2. ReportRecurrenceGet(RecurrencePatternOID from step 1):
   *    - EndAfterOccurences === 1 or (0 and no EndDate) → one-time: emit { mode: 'this-occurrence', recurrencePattern }
   *    - Otherwise → show recurrence scope modal, emit chosen mode with recurrencePattern.
   * Emits null if the flow is blocked or the modal is dismissed without continuing.
   */
  initiateEditFlow(
    oid: string,
    reportName: string
  ): Observable<{ mode: RecurrenceScopeMode; recurrencePattern: RecurrencePatternDefn; recipientList: RecipientDetail[] } | null> {
    return new Observable<{ mode: RecurrenceScopeMode; recurrencePattern: RecurrencePatternDefn; recipientList: RecipientDetail[] } | null>((observer) => {
      this.scheduleReportingService.schedReportGet(oid, true).subscribe({
        next: (report: SchedReport) => {
          const processingStarted = report?.ProcessingStarted ?? '';
          const lockID = report?.LockID ?? 0;

          if (processingStarted.length >= 2) {
            // Report is compiling — release lock if held, then block editing
            if (lockID > 0) {
              this.lockingService.removeLock(lockID);
            }
            const modalOptions = Utilities.getModalOptions<MessageComponent>(
              {
                title: 'Midas',
                message: 'This Scheduled Report has started compiling and can no longer be edited.',
                icon: MessageIcon.info,
                responseButtons: [
                  { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
                ],
              },
              'message-dialog'
            );
            this.modalService.show(MessageComponent, modalOptions);
            observer.next(null);
            observer.complete();
            return;
          }

          if (lockID === 0) {
            // Could not acquire lock — report is being edited by someone else
            const modalOptions = Utilities.getModalOptions<MessageComponent>(
              {
                title: 'Midas',
                message: 'Scheduled Report is locked and cannot be edited at this time.',
                icon: MessageIcon.info,
                responseButtons: [
                  { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
                ],
              },
              'message-dialog'
            );
            this.modalService.show(MessageComponent, modalOptions);
            observer.next(null);
            observer.complete();
            return;
          }

          const recipientList: RecipientDetail[] = report?.Recipient
            ? [{ Recipient: report.Recipient, MailAlert: false }]
            : [];
          const recurrencePatternOID = report?.RecurrencePatternOID;
          if (!recurrencePatternOID) {
            observer.next(null);
            observer.complete();
            return;
          }

          this.scheduleReportingService.reportRecurrenceGet(recurrencePatternOID).subscribe({
            next: (recurrencePattern: RecurrencePatternDefn) => {
              const occurrences = recurrencePattern?.EndAfterOccurences ?? 0;
              const hasEndDate = !!recurrencePattern?.EndDate;
              const isOneTime = occurrences === 1 || (occurrences === 0 && !hasEndDate);

              if (isOneTime) {
                observer.next({ mode: 'this-occurrence', recurrencePattern, recipientList });
                observer.complete();
                return;
              }

              const modalRef = this.modalService.show(RecurrenceScopeModalComponent, {
                class: 'recurrence-scope-modal',
                backdrop: true,
                keyboard: true,
                initialState: {
                  modalData: {
                    titleLabel: 'Edit scheduled report',
                    itemName: reportName,
                    thisOccurrenceLabel: 'This occurrence only',
                    thisOccurrenceDescription:
                      'Edit this single scheduled report. Future occurrences will remain unchanged.',
                    allFutureLabel: 'All future occurrences',
                    allFutureDescription: 'Edit the schedule settings. All future occurrences will be updated.',
                  },
                },
              });

              let completed = false;

              const sub = modalRef.content?.continueClicked.subscribe((mode: RecurrenceScopeMode) => {
                sub?.unsubscribe();
                completed = true;
                observer.next({ mode, recurrencePattern, recipientList });
                observer.complete();
              });

              const hiddenSub = modalRef.onHidden?.subscribe(() => {
                hiddenSub?.unsubscribe();
                sub?.unsubscribe();
                if (!completed) {
                  completed = true;
                  observer.next(null);
                  observer.complete();
                }
              });
            },
            error: () => {
              observer.next(null);
              observer.complete();
            },
          });
        },
        error: () => {
          observer.next(null);
          observer.complete();
        },
      });
    });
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
      reportGroupIdentifier: r.ReportGroupIdentifier || '',
      isSchedReportInFuture: r.IsSchedReportInFuture ?? false,
      resultDataFile: r.ResultDataFile || '',
      recipientList: r.RecipientList || [],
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
