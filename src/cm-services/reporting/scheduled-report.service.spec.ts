/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ScheduledReportService } from './scheduled-report.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { LockingService } from 'src/cm-services/core/locking.service';

describe('ScheduledReportService', () => {
  let service: ScheduledReportService;
  let mockScheduleReportingService: jasmine.SpyObj<ScheduleReportingService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;

  beforeEach(() => {
    mockScheduleReportingService = jasmine.createSpyObj('ScheduleReportingService', [
      'schedReportsPost',
      'schedReportOpen',
      'schedReportExportExcel',
      'schedReportExportText',
      'serverTimeGet',
    ]);
    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getMidasUser']);

    TestBed.configureTestingModule({
      providers: [
        ScheduledReportService,
        { provide: ScheduleReportingService, useValue: mockScheduleReportingService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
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
    let mockModalService: jasmine.SpyObj<BsModalService>;
    let mockLockingService: jasmine.SpyObj<LockingService>;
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
      mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
      mockModalService.show.and.returnValue(mockModalRef as any);
      mockLockingService = jasmine.createSpyObj('LockingService', ['removeLock']);

      // Rebuild the spy with the additional methods needed for initiateEditFlow
      mockScheduleReportingService = jasmine.createSpyObj('ScheduleReportingService', [
        'schedReportsPost',
        'schedReportOpen',
        'schedReportExportExcel',
        'schedReportExportText',
        'serverTimeGet',
        'schedReportGet',
        'reportRecurrenceGet',
      ]);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          ScheduledReportService,
          { provide: ScheduleReportingService, useValue: mockScheduleReportingService },
          { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
          { provide: BsModalService, useValue: mockModalService },
          { provide: LockingService, useValue: mockLockingService },
        ],
      });
      service = TestBed.inject(ScheduledReportService);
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
      (mockModalRef as any).content = { continueClicked: { subscribe: jasmine.createSpy() }, onHidden: of(null) };
      mockModalRef.onHidden = of(null) as any;

      service.initiateEditFlow('1001', 'Report').subscribe();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should build recipientList from report.Recipient', () => {
      mockScheduleReportingService.schedReportGet.and.returnValue(of(makeReport()) as any);
      mockScheduleReportingService.reportRecurrenceGet.and.returnValue(of(makeRecurrence({ EndAfterOccurences: 1 })) as any);

      let result: any;
      service.initiateEditFlow('1001', 'Report').subscribe((r) => (result = r));

      expect(result?.recipientList.length).toBe(1);
      expect(result?.recipientList[0].Recipient?.OID).toBe(1603);
      expect(result?.recipientList[0].Recipient?.Name).toBe('Dinesh,V');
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
  });
});
