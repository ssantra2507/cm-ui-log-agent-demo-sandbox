/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ScheduledReportService } from './scheduled-report.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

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
});
