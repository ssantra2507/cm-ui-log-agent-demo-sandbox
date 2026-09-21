/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { of, throwError, Subject } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MaintenanceDeleteReport, ScheduledReportService } from './scheduled-report.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('ScheduledReportService', () => {
  let service: ScheduledReportService;
  let mockScheduleReportingService: jasmine.SpyObj<ScheduleReportingService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;

  beforeEach(() => {
    mockScheduleReportingService = jasmine.createSpyObj('ScheduleReportingService', [
      'schedReportsPost',
      'schedReportOpen',
      'schedReportExportExcel',
      'schedReportExportText',
      'serverTimeGet',
      'schedReportsInFuture',
      'reportRecurrenceGet',
      'schedReportMaint',
      'schedReportOpenGroup',
      'schedReportGroupInfo',
      'schedReportOpenGroupItem',
      'reportRecurrenceSet',
      'insertIndicatorGraphData',
      'insertIndicatorProfileData',
      'schedIndicatorGraphGet',
      'schedIndicatorProfileGet',
      'schedReportGet',
    ]);
    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getMidasUser']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    mockLockingService = jasmine.createSpyObj('LockingService', ['removeLock']);

    TestBed.configureTestingModule({
      providers: [
        ScheduledReportService,
        { provide: ScheduleReportingService, useValue: mockScheduleReportingService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: LockingService, useValue: mockLockingService },
      ],
    });

    service = TestBed.inject(ScheduledReportService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── openSchedReport ───────────────────────────────────────────────────────

  describe('openSchedReport', () => {
    it('should delegate to scheduleReportingService.schedReportOpen', () => {
      const fakeBlob = new Blob(['pdf'], { type: 'application/pdf' });
      mockScheduleReportingService.schedReportOpen.and.returnValue(of(fakeBlob) as any);

      let result: Blob | undefined;
      service.openSchedReport('6667||35986').subscribe((b) => (result = b));

      expect(mockScheduleReportingService.schedReportOpen).toHaveBeenCalledWith('6667||35986');
      expect(result).toBe(fakeBlob);
    });

    it('should pass the exact OID string through unchanged', () => {
      mockScheduleReportingService.schedReportOpen.and.returnValue(of(new Blob()) as any);
      service.openSchedReport('123||456').subscribe();
      expect(mockScheduleReportingService.schedReportOpen).toHaveBeenCalledWith('123||456');
    });
  });

  // ─── getServerUtcOffset ────────────────────────────────────────────────────

  describe('getServerUtcOffset', () => {
    it('should parse the numeric offset returned by serverTimeGet', () => {
      mockScheduleReportingService.serverTimeGet.and.returnValue(of('-5') as any);

      let offset: number | null | undefined;
      service.getServerUtcOffset().subscribe((o) => (offset = o));
      expect(offset).toBe(-5);
    });

    it('should return null when the offset string is not a number', () => {
      mockScheduleReportingService.serverTimeGet.and.returnValue(of('not-a-number') as any);

      let offset: number | null | undefined;
      service.getServerUtcOffset().subscribe((o) => (offset = o));
      expect(offset).toBeNull();
    });

    it('should return null when serverTimeGet errors', () => {
      mockScheduleReportingService.serverTimeGet.and.returnValue(
        throwError(() => new Error('server error')) as any
      );

      let offset: number | null | undefined;
      service.getServerUtcOffset().subscribe((o) => (offset = o));
      expect(offset).toBeNull();
    });

    it('should fetch serverTimeGet only once across multiple subscribers (cached/shareReplay)', () => {
      mockScheduleReportingService.serverTimeGet.and.returnValue(of('-5') as any);

      service.getServerUtcOffset().subscribe();
      service.getServerUtcOffset().subscribe();
      expect(mockScheduleReportingService.serverTimeGet).toHaveBeenCalledTimes(1);
    });
  });

  // ─── convertServerTimeToLocal ──────────────────────────────────────────────

  describe('convertServerTimeToLocal', () => {
    // The service derives clientUtcOffset from the test runner's timezone; read it back
    // so assertions are stable regardless of where the suite runs.
    const clientOffset = () => (service as unknown as { clientUtcOffset: number }).clientUtcOffset;

    it('should return null for a null server date', () => {
      expect(service.convertServerTimeToLocal(null, -5)).toBeNull();
    });

    it('should return an equal-time copy when the server offset is null', () => {
      const d = new Date('2025-03-05T08:00:00');
      const result = service.convertServerTimeToLocal(d, null);
      expect(result).not.toBe(d);
      expect(result!.getTime()).toBe(d.getTime());
    });

    it('should return an equal-time copy when server and client offsets match', () => {
      const d = new Date('2025-03-05T08:00:00');
      const result = service.convertServerTimeToLocal(d, clientOffset());
      expect(result!.getTime()).toBe(d.getTime());
    });

    it('should shift by the difference between client and server offsets', () => {
      const d = new Date('2025-03-05T08:00:00');
      const serverOffset = clientOffset() - 2; // server is 2h behind the client
      const result = service.convertServerTimeToLocal(d, serverOffset);
      // shift = (client - server) * 3600000 = +2h
      expect(result!.getTime()).toBe(d.getTime() + 2 * 3600000);
    });
  });

  // ─── getScheduledReports ───────────────────────────────────────────────────

  describe('getScheduledReports', () => {
    const makeResponse = (overrides: object = {}) => ({
      SchedReport: [
        {
          OID: 'ABC||1',
          Recipient: { OID: 42, Name: 'John,Doe' },
          ReportName: 'MyReport',
          UserReportName: 'My Custom Report',
          ScheduledStart: '5/21/2025,2:30 PM',
          ProcessingStarted: '5/21/2025,2:45 PM',
          ReportType: 'ReporTrack',
          RecurrencePatternOID: '10',
          ReportStyle: 1,
          Compress: true,
          LockID: 99,
          ReportGroupComplete: true,
          IsSchedReportInFuture: false,
          ResultDataFile: 'file.xml',
          ...overrides,
        },
      ],
    });

    beforeEach(() => {
      mockCommonPropertiesService.getMidasUser.and.returnValue({ OID: 7 } as any);
    });

    it('should map API response fields to ScheduledReport model', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of(makeResponse()) as any);

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));

      expect(reports.length).toBe(1);
      const r = reports[0];
      expect(r.oid).toBe('ABC||1');
      expect(r.recipientOID).toBe('42');
      expect(r.recipientName).toBe('John,Doe');
      expect(r.reportName).toBe('MyReport');
      expect(r.userReportName).toBe('My Custom Report');
      expect(r.reportType).toBe('ReporTrack');
      expect(r.recurrencePatternOID).toBe('10');
      expect(r.reportStyle).toBe(1);
      expect(r.compress).toBe(true);
      expect(r.lockID).toBe(99);
      expect(r.reportGroupComplete).toBe(true);
      expect(r.isSchedReportInFuture).toBe(false);
      expect(r.resultDataFile).toBe('file.xml');
    });

    it('should map processingStarted to null when API value is falsy', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of(makeResponse({ ProcessingStarted: null })) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].processingStarted).toBeNull();
    });

    it('should default resultDataFile to empty string when missing', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of(makeResponse({ ResultDataFile: undefined })) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].resultDataFile).toBe('');
    });

    it('should default recipientOID to empty string when Recipient is missing', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of(makeResponse({ Recipient: null })) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].recipientOID).toBe('');
      expect(reports[0].recipientName).toBe('');
    });

    it('should use UserOID=0 when includeAllReports is true', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReports(true).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0];
      expect(payload.UserOID).toBe(0);
    });

    it('should use current user OID when includeAllReports is false', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReports(false).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0];
      expect(payload.UserOID).toBe(7);
    });

    it('should use UserOID=0 when getMidasUser returns null', () => {
      mockCommonPropertiesService.getMidasUser.and.returnValue(null);
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReports(false).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0];
      expect(payload.UserOID).toBe(0);
    });

    it('should return empty array when response has no SchedReport', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({}) as any);

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports).toEqual([]);
    });

    it('should format startDate and endDate in payload when provided', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);
      const start = new Date(2025, 0, 5);  // Jan 5 2025
      const end = new Date(2025, 11, 31); // Dec 31 2025

      service.getScheduledReports(false, start, end).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0];
      expect(payload.StartDate).toBe('01/05/2025');
      expect(payload.EndDate).toBe('12/31/2025');
    });

    it('should use sentinel dates when startDate/endDate are not provided', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReports().subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0];
      expect(payload.StartDate).toBe('01/01/0001');
      expect(payload.EndDate).toBe('12/31/9999');
    });
  });

  // ─── exportSchedReportToExcel ─────────────────────────────────────────────

  describe('exportSchedReportToExcel', () => {
    it('should delegate to scheduleReportingService.schedReportExportExcel', () => {
      const fakeBlob = new Blob(['xlsx'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      mockScheduleReportingService.schedReportExportExcel.and.returnValue(of(fakeBlob) as any);

      let result: Blob | undefined;
      service.exportSchedReportToExcel('oid123').subscribe((b) => (result = b));

      expect(mockScheduleReportingService.schedReportExportExcel).toHaveBeenCalledWith('oid123');
      expect(result).toBe(fakeBlob);
    });

    it('should pass the OID string unchanged', () => {
      mockScheduleReportingService.schedReportExportExcel.and.returnValue(of(new Blob()) as any);
      service.exportSchedReportToExcel('abc||def||123').subscribe();
      expect(mockScheduleReportingService.schedReportExportExcel).toHaveBeenCalledWith('abc||def||123');
    });
  });

  // ─── exportSchedReportToText ──────────────────────────────────────────────

  describe('exportSchedReportToText', () => {
    it('should delegate to scheduleReportingService.schedReportExportText with default tab delimiter', () => {
      const fakeBlob = new Blob(['col1\tcol2'], { type: 'text/plain' });
      mockScheduleReportingService.schedReportExportText.and.returnValue(of(fakeBlob) as any);

      let result: Blob | undefined;
      service.exportSchedReportToText('oid123').subscribe((b) => (result = b));

      expect(mockScheduleReportingService.schedReportExportText).toHaveBeenCalledWith('oid123', '\t');
      expect(result).toBe(fakeBlob);
    });

    it('should pass a custom delimiter through to the API service', () => {
      mockScheduleReportingService.schedReportExportText.and.returnValue(of(new Blob()) as any);
      service.exportSchedReportToText('oid123', ',').subscribe();
      expect(mockScheduleReportingService.schedReportExportText).toHaveBeenCalledWith('oid123', ',');
    });

    it('should pass space delimiter correctly', () => {
      mockScheduleReportingService.schedReportExportText.and.returnValue(of(new Blob()) as any);
      service.exportSchedReportToText('oid123', ' ').subscribe();
      expect(mockScheduleReportingService.schedReportExportText).toHaveBeenCalledWith('oid123', ' ');
    });

    it('should pass custom pipe delimiter correctly', () => {
      mockScheduleReportingService.schedReportExportText.and.returnValue(of(new Blob()) as any);
      service.exportSchedReportToText('oid123', '|').subscribe();
      expect(mockScheduleReportingService.schedReportExportText).toHaveBeenCalledWith('oid123', '|');
    });
  });

  // ─── parseApiDate (private — tested via mapResponse) ──────────────────────

  describe('parseApiDate edge cases (via getScheduledReports)', () => {
    beforeEach(() => {
      mockCommonPropertiesService.getMidasUser.and.returnValue({ OID: 1 } as any);
    });

    it('should parse AM time correctly', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', ScheduledStart: '5/21/2025,9:05 AM', Recipient: { OID: 1, Name: 'A' } }] }) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      const d: Date = reports[0].scheduledStart;
      expect(d.getHours()).toBe(9);
      expect(d.getMinutes()).toBe(5);
    });

    it('should parse PM time correctly', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', ScheduledStart: '5/21/2025,3:30 PM', Recipient: { OID: 1, Name: 'A' } }] }) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      const d: Date = reports[0].scheduledStart;
      expect(d.getHours()).toBe(15);
      expect(d.getMinutes()).toBe(30);
    });

    it('should parse midnight (12:00 AM) as hour 0', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', ScheduledStart: '5/21/2025,12:00 AM', Recipient: { OID: 1, Name: 'A' } }] }) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].scheduledStart.getHours()).toBe(0);
    });

    it('should parse noon (12:00 PM) as hour 12', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', ScheduledStart: '5/21/2025,12:00 PM', Recipient: { OID: 1, Name: 'A' } }] }) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].scheduledStart.getHours()).toBe(12);
    });

    it('should return a date when ScheduledStart is empty string', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', ScheduledStart: '', Recipient: { OID: 1, Name: 'A' } }] }) as any
      );

      let reports: any[];
      service.getScheduledReports().subscribe((r) => (reports = r));
      expect(reports[0].scheduledStart).toBeInstanceOf(Date);
    });
  });

  // ─── initiateEditFlow ──────────────────────────────────────────────────────

  describe('initiateEditFlow', () => {
    let mockModalRef: jasmine.SpyObj<BsModalRef>;

    const makeReport = (overrides: object = {}) => ({
      OID: '1001',
      ProcessingStarted: ',',
      LockID: 42,
      RecurrencePatternOID: 6837,
      Recipient: { OID: 1603, Name: 'Dinesh,V' },
      RecipientList: [],
      ...overrides,
    });

    const makeRecurrence = (overrides: object = {}) => ({
      EndAfterOccurences: 1,
      EndDate: null,
      RecurrencePattern: 'Daily',
      ...overrides,
    });

    beforeEach(() => {
      mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide'], { content: {} });
      mockModalService.show.and.returnValue(mockModalRef as any);
      mockScheduleReportingService.schedReportGet.and.returnValue(of({ OID: '1001', ProcessingStarted: ',' }) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of({ EndAfterOccurences: 1, EndDate: null }) as any);
    });

    it('should emit null and show compiling dialog when processingStarted length >= 2', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ ProcessingStarted: '7/25/2026', LockID: 0 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(mockModalService.show).toHaveBeenCalled();
      expect(result).toBeNull();
    });

    it('should call removeLock when compiling and lockID > 0', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ ProcessingStarted: '7/25/2026', LockID: 99 })) as any);

      service.initiateEditFlow('1001', 'Report').subscribe();

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(99);
    });

    it('should NOT call removeLock when compiling and lockID is 0', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ ProcessingStarted: '7/25/2026', LockID: 0 })) as any);

      service.initiateEditFlow('1001', 'Report').subscribe();

      expect(mockLockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should emit null and show locked dialog when lockID === 0 and not compiling', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ ProcessingStarted: ',', LockID: 0 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(mockModalService.show).toHaveBeenCalled();
      expect(result).toBeNull();
    });

    it('should emit null when recurrencePatternOID is missing', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ RecurrencePatternOID: null })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result).toBeNull();
    });

    it('should emit this-occurrence mode when EndAfterOccurences === 1', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.mode).toBe('this-occurrence');
    });

    it('should emit this-occurrence mode when EndAfterOccurences === 0 and no EndDate', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 0, EndDate: null })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.mode).toBe('this-occurrence');
    });

    it('should show recurrence scope modal when EndAfterOccurences > 1', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 5 })) as any);
      const continueClicked = new Subject<any>();
      const onHidden = new Subject<void>();
      const updatedModalRef = { ...mockModalRef, content: { continueClicked }, onHidden };
      mockModalService.show.and.returnValue(updatedModalRef as any);

      service.initiateEditFlow('1001', 'Report').subscribe();

      expect(mockModalService.show).toHaveBeenCalled();
      // Complete the observables to prevent hanging
      continueClicked.complete();
      onHidden.complete();
    });

    it('should call removeLock when recurrence scope modal is dismissed without a selection', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ LockID: 42 })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 5 })) as any);
      const continueClicked = new Subject<any>();
      const onHidden = new Subject<void>();
      const updatedModalRef = { ...mockModalRef, content: { continueClicked }, onHidden };
      mockModalService.show.and.returnValue(updatedModalRef as any);

      service.initiateEditFlow('1001', 'Report').subscribe();
      onHidden.next();

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(42);
    });

    it('should NOT call removeLock via modal dismiss when user makes a selection first', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ LockID: 42 })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 5 })) as any);
      const continueClicked = new Subject<any>();
      const onHidden = new Subject<void>();
      const updatedModalRef = { ...mockModalRef, content: { continueClicked }, onHidden };
      mockModalService.show.and.returnValue(updatedModalRef as any);

      service.initiateEditFlow('1001', 'Report').subscribe();
      continueClicked.next('this-occurrence');
      onHidden.next();

      expect(mockLockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should build recipientList from report.Recipient with MailAlert true', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ MailAlert: true })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.recipientList.length).toBe(1);
      expect(result?.recipientList[0].Recipient?.OID).toBe(1603);
      expect(result?.recipientList[0].Recipient?.Name).toBe('Dinesh,V');
      expect(result?.recipientList[0].MailAlert).toBeTrue();
    });

    it('should set MailAlert false when report.MailAlert is false', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ MailAlert: false })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.recipientList[0].MailAlert).toBeFalse();
    });

    it('should default MailAlert to false when not present on report', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.recipientList[0].MailAlert).toBeFalse();
    });

    it('should build empty recipientList when report.Recipient is null', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ Recipient: null })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.recipientList.length).toBe(0);
    });

    it('should emit null on schedReportGet error', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(throwError(() => new Error('fail')) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result).toBeNull();
    });

    it('should emit null on reportRecurrenceGet error', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(throwError(() => new Error('fail')) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result).toBeNull();
    });

    it('should include lockID from the report in the emitted result', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport({ LockID: 55 })) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.lockID).toBe(55);
    });

    // ─── hasFutureOccurrences ────────────────────────────────────────────────

    describe('hasFutureOccurrences', () => {
      it('should emit false without calling the API when recurrencePatternOID is falsy', () => {
        let result: boolean | undefined;
        service.hasFutureOccurrences(0).subscribe((r) => (result = r));

        expect(result).toBeFalse();
        expect(mockScheduleReportingService.reportRecurrenceGet).not.toHaveBeenCalled();
      });

      it('should emit false when EndAfterOccurences === 1 (one-time)', () => {
        mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

        let result: boolean | undefined;
        service.hasFutureOccurrences(7392).subscribe((r) => (result = r));

        expect(mockScheduleReportingService.reportRecurrenceGet).toHaveBeenCalledWith(7392);
        expect(result).toBeFalse();
      });

      it('should emit false when EndAfterOccurences === 0 and no EndDate (one-time)', () => {
        mockScheduleReportingService.reportRecurrenceGet.and.returnValue(
          of(makeRecurrence({ EndAfterOccurences: 0, EndDate: null })) as any
        );

        let result: boolean | undefined;
        service.hasFutureOccurrences('7392').subscribe((r) => (result = r));

        expect(result).toBeFalse();
      });

      it('should emit true when EndAfterOccurences > 1 (recurring series)', () => {
        mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 5 })) as any);

        let result: boolean | undefined;
        service.hasFutureOccurrences('7392').subscribe((r) => (result = r));

        expect(result).toBeTrue();
      });

      it('should emit true when EndAfterOccurences === 0 but an EndDate is set', () => {
        mockScheduleReportingService.reportRecurrenceGet.and.returnValue(
          of(makeRecurrence({ EndAfterOccurences: 0, EndDate: '2026-12-31' })) as any
        );

        let result: boolean | undefined;
        service.hasFutureOccurrences('7392').subscribe((r) => (result = r));

        expect(result).toBeTrue();
      });

      it('should emit false when reportRecurrenceGet errors', () => {
        mockScheduleReportingService.reportRecurrenceGet.and.returnValue(throwError(() => new Error('fail')) as any);

        let result: boolean | undefined;
        service.hasFutureOccurrences('7392').subscribe((r) => (result = r));

        expect(result).toBeFalse();
      });
    });

    // ─── releaseLock ──────────────────────────────────────────────────────────

    describe('releaseLock', () => {
      it('should call lockingService.removeLock when lockID is greater than 0', () => {
        service.releaseLock(42);
        expect(mockLockingService.removeLock).toHaveBeenCalledWith(42);
      });

      it('should NOT call lockingService.removeLock when lockID is 0', () => {
        service.releaseLock(0);
        expect(mockLockingService.removeLock).not.toHaveBeenCalled();
      });

      it('should NOT call lockingService.removeLock when lockID is negative', () => {
        service.releaseLock(-1);
        expect(mockLockingService.removeLock).not.toHaveBeenCalled();
      });
    });
  });

  // ─── getSchedReportsInFuture ───────────────────────────────────────────────

  describe('getSchedReportsInFuture', () => {
    it('should wrap the schedReport in a SchedReportes body and unwrap SchedReport from the response', () => {
      const future = [{ OID: 'A' }, { OID: 'B' }];
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(of({ SchedReport: future }) as any);

      let result: any[];
      service.getSchedReportsInFuture({ OID: 'A' } as any).subscribe((r) => (result = r));

      const body = mockScheduleReportingService.schedReportsInFuture.calls.mostRecent().args[0] as any;
      expect(body.SchedReport).toEqual([{ OID: 'A' }]);
      expect(result).toBe(future);
    });

    it('should default to an empty array when the response has no SchedReport', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(of({}) as any);

      let result: any[];
      service.getSchedReportsInFuture({ OID: 'A' } as any).subscribe((r) => (result = r));
      expect(result).toEqual([]);
    });
  });

  // ─── getScheduledReportsPaged ──────────────────────────────────────────────

  describe('getScheduledReportsPaged', () => {
    beforeEach(() => {
      mockCommonPropertiesService.getMidasUser.and.returnValue({ OID: 7 } as any);
    });

    it('should map reports and derive totalCount/pageCount from the response', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({
          SchedReport: [{ OID: '1', Recipient: { OID: 1, Name: 'A' }, ScheduledStart: '5/21/2025,2:30 PM' }],
          TotalCount: 51,
          PageCount: 3,
        }) as any
      );

      let result: any;
      service.getScheduledReportsPaged().subscribe((r) => (result = r));

      expect(result.reports.length).toBe(1);
      expect(result.totalCount).toBe(51);
      expect(result.pageCount).toBe(3);
    });

    it('should fall back to report length and computed pageCount when counts are missing', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(
        of({ SchedReport: [{ OID: '1', Recipient: { OID: 1, Name: 'A' }, ScheduledStart: '' }] }) as any
      );

      let result: any;
      service.getScheduledReportsPaged(false, undefined, undefined, 1, 25).subscribe((r) => (result = r));

      expect(result.totalCount).toBe(1);
      expect(result.pageCount).toBe(1);
    });

    it('should pass paging params, comp flag and Product in the payload', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReportsPaged(false, undefined, undefined, 2, 10, 'No').subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0] as any;
      expect(payload.CurPage).toBe(2);
      expect(payload.PageSize).toBe(10);
      expect(payload.Comp).toBe('No');
      expect(payload.Product).toBe('Angular');
    });

    it('should use UserOID=0 when includeAllReports is true', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReportsPaged(true).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0] as any;
      expect(payload.UserOID).toBe(0);
    });

    it('should format start/end dates when provided', () => {
      mockScheduleReportingService.schedReportsPost.and.returnValue(of({ SchedReport: [] }) as any);

      service.getScheduledReportsPaged(false, new Date(2025, 0, 5), new Date(2025, 11, 31)).subscribe();

      const payload = mockScheduleReportingService.schedReportsPost.calls.mostRecent().args[0] as any;
      expect(payload.StartDate).toBe('01/05/2025');
      expect(payload.EndDate).toBe('12/31/2025');
    });
  });

  // ─── report group passthroughs ─────────────────────────────────────────────

  describe('report group passthroughs', () => {
    it('openSchedReportGroup should delegate to schedReportOpenGroup', () => {
      const resp = { Items: [] };
      mockScheduleReportingService.schedReportOpenGroup.and.returnValue(of(resp) as any);

      let result: any;
      service.openSchedReportGroup('oid1').subscribe((r) => (result = r));

      expect(mockScheduleReportingService.schedReportOpenGroup).toHaveBeenCalledWith('oid1');
      expect(result).toBe(resp);
    });

    it('getSchedReportGroupInfo should delegate to schedReportGroupInfo', () => {
      const resp = { Group: [] };
      mockScheduleReportingService.schedReportGroupInfo.and.returnValue(of(resp) as any);

      let result: any;
      service.getSchedReportGroupInfo('oid2').subscribe((r) => (result = r));

      expect(mockScheduleReportingService.schedReportGroupInfo).toHaveBeenCalledWith('oid2');
      expect(result).toBe(resp);
    });

    it('openSchedReportGroupItem should delegate with the OID and index', () => {
      const blob = new Blob(['x']);
      mockScheduleReportingService.schedReportOpenGroupItem.and.returnValue(of(blob) as any);

      let result: any;
      service.openSchedReportGroupItem('oid3', 4).subscribe((r) => (result = r));

      expect(mockScheduleReportingService.schedReportOpenGroupItem).toHaveBeenCalledWith('oid3', 4);
      expect(result).toBe(blob);
    });
  });

  // ─── scheduleReport ────────────────────────────────────────────────────────

  describe('scheduleReport', () => {
    beforeEach(() => {
      mockCommonPropertiesService.getMidasUser.and.returnValue({ SessionID: 555 } as any);
      mockScheduleReportingService.reportRecurrenceSet.and.returnValue(of(6837) as any);
    });

    const baseRequest = (overrides: object = {}) => ({
      reportName: 'MyReport',
      userReportName: 'My Custom Report',
      reportType: 'ReporTrack',
      startDate: '7/27/2026',
      startTime: '08:00',
      recipients: [
        { id: 10, name: 'A', sendEmail: true },
        { id: 20, name: 'B', sendEmail: false },
      ],
      ...overrides,
    });

    it('should return the recurrence OID emitted by reportRecurrenceSet', () => {
      let oid: number | undefined;
      service.scheduleReport(baseRequest() as any).subscribe((o) => (oid = o));
      expect(oid).toBe(6837);
    });

    it('should tilde-encode recipient OIDs and mail-alert flags, using the last OID as Recipient.OID', () => {
      service.scheduleReport(baseRequest() as any).subscribe();

      const body = mockScheduleReportingService.reportRecurrenceSet.calls.mostRecent().args[0] as any;
      expect(body.Recipient.Name).toBe('10~20');
      expect(body.Recipient.OID).toBe(20);
      expect(body.MailAlert).toBe('True~False');
    });

    it('should drop recipients whose id is not greater than 0', () => {
      service
        .scheduleReport(baseRequest({ recipients: [{ id: 0, name: 'X', sendEmail: true }, { id: 10, name: 'A', sendEmail: true }] }) as any)
        .subscribe();

      const body = mockScheduleReportingService.reportRecurrenceSet.calls.mostRecent().args[0] as any;
      expect(body.Recipient.Name).toBe('10');
      expect(body.MailAlert).toBe('True');
    });

    it('should build a single-occurrence recurrence when none is supplied', () => {
      service.scheduleReport(baseRequest() as any).subscribe();

      const body = mockScheduleReportingService.reportRecurrenceSet.calls.mostRecent().args[0] as any;
      expect(body.Recrobj.StartDate).toBe('7/27/2026');
      expect(body.Recrobj.EndDate).toBe('7/27/2026');
      expect(body.Recrobj.EndAfterOccurences).toBe(1);
      expect(body.ListOfDates.Strings).toEqual(['7/27/2026']);
    });

    it('should use the supplied recurrence and schedule dates when provided', () => {
      const recurrence = { StartDate: '7/27/2026', EndDate: '8/27/2026', EndAfterOccurences: 5 } as any;
      service
        .scheduleReport(baseRequest({ recurrence, scheduleDates: ['7/27/2026', '8/3/2026'] }) as any)
        .subscribe();

      const body = mockScheduleReportingService.reportRecurrenceSet.calls.mostRecent().args[0] as any;
      expect(body.Recrobj).toBe(recurrence);
      expect(body.ListOfDates.Strings).toEqual(['7/27/2026', '8/3/2026']);
    });

    it('should default SessionId to 0 when getMidasUser returns null', () => {
      mockCommonPropertiesService.getMidasUser.and.returnValue(null);
      service.scheduleReport(baseRequest() as any).subscribe();

      const body = mockScheduleReportingService.reportRecurrenceSet.calls.mostRecent().args[0] as any;
      expect(body.SessionId).toBe(0);
    });
  });

  // ─── indicator scheduling passthroughs ─────────────────────────────────────

  describe('indicator scheduling', () => {
    it('insertIndicatorGraphData should append the scheduling fields to the payload', () => {
      mockScheduleReportingService.insertIndicatorGraphData.and.returnValue(of({}) as any);

      service.insertIndicatorGraphData({ Foo: 1 } as any, 6837, 'GraphName', 'IndGraph', true).subscribe();

      const body = mockScheduleReportingService.insertIndicatorGraphData.calls.mostRecent().args[0] as any;
      expect(body.Foo).toBe(1);
      expect(body.SchedRecurrenceOID).toBe(6837);
      expect(body.IndicatorDatesRelative).toBe(true);
      expect(body.IndicatorReportName).toBe('GraphName');
      expect(body.IndicatorReportType).toBe('IndGraph');
    });

    it('insertIndicatorProfileData should append the scheduling fields to the payload', () => {
      mockScheduleReportingService.insertIndicatorProfileData.and.returnValue(of({}) as any);

      service.insertIndicatorProfileData({ Bar: 2 } as any, 42, 'ProfileName', 'IndProfile', false).subscribe();

      const body = mockScheduleReportingService.insertIndicatorProfileData.calls.mostRecent().args[0] as any;
      expect(body.Bar).toBe(2);
      expect(body.SchedRecurrenceOID).toBe(42);
      expect(body.IndicatorDatesRelative).toBe(false);
      expect(body.IndicatorReportName).toBe('ProfileName');
      expect(body.IndicatorReportType).toBe('IndProfile');
    });

    it('getSchedIndicatorGraph should delegate to schedIndicatorGraphGet', () => {
      const resp = { Indicators: [] };
      mockScheduleReportingService.schedIndicatorGraphGet.and.returnValue(of(resp) as any);

      let result: any;
      service.getSchedIndicatorGraph('oid', 'name', 'type').subscribe((r) => (result = r));

      expect(mockScheduleReportingService.schedIndicatorGraphGet).toHaveBeenCalledWith('oid', 'name', 'type');
      expect(result).toBe(resp);
    });

    it('getSchedIndicatorProfile should delegate to schedIndicatorProfileGet', () => {
      const resp = { Profile: {} };
      mockScheduleReportingService.schedIndicatorProfileGet.and.returnValue(of(resp) as any);

      let result: any;
      service.getSchedIndicatorProfile('oid', 'name', 'type').subscribe((r) => (result = r));

      expect(mockScheduleReportingService.schedIndicatorProfileGet).toHaveBeenCalledWith('oid', 'name', 'type');
      expect(result).toBe(resp);
    });
  });

  // ─── startMaintenanceDelete ────────────────────────────────────────────────

  describe('startMaintenanceDelete', () => {
    const makeReport = (overrides: Partial<MaintenanceDeleteReport> = {}): MaintenanceDeleteReport => ({
      compress: false,
      lockID: 0,
      processingStarted: null,
      recurrencePatternOID: '10',
      reportName: 'ptr-ar-2026',
      reportType: 'ReportTrack',
      reportStyle: 1,
      scheduledStart: new Date('2026-01-02T02:15:00'),
      userReportName: 'Avoidable Days - HD',
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      ...overrides,
    });

    // schedReportMaint returns one index-aligned Item per requested occurrence on success.
    const maintSuccess = (count: number) =>
      of({ Items: Array.from({ length: count }, () => ({ Result: {} })) } as any);

    // schedReportsInFuture response. Its ARRAY LENGTH gates the one-time check (length 1 → nothing
    // to cascade → plain confirm) AND its records ARE the all-future delete payload. `singleFuture`
    // is one occurrence; `multiFuture` is a two-occurrence recurring series (mirrors the real API).
    const singleFuture = () =>
      of({ SchedReport: [{ OID: 'future-x', ScheduledStart: '8/2/2026,9:04 PM', IsSchedReportInFuture: true }] }) as any;
    const multiFuture = () =>
      of({
        SchedReport: [
          { OID: '6023||28877', ScheduledStart: '8/2/2026,9:04 PM', IsSchedReportInFuture: true },
          { OID: '6023||28878', ScheduledStart: '8/3/2026,9:04 PM', IsSchedReportInFuture: true },
        ],
      }) as any;

    // reportRecurrenceGet is called AFTER schedReportsInFuture and ONLY decides the popup, mirroring
    // the EDIT flow: one-time (EndAfterOccurences 1, or 0 with no EndDate) → plain confirm; otherwise
    // (combined with a >1 future-occurrence response) → the this-occurrence vs all-future scope modal.
    const recurringPattern = () => of({ EndAfterOccurences: 5, EndDate: null }) as any;
    const oneTimePattern = () => of({ EndAfterOccurences: 1, EndDate: null }) as any;

    const makeRecipients = (count: number = 2): Array<{ oid: string; recipientName: string }> => {
      const all = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
      ];
      return all.slice(0, count);
    };

    beforeEach(() => {
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(oneTimePattern());
    });

    it('should confirm directly (no scope modal) when the recurrence pattern is one-time', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      const confirmRef = { content: { value: 'Delete' }, onHidden } as unknown as BsModalRef;
      mockModalService.show.and.returnValue(confirmRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));

      // Only the confirmation dialog is shown (no recurrence-scope modal).
      expect(mockModalService.show).toHaveBeenCalledTimes(1);
      onHidden.next();

      expect(mockScheduleReportingService.schedReportMaint).toHaveBeenCalled();
      expect(emitted).toEqual(['sr-1']);
    });

    it('should include the report name and formatted date in the non-recurring confirmation message', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' }, onHidden } as unknown as BsModalRef);

      service.startMaintenanceDelete(makeReport(), ['sr-1'], makeRecipients(2)).subscribe();

      const modalConfig = mockModalService.show.calls.mostRecent().args[1] as any;
      const message: string = modalConfig.initialState.message;
      expect(message).not.toContain('undefined');
      expect(message).toContain('Are you sure you want to delete report instances for the selected recipient(s)?');
      expect(message).toContain('Avoidable Days - HD');
      expect(message).toContain('01/02/2026');
      expect(message).not.toMatch(/\d{1,2}:\d{2}:\d{2}/);
      expect(message).not.toContain('2026,');
    });

    it('should show the "all recipients" confirmation wording when every recipient on the row is selected', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' }, onHidden } as unknown as BsModalRef);

      service.startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2'], makeRecipients(2)).subscribe();

      const modalConfig = mockModalService.show.calls.mostRecent().args[1] as any;
      const message: string = modalConfig.initialState.message;
      expect(message).toContain('Are you sure you want to delete report instances for all recipients?');
    });

    it('should show the plain generic confirmation wording for a row with only one recipient (no selection step)', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' }, onHidden } as unknown as BsModalRef);

      service.startMaintenanceDelete(makeReport(), ['sr-1'], makeRecipients(1)).subscribe();

      const modalConfig = mockModalService.show.calls.mostRecent().args[1] as any;
      const message: string = modalConfig.initialState.message;
      expect(message).toContain('Are you sure you want to delete this scheduled report?');
    });

    it('should build the this-occurrence payload from the SELECTED recipient OIDs, not from the schedReportsInFuture output', () => {
      // For this-occurrence the payload OIDs must be the recipient OIDs we passed in — never the
      // future-occurrence OIDs the lookup returned. (All-future is the opposite; see its own test.)
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(3));

      let emitted: string[] | undefined;
      service
        .startMaintenanceDelete(makeReport(), ['6853||36545', '6853||36546', '6853||36547'])
        .subscribe((oids) => (emitted = oids));
      continueClicked.next('this-occurrence');
      // Picking a scope only decides the payload; the standard "Are you sure...?" confirm still gates the delete.
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      const oids = payload.SchobjList.map((e: any) => e.SchedReport[0].OID);
      expect(oids).toEqual(['6853||36545', '6853||36546', '6853||36547']);
      // The lookup's future-occurrence OIDs must NOT leak into the this-occurrence payload.
      expect(oids).not.toContain('6023||28877');
      expect(emitted).toEqual(['6853||36545', '6853||36546', '6853||36547']);
    });

    it('should build the all-future payload from the schedReportsInFuture response occurrences', () => {
      // All-future sends the future occurrences the lookup returned (MOption 3), NOT the selected
      // recipient OIDs — the backend deletes exactly the occurrences schedReportsInFuture resolved.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(2));

      service.startMaintenanceDelete(makeReport(), ['6853||36545']).subscribe();
      continueClicked.next('all-future');
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      const oids = payload.SchobjList.map((e: any) => e.SchedReport[0].OID);
      expect(payload.MOption).toBe(3);
      expect(oids).toEqual(['6023||28877', '6023||28878']);
    });

    it('should delete only the selected recipient’s future occurrences, not the whole series', () => {
      // Regression: schedReportsInFuture returns EVERY recipient's future occurrences in the series,
      // not just the queried one. Selecting one recipient (7148||56994 = Kumar) must delete only
      // Kumar's occurrences (56994/95/96) and leave Sumanth's (56984/85/86) intact — otherwise the
      // all-future delete wipes every recipient. Mirrors the real API response shape.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(
        of({
          SchedReport: [
            { OID: '7148||56984', ScheduledStart: '9/28/2026,5:30 PM', Recipient: { OID: 1605, Name: 'R,Sumanth' }, IsSchedReportInFuture: true },
            { OID: '7148||56985', ScheduledStart: '10/5/2026,5:30 PM', Recipient: { OID: 1605, Name: 'R,Sumanth' }, IsSchedReportInFuture: true },
            { OID: '7148||56986', ScheduledStart: '10/12/2026,5:30 PM', Recipient: { OID: 1605, Name: 'R,Sumanth' }, IsSchedReportInFuture: true },
            { OID: '7148||56994', ScheduledStart: '9/28/2026,5:30 PM', Recipient: { OID: 1500, Name: 'Kumar,Raj' }, IsSchedReportInFuture: true },
            { OID: '7148||56995', ScheduledStart: '10/5/2026,5:30 PM', Recipient: { OID: 1500, Name: 'Kumar,Raj' }, IsSchedReportInFuture: true },
            { OID: '7148||56996', ScheduledStart: '10/12/2026,5:30 PM', Recipient: { OID: 1500, Name: 'Kumar,Raj' }, IsSchedReportInFuture: true },
          ],
        }) as any
      );
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(3));

      service.startMaintenanceDelete(makeReport(), ['7148||56994']).subscribe();
      continueClicked.next('all-future');
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      const oids = payload.SchobjList.map((e: any) => e.SchedReport[0].OID);
      expect(payload.MOption).toBe(3);
      // Only Kumar's occurrences — Sumanth's are left intact.
      expect(oids).toEqual(['7148||56994', '7148||56995', '7148||56996']);
      expect(oids).not.toContain('7148||56984');
    });

    it('should dedupe duplicate future OIDs into a single payload entry', () => {
      // Guard: if two selected recipients resolve to the SAME future occurrence OID, sending it
      // twice would target an already-deleted record on the duplicate. Expect one entry per OID.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(
        of({
          SchedReport: [
            { OID: 'sr-dup', ScheduledStart: '8/2/2026,9:04 PM', IsSchedReportInFuture: true },
            { OID: 'sr-dup', ScheduledStart: '8/2/2026,9:04 PM', IsSchedReportInFuture: true },
          ],
        }) as any
      );
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-dup']).subscribe((oids) => (emitted = oids));
      continueClicked.next('all-future');
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.SchobjList.length).toBe(1);
      expect(payload.SchobjList[0].SchedReport[0].OID).toBe('sr-dup');
      expect(emitted).toEqual(['sr-dup']);
    });

    it('should normalize each occurrence to the non-maintenance SchedReport shape', () => {
      // The payload must carry only the non-maintenance SchedReport fields (report-row values +
      // selected OID) and must not leak the extra fields toSchedReportPayload adds for the lookup
      // input (ReportType, ReportGroupIdentifier, Recipient, …).
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe();
      onHidden.next();

      const entry = (mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any)
        .SchobjList[0].SchedReport[0];
      expect(entry.OID).toBe('sr-1');
      expect(entry.UserReportName).toBe('Avoidable Days - HD');
      expect(entry.ReportName).toBe('ptr-ar-2026');
      expect(entry.RecurrencePatternOID).toBe(10);
      expect(entry.Recipient).toBeUndefined();
      expect(entry.ReportType).toBeUndefined();
      expect(entry.ReportGroupIdentifier).toBeUndefined();
    });

    it('should send ProcessingStarted null (never "NaN/NaN/NaN…") when the report has an Invalid Date', () => {
      // parseApiDate can produce an Invalid Date from placeholder ProcessingStarted strings on
      // future reports; formatting it must not emit a NaN-laden string into the payload.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      service
        .startMaintenanceDelete(makeReport({ processingStarted: new Date('not-a-date') }), ['sr-1'])
        .subscribe();
      onHidden.next();

      const entry = (mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any)
        .SchobjList[0].SchedReport[0];
      expect(entry.ProcessingStarted).toBeNull();
    });

    it('should send MOption 2 and one SchobjList entry per selected recipient for a non-recurring delete', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe();
      onHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(payload.SchobjList.length).toBe(1);
      expect(payload.SchobjList[0].SchedReport[0].OID).toBe('sr-1');
    });

    it('should send MOption 2 with one entry per recipient when multiple recipients are deleted (non-recurring)', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(3));

      let emitted: string[] | undefined;
      service
        .startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2', 'sr-3'])
        .subscribe((oids) => (emitted = oids));
      onHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(payload.SchobjList.length).toBe(3);
      expect(payload.SchobjList.map((e: any) => e.SchedReport[0].OID)).toEqual(['sr-1', 'sr-2', 'sr-3']);
      expect(emitted).toEqual(['sr-1', 'sr-2', 'sr-3']);
    });

    it('should raise a success toast when the delete succeeds', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe();
      onHidden.next();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        jasmine.stringContaining('deleted successfully'),
        'success'
      );
    });

    it('should use the plural "selected recipients" success message when multiple recipients are deleted', () => {
      // The maintenance toast no longer lists recipient names; it reports the scope (single scheduled
      // occurrence) and pluralizes by the number of distinct recipients that succeeded.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(2));

      const recipients = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
      ];
      service.startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2'], recipients).subscribe();
      onHidden.next();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'Scheduled occurrence of report "Avoidable Days - HD" was deleted successfully for the selected recipients.',
        'success'
      );
    });

    it('should use the singular "selected recipient" success message for a single-recipient direct delete', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      service
        .startMaintenanceDelete(makeReport(), ['sr-1'], [{ oid: 'sr-1', recipientName: 'Alice' }])
        .subscribe();
      onHidden.next();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'Scheduled occurrence of report "Avoidable Days - HD" deleted successfully for the selected recipient.',
        'success'
      );
    });

    it('should raise separate success/failure toasts naming the respective recipients on a partial failure', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      // First item fails, second succeeds — index-aligned with the selected OIDs.
      mockScheduleReportingService.schedReportMaint.and.returnValue(
        of({ Items: [{ Result: { MessageError: 'boom' } }, { Result: {} }] }) as any
      );

      const recipients = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
      ];
      let emitted: string[] | undefined;
      service
        .startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2'], recipients)
        .subscribe((oids) => (emitted = oids));
      onHidden.next();

      // Only the succeeding recipient's OID is emitted.
      expect(emitted).toEqual(['sr-2']);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'Scheduled occurrence of report "Avoidable Days - HD" deleted successfully for the selected recipient.',
        'success'
      );
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        'Could not delete the report Avoidable Days - HD for Alice. Please try again',
        'error'
      );
    });

    it('should complete without emitting when the confirmation is cancelled', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' }, onHidden } as unknown as BsModalRef);

      const nextSpy = jasmine.createSpy('next');
      const completeSpy = jasmine.createSpy('complete');
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe({ next: nextSpy, complete: completeSpy });
      onHidden.next();

      expect(mockScheduleReportingService.schedReportMaint).not.toHaveBeenCalled();
      expect(nextSpy).not.toHaveBeenCalled();
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should open the recurrence-scope modal when the pattern is recurring and >1 future occurrence exists', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      mockModalService.show.and.returnValue({ content: { continueClicked } } as unknown as BsModalRef);

      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe();

      // reportRecurrenceGet gates the popup — it must have been consulted after the future lookup.
      expect(mockScheduleReportingService.reportRecurrenceGet).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);
      const modalConfig = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(modalConfig.initialState.modalData.titleLabel).toBe('Delete Scheduled Report');
    });

    it('should still require the standard "Are you sure...?" confirmation after a scope is chosen, and must not delete if it is cancelled', () => {
      // Regression: picking a scope in the recurrence-scope modal and clicking Continue is not
      // itself a delete confirmation — the plain confirm dialog must gate the actual delete too,
      // same as the non-recurring path, regardless of recipient count.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Cancel' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );

      const nextSpy = jasmine.createSpy('next');
      const completeSpy = jasmine.createSpy('complete');
      service
        .startMaintenanceDelete(makeReport(), ['sr-1'])
        .subscribe({ next: nextSpy, complete: completeSpy });
      continueClicked.next('this-occurrence');

      // The plain confirm dialog is the SECOND modal shown, after the scope modal.
      expect(mockModalService.show).toHaveBeenCalledTimes(2);
      const confirmConfig = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(confirmConfig.initialState.message).toContain('Are you sure you want to delete this scheduled report?');
      expect(mockScheduleReportingService.schedReportMaint).not.toHaveBeenCalled();

      confirmOnHidden.next();

      expect(mockScheduleReportingService.schedReportMaint).not.toHaveBeenCalled();
      expect(nextSpy).not.toHaveBeenCalled();
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should still emit the deleted OIDs when the scope modal fires onHidden right after continueClicked (auto-close)', () => {
      // Regression: the scope modal's own onHidden fires once it auto-closes after Continue is
      // clicked, not just on dismiss-without-selecting. That onHidden must NOT complete the
      // observer before confirmMaintenanceDelete's async chain (second confirm → schedReportMaint)
      // gets a chance to emit — otherwise the caller never sees the successful delete result.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const scopeOnHidden = new Subject<void>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked }, onHidden: scopeOnHidden } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(2));

      let emitted: string[] | undefined;
      const completeSpy = jasmine.createSpy('complete');
      service
        .startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2'])
        .subscribe({ next: (oids) => (emitted = oids), complete: completeSpy });

      continueClicked.next('this-occurrence');
      // The scope modal closing itself right after Continue — must be a no-op.
      scopeOnHidden.next();
      confirmOnHidden.next();

      expect(emitted).toEqual(['sr-1', 'sr-2']);
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should send MOption 2 (Delete) with the SELECTED occurrences when scope is this-occurrence', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(2));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1', 'sr-2']).subscribe((oids) => (emitted = oids));
      continueClicked.next('this-occurrence');
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(payload.SchobjList.length).toBe(2);
      // This-occurrence deletes the selected recipient OIDs as-is.
      expect(payload.SchobjList.map((e: any) => e.SchedReport[0].OID)).toEqual(['sr-1', 'sr-2']);
      expect(emitted).toEqual(['sr-1', 'sr-2']);
    });

    it('should send MOption 3 (DeleteAll) with the FUTURE occurrences from schedReportsInFuture when scope is all-future', () => {
      // All-future differs from this-occurrence by MOption AND payload: the SchobjList is the future
      // occurrences the lookup returned (the whole future series), not the selected recipient OIDs.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const continueClicked = new Subject<'this-occurrence' | 'all-future'>();
      const confirmOnHidden = new Subject<void>();
      mockModalService.show.and.returnValues(
        { content: { continueClicked } } as unknown as BsModalRef,
        { content: { value: 'Delete' }, onHidden: confirmOnHidden } as unknown as BsModalRef
      );
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(2));

      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe();
      continueClicked.next('all-future');
      confirmOnHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(3);
      expect(payload.SchobjList.length).toBe(2);
      expect(payload.SchobjList.map((e: any) => e.SchedReport[0].OID)).toEqual(['6023||28877', '6023||28878']);
    });

    it('should confirm directly (no scope modal) when a single future occurrence exists even for a recurring pattern', () => {
      // The one-time gate also fires when schedReportsInFuture returns exactly one occurrence:
      // there is nothing further to cascade, so no scope modal — just the plain confirm.
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(recurringPattern());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(payload.SchobjList[0].SchedReport[0].OID).toBe('sr-1');
      expect(emitted).toEqual(['sr-1']);
    });

    it('should fall back to the confirm path when reportRecurrenceGet errors', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(multiFuture());
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(throwError(() => new Error('pattern failed')));
      spyOn(console, 'error');
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      expect(console.error).toHaveBeenCalled();
      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(emitted).toEqual(['sr-1']);
    });

    it('should confirm directly when the recurrence pattern is one-time (even if the future lookup is empty)', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(of({ SchedReport: [] }) as any);
      // Default reportRecurrenceGet stub is one-time → confirm path, no scope modal.
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0] as any;
      expect(payload.MOption).toBe(2);
      expect(payload.SchobjList[0].SchedReport[0].OID).toBe('sr-1');
      expect(emitted).toEqual(['sr-1']);
    });

    it('should treat a failed future lookup as non-recurring and confirm directly', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(
        throwError(() => new Error('lookup failed'))
      );
      spyOn(console, 'error');
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(maintSuccess(1));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      expect(console.error).toHaveBeenCalled();
      expect(emitted).toEqual(['sr-1']);
    });

    it('should emit an empty array and raise a failure toast when schedReportMaint reports an error item', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(
        of({ Items: [{ Result: { MessageError: 'boom' } }] }) as any
      );

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      expect(emitted).toEqual([]);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        jasmine.stringContaining('Could not delete the report'),
        'error'
      );
    });

    it('should emit an empty array and raise a failure toast when schedReportMaint throws', () => {
      mockScheduleReportingService.schedReportsInFuture.and.returnValue(singleFuture());
      spyOn(console, 'error');
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' }, onHidden } as unknown as BsModalRef);
      mockScheduleReportingService.schedReportMaint.and.returnValue(throwError(() => new Error('server error')));

      let emitted: string[] | undefined;
      service.startMaintenanceDelete(makeReport(), ['sr-1']).subscribe((oids) => (emitted = oids));
      onHidden.next();

      expect(emitted).toEqual([]);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        jasmine.stringContaining('Could not delete the report'),
        'error'
      );
    });
  });
});
