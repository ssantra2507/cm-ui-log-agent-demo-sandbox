import { Injectable } from '@angular/core';
import { Observable, Subscriber, Subscription, forkJoin, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportsRequest } from 'projects/cm-midas-api/model/schedReportsRequest';
import { SchedReports } from 'projects/cm-midas-api/model/schedReports';
import { SchedReportes } from 'projects/cm-midas-api/model/schedReportes';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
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

/**
 * schedReportMaint MOption values, mirroring the legacy TimeLineItemOptions enum
 * (Report_ScheduleMaint.vb). The backend derives the delete scope from this value:
 * Delete removes only the supplied occurrence; DeleteAll cascades every future
 * occurrence in the recurrence series.
 */
export enum SchedReportMaintOption {
  Delete = 2,
  DeleteAll = 3,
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
  message: string;
}

/**
 * Minimal shape a report row/card must satisfy to feed the maintenance-mode delete flow.
 * Both the table's ReportItem and the sidebar's SidebarReportDetail are assignable to it.
 */
export interface MaintenanceDeleteReport {
  compress: boolean;
  lockID: number;
  processingStarted: Date | null;
  recurrencePatternOID: string;
  reportName: string;
  reportType: string;
  reportStyle: number;
  scheduledStart: Date;
  userReportName: string;
  reportGroupComplete: boolean;
  reportGroupIdentifier: string;
  isSchedReportInFuture: boolean;
}

/** One recipient instance on the row being deleted (oid → display name) — used to name recipients in the delete toast. */
export interface DeleteRecipient {
  oid: string;
  recipientName: string;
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
  /** 1 = update existing pattern in-place (maintenance edit). Omit for new schedules. */
  returnType?: number;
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
    private lockingService: LockingService,
    private toastService: ToastNotificationService
  ) {}

  releaseLock(lockID: number): void {
    if (lockID > 0) {
      this.lockingService.removeLock(lockID);
    }
  }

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
      Params: (request.params ?? []).map((p) => this.stripDictTermCode(p)),
      ...(request.returnType !== undefined ? { ReturnType: request.returnType } : {}),
    };

    return this.scheduleReportingService.reportRecurrenceSet(body) as Observable<number>;
  }

  private stripDictTermCode(param: SchedReportParams): SchedReportParams {
    return {
      ...param,
      Answers: (param.Answers ?? []).map((a) => ({
        ...a,
        Values: (a.Values ?? []).map(({ OID, Name }) => ({ OID, Name })),
      })),
    };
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
  ): Observable<{
    mode: RecurrenceScopeMode;
    recurrencePattern: RecurrencePatternDefn;
    recipientList: RecipientDetail[];
    lockID: number;
  } | null> {
    return new Observable<{
      mode: RecurrenceScopeMode;
      recurrencePattern: RecurrencePatternDefn;
      recipientList: RecipientDetail[];
      lockID: number;
    } | null>((observer) => {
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
                title: 'Compiling Report',
                message: 'The report is currently being compiled and can no longer be edited.',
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
                title: 'Report locked',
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

          // schedReportGet returns MailAlert as a boolean on SchedReport (not typed in the model)
          const mailAlert = (report as unknown as { MailAlert?: boolean }).MailAlert ?? false;
          const recipientList: RecipientDetail[] = report?.Recipient
            ? [{ Recipient: report.Recipient, MailAlert: mailAlert }]
            : [];
          const recurrencePatternOID = report?.RecurrencePatternOID;
          if (!recurrencePatternOID) {
            if (lockID > 0) {
              this.lockingService.removeLock(lockID);
            }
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
                observer.next({ mode: 'this-occurrence', recurrencePattern, recipientList, lockID });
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
              let sub: Subscription | undefined;
              let hiddenSub: Subscription | undefined;

              sub = modalRef.content?.continueClicked?.subscribe((mode: RecurrenceScopeMode) => {
                sub?.unsubscribe();
                completed = true;
                observer.next({ mode, recurrencePattern, recipientList, lockID });
                observer.complete();
              });

              hiddenSub = modalRef.onHidden?.subscribe(() => {
                hiddenSub?.unsubscribe();
                sub?.unsubscribe();
                if (!completed) {
                  completed = true;
                  if (lockID > 0) {
                    this.lockingService.removeLock(lockID);
                  }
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

  /**
   * Resolves whether a scheduled report has future/recurring occurrences, using the same
   * ReportRecurrenceGet lookup and one-time test that gates the edit scope modal in
   * initiateEditFlow. Emits true when the report is a recurring series (future occurrences
   * exist), false when it is a one-time report or the pattern cannot be resolved.
   *
   * Used to decide whether the recipient-selection modal should surface the
   * "Unselected recipients will be overridden" note — it is only meaningful when
   * editing a recurring series.
   */
  hasFutureOccurrences(recurrencePatternOID: string | number | null | undefined): Observable<boolean> {
    const patternOID = Number(recurrencePatternOID) || 0;
    if (!patternOID) {
      return of(false);
    }
    return (this.scheduleReportingService.reportRecurrenceGet(patternOID) as Observable<RecurrencePatternDefn>).pipe(
      map((recurrencePattern: RecurrencePatternDefn) => {
        const occurrences = recurrencePattern?.EndAfterOccurences ?? 0;
        const hasEndDate = !!recurrencePattern?.EndDate;
        const isOneTime = occurrences === 1 || (occurrences === 0 && !hasEndDate);
        return !isOneTime;
      }),
      catchError((err: unknown) => {
        console.error('Failed to fetch recurrence pattern:', err);
        return of(false);
      })
    );
  }

  /* Fetch the future occurrences for a scheduled report (legacy SchedReportsInFuture).
   * Used prior to deleting a report that is in maintenance mode: the caller shows a
   * modal offering to delete only this occurrence or all future occurrences, then feeds
   * the appropriate slice of the returned SchedReport array into schedReportMaint.
   *
   * @param schedReport the row being deleted, describing the target occurrence.
   * @returns the future occurrences (index 0 is this occurrence; the rest are future).
   */
  getSchedReportParams(schedReportOID: string): Observable<SchedReportParams[]> {
    return (this.scheduleReportingService.schedReportParamGet(schedReportOID) as Observable<SchedReportParams[]>).pipe(
      map((params) => params ?? [])
    );
  }

  getSchedReportsInFuture(schedReport: SchedReport): Observable<SchedReport[]> {
    const body: SchedReportes = { SchedReport: [schedReport] };
    return (this.scheduleReportingService.schedReportsInFuture(body) as Observable<SchedReportes>).pipe(
      map((response) => response?.SchedReport ?? [])
    );
  }

  /**
   * Shared maintenance-mode delete flow used by the table, calendar and timeline views.
   *
   * Looks up future occurrences via schedReportsInFuture for each selected recipient
   * instance, aggregates them, then branches on how many came back:
   *  - A single occurrence → skip the scope modal and confirm the delete directly; that lone
   *    occurrence is the schedReportMaint payload.
   *  - Multiple occurrences → open the scope modal so the user can choose this occurrence
   *    only (first index of each instance) or all future occurrences (the whole set).
   *
   * The returned Observable emits the successfully-deleted OIDs once the schedReportMaint
   * call completes (an empty array on failure). It completes without emitting when the user
   * cancels a confirmation/scope modal. Callers subscribe to run their own view-specific
   * cleanup (refresh, card removal, etc.); success/failure toasts are raised here.
   *
   * @param report the row/card being deleted.
   * @param selectedOids the recipient-instance OIDs chosen in the recipient-selection step.
   * @param recipients every recipient on the row (oid → name), used only to name recipients in
   *   the success/failure toast — mirrors `allRecipients` in the non-maintenance delete.
   */
  startMaintenanceDelete(
    report: MaintenanceDeleteReport,
    selectedOids: string[],
    recipients: DeleteRecipient[] = []
  ): Observable<string[]> {
    return new Observable<string[]>((observer) => {
      // Build one occurrence per SELECTED recipient OID — exactly like the working
      // non-maintenance delete (report-table.deleteReportInstances). Every selected
      // recipient must become its own SchobjList entry; the payload is never derived
      // from schedReportsInFuture output (all recipients of a series share one future
      // OID, so using that would dedupe multiple recipients down to a single object).
      const occurrences = selectedOids.map((oid) => this.toSchedReportPayload(report, oid));
      // Scope the toast naming/count to the SELECTED recipients only. In the all-future case the
      // delete payload is the future occurrences, and because every recipient in the series shares
      // one RecurrencePatternOID those OIDs would otherwise resolve back to non-selected recipients
      // too — inflating the recipient count. Restrict to what the user actually chose.
      const selectedRecipients = recipients.filter((r) => selectedOids.includes(r.oid));

      // schedReportsInFuture (unchanged): its response is the future occurrences that become the
      // delete payload for the all-future case. Capture the full arrays here — nothing about this
      // call or its response is altered.
      const lookups = selectedOids.map((oid) =>
        this.getSchedReportsInFuture(this.toSchedReportPayload(report, oid)).pipe(
          map((future) => this.filterFutureToSelectedRecipient(future, oid)),
          catchError((err: unknown) => {
            console.error('Failed to fetch future occurrences:', err);
            return of([] as SchedReport[]);
          })
        )
      );

      const sub = forkJoin(lookups).subscribe((futureResults) => {
        // The schedReportsInFuture response (SchedReport array) — the delete payload for all-future.
        const futureOccurrences = futureResults.flat();
        // Length of the schedReportsInFuture response array: 1 → nothing further to cascade → one-time.
        const futureResponseLength = futureOccurrences.length;
        // reportRecurrenceGet is called AFTER schedReportsInFuture and ONLY decides the popup,
        // mirroring the EDIT flow (initiateEditFlow): the SAME isOneTime test edit uses gates
        // whether the this-occurrence vs all-future scope modal appears.
        //   EndAfterOccurences === 1, or (0 with no EndDate) → one-time → plain confirm.
        //   otherwise → recurring series → open the scope modal.
        const recurrencePatternOID = Number(report.recurrencePatternOID) || 0;
        if (!recurrencePatternOID) {
          // No recurrence pattern → treat as one-time, same as edit's missing-pattern guard.
          this.confirmMaintenanceDelete(report, occurrences, selectedRecipients, observer, recipients.length);
          return;
        }

        const recurSub = this.scheduleReportingService.reportRecurrenceGet(recurrencePatternOID).subscribe({
          next: (recurrencePattern: RecurrencePatternDefn) => {
            const occurrenceCount = recurrencePattern?.EndAfterOccurences ?? 0;
            const hasEndDate = !!recurrencePattern?.EndDate;
            // Also require the schedReportsInFuture response to hold a single occurrence: when the
            // response array length is 1 there is nothing further to cascade, so it is one-time
            // (plain confirm). More than one → recurring series → all-future scope popup.
            const isOneTime =
              (occurrenceCount === 1 || (occurrenceCount === 0 && !hasEndDate));

            if (isOneTime || futureResponseLength === 1) {
              this.confirmMaintenanceDelete(report, occurrences, selectedRecipients, observer, recipients.length);
            } else {
              this.openFutureDeleteOverlay(report, occurrences, futureOccurrences, selectedRecipients, observer, recipients.length);
            }
          },
          error: (err: unknown) => {
            // On failure to read the pattern, fall back to the safe non-recurring confirm.
            console.error('Failed to fetch recurrence pattern:', err);
            this.confirmMaintenanceDelete(report, occurrences, selectedRecipients, observer, recipients.length);
          },
        });
        observer.add(() => recurSub.unsubscribe());
      });

      return () => sub.unsubscribe();
    });
  }

  /** Shows confirm dialog then deletes occurrences with the given MOption (default: Delete). */
  private confirmMaintenanceDelete(
    report: MaintenanceDeleteReport,
    occurrences: SchedReport[],
    recipients: DeleteRecipient[],
    observer: Subscriber<string[]>,
    totalRecipientCount: number,
    mOption: SchedReportMaintOption = SchedReportMaintOption.Delete
  ): void {
    const reportName = report?.userReportName || report?.reportName;
    // A row with only one recipient never goes through recipient selection (see onDeleteReport) —
    // keep the plain generic wording for that case. Only rows with multiple recipients get the
    // recipient-scoped wording, split further by whether every recipient was selected or a subset.
    const isDeletingAll = recipients.length === totalRecipientCount;
    const confirmationMessage =
      totalRecipientCount <= 1
        ? 'Are you sure you want to delete this scheduled report?'
        : isDeletingAll
          ? 'Are you sure you want to delete report instances for all recipients?'
          : 'Are you sure you want to delete report instances for the selected recipient(s)?';
    const reportDate = report?.scheduledStart
      ? new Date(report.scheduledStart)
          .toLocaleString('en-US', {
            month: '2-digit',
            day: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          })
          .replace(',', '')
      : '';
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `${confirmationMessage}<br><span class="sidebar-delete-label">Report Name :</span> ${reportName} &nbsp;&nbsp; <span class="sidebar-delete-label">Date :</span> ${reportDate}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
      if (messageRef?.content?.value === 'Delete') {
        this.deleteSchedReports(report, occurrences, recipients, mOption, observer);
      } else {
        observer.complete();
      }
    });
  }

  /** Opens scope modal (this-occurrence/all-future), then routes through confirmMaintenanceDelete
   * for the standard confirmation before deleting. Scope selection alone does not confirm. */
  private openFutureDeleteOverlay(
    report: MaintenanceDeleteReport,
    occurrences: SchedReport[],
    futureOccurrences: SchedReport[],
    recipients: DeleteRecipient[],
    observer: Subscriber<string[]>,
    totalRecipientCount: number
  ): void {
    const reportName = report.userReportName || report.reportName;
    const modalRef = this.modalService.show(RecurrenceScopeModalComponent, {
      class: 'recurrence-scope-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          titleLabel: 'Delete Scheduled Report',
          itemName: reportName,
          thisOccurrenceLabel: 'Delete existing occurrence only',
          thisOccurrenceDescription: 'Delete this single scheduled report. Future occurrences will remain unchanged.',
          allFutureLabel: 'Delete all future occurrences',
          allFutureDescription: 'Delete this and all future occurrences of the scheduled report.',
        },
      },
    });

    let scopeSelected = false;
    const sub = modalRef.content?.continueClicked.subscribe((mode: RecurrenceScopeMode) => {
      scopeSelected = true;
      sub?.unsubscribe();
      if (mode === 'all-future') {
        // All future → send the schedReportsInFuture occurrences as the payload (DeleteAll).
        const payloadOccurrences = futureOccurrences.length > 0 ? futureOccurrences : occurrences;
        this.confirmMaintenanceDelete(
          report,
          payloadOccurrences,
          recipients,
          observer,
          totalRecipientCount,
          SchedReportMaintOption.DeleteAll
        );
      } else {
        // This occurrence only → delete the selected occurrences as-is (Delete).
        this.confirmMaintenanceDelete(
          report,
          occurrences,
          recipients,
          observer,
          totalRecipientCount,
          SchedReportMaintOption.Delete
        );
      }
    });

    // The scope modal also fires onHidden when it auto-closes right after continueClicked, so
    // only treat this as a dismissal (and complete the observer) when no scope was ever chosen —
    // otherwise this would complete the observer before confirmMaintenanceDelete's async chain
    // (second confirmation → schedReportMaint) gets to emit its result.
    modalRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
      if (!scopeSelected) {
        observer.complete();
      }
    });
  }

  /**
   * Delete a set of SchedReport occurrences via schedReportMaint and report the outcome.
   *
   * @param mOption the legacy delete scope — Delete (2) removes only the given occurrence,
   *   DeleteAll (3) tells the backend to cascade every future occurrence in the series.
   */
  private deleteSchedReports(
    report: MaintenanceDeleteReport,
    occurrences: SchedReport[],
    recipients: DeleteRecipient[],
    mOption: SchedReportMaintOption,
    observer: Subscriber<string[]>
  ): void {
    // Dedupe by OID first. Per-recipient schedReportsInFuture lookups can resolve different
    // selected recipients to the SAME future-occurrence OID (they share a RecurrencePatternOID),
    // which would otherwise send the identical OID twice — the backend deletes it on the first
    // entry, so the duplicate then targets an already-deleted record. One entry per OID matches
    // the distinct-OID shape the non-maintenance delete produces.
    const uniqueOccurrences = Array.from(
      new Map(occurrences.map((o) => [o.OID ?? '', o])).values()
    );
    // Keep index-aligned with `uniqueOccurrences` (and therefore `response.Items`) — do NOT
    // filter, or a missing OID would shift subsequent indices and misattribute results.
    const oidsToDelete = uniqueOccurrences.map((o) => o.OID ?? '');
    // Normalize each occurrence to the SAME SchedReport shape the non-maintenance delete
    // sends (report-table.deleteReportInstances). The raw objects from schedReportsInFuture
    // carry extra fields (Recipient, RecipientList, Message, ReportType, ReportGroupIdentifier,
    // etc.) that make the payload structurally different from the working non-maintenance one.
    // Only OID and ScheduledStart are taken per-occurrence (they identify the base occurrence
    // to delete; the backend cascades future ones when MOption is DeleteAll); everything else
    // comes from the report row, exactly as non-maintenance.
    const payload: SchedReportMaintRequest = {
      MOption: mOption,
      SchobjList: uniqueOccurrences.map((occurrence) => ({
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: occurrence.OID ?? '',
            ProcessingStarted: this.isValidDate(report.processingStarted)
              ? this.formatApiDate(report.processingStarted)
              : null,
            RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
            ReportName: report.reportName,
            ReportStyle: report.reportStyle,
            ScheduledStart: occurrence.ScheduledStart ?? this.formatApiDate(report.scheduledStart),
            UserReportName: report.userReportName || report.reportName,
            ReportGroupComplete: report.reportGroupComplete,
            IsSchedReportInFuture: report.isSchedReportInFuture,
          },
        ],
      })),
    };

    // Map each OID to its recipient name so the toast can name who was (or wasn't) deleted,
    // exactly like the non-maintenance delete (report-table.deleteReportInstances).
    const oidToRecipientMap = new Map<string, string>();
    recipients.forEach((r) => {
      if (r.oid) oidToRecipientMap.set(r.oid, r.recipientName);
    });

    const reportName = report.userReportName || report.reportName;

    this.scheduleReportingService.schedReportMaint(payload).subscribe({
      next: (response) => {
        const successfulOids: string[] = [];
        const successfulRecipients: string[] = [];
        const failedRecipients: string[] = [];

        response?.Items?.forEach((item, index) => {
          const oid = oidsToDelete[index];
          const recipientName = oidToRecipientMap.get(oid) || 'Unknown';
          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            failedRecipients.push(recipientName);
          } else if (oid) {
            successfulOids.push(oid);
            successfulRecipients.push(recipientName);
          }
        });

        // Direct single-instance delete (one recipient on the row) → simple message; otherwise
        // name the recipients, matching the non-maintenance delete toast.
        const wasDirectDeletion = oidsToDelete.length === 1 && recipients.length <= 1;

        if (successfulRecipients.length > 0) {
          const message = wasDirectDeletion
            ? `Report "${reportName}" deleted successfully.`
            : `Report "${reportName}" deleted successfully for ${successfulRecipients.join(', ')}.`;
          this.toastService.genericToast('Delete Success', message, 'success');
        }
        if (failedRecipients.length > 0) {
          this.toastService.genericToast(
            'Delete Failed',
            `Couldn't delete ${failedRecipients.join(', ')}. Please try again`,
            'error'
          );
        }

        observer.next(successfulOids);
        observer.complete();
      },
      error: (err: unknown) => {
        console.error('Failed to delete report occurrences:', err);
        const allNames = oidsToDelete.map((oid) => oidToRecipientMap.get(oid)).filter(Boolean).join(', ');
        const message = allNames
          ? `Couldn't delete ${allNames}. Please try again`
          : `Couldn't delete "${reportName}". Please try again`;
        this.toastService.genericToast('Delete Failed', message, 'error');
        observer.next([]);
        observer.complete();
      },
    });
  }

  /**
   * Build the delete-success toast body. Wording varies by scope (single scheduled occurrence vs
   * all future occurrences) and by recipient count (singular vs plural), per the delete-toast spec.
   *
   * Not currently wired into deleteSchedReports' own toasts (that flow keeps its existing
   * message/title format below), but kept as public API: report-table.component.spec.ts's
   * ScheduledReportService spy already declares it, so it must exist on this class.
   */
  buildDeleteSuccessMessage(reportName: string, isAllFuture: boolean, recipientCount: number): string {
    const plural = recipientCount > 1;
    if (isAllFuture) {
      return plural
        ? `All future occurrences of the scheduled report "${reportName}" were deleted successfully for the selected recipients.`
        : `All future occurrences of the scheduled report "${reportName}" deleted successfully for the selected recipient.`;
    }
    return plural
      ? `Scheduled occurrence of report "${reportName}" was deleted successfully for the selected recipients.`
      : `Scheduled occurrence of report "${reportName}" deleted successfully for the selected recipient.`;
  }

  /**
   * Build the delete-failed toast body. Failed recipient names are semicolon-separated,
   * e.g. `Could not delete the report Audit log for Sharma, Shivani; M, Manoj. Please try again`.
   */
  buildDeleteFailedMessage(reportName: string, failedRecipients: string[]): string {
    const names = failedRecipients.filter(Boolean).join('; ');
    return names
      ? `Could not delete the report ${reportName} for ${names}. Please try again`
      : `Could not delete the report ${reportName}. Please try again`;
  }

  /**
   * Restrict a schedReportsInFuture response to the recipient that owns `selectedOid`.
   *
   * schedReportsInFuture returns the future occurrences of the whole recurrence series — every
   * recipient's occurrences, not just the queried one. The selected OID always appears as one of
   * the returned records; its Recipient.OID identifies the target recipient. We keep only the
   * occurrences belonging to that recipient so the all-future delete deletes just their series,
   * leaving the other recipients' future occurrences intact.
   *
   * Fallbacks are deliberately biased AWAY from bulk deletion: we never return the full
   * unfiltered list once the response is known to span multiple recipients, because that is
   * exactly the original over-delete bug. Concretely:
   *   - 0 or 1 distinct Recipient.OID → single-recipient series (or a shape without recipient
   *     info) → nothing to disambiguate → return the list unchanged. This preserves the working
   *     single-recipient all-future delete even when the API omits Recipient.OID.
   *   - multiple recipients + the selected OID's recipient is identifiable → keep only that
   *     recipient's occurrences (the fix).
   *   - multiple recipients but the selection can't be mapped to a recipient → keep only the
   *     explicitly selected occurrence, so a shape we don't recognise degrades to "this
   *     occurrence" rather than deleting every recipient's series.
   */
  private filterFutureToSelectedRecipient(future: SchedReport[], selectedOid: string): SchedReport[] {
    const distinctRecipientOids = new Set(
      future.map((f) => f.Recipient?.OID).filter((oid): oid is number => oid !== undefined && oid !== null)
    );
    // Single recipient (or no recipient info at all) → nothing to isolate.
    if (distinctRecipientOids.size <= 1) {
      return future;
    }

    const recipientOid = future.find((f) => f.OID === selectedOid)?.Recipient?.OID;
    if (recipientOid === undefined || recipientOid === null) {
      // Multi-recipient response but the selection can't be mapped — never bulk-delete everyone.
      return future.filter((f) => f.OID === selectedOid);
    }
    return future.filter((f) => f.Recipient?.OID === recipientOid);
  }

  /** Build the SchedReport payload describing a row/instance — the input to schedReportsInFuture. */
  private toSchedReportPayload(report: MaintenanceDeleteReport, oid: string): SchedReport {
    return {
      Compress: report.compress,
      LockID: report.lockID,
      OID: oid,
      ProcessingStarted: this.isValidDate(report.processingStarted)
        ? this.formatApiDate(report.processingStarted)
        : undefined,
      RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
      ReportName: report.reportName,
      ReportType: report.reportType,
      ReportStyle: report.reportStyle,
      ScheduledStart: this.formatApiDate(report.scheduledStart),
      UserReportName: report.userReportName || report.reportName,
      ReportGroupComplete: report.reportGroupComplete,
      ReportGroupIdentifier: report.reportGroupIdentifier,
      IsSchedReportInFuture: report.isSchedReportInFuture,
    };
  }

  /** True only for a real, parseable Date (guards against the Invalid Date objects
   * parseApiDate produces from placeholder ProcessingStarted strings on future reports). */
  private isValidDate(d: Date | null | undefined): d is Date {
    return d instanceof Date && !Number.isNaN(d.getTime());
  }

  private formatApiDate(d: Date | null): string {
    // Return '' for null AND Invalid Dates — otherwise getMonth()/getDate()/etc. on an
    // Invalid Date emit "NaN/NaN/NaN,12:NaN AM" into the schedReportMaint payload.
    if (!this.isValidDate(d)) return '';
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const year = d.getFullYear();
    const hours = d.getHours();
    const minutes = d.getMinutes();
    const isPm = hours >= 12;
    const h12 = hours % 12 || 12;
    return `${month}/${day}/${year},${h12}:${String(minutes).padStart(2, '0')} ${isPm ? 'PM' : 'AM'}`;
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
      message: r.Message || '',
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
