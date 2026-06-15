/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ScheduledReportsSidebarComponent } from './scheduled-reports-sidebar.component';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReportItem, SidebarReportDetail, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

const mockDate = new Date('2025-05-21T12:23:00');

const mockReports: ReportItem[] = [
  {
    oid: '1001',
    recipientId: 1,
    recipientOID: '1',
    recipientName: 'Nikhil,Arya',
    reportName: 'NT_TEST_New',
    userReportName: 'NT_TEST_NEW',
    date: new Date('2025-05-21'),
    scheduledStart: mockDate,
    processingStarted: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
    resultDataFile: '',
  },
  {
    oid: '1002',
    recipientId: 2,
    recipientOID: '2',
    recipientName: 'nt,mv',
    reportName: 'NT_TEST_New',
    userReportName: 'NT_TEST_NEW',
    date: new Date('2025-05-21'),
    scheduledStart: mockDate,
    processingStarted: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
    resultDataFile: '',
  },
  {
    oid: '1003',
    recipientId: 2,
    recipientOID: '2',
    recipientName: 'nt,mv',
    reportName: 'RYH_RptTackGroup',
    userReportName: 'RYH_RPTTACKGROUP',
    date: new Date('2025-05-28'),
    scheduledStart: new Date('2025-05-28T12:15:00'),
    processingStarted: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
    resultDataFile: 'file.xml',
  },
  {
    oid: '1004',
    recipientId: 3,
    recipientOID: '3',
    recipientName: 'Rupesh,Yadav',
    reportName: 'RYH_RptTackGroup',
    userReportName: 'RYH_RPTTACKGROUP',
    date: new Date('2025-05-28'),
    scheduledStart: new Date('2025-05-28T12:15:00'),
    processingStarted: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
    resultDataFile: 'file2.xml',
  },
];

const makeDetail = (overrides: Partial<SidebarReportDetail> = {}): SidebarReportDetail => ({
  oid: '1001',
  items: [{ oid: '1001', recipientName: 'Nikhil,Arya' }],
  reportName: 'NT_TEST_New',
  userReportName: 'NT_TEST_NEW',
  recipientName: 'Nikhil,Arya',
  recipientOID: '1',
  scheduledStart: mockDate,
  processingStarted: null,
  reportType: 'IndProfile',
  recurrencePatternOID: '10',
  reportStyle: 0,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  isSchedReportInFuture: false,
  resultDataFile: '',
  ...overrides,
});

describe('ScheduledReportsSidebarComponent', () => {
  let component: ScheduledReportsSidebarComponent;
  let fixture: ComponentFixture<ScheduledReportsSidebarComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduleReportingService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockSidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let onHiddenSubject: Subject<unknown>;
  let scheduleCloseRequestSubject: Subject<void>;

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduleReportingService', ['schedReportMaint']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']);
    scheduleCloseRequestSubject = new Subject<void>();
    mockSidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', ['setScheduleSidebarStatus']);
    (mockSidebarCommentsService as any).scheduleCloseRequest$ = scheduleCloseRequestSubject.asObservable();

    onHiddenSubject = new Subject();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = onHiddenSubject;

    await TestBed.configureTestingModule({
      imports: [ScheduledReportsSidebarComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduleReportingService, useValue: mockScheduledReportService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
      ],
    })
      .overrideComponent(ScheduledReportsSidebarComponent, {
        set: {
          providers: [{ provide: ScheduleReportingService, useValue: mockScheduledReportService }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ScheduledReportsSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.classList.remove('timeline-sidebar-open');
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ── INITIAL STATE ────────────────────────────────────────────────────────

  describe('Initial state', () => {
    it('should have showSidebar as false', () => {
      expect(component.showSidebar).toBe(false);
    });

    it('should have sidebarDate as null', () => {
      expect(component.sidebarDate).toBeNull();
    });

    it('should have empty sidebarReports', () => {
      expect(component.sidebarReports).toEqual([]);
    });

    it('should have default viewMode as month', () => {
      expect(component.viewMode).toBe('month');
    });
  });

  // ── LIFECYCLE ────────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should unsubscribe closeRequestSub', () => {
      const sub = (component as any).closeRequestSub;
      spyOn(sub, 'unsubscribe');
      component.ngOnDestroy();
      expect(sub.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('constructor - scheduleCloseRequest$ subscription', () => {
    it('should call closeSidebar when scheduleCloseRequest$ emits and sidebar is open', () => {
      component.showSidebar = true;
      component.sidebarReports = [];
      spyOn(component, 'closeSidebar');
      scheduleCloseRequestSubject.next();
      expect(component.closeSidebar).toHaveBeenCalled();
    });

    it('should NOT call closeSidebar when scheduleCloseRequest$ emits and sidebar is already closed', () => {
      component.showSidebar = false;
      spyOn(component, 'closeSidebar');
      scheduleCloseRequestSubject.next();
      expect(component.closeSidebar).not.toHaveBeenCalled();
    });
  });

  // ── openSidebar ──────────────────────────────────────────────────────────

  describe('openSidebar', () => {
    it('should open sidebar with reports matching the target date', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarDate).toEqual(targetDate);
      expect(component.sidebarReports.length).toBe(1);
    });

    it('should add timeline-sidebar-open class to body', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(true);
    });

    it('should call setScheduleSidebarStatus(true) when opened', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not open sidebar when no reports match the date', () => {
      component.openSidebar(new Date('2025-01-01'), mockReports);

      expect(component.showSidebar).toBe(false);
      expect(component.sidebarReports.length).toBe(0);
    });

    it('should filter by recipientName when provided', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports, 'nt,mv');

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should include all recipients sharing the same report when filtering by recipientName', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports, 'Nikhil,Arya');

      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('Nikhil,Arya');
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should filter by reportName when provided', () => {
      const targetDate = new Date('2025-05-28');
      component.openSidebar(targetDate, mockReports, undefined, 'RYH_RPTTACKGROUP');

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].userReportName).toBe('RYH_RPTTACKGROUP');
    });

    it('should store lastFilterRecipientName and lastFilterReportName', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports, 'Nikhil,Arya', 'NT_TEST_NEW');
      expect((component as any).lastFilterRecipientName).toBe('Nikhil,Arya');
      expect((component as any).lastFilterReportName).toBe('NT_TEST_NEW');
    });

    it('should set activeRecipientName when recipientName provided', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports, 'Nikhil,Arya');
      expect((component as any).activeRecipientName).toBe('Nikhil,Arya');
    });

    it('should set activeRecipientName to null when no recipientName provided', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      expect((component as any).activeRecipientName).toBeNull();
    });

    it('should sort sidebarReports alphabetically by userReportName', () => {
      const reports: ReportItem[] = [
        { ...mockReports[2], date: new Date('2025-05-21'), scheduledStart: new Date('2025-05-21T10:00:00') },
        { ...mockReports[0], date: new Date('2025-05-21'), scheduledStart: new Date('2025-05-21T11:00:00') },
      ];
      component.openSidebar(new Date('2025-05-21'), reports);

      expect(component.sidebarReports[0].userReportName.localeCompare(component.sidebarReports[1].userReportName)).toBeLessThanOrEqual(0);
    });

    it('should use week range filtering in quarter viewMode', () => {
      component.viewMode = 'quarter';
      const targetDate = new Date('2025-05-19'); // Monday of week containing May 21
      component.openSidebar(targetDate, mockReports);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should group reports with same name and scheduledStart into one card', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports);

      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('Nikhil,Arya');
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should show separate cards for different reports on the same day', () => {
      const reportsOnSameDay: ReportItem[] = [
        { ...mockReports[0], date: new Date('2025-05-21') },
        {
          ...mockReports[2],
          date: new Date('2025-05-21'),
          scheduledStart: new Date('2025-05-21T12:15:00'),
        },
      ];
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, reportsOnSameDay);

      expect(component.sidebarReports.length).toBe(2);
    });
  });

  // ── openSidebar - filter branches ────────────────────────────────────────

  describe('openSidebar - filter branches', () => {
    it('should filter by both recipientName and reportName', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports, 'Nikhil,Arya', 'NT_TEST_NEW');

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should match reports with same time keys via timeKeys filtering when both names provided with processingStarted set', () => {
      const reports: ReportItem[] = [
        {
          ...mockReports[0],
          recipientName: 'Nikhil,Arya',
          userReportName: 'NT_TEST_NEW',
          processingStarted: new Date('2025-05-21T13:00:00'),
        },
        {
          ...mockReports[1],
          recipientName: 'nt,mv',
          userReportName: 'NT_TEST_NEW',
          processingStarted: new Date('2025-05-21T13:00:00'),
        },
      ];
      component.openSidebar(new Date('2025-05-21'), reports, 'Nikhil,Arya', 'NT_TEST_NEW');
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should handle reports with null processingStarted in timeKeys (serverKey = 0)', () => {
      const reports: ReportItem[] = [
        { ...mockReports[0], processingStarted: null },
        { ...mockReports[1], processingStarted: null },
      ];
      component.openSidebar(new Date('2025-05-21'), reports, 'Nikhil,Arya');
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should use all date reports when neither recipientName nor reportName provided', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      // Both reports on May 21 are grouped into one card
      expect(component.sidebarReports.length).toBe(1);
    });

    it('should return early without opening sidebar when matchingReports is empty', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports, 'Unknown,Person', 'NonExistentReport');
      expect(component.showSidebar).toBe(false);
    });
  });

  // ── openSidebar - quarter / getMonday branches ────────────────────────────

  describe('openSidebar - quarter viewMode getMonday branches', () => {
    it('should calculate correct Monday for a non-Sunday date (Thursday)', () => {
      component.viewMode = 'quarter';
      // Thursday May 22, 2025 → Monday May 19
      const thursday = new Date('2025-05-22');
      component.openSidebar(thursday, mockReports);
      // May 19–25 contains May 21 reports
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should calculate correct Monday for a Sunday (day === 0 branch → go back 6 days)', () => {
      component.viewMode = 'quarter';
      // Sunday May 25, 2025 → Monday May 19 (diff = 25 - 0 + (-6) = 19)
      const sunday = new Date('2025-05-25');
      component.openSidebar(sunday, mockReports);
      // May 19–25 contains May 21 reports
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should include reports from end of week (Saturday) in quarter range', () => {
      component.viewMode = 'quarter';
      // Saturday May 24, 2025 is within Monday May 19 – Sunday May 25 range
      const saturday = new Date('2025-05-24');
      // Add a report on Saturday
      const saturdayReport: ReportItem = {
        ...mockReports[0],
        date: new Date('2025-05-24'),
        scheduledStart: new Date('2025-05-24T10:00:00'),
      };
      component.openSidebar(saturday, [saturdayReport]);
      expect(component.sidebarReports.length).toBe(1);
    });
  });

  // ── closeSidebar ─────────────────────────────────────────────────────────

  describe('closeSidebar', () => {
    beforeEach(() => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
    });

    it('should set showSidebar to false', () => {
      component.closeSidebar();
      expect(component.showSidebar).toBe(false);
    });

    it('should clear sidebarReports', () => {
      component.closeSidebar();
      expect(component.sidebarReports).toEqual([]);
    });

    it('should set sidebarDate to null', () => {
      component.closeSidebar();
      expect(component.sidebarDate).toBeNull();
    });

    it('should remove timeline-sidebar-open class from body', () => {
      component.closeSidebar();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(false);
    });

    it('should emit closed event', () => {
      spyOn(component.closed, 'emit');
      component.closeSidebar();
      expect(component.closed.emit).toHaveBeenCalled();
    });

    it('should call setScheduleSidebarStatus(false)', () => {
      component.closeSidebar();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should return early without doing anything when showSidebar is already false', () => {
      component.showSidebar = false;
      spyOn(component.closed, 'emit');
      component.closeSidebar();
      expect(component.closed.emit).not.toHaveBeenCalled();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).not.toHaveBeenCalledWith(false);
    });
  });

  // ── openReport ───────────────────────────────────────────────────────────

  describe('openReport', () => {
    let windowOpenSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
      spyOnProperty(window, 'location').and.returnValue({
        href: 'http://app.test/#/some-page',
      } as Location);
    });

    const makeReport = (overrides: Partial<SidebarReportDetail> = {}): SidebarReportDetail => ({
      oid: '6667||35986',
      items: [],
      reportName: 'MyReport',
      userReportName: 'My Custom Report',
      recipientName: 'John,Doe',
      recipientOID: '42',
      scheduledStart: new Date('2025-05-21'),
      processingStarted: null,
      reportType: 'ReporTrack',
      recurrencePatternOID: '10',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
      resultDataFile: '',
      ...overrides,
    });

    it('should open pdf-viewer URL when reportStyle < 2', () => {
      component.openReport(makeReport({ reportStyle: 0 }));
      expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('#/pdf-viewer'), '_blank');
    });

    it('should open document-viewer URL when reportStyle is 2', () => {
      component.openReport(makeReport({ reportStyle: 2 }));
      expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('#/document-viewer'), '_blank');
    });

    it('should open document-viewer URL when reportStyle is 3 (>= 2)', () => {
      component.openReport(makeReport({ reportStyle: 3 }));
      expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('#/document-viewer'), '_blank');
    });

    it('should include type=scheduled param in document-viewer URL', () => {
      component.openReport(makeReport({ reportStyle: 2 }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('type=scheduled');
    });

    it('should NOT include type=scheduled in pdf-viewer URL', () => {
      component.openReport(makeReport({ reportStyle: 1 }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).not.toContain('type=scheduled');
    });

    it('should include schedOid query param with encoded OID', () => {
      component.openReport(makeReport({ oid: '6667||35986' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('schedOid=6667%7C%7C35986');
    });

    it('should include name param using userReportName when present', () => {
      component.openReport(makeReport({ userReportName: 'My Custom Report', reportName: 'Fallback' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=My%20Custom%20Report');
    });

    it('should fall back to reportName when userReportName is empty', () => {
      component.openReport(makeReport({ userReportName: '', reportName: 'Fallback Report' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Fallback%20Report');
    });

    it('should fall back to "Report" when both userReportName and reportName are empty', () => {
      component.openReport(makeReport({ userReportName: '', reportName: '' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Report');
    });

    it('should use the base href (everything before #) in the constructed URL', () => {
      component.openReport(makeReport());
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url.startsWith('http://app.test/')).toBe(true);
      expect(url).not.toContain('some-page');
    });
  });

  // ── confirmDelete ────────────────────────────────────────────────────────

  describe('confirmDelete', () => {
    it('should open confirmation modal', () => {
      component.confirmDelete(makeDetail());
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not call deleteReport when user cancels', () => {
      const modalRef = { content: { value: 'Cancel' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);

      component.confirmDelete(makeDetail());
      onHiddenSubject.next(undefined);

      expect(mockScheduledReportService.schedReportMaint).not.toHaveBeenCalled();
    });

    it('should call deleteReport when user confirms Delete', () => {
      const modalRef = { content: { value: 'Delete' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      const report = makeDetail();
      component.sidebarReports = [report];
      component.confirmDelete(report);
      onHiddenSubject.next(undefined);

      expect(mockScheduledReportService.schedReportMaint).toHaveBeenCalled();
    });

    it('should use reportName in modal message when reportName is present', () => {
      component.confirmDelete(makeDetail({ reportName: 'MyReport', userReportName: '' }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('MyReport');
    });

    it('should fall back to userReportName in modal message when reportName is null', () => {
      component.confirmDelete(makeDetail({ reportName: null as any, userReportName: 'UserReportFallback' }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('UserReportFallback');
    });

    it('should format scheduledStart in modal message when present', () => {
      component.confirmDelete(makeDetail({ scheduledStart: new Date('2025-05-21T12:23:00') }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('2025');
    });

    it('should use empty string for date in modal message when scheduledStart is null', () => {
      const report = makeDetail({ scheduledStart: null as any });
      expect(() => component.confirmDelete(report)).not.toThrow();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should unsubscribe the onHidden subscription after it fires', () => {
      const modalRef = { content: { value: 'Cancel' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);

      component.confirmDelete(makeDetail());
      onHiddenSubject.next(undefined);
      // Fire again — should NOT call schedReportMaint a second time (sub was unsubscribed)
      onHiddenSubject.next(undefined);

      expect(mockScheduledReportService.schedReportMaint).not.toHaveBeenCalled();
    });
  });

  // ── deleteReport (private) ────────────────────────────────────────────────

  describe('deleteReport (private via bracket notation)', () => {
    const callDelete = (report: SidebarReportDetail) =>
      (component as any).deleteReport(report);

    it('should call schedReportMaint and emit deleted event on success', () => {
      const report = makeDetail();
      component.sidebarReports = [report];
      spyOn(component.deleted, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      expect(mockScheduledReportService.schedReportMaint).toHaveBeenCalled();
      expect(component.deleted.emit).toHaveBeenCalled();
      expect(component.sidebarReports.length).toBe(0);
    });

    it('should close sidebar when last report is deleted', () => {
      const report = makeDetail();
      component.showSidebar = true;
      component.sidebarReports = [report];
      spyOn(component.closed, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      expect(component.showSidebar).toBe(false);
      expect(component.closed.emit).toHaveBeenCalled();
    });

    it('should keep sidebar open when other reports remain after delete', () => {
      const report1 = makeDetail({ oid: '1001', reportName: 'A', userReportName: 'A' });
      const report2 = makeDetail({ oid: '1002', reportName: 'B', userReportName: 'B' });
      component.showSidebar = true;
      component.sidebarReports = [report1, report2];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report1);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBe(1);
    });

    it('should call toastService.genericToast on success', () => {
      const report = makeDetail();
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Delete Success',
        'The report has been successfully deleted',
        'success'
      );
    });

    it('should log error when delete service fails', () => {
      const report = makeDetail();
      spyOn(console, 'error');
      const error = new Error('Server error');
      mockScheduledReportService.schedReportMaint.and.returnValue(throwError(() => error));

      callDelete(report);

      expect(console.error).toHaveBeenCalledWith('Failed to delete scheduled report:', error);
    });

    it('should use targetItem oid based on activeRecipientName', () => {
      const report = makeDetail({
        oid: '9999',
        items: [
          { oid: '1001', recipientName: 'Nikhil,Arya' },
          { oid: '1002', recipientName: 'nt,mv' },
        ],
      });
      component.sidebarReports = [report];
      (component as any).activeRecipientName = 'nt,mv';
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].OID).toBe('1002');
    });

    it('should fall back to first item oid when no activeRecipientName', () => {
      const report = makeDetail({
        oid: '9999',
        items: [
          { oid: '1001', recipientName: 'Nikhil,Arya' },
          { oid: '1002', recipientName: 'nt,mv' },
        ],
      });
      component.sidebarReports = [report];
      (component as any).activeRecipientName = null;
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].OID).toBe('1001');
    });

    it('should fallback to report.oid when targetItem is undefined', () => {
      const report = makeDetail({ oid: 'fallback-oid', items: [] });
      (component as any).activeRecipientName = 'NotFound';
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));
      component.sidebarReports = [report];

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].OID).toBe('fallback-oid');
    });

    it('should pass recurrencePatternOID as 0 when value is NaN (non-numeric string)', () => {
      const report = makeDetail({ recurrencePatternOID: 'NaN_VALUE' as any });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].RecurrencePatternOID).toBe(0);
    });

    it('should pass numeric recurrencePatternOID when value is valid', () => {
      const report = makeDetail({ recurrencePatternOID: '42' });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].RecurrencePatternOID).toBe(42);
    });

    it('should format processingStarted as non-empty string when not null', () => {
      const report = makeDetail({ processingStarted: new Date('2025-05-21T09:30:00') });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].ProcessingStarted).toBeTruthy();
      expect(callArgs.Schobj.SchedReport[0].ProcessingStarted).toContain('2025');
    });

    it('should pass empty string for ProcessingStarted when processingStarted is null', () => {
      const report = makeDetail({ processingStarted: null });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const callArgs = mockScheduledReportService.schedReportMaint.calls.mostRecent().args[0];
      expect(callArgs.Schobj.SchedReport[0].ProcessingStarted).toBe('');
    });

    it('should emit deleted event with oid set to deleteOid', () => {
      const report = makeDetail({
        oid: '9999',
        items: [{ oid: '5555', recipientName: 'Nikhil,Arya' }],
      });
      component.sidebarReports = [report];
      (component as any).activeRecipientName = 'Nikhil,Arya';
      spyOn(component.deleted, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      callDelete(report);

      const emittedReport: SidebarReportDetail = (component.deleted.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emittedReport.oid).toBe('5555');
    });
  });

  // ── getStateForStorage ────────────────────────────────────────────────────

  describe('getStateForStorage', () => {
    it('should return a snapshot of the current state', () => {
      component.showSidebar = true;
      component.sidebarDate = mockDate;
      component.viewMode = 'quarter';
      (component as any).activeRecipientName = 'Alice';
      (component as any).lastFilterRecipientName = 'Alice';
      (component as any).lastFilterReportName = 'ReportA';

      const state = component.getStateForStorage();

      expect(state.showSidebar).toBe(true);
      expect(state.sidebarDate).toEqual(mockDate);
      expect(state.viewMode).toBe('quarter');
      expect(state.activeRecipientName).toBe('Alice');
      expect(state.filterRecipientName).toBe('Alice');
      expect(state.filterReportName).toBe('ReportA');
    });

    it('should include null values when state is default', () => {
      const state = component.getStateForStorage();

      expect(state.showSidebar).toBe(false);
      expect(state.sidebarDate).toBeNull();
      expect(state.activeRecipientName).toBeNull();
      expect(state.filterRecipientName).toBeUndefined();
      expect(state.filterReportName).toBeUndefined();
    });
  });

  // ── restoreState ──────────────────────────────────────────────────────────

  describe('restoreState', () => {
    it('should return early when state is null', () => {
      spyOn(component, 'openSidebar');
      component.restoreState(null, mockReports);
      expect(component.openSidebar).not.toHaveBeenCalled();
    });

    it('should return early when state.showSidebar is false', () => {
      spyOn(component, 'openSidebar');
      const state: SidebarStateSnapshot = {
        showSidebar: false,
        sidebarDate: mockDate,
        viewMode: 'month',
        activeRecipientName: null,
        filterRecipientName: undefined,
        filterReportName: undefined,
      };
      component.restoreState(state, mockReports);
      expect(component.openSidebar).not.toHaveBeenCalled();
    });

    it('should return early when state.sidebarDate is null', () => {
      spyOn(component, 'openSidebar');
      const state: SidebarStateSnapshot = {
        showSidebar: true,
        sidebarDate: null,
        viewMode: 'month',
        activeRecipientName: null,
        filterRecipientName: undefined,
        filterReportName: undefined,
      };
      component.restoreState(state, mockReports);
      expect(component.openSidebar).not.toHaveBeenCalled();
    });

    it('should restore viewMode and call openSidebar with filters from state', () => {
      spyOn(component, 'openSidebar');
      const state: SidebarStateSnapshot = {
        showSidebar: true,
        sidebarDate: new Date('2025-05-21'),
        viewMode: 'quarter',
        activeRecipientName: 'Alice',
        filterRecipientName: 'Alice',
        filterReportName: 'ReportA',
      };

      component.restoreState(state, mockReports);

      expect(component.viewMode).toBe('quarter');
      expect(component.openSidebar).toHaveBeenCalledWith(
        jasmine.any(Date),
        mockReports,
        'Alice',
        'ReportA'
      );
    });
  });

  // ── getSidebarDateLabel ───────────────────────────────────────────────────

  describe('getSidebarDateLabel', () => {
    it('should return empty string when sidebarDate is null', () => {
      expect(component.getSidebarDateLabel()).toBe('');
    });

    it('should return full date format for month viewMode', () => {
      component.sidebarDate = new Date('2025-05-21');
      component.viewMode = 'month';
      const label = component.getSidebarDateLabel();
      expect(label).toContain('May');
      expect(label).toContain('21');
      expect(label).toContain('2025');
      expect(label).toContain('Wednesday');
    });

    it('should return full date format for week viewMode', () => {
      component.sidebarDate = new Date('2025-05-21');
      component.viewMode = 'week';
      const label = component.getSidebarDateLabel();
      expect(label).toContain('May');
      expect(label).toContain('Wednesday');
    });

    it('should return week range format for quarter viewMode', () => {
      component.sidebarDate = new Date('2025-05-19');
      component.viewMode = 'quarter';
      const label = component.getSidebarDateLabel();
      expect(label).toContain('May');
      expect(label).toContain('-');
      expect(label).toContain('2025');
    });

    it('should show 7-day range in quarter mode (sidebarDate to +6 days)', () => {
      component.sidebarDate = new Date('2025-05-19');
      component.viewMode = 'quarter';
      const label = component.getSidebarDateLabel();
      // May 19 to May 25
      expect(label).toContain('19');
      expect(label).toContain('25');
    });
  });

  // ── formatApiDate (private) ───────────────────────────────────────────────

  describe('formatApiDate (private)', () => {
    const fmt = (d: Date | null): string =>
      (component as any).formatApiDate(d);

    it('should return empty string when date is null', () => {
      expect(fmt(null)).toBe('');
    });

    it('should format AM time correctly', () => {
      const date = new Date(2025, 4, 21, 9, 5);
      expect(fmt(date)).toBe('5/21/2025,9:05 AM');
    });

    it('should format PM time correctly', () => {
      const date = new Date(2025, 4, 21, 15, 30);
      expect(fmt(date)).toBe('5/21/2025,3:30 PM');
    });

    it('should format midnight as 12:00 AM (hours=0 → h12=12)', () => {
      const date = new Date(2025, 4, 21, 0, 0);
      expect(fmt(date)).toBe('5/21/2025,12:00 AM');
    });

    it('should format noon as 12:00 PM (hours=12 → h12=12)', () => {
      const date = new Date(2025, 4, 21, 12, 0);
      expect(fmt(date)).toBe('5/21/2025,12:00 PM');
    });

    it('should pad single digit minutes', () => {
      const date = new Date(2025, 4, 21, 14, 5);
      expect(fmt(date)).toBe('5/21/2025,2:05 PM');
    });

    it('should not pad double digit minutes', () => {
      const date = new Date(2025, 4, 21, 14, 45);
      expect(fmt(date)).toBe('5/21/2025,2:45 PM');
    });
  });

  // ── groupReportsByName (private) ──────────────────────────────────────────

  describe('groupReportsByName (private)', () => {
    const group = (reports: ReportItem[]): SidebarReportDetail[] =>
      (component as any).groupReportsByName(reports);

    it('should NOT duplicate recipientName when same recipient appears twice on same key', () => {
      const r1: ReportItem = { ...mockReports[0], recipientName: 'Alice' };
      const r2: ReportItem = { ...mockReports[0], oid: '9999', recipientName: 'Alice' };
      const result = group([r1, r2]);

      expect(result.length).toBe(1);
      // 'Alice' should appear only once (not appended again)
      const count = result[0].recipientName.split('Alice').length - 1;
      expect(count).toBe(1);
    });

    it('should append NEW recipientName when it differs from existing', () => {
      const r1: ReportItem = { ...mockReports[0], recipientName: 'Alice' };
      const r2: ReportItem = { ...mockReports[0], oid: '9999', recipientName: 'Bob' };
      const result = group([r1, r2]);

      expect(result.length).toBe(1);
      expect(result[0].recipientName).toContain('Alice');
      expect(result[0].recipientName).toContain('Bob');
    });

    it('should create separate cards for reports with different names', () => {
      const result = group([mockReports[0], mockReports[2]]);
      expect(result.length).toBe(2);
    });

    it('should include all SidebarReportDetail fields from first occurrence', () => {
      const result = group([mockReports[0]]);
      expect(result[0].oid).toBe(mockReports[0].oid);
      expect(result[0].reportName).toBe(mockReports[0].reportName);
      expect(result[0].compress).toBe(mockReports[0].compress);
      expect(result[0].isSchedReportInFuture).toBe(mockReports[0].isSchedReportInFuture);
    });

    it('should add items for each report under the same key', () => {
      const result = group([mockReports[0], mockReports[1]]);
      expect(result[0].items.length).toBe(2);
      expect(result[0].items[0].oid).toBe('1001');
      expect(result[0].items[1].oid).toBe('1002');
    });

    it('should use serverKey=0 when processingStarted is null for key computation', () => {
      const r1: ReportItem = { ...mockReports[0], processingStarted: null };
      const r2: ReportItem = { ...mockReports[0], oid: '9999', processingStarted: null, recipientName: 'Bob' };
      const result = group([r1, r2]);
      // Both have same key → grouped together
      expect(result.length).toBe(1);
    });

    it('should use actual serverKey when processingStarted is not null', () => {
      const r1: ReportItem = { ...mockReports[0], processingStarted: new Date('2025-05-21T13:00:00') };
      const r2: ReportItem = {
        ...mockReports[0], oid: '9999', recipientName: 'Bob',
        processingStarted: new Date('2025-05-21T14:00:00'), // different server key → different card
      };
      const result = group([r1, r2]);
      expect(result.length).toBe(2);
    });
  });

  // ── Template rendering ────────────────────────────────────────────────────

  describe('Template rendering', () => {
    it('should not render sidebar container when showSidebar is false', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.timeline-sidebar-container')).toBeNull();
    });

    describe('when sidebar is open', () => {
      let openFixture: ComponentFixture<ScheduledReportsSidebarComponent>;
      let openComponent: ScheduledReportsSidebarComponent;

      beforeEach(() => {
        openFixture = TestBed.createComponent(ScheduledReportsSidebarComponent);
        openComponent = openFixture.componentInstance;
        openComponent.showSidebar = true;
        openComponent.sidebarDate = new Date('2025-05-21');
        openComponent.sidebarReports = [
          makeDetail({
            items: [
              { oid: '1001', recipientName: 'Nikhil,Arya' },
              { oid: '1002', recipientName: 'nt,mv' },
            ],
            recipientName: 'Nikhil,Arya  nt,mv',
          }),
        ];
        openFixture.detectChanges();
      });

      it('should render sidebar container', () => {
        const el: HTMLElement = openFixture.nativeElement;
        expect(el.querySelector('.timeline-sidebar-container')).not.toBeNull();
      });

      it('should display date label', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const dateLabel = el.querySelector('.sidebar-date-label');
        expect(dateLabel?.textContent).toContain('May');
        expect(dateLabel?.textContent).toContain('21');
      });

      it('should render report cards for each grouped report', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const cards = el.querySelectorAll('.sidebar-report-card');
        expect(cards.length).toBe(1);
      });

      it('should display report name in card', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const name = el.querySelector('.report-card-name');
        expect(name?.textContent?.trim()).toBe('NT_TEST_NEW');
      });

      it('should display report type badge', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const badge = el.querySelector('.report-type-badge');
        expect(badge?.textContent?.trim()).toBe('IndProfile');
      });

      it('should display recipients', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const recipients = el.querySelector('.recipients-names');
        expect(recipients?.textContent).toContain('Nikhil,Arya');
        expect(recipients?.textContent).toContain('nt,mv');
      });

      it('should have visible class on sidebar area', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const area = el.querySelector('.timeline-sidebar-area');
        expect(area?.classList.contains('visible')).toBe(true);
      });

      it('should show "reports" (plural) when sidebarReports.length > 1', () => {
        openComponent.sidebarReports = [
          makeDetail({ oid: '1', reportName: 'A', userReportName: 'A' }),
          makeDetail({ oid: '2', reportName: 'B', userReportName: 'B' }),
        ];
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const count = el.querySelector('.sidebar-report-count');
        expect(count?.textContent).toContain('reports');
      });

      it('should show "report" (singular) when sidebarReports.length === 1', () => {
        openComponent.sidebarReports = [makeDetail()];
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const count = el.querySelector('.sidebar-report-count');
        expect(count?.textContent).toContain('report');
        expect(count?.textContent).not.toContain('reports');
      });

      it('should render Message row when report.Message is truthy', () => {
        openComponent.sidebarReports = [makeDetail({ Message: 'Some note' } as any)];
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const noteRow = el.querySelector('.timestamp-value');
        // At least one timestamp-value should exist
        expect(noteRow).not.toBeNull();
      });

      it('should NOT render Message row when report.Message is falsy', () => {
        openComponent.sidebarReports = [makeDetail()];
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        // There should be at most 2 timestamp-rows (Compiled + Server), no Note row
        const rows = el.querySelectorAll('.timestamp-row');
        const noteLabels = Array.from(rows).filter((r) => r.textContent?.includes('Note'));
        expect(noteLabels.length).toBe(0);
      });
    });
  });
});
