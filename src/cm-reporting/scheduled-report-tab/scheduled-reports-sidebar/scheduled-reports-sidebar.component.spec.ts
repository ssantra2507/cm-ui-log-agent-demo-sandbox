/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { Idle } from '@ng-idle/core';
import { ScheduledReportsSidebarComponent } from './scheduled-reports-sidebar.component';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { ReportItem, SidebarReportDetail, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { Router } from '@angular/router';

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
    compiledServerDate: null,
    compiledLocalDate: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: '',
    recipientList: [],
    message: '',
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
    compiledServerDate: null,
    compiledLocalDate: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: '',
    recipientList: [],
    message: '',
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
    compiledServerDate: null,
    compiledLocalDate: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: 'file.xml',
    recipientList: [],
    message: '',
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
    compiledServerDate: null,
    compiledLocalDate: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: 'file2.xml',
    recipientList: [],
    message: '',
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
  compiledServerDate: null,
  compiledLocalDate: null,
  reportType: 'IndProfile',
  recurrencePatternOID: '10',
  reportStyle: 0,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  reportGroupIdentifier: '',
  isSchedReportInFuture: false,
  resultDataFile: '',
  ...overrides,
});

describe('ScheduledReportsSidebarComponent', () => {
  let component: ScheduledReportsSidebarComponent;
  let fixture: ComponentFixture<ScheduledReportsSidebarComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduleReportingService>;
  let mockScheduledReportWrapperService: jasmine.SpyObj<ScheduledReportService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockSidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let mockApiCoreService: jasmine.SpyObj<ApiCoreService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockIdleService: jasmine.SpyObj<Idle>;
  let mockDashboardService: jasmine.SpyObj<DashboardService>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let onHiddenSubject: Subject<unknown>;
  let scheduleCloseRequestSubject: Subject<void>;

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduleReportingService', ['schedReportMaint']);
    mockScheduledReportWrapperService = jasmine.createSpyObj('ScheduledReportService', [
      'openSchedReportGroup',
      'getSchedReportGroupInfo',
      'getSchedIndicatorGraph',
      'getSchedIndicatorProfile',
      'initiateEditFlow',
      'hasFutureOccurrences',
      'startMaintenanceDelete',
      'buildDeleteSuccessMessage',
      'buildDeleteFailedMessage',
    ]);
    (mockScheduledReportWrapperService.getSchedReportGroupInfo as jasmine.Spy).and.returnValue(of([]));
    (mockScheduledReportWrapperService.initiateEditFlow as jasmine.Spy).and.returnValue(of(null));
    (mockScheduledReportWrapperService.hasFutureOccurrences as jasmine.Spy).and.returnValue(of(false));
    (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of([]));
    // Delete-toast wording/count is centralized in ScheduledReportService; the component delegates.
    (mockScheduledReportWrapperService.buildDeleteSuccessMessage as jasmine.Spy).and.returnValue(
      'delete-success-message'
    );
    (mockScheduledReportWrapperService.buildDeleteFailedMessage as jasmine.Spy).and.returnValue(
      'delete-failed-message'
    );
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']);
    mockApiCoreService = jasmine.createSpyObj('CoreService', ['getModule']);
    mockIdleService = jasmine.createSpyObj('Idle', ['watch', 'stop', 'setIdle', 'setTimeout', 'setInterrupts']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['isAuthenticated']);
    mockDashboardService = jasmine.createSpyObj('DashboardService', [], {
      graphPayload$: new Subject(),
    });
    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', ['getItemByProp', 'removeItem', 'registerItem']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    scheduleCloseRequestSubject = new Subject<void>();
    mockSidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', ['setScheduleSidebarStatus']);
    (mockSidebarCommentsService as any).scheduleCloseRequest$ = scheduleCloseRequestSubject.asObservable();

    onHiddenSubject = new Subject();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = onHiddenSubject;

    const mockIndicatorProfileService = jasmine.createSpyObj('IndicatorProfileService', ['getIndicatorProfile']);

    await TestBed.configureTestingModule({
      imports: [ScheduledReportsSidebarComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduleReportingService, useValue: mockScheduledReportService },
        { provide: ScheduledReportService, useValue: mockScheduledReportWrapperService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
        { provide: ApiCoreService, useValue: mockApiCoreService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: Idle, useValue: mockIdleService },
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: Router, useValue: mockRouter },
        { provide: IndicatorProfileService, useValue: mockIndicatorProfileService },
      ],
    })
      .overrideComponent(ScheduledReportsSidebarComponent, {
        set: {
          providers: [
            { provide: ScheduleReportingService, useValue: mockScheduledReportService },
            { provide: ApiCoreService, useValue: mockApiCoreService },
          ],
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

    it('should have totalRecipientsCount as 0', () => {
      expect(component.totalRecipientsCount).toBe(0);
    });

    it('should have default isMaintenanceMode as false', () => {
      expect(component.isMaintenanceMode).toBe(false);
    });
  });

  // ── LIFECYCLE ────────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should unsubscribe closeRequestSub', () => {
      const sub = (component as any).closeRequestSub;
      spyOn(sub, 'unsubscribe');
      component.ngOnDestroy();
      expect(sub.unsubscribe).toHaveBeenCalled();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(false);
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

      expect(
        component.sidebarReports[0].userReportName.localeCompare(component.sidebarReports[1].userReportName)
      ).toBeLessThanOrEqual(0);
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

    it('should recalculate totalRecipientsCount after opening', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      expect(component.totalRecipientsCount).toBeGreaterThan(0);
    });

    // Regression (AB#1712744 sibling): in maintenance mode every recipient of a future
    // occurrence shares ONE series OID (r.oid); the distinct per-recipient delete OID is
    // recipientList[].SchedReportID. Grouping such records into a card must give each item
    // its own SchedReportID — otherwise schedReportMaint deletes the wrong recipient and
    // onMaintenanceDeleteSuccess strips every same-OID item, vanishing the whole card.
    it('should give each recipient its own SchedReportID as item.oid when a series OID is shared', () => {
      const sharedSeriesOid = '9000';
      const maintReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: sharedSeriesOid,
          recipientOID: '1',
          recipientName: 'Nikhil,Arya',
          recipientList: [{ SchedReportID: 'sr-1', Recipient: { OID: 1, Name: 'Nikhil,Arya' }, MailAlert: false }],
        },
        {
          ...mockReports[1],
          oid: sharedSeriesOid,
          recipientOID: '2',
          recipientName: 'nt,mv',
          recipientList: [{ SchedReportID: 'sr-2', Recipient: { OID: 2, Name: 'nt,mv' }, MailAlert: false }],
        },
      ];
      component.openSidebar(new Date('2025-05-21'), maintReports);

      expect(component.sidebarReports.length).toBe(1);
      const items = component.sidebarReports[0].items;
      expect(items.length).toBe(2);
      const oids = items.map((i) => i.oid).sort();
      expect(oids).toEqual(['sr-1', 'sr-2']);
      // The two recipients must NOT collapse onto the shared series OID.
      expect(oids).not.toContain(sharedSeriesOid);
    });

    it('should fall back to r.oid for item.oid when recipientList is absent (completed reports)', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      const oids = component.sidebarReports[0].items.map((i) => i.oid).sort();
      expect(oids).toEqual(['1001', '1002']);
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

  // ── openSidebarWithReports ────────────────────────────────────────────────

  describe('openSidebarWithReports', () => {
    it('should open sidebar with matching time-keyed reports', () => {
      const targetDate = new Date('2025-05-21');
      const clickedReports = [mockReports[0]];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should not open sidebar when no reports match the time keys', () => {
      const targetDate = new Date('2025-05-21');
      const clickedReports = [
        { ...mockReports[0], oid: 'nonexistent', scheduledStart: new Date('2025-05-21T23:00:00') },
      ];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect(component.showSidebar).toBe(false);
    });

    it('should use week range filtering in quarter viewMode', () => {
      component.viewMode = 'quarter';
      const targetDate = new Date('2025-05-19');
      const clickedReports = [mockReports[0]];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect(component.showSidebar).toBe(true);
    });

    it('should set activeRecipientName to null', () => {
      const targetDate = new Date('2025-05-21');
      const clickedReports = [mockReports[0]];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect((component as any).activeRecipientName).toBeNull();
    });

    it('should add timeline-sidebar-open class to body', () => {
      const targetDate = new Date('2025-05-21');
      const clickedReports = [mockReports[0]];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(true);
    });

    it('should call setScheduleSidebarStatus(true)', () => {
      const targetDate = new Date('2025-05-21');
      const clickedReports = [mockReports[0]];
      component.openSidebarWithReports(targetDate, clickedReports, mockReports);

      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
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

    it('should clear totalRecipientsCount', () => {
      component.closeSidebar();
      expect(component.totalRecipientsCount).toBe(0);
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
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'ReporTrack',
      recurrencePatternOID: '10',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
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

    it('should include name param using reportName when available', () => {
      component.openReport(makeReport({ reportName: 'MyReport', userReportName: 'Custom' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=MyReport');
    });

    it('should fall back to userReportName when reportName is empty', () => {
      component.openReport(makeReport({ reportName: '', userReportName: 'Custom Report' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Custom%20Report');
    });

    it('should include report name in URL when both are present', () => {
      component.openReport(makeReport({ reportName: 'MainReport', userReportName: 'CustomReport' }));
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=MainReport');
    });

    it('should use the base href (everything before #) in the constructed URL', () => {
      component.openReport(makeReport());
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      // URL should start with protocol and domain (before #)
      expect(url).toMatch(/^https?:\/\/[^#]*#/);
      expect(url).toContain('#/');
    });
  });

  // ── editReport ───────────────────────────────────────────────────────────

  describe('editReport', () => {
    it('should be defined', () => {
      expect(component.editReport).toBeDefined();
    });

    it('should not throw when called with a report', () => {
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(null));
      const report = makeDetail({ oid: '1001', reportName: 'Test Report' });
      expect(() => component.editReport(report)).not.toThrow();
    });

    it('should call initiateEditFlow directly when report has single recipient', () => {
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(null));
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      expect(mockScheduledReportWrapperService.initiateEditFlow).toHaveBeenCalledWith('1001', jasmine.any(String));
    });

    it('should emit editReportClicked with selectedOids when single recipient and result returned', () => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      expect(component.editReportClicked.emit).toHaveBeenCalledWith(
        jasmine.objectContaining({ selectedOids: ['1001'] })
      );
    });

    it('should NOT emit editReportClicked when initiateEditFlow returns null', () => {
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(null));
      spyOn(component.editReportClicked, 'emit');
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      expect(component.editReportClicked.emit).not.toHaveBeenCalled();
    });

    it('should open recipient selection modal when report has multiple recipients', () => {
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      expect(bsModalService.show).toHaveBeenCalled();
    });

    it('should pass Edit title and submitLabel to modal when multiple recipients', () => {
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        userReportName: 'My Report',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      const modalOptions = bsModalService.show.calls.mostRecent().args[1] as any;
      expect(modalOptions.initialState.modalData.submitLabel).toBe('Edit');
      expect(modalOptions.initialState.modalData.title).toContain('My Report');
    });

    it('should consult hasFutureOccurrences before opening the modal', () => {
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        recurrencePatternOID: '77',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      expect(mockScheduledReportWrapperService.hasFutureOccurrences).toHaveBeenCalledWith('77');
    });

    it('should cancel the previous recurrence lookup when editReport is invoked again before it resolves', () => {
      const pending = new Subject<boolean>();
      mockScheduledReportWrapperService.hasFutureOccurrences.and.returnValue(pending.asObservable());
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });

      // First invocation — lookup still pending (modal not opened yet).
      component.editReport(report);
      expect(bsModalService.show).not.toHaveBeenCalled();

      // Second invocation must cancel the first; late emissions from the first are ignored.
      component.editReport(report);
      pending.next(true);
      pending.complete();

      // Only the second (live) lookup opens a modal — never two.
      expect(bsModalService.show).toHaveBeenCalledTimes(1);
    });

    it('should include descriptionNote when the report has future occurrences', () => {
      mockScheduledReportWrapperService.hasFutureOccurrences.and.returnValue(of(true));
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      const modalOptions = bsModalService.show.calls.mostRecent().args[1] as any;
      expect(modalOptions.initialState.modalData.descriptionNote).toContain('Unselected recipients will be overridden');
    });

    it('should omit descriptionNote when the report has no future occurrences', () => {
      mockScheduledReportWrapperService.hasFutureOccurrences.and.returnValue(of(false));
      const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      const modalOptions = bsModalService.show.calls.mostRecent().args[1] as any;
      expect(modalOptions.initialState.modalData.descriptionNote).toBeUndefined();
    });

    it('should call initiateEditFlow with first selectedOid after modal selection', (done) => {
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(null));
      const mockModalRef = { content: { submitClicked: of(['1001', '1002']) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      fixture.whenStable().then(() => {
        expect(mockScheduledReportWrapperService.initiateEditFlow).toHaveBeenCalledWith('1001', jasmine.any(String));
        done();
      });
    });

    it('should emit selectedOids with all modal-selected OIDs in editReportClicked', (done) => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      const mockModalRef = { content: { submitClicked: of(['1001', '1002']) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      fixture.whenStable().then(() => {
        expect(component.editReportClicked.emit).toHaveBeenCalledWith(
          jasmine.objectContaining({ selectedOids: ['1001', '1002'] })
        );
        done();
      });
    });

    it('should build recipientList from allReports for each selected OID', (done) => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      const mockModalRef = { content: { submitClicked: of(['1001', '1002']) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      component.allReports = [
        { ...mockReports[0], oid: '1001', recipientOID: '42', recipientName: 'Alice', recipientList: [{ SchedReportID: '1001', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true }] },
        { ...mockReports[1], oid: '1002', recipientOID: '99', recipientName: 'Bob', recipientList: [{ SchedReportID: '1002', Recipient: { OID: 99, Name: 'Bob' }, MailAlert: false }] },
      ];
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      fixture.whenStable().then(() => {
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.recipientList.length).toBe(2);
        expect(emitted.recipientList[0]).toEqual(jasmine.objectContaining({ Recipient: jasmine.objectContaining({ OID: 42, Name: 'Alice' }), MailAlert: true }));
        expect(emitted.recipientList[1]).toEqual(jasmine.objectContaining({ Recipient: jasmine.objectContaining({ OID: 99, Name: 'Bob' }), MailAlert: false }));
        done();
      });
    });

    it('should carry MailAlert from allReports recipientList into emitted recipientList', (done) => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      const mockModalRef = { content: { submitClicked: of(['1001']) }, onHidden: of(null) };
      const bsModalService = TestBed.inject(BsModalService) as jasmine.SpyObj<BsModalService>;
      bsModalService.show.and.returnValue(mockModalRef as any);
      component.allReports = [
        { ...mockReports[0], oid: '1001', recipientOID: '42', recipientList: [{ SchedReportID: '1001', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true }] },
        { ...mockReports[1], oid: '1002', recipientOID: '99', recipientList: [{ SchedReportID: '1002', Recipient: { OID: 99, Name: 'Bob' }, MailAlert: false }] },
      ];
      const report = makeDetail({
        oid: '1001',
        items: [{ oid: '1001', recipientName: 'Alice' }, { oid: '1002', recipientName: 'Bob' }],
      });
      component.editReport(report);
      fixture.whenStable().then(() => {
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.recipientList[0].MailAlert).toBeTrue();
        done();
      });
    });

    it('should build single-item recipientList from allReports for single-recipient report', () => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      component.allReports = [
        { ...mockReports[0], oid: '1001', recipientOID: '42', recipientList: [{ SchedReportID: '1001', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true }] },
      ];
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emitted.recipientList.length).toBe(1);
      expect(emitted.recipientList[0]).toEqual(jasmine.objectContaining({ Recipient: jasmine.objectContaining({ OID: 42, Name: 'Alice' }), MailAlert: true }));
    });

    it('should use MailAlert from schedReportGet result when not present in allReports recipientList', () => {
      // allReports has no recipientList entry — MailAlert comes from schedReportGet result
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [{ Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true }], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      component.allReports = [
        { ...mockReports[0], oid: '1001', recipientOID: '42', recipientName: 'Alice', recipientList: [] },
      ];
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emitted.recipientList[0].MailAlert).toBeTrue();
    });

    it('should default MailAlert to false when absent from both allReports and schedReportGet result', () => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      component.allReports = [
        { ...mockReports[0], oid: '1001', recipientOID: '42', recipientName: 'Alice', recipientList: [] },
      ];
      const report = makeDetail({ oid: '1001', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emitted.recipientList[0].MailAlert).toBeFalse();
    });

    it('should override report.lockID with lockID from initiateEditFlow result', () => {
      const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 88 };
      mockScheduledReportWrapperService.initiateEditFlow.and.returnValue(of(fakeResult));
      spyOn(component.editReportClicked, 'emit');
      const report = makeDetail({ oid: '1001', lockID: 0, items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.editReport(report);
      const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
      expect(emitted.report.lockID).toBe(88);
    });
  });

  // ── confirmDelete ────────────────────────────────────────────────────────

  describe('confirmDelete', () => {
    let messageHiddenSubject: Subject<void>;

    beforeEach(() => {
      messageHiddenSubject = new Subject<void>();
    });

    it('should open recipient selection modal when multiple recipients', () => {
      const report = makeDetail({
        items: [
          { oid: '1001', recipientName: 'Alice' },
          { oid: '1002', recipientName: 'Bob' },
        ],
      });

      const modalRef = {
        content: { submitClicked: new Subject() },
      } as unknown as BsModalRef<any>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(report);

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show delete confirmation modal when single recipient', () => {
      const modalRef = {
        content: { value: 'Cancel' },
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail());
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not call deleteReportByOid when user cancels', () => {
      const modalRef = {
        content: { value: 'Cancel' },
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail());
      messageHiddenSubject.next();

      expect(mockScheduledReportService.schedReportMaint).not.toHaveBeenCalled();
    });

    it('should call deleteReportByOid when user confirms Delete', async () => {
      const modalRef = {
        content: { value: 'Delete' },
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      const report = makeDetail();
      component.sidebarReports = [report];
      component.confirmDelete(report);
      messageHiddenSubject.next();

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(mockScheduledReportService.schedReportMaint).toHaveBeenCalled();
    });

    it('should use reportName in modal message when reportName is present', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail({ reportName: 'MyReport', userReportName: '' }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('MyReport');
    });

    it('should fall back to userReportName in modal message when reportName is null', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail({ reportName: null as any, userReportName: 'UserReportFallback' }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('UserReportFallback');
    });

    it('should format scheduledStart in modal message when present', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail({ scheduledStart: new Date('2025-05-21T12:23:00') }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('2025');
    });

    it('should strip the comma between date and time from the formatted date', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail({ scheduledStart: new Date('2025-05-21T12:23:00') }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      // toLocaleString('en-US') inserts a comma between date and time (e.g. "05/21/2025, 12:23 PM");
      // the component removes it so the label reads "05/21/2025 12:23 PM".
      expect(callArgs.initialState.message).toContain('05/21/2025 ');
      expect(callArgs.initialState.message).not.toContain('05/21/2025,');
    });

    it('should use empty string for date in modal message when scheduledStart is null', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      const report = makeDetail({ scheduledStart: null as any });
      expect(() => component.confirmDelete(report)).not.toThrow();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should unsubscribe the onHidden subscription after it fires', () => {
      const modalRef = {
        content: { value: 'Cancel' },
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail());
      messageHiddenSubject.next();
      messageHiddenSubject.next();

      expect(mockScheduledReportService.schedReportMaint).not.toHaveBeenCalled();
    });

    it('should show "1 recipient" text for single recipient delete', () => {
      const modalRef = {
        content: {},
        onHidden: messageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(makeDetail({ items: [{ oid: '1001', recipientName: 'Alice' }] }));
      const callArgs = mockModalService.show.calls.mostRecent().args[1] as any;
      // Single recipient deletion shows "for all recipients" since we're deleting all (1 out of 1)
      expect(callArgs.initialState.message).toContain('for all recipients');
    });

    it('should show "selected recipients" text for partial recipient delete', () => {
      const localMessageHiddenSubject = new Subject<void>();
      const recipientSubmitSubject = new Subject<string[]>();
      const recipientModalRef = {
        content: { submitClicked: recipientSubmitSubject },
        onHidden: new Subject(),
      } as unknown as BsModalRef<any>;

      const messageModalRef = {
        content: {},
        onHidden: localMessageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;

      // First call returns recipient modal, second call returns message modal
      mockModalService.show.and.returnValues(recipientModalRef, messageModalRef);

      component.confirmDelete(
        makeDetail({
          items: [
            { oid: '1001', recipientName: 'Alice' },
            { oid: '1002', recipientName: 'Bob' },
            { oid: '1003', recipientName: 'Charlie' },
          ],
        })
      );

      // Emit from recipient modal - selecting only 2 out of 3 recipients
      recipientSubmitSubject.next(['1001', '1002']);

      const callArgs = mockModalService.show.calls.all()[1].args[1] as any;
      expect(callArgs.initialState.message).toContain('for the selected recipient(s)');
    });

    it('should show "for all recipients" text when all recipients are selected', () => {
      const localMessageHiddenSubject = new Subject<void>();
      const recipientSubmitSubject = new Subject<string[]>();
      const recipientModalRef = {
        content: { submitClicked: recipientSubmitSubject },
        onHidden: new Subject(),
      } as unknown as BsModalRef<any>;

      const messageModalRef = {
        content: {},
        onHidden: localMessageHiddenSubject,
      } as unknown as BsModalRef<MessageComponent>;

      // First call returns recipient modal, second call returns message modal
      mockModalService.show.and.returnValues(recipientModalRef, messageModalRef);

      component.confirmDelete(
        makeDetail({
          items: [
            { oid: '1001', recipientName: 'Alice' },
            { oid: '1002', recipientName: 'Bob' },
          ],
        })
      );

      // Emit from recipient modal - selecting ALL recipients (2 out of 2)
      recipientSubmitSubject.next(['1001', '1002']);

      const callArgs = mockModalService.show.calls.all()[1].args[1] as any;
      expect(callArgs.initialState.message).toContain('for all recipients');
    });
  });

  // ── maintenance-mode delete (delegates to ScheduledReportService) ──────────

  describe('confirmDelete in maintenance mode', () => {
    beforeEach(() => {
      component.isMaintenanceMode = true;
    });

    it('should delegate to startMaintenanceDelete instead of showing the confirmation modal', () => {
      (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of([]));
      const report = makeDetail({ oid: '9999', items: [{ oid: '1001', recipientName: 'Alice' }] });

      component.confirmDelete(report);

      expect(mockScheduledReportWrapperService.startMaintenanceDelete).toHaveBeenCalledWith(report, ['1001'], [
        { oid: '1001', recipientName: 'Alice' },
      ]);
      // The service owns the modal flow; the sidebar does not open its own confirmation.
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should emit reportsDeleted and remove the card when all instances are deleted', () => {
      const report = makeDetail({ oid: '9999', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.sidebarReports = [report];
      (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of(['1001']));
      spyOn(component.reportsDeleted, 'emit');
      spyOn(component.deleted, 'emit');

      component.confirmDelete(report);

      expect(component.reportsDeleted.emit).toHaveBeenCalledWith(['1001']);
      expect(component.sidebarReports.length).toBe(0);
      expect(component.deleted.emit).toHaveBeenCalledWith(report);
    });

    it('should close the sidebar when the last card is removed', () => {
      const report = makeDetail({ oid: '9999', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.showSidebar = true;
      component.sidebarReports = [report];
      (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of(['1001']));

      component.confirmDelete(report);

      expect(component.showSidebar).toBe(false);
    });

    it('should keep the card when only some instances are deleted', () => {
      const report = makeDetail({
        oid: '9999',
        items: [
          { oid: '1001', recipientName: 'Alice' },
          { oid: '1002', recipientName: 'Bob' },
        ],
      });
      component.sidebarReports = [report];
      (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of(['1001']));
      spyOn(component.reportsDeleted, 'emit');

      // Mock the recipient selection modal since there are multiple recipients
      const submitSubject = new Subject<string[]>();
      const modalRef = {
        content: { submitClicked: submitSubject },
      } as unknown as BsModalRef<any>;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmDelete(report);

      // Simulate user selecting Alice's OID in the modal
      submitSubject.next(['1001']);

      expect(component.reportsDeleted.emit).toHaveBeenCalledWith(['1001']);
      expect(component.sidebarReports.length).toBe(1);
    });

    it('should not emit reportsDeleted when the service reports nothing deleted', () => {
      const report = makeDetail({ oid: '9999', items: [{ oid: '1001', recipientName: 'Alice' }] });
      component.sidebarReports = [report];
      (mockScheduledReportWrapperService.startMaintenanceDelete as jasmine.Spy).and.returnValue(of([]));
      spyOn(component.reportsDeleted, 'emit');

      component.confirmDelete(report);

      expect(component.reportsDeleted.emit).not.toHaveBeenCalled();
      expect(component.sidebarReports.length).toBe(1);
    });
  });

  // ── deleteMultipleReportInstances (private) ────────────────────────────────

  describe('deleteMultipleReportInstances', () => {
    const callDeleteMultiple = (report: SidebarReportDetail, oids: string[]) =>
      (component as any).deleteMultipleReportInstances(report, oids);

    // schedReportMaint returns one index-aligned Item per requested OID on success.
    const successResponse = (count: number) =>
      of({ Items: Array.from({ length: count }, () => ({ Result: {} })) } as any);

    it('should emit reportsDeleted with the deleted OIDs', async () => {
      const report = makeDetail({
        items: [
          { oid: '1001', recipientName: 'Alice' },
          { oid: '1002', recipientName: 'Bob' },
        ],
      });
      component.sidebarReports = [report];
      spyOn(component.reportsDeleted, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(component.reportsDeleted.emit).toHaveBeenCalledWith(['1001']);
    });

    it('should show success toast after deletion', async () => {
      const report = makeDetail();
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'delete-success-message',
        'success'
      );
    });

    it('should remove report card when all instances deleted', async () => {
      const report = makeDetail({
        items: [{ oid: '1001', recipientName: 'Alice' }],
      });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(component.sidebarReports.length).toBe(0);
    });

    it('should close sidebar when last report is deleted', async () => {
      const report = makeDetail({
        items: [{ oid: '1001', recipientName: 'Alice' }],
      });
      component.showSidebar = true;
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));
      spyOn(component.closed, 'emit');

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(component.showSidebar).toBe(false);
    });

    it('should update report items when partial deletion', async () => {
      const report = makeDetail({
        items: [
          { oid: '1001', recipientName: 'Alice' },
          { oid: '1002', recipientName: 'Bob' },
        ],
      });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      // Check the updated report in sidebarReports (new reference created)
      expect(component.sidebarReports[0].items.length).toBe(1);
      expect(component.sidebarReports[0].items[0].oid).toBe('1002');
    });

    it('should show error toast on deletion failure', async () => {
      const report = makeDetail();
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(throwError(() => new Error('API error')));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        'delete-failed-message',
        'error'
      );
    });

    it('should emit deleted event when full deletion', async () => {
      const report = makeDetail({
        items: [{ oid: '1001', recipientName: 'Alice' }],
      });
      component.sidebarReports = [report];
      spyOn(component.deleted, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(component.deleted.emit).toHaveBeenCalledWith(report);
    });

    it('should delegate the success message with a single distinct recipient for a direct deletion', async () => {
      const report = makeDetail();
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(1));

      callDeleteMultiple(report, ['1001']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      // Single scheduled occurrence scope (isAllFuture = false) with one distinct recipient.
      expect(mockScheduledReportWrapperService.buildDeleteSuccessMessage).toHaveBeenCalledWith(
        report.userReportName,
        false,
        1
      );
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'delete-success-message',
        'success'
      );
    });

    it('should delegate the success message with the distinct recipient count when multiple instances are deleted', async () => {
      const report = makeDetail({
        items: [
          { oid: '1001', recipientName: 'Alice' },
          { oid: '1002', recipientName: 'Bob' },
        ],
      });
      component.sidebarReports = [report];
      mockScheduledReportService.schedReportMaint.and.returnValue(successResponse(2));

      callDeleteMultiple(report, ['1001', '1002']);

      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mockScheduledReportWrapperService.buildDeleteSuccessMessage).toHaveBeenCalledWith(
        report.userReportName,
        false,
        2
      );
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'delete-success-message',
        'success'
      );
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
      expect(component.openSidebar).toHaveBeenCalledWith(jasmine.any(Date), mockReports, 'Alice', 'ReportA');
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
    const fmt = (d: Date | null): string => (component as any).formatApiDate(d);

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

    it('should format 23:59 as 11:59 PM', () => {
      const date = new Date(2025, 4, 21, 23, 59);
      expect(fmt(date)).toBe('5/21/2025,11:59 PM');
    });

    it('should format 1:00 PM correctly', () => {
      const date = new Date(2025, 4, 21, 13, 0);
      expect(fmt(date)).toBe('5/21/2025,1:00 PM');
    });
  });

  // ── groupReportsByName (private) ──────────────────────────────────────────

  describe('groupReportsByName (private)', () => {
    const group = (reports: ReportItem[]): SidebarReportDetail[] => (component as any).groupReportsByName(reports);

    it('should NOT duplicate recipientName when same recipient appears twice on same key', () => {
      const r1: ReportItem = { ...mockReports[0], recipientName: 'Alice' };
      const r2: ReportItem = { ...mockReports[0], oid: '9999', recipientName: 'Alice' };
      const result = group([r1, r2]);

      expect(result.length).toBe(1);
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
      expect(result.length).toBe(1);
    });

    it('should use actual serverKey when processingStarted is not null', () => {
      const r1: ReportItem = { ...mockReports[0], processingStarted: new Date('2025-05-21T13:00:00') };
      const r2: ReportItem = {
        ...mockReports[0],
        oid: '9999',
        recipientName: 'Bob',
        processingStarted: new Date('2025-05-21T14:00:00'),
      };
      const result = group([r1, r2]);
      expect(result.length).toBe(2);
    });

    it('should create correct time key using compiledKey and serverKey', () => {
      const report = mockReports[0];
      const result = group([report]);
      expect(result.length).toBe(1);
      expect(result[0].oid).toBe(report.oid);
    });
  });

  // ── recalculateTotalRecipientsCount (private) ──────────────────────────────

  describe('recalculateTotalRecipientsCount', () => {
    const recalc = () => (component as any).recalculateTotalRecipientsCount();

    it('should count unique recipient names', () => {
      component.sidebarReports = [
        makeDetail({
          items: [
            { oid: '1001', recipientName: 'Alice' },
            { oid: '1002', recipientName: 'Bob' },
          ],
        }),
      ];

      recalc();

      expect(component.totalRecipientsCount).toBe(2);
    });

    it('should not double-count the same recipient name', () => {
      component.sidebarReports = [
        makeDetail({
          items: [
            { oid: '1001', recipientName: 'Alice' },
            { oid: '1002', recipientName: 'Alice' },
          ],
        }),
      ];

      recalc();

      expect(component.totalRecipientsCount).toBe(1);
    });

    it('should count across multiple report cards', () => {
      component.sidebarReports = [
        makeDetail({
          oid: '1',
          items: [{ oid: '1001', recipientName: 'Alice' }],
        }),
        makeDetail({
          oid: '2',
          items: [{ oid: '1002', recipientName: 'Bob' }],
        }),
      ];

      recalc();

      expect(component.totalRecipientsCount).toBe(2);
    });

    it('should return 0 when no sidebar reports', () => {
      component.sidebarReports = [];

      recalc();

      expect(component.totalRecipientsCount).toBe(0);
    });

    it('should ignore empty recipientName values', () => {
      component.sidebarReports = [
        makeDetail({
          items: [
            { oid: '1001', recipientName: 'Alice' },
            { oid: '1002', recipientName: '' },
          ],
        }),
      ];

      recalc();

      expect(component.totalRecipientsCount).toBe(1);
    });
  });

  // ── getMonday (private) ─────────────────────────────────────────────────────

  describe('getMonday (private)', () => {
    const getMonday = (d: Date): Date => (component as any).getMonday(d);

    it('should return Monday for a Monday date', () => {
      const monday = new Date('2025-05-19');
      expect(getMonday(monday).getDay()).toBe(1);
      expect(getMonday(monday).getDate()).toBe(19);
    });

    it('should return Monday for a Tuesday date', () => {
      const tuesday = new Date('2025-05-20');
      const monday = getMonday(tuesday);
      expect(monday.getDay()).toBe(1);
      expect(monday.getDate()).toBe(19);
    });

    it('should return Monday for a Sunday date (go back 6 days)', () => {
      const sunday = new Date('2025-05-25');
      const monday = getMonday(sunday);
      expect(monday.getDay()).toBe(1);
      expect(monday.getDate()).toBe(19);
    });

    it('should return Monday for Saturday', () => {
      const saturday = new Date('2025-05-24');
      const monday = getMonday(saturday);
      expect(monday.getDay()).toBe(1);
      expect(monday.getDate()).toBe(19);
    });
  });

  // ── isSameDay (private) ────────────────────────────────────────────────────

  describe('isSameDay (private)', () => {
    const isSame = (d1: Date, d2: Date): boolean => (component as any).isSameDay(d1, d2);

    it('should return true for same dates', () => {
      const date1 = new Date('2025-05-21T10:00:00');
      const date2 = new Date('2025-05-21T15:00:00');
      expect(isSame(date1, date2)).toBe(true);
    });

    it('should return false for different dates', () => {
      const date1 = new Date('2025-05-21');
      const date2 = new Date('2025-05-22');
      expect(isSame(date1, date2)).toBe(false);
    });

    it('should return false for same day but different months', () => {
      const date1 = new Date('2025-05-21');
      const date2 = new Date('2025-06-21');
      expect(isSame(date1, date2)).toBe(false);
    });

    it('should return false for same day and month but different years', () => {
      const date1 = new Date('2025-05-21');
      const date2 = new Date('2026-05-21');
      expect(isSame(date1, date2)).toBe(false);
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
            recipientName: 'Nikhil,Arya, nt,mv',
          }),
        ];
        openComponent.totalRecipientsCount = 2;
      });

      it('should render sidebar container', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        expect(el.querySelector('.timeline-sidebar-container')).not.toBeNull();
      });

      it('should display date label', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const dateLabel = el.querySelector('.sidebar-date-label');
        expect(dateLabel?.textContent).toContain('May');
        expect(dateLabel?.textContent).toContain('21');
      });

      it('should render report cards for each grouped report', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const cards = el.querySelectorAll('.sidebar-report-card');
        expect(cards.length).toBe(1);
      });

      it('should display report name in card', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const name = el.querySelector('.report-card-name');
        expect(name?.textContent?.trim()).toBe('NT_TEST_NEW');
      });

      it('should display report type badge', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const badge = el.querySelector('.report-type-badge');
        expect(badge?.textContent?.trim()).toBe('IndProfile');
      });

      it('should display recipients', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const recipients = el.querySelector('.recipients-names');
        expect(recipients?.textContent).toContain('Nikhil, Arya');
        expect(recipients?.textContent).toContain('nt, mv');
      });

      it('should have visible class on sidebar area', () => {
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const area = el.querySelector('.timeline-sidebar-area');
        expect(area?.classList.contains('visible')).toBe(true);
      });

      it('should show "reports" (plural) when sidebarReports.length > 1', () => {
        const reports = [
          makeDetail({ oid: '1', reportName: 'A', userReportName: 'A', items: [{ oid: '1', recipientName: 'Alice' }] }),
          makeDetail({ oid: '2', reportName: 'B', userReportName: 'B', items: [{ oid: '2', recipientName: 'Bob' }] }),
        ];
        openComponent.sidebarReports = reports;
        openComponent.totalRecipientsCount = 2;
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const count = el.querySelector('.sidebar-report-count');
        expect(count?.textContent).toContain('reports');
      });

      it('should show "report" (singular) when sidebarReports.length === 1', () => {
        const reports = [makeDetail({ items: [{ oid: '1', recipientName: 'Alice' }] })];
        openComponent.sidebarReports = reports;
        openComponent.totalRecipientsCount = 1;
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const count = el.querySelector('.sidebar-report-count');
        expect(count?.textContent).toContain('report');
        expect(count?.textContent).not.toContain('reports');
      });

      it('should render Message row when report.Message is truthy', () => {
        const reports = [makeDetail({ Message: 'Some note', items: [{ oid: '1', recipientName: 'Alice' }] } as any)];
        openComponent.sidebarReports = reports;
        openComponent.totalRecipientsCount = 1;
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const noteRow = el.querySelector('.timestamp-value');
        expect(noteRow).not.toBeNull();
      });

      it('should NOT render Message row when report.Message is falsy', () => {
        const reports = [makeDetail({ items: [{ oid: '1', recipientName: 'Alice' }] })];
        openComponent.sidebarReports = reports;
        openComponent.totalRecipientsCount = 1;
        openFixture.detectChanges();
        const el: HTMLElement = openFixture.nativeElement;
        const rows = el.querySelectorAll('.timestamp-row');
        const noteLabels = Array.from(rows).filter((r) => r.textContent?.includes('Note'));
        expect(noteLabels.length).toBe(0);
      });
    });
  });

  // ── onReportMenu ──────────────────────────────────────────────────────────

  describe('onReportMenu', () => {
    let windowOpenSpy: jasmine.Spy;
    let consoleErrorSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
      consoleErrorSpy = spyOn(console, 'error');
    });

    it('should log error and return early when event is null', () => {
      const report = makeDetail();
      component.onReportMenu(null as any, report);
      expect(consoleErrorSpy).toHaveBeenCalledWith('onReportMenu called with invalid parameters:', { event: null, report });
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it('should log error and return early when report is null', () => {
      component.onReportMenu({ detail: 'Open' }, null as any);
      expect(consoleErrorSpy).toHaveBeenCalledWith('onReportMenu called with invalid parameters:', { event: { detail: 'Open' }, report: null });
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it('should log error and return early when event.detail is null', () => {
      const report = makeDetail();
      component.onReportMenu({ detail: null as any }, report);
      expect(consoleErrorSpy).toHaveBeenCalledWith('onReportMenu: No key found in event', { detail: null });
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it('should log error and return early when event.detail is undefined', () => {
      const report = makeDetail();
      component.onReportMenu({ detail: undefined as any }, report);
      expect(consoleErrorSpy).toHaveBeenCalledWith('onReportMenu: No key found in event', { detail: undefined });
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it('should open a new tab with excel download URL when key is ExportExcel', () => {
      const report = makeDetail({ oid: 'r001', userReportName: 'MyReport' });
      component.onReportMenu({ detail: 'ExportExcel' }, report);
      expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('sched-report-download'), '_blank');
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('format=excel');
      expect(url).toContain('schedOid=r001');
    });

    it('should include encoded report name in excel URL', () => {
      const report = makeDetail({ oid: 'r001', userReportName: 'My Report' });
      component.onReportMenu({ detail: 'ExportExcel' }, report);
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=My%20Report');
    });

    it('should fall back to reportName when userReportName is empty for excel', () => {
      const report = makeDetail({ oid: 'r001', userReportName: '', reportName: 'NT_Test' });
      component.onReportMenu({ detail: 'ExportExcel' }, report);
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=NT_Test');
    });

    it('should use "Report" as name fallback when both names are empty', () => {
      const report = makeDetail({ oid: 'r001', userReportName: '', reportName: '' });
      component.onReportMenu({ detail: 'ExportExcel' }, report);
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Report');
    });

    it('should set activeDelimiterReport when key is ExportText', () => {
      const report = makeDetail({ oid: 'r001' });
      component.onReportMenu({ detail: 'ExportText' }, report);
      expect(component.activeDelimiterReport).toBe(report);
    });

    it('should NOT open a new tab when key is ExportText', () => {
      const report = makeDetail({ oid: 'r001' });
      component.onReportMenu({ detail: 'ExportText' }, report);
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it('should call openReport when key is Open', () => {
      const report = makeDetail({ oid: 'r001' });
      spyOn(component, 'openReport');
      component.onReportMenu({ detail: 'Open' }, report);
      expect(component.openReport).toHaveBeenCalledWith(report);
    });

    it('should call confirmDelete when key is Delete', () => {
      const report = makeDetail({ oid: 'r001' });
      spyOn(component, 'confirmDelete');
      component.onReportMenu({ detail: 'Delete' }, report);
      expect(component.confirmDelete).toHaveBeenCalledWith(report);
    });

    it('should do nothing for an unknown key', () => {
      const report = makeDetail({ oid: 'r001' });
      component.onReportMenu({ detail: 'UnknownKey' }, report);
      expect(windowOpenSpy).not.toHaveBeenCalled();
      expect(component.activeDelimiterReport).toBeNull();
    });
  });

  // ── cancelDelimiter ───────────────────────────────────────────────────────

  describe('cancelDelimiter', () => {
    it('should clear activeDelimiterReport', () => {
      component.activeDelimiterReport = makeDetail();
      component.cancelDelimiter();
      expect(component.activeDelimiterReport).toBeNull();
    });
  });

  // ── downloadTextWithDelimiter ─────────────────────────────────────────────

  describe('downloadTextWithDelimiter', () => {
    let windowOpenSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
    });

    it('should open new tab with text download URL using provided delimiter', () => {
      const report = makeDetail({ oid: 'r001', userReportName: 'MyReport' });
      component.downloadTextWithDelimiter('\t', report);
      expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('sched-report-download'), '_blank');
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('format=text');
      expect(url).toContain('schedOid=r001');
      expect(url).toContain('delimiter=%09');
    });

    it('should clear activeDelimiterReport after download', () => {
      component.activeDelimiterReport = makeDetail();
      component.downloadTextWithDelimiter(',', makeDetail());
      expect(component.activeDelimiterReport).toBeNull();
    });

    it('should fall back to reportName in URL when userReportName is empty', () => {
      const report = makeDetail({ oid: 'r001', userReportName: '', reportName: 'Fallback' });
      component.downloadTextWithDelimiter('\t', report);
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Fallback');
    });

    it('should use "Report" when both names are empty', () => {
      const report = makeDetail({ oid: 'r001', userReportName: '', reportName: '' });
      component.downloadTextWithDelimiter('\t', report);
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Report');
    });
  });

  // ── reportMenuItemsCache ──────────────────────────────────────────────────

  describe('reportMenuItemsCache', () => {
    const makeReportItem = (overrides: Partial<ReportItem> = {}): ReportItem => ({
      oid: 'r-cache-01',
      recipientId: 1,
      recipientOID: '1',
      recipientName: 'Test User',
      reportName: 'Test Report',
      userReportName: 'Test Report',
      date: new Date('2025-05-21'),
      scheduledStart: new Date('2025-05-21'),
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'ReporTrack',
      recurrencePatternOID: '10',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: 'Member',
      isSchedReportInFuture: false,
      resultDataFile: '',
      recipientList: [],
      message: '',
      ...overrides,
    });

    const openAndGetFirst = (overrides: Partial<ReportItem> = {}) => {
      component.openSidebar(new Date('2025-05-21'), [makeReportItem(overrides)]);
      return component.sidebarReports[0];
    };

    it('should always include Open and Delete items', () => {
      const report = openAndGetFirst();
      const keys = component.reportMenuItemsCache.get(report.oid).map((i) => i.key);
      expect(keys).toContain('Open');
      expect(keys).toContain('Delete');
    });

    it('should include ExportExcel and ExportText for ReporTrack tabular (style < 2)', () => {
      const report = openAndGetFirst();
      const keys = component.reportMenuItemsCache.get(report.oid).map((i) => i.key);
      expect(keys).toContain('ExportExcel');
      expect(keys).toContain('ExportText');
    });

    it('should NOT include export items for reportStyle >= 2', () => {
      const report = openAndGetFirst({ reportStyle: 2 });
      const keys = component.reportMenuItemsCache.get(report.oid).map((i) => i.key);
      expect(keys).not.toContain('ExportExcel');
      expect(keys).not.toContain('ExportText');
    });

    it('should include export items even when reportGroupIdentifier is Owner', () => {
      const report = openAndGetFirst({ reportGroupIdentifier: 'Owner', reportStyle: 0 });
      const keys = component.reportMenuItemsCache.get(report.oid).map((i) => i.key);
      expect(keys).toContain('ExportExcel');
      expect(keys).toContain('ExportText');
    });

    it('should NOT include export items for non-ReporTrack report type', () => {
      const report = openAndGetFirst({ reportType: 'Crystal' });
      const keys = component.reportMenuItemsCache.get(report.oid).map((i) => i.key);
      expect(keys).not.toContain('ExportExcel');
      expect(keys).not.toContain('ExportText');
    });

    it('should have correct icons', () => {
      const report = openAndGetFirst();
      const items = component.reportMenuItemsCache.get(report.oid);
      expect(items.find((i) => i.key === 'Open')?.icon).toBe('si-external-link');
      expect(items.find((i) => i.key === 'Delete')?.icon).toBe('si-trash-2');
      expect(items.find((i) => i.key === 'ExportExcel')?.icon).toBe('si-file-spreadsheet');
      expect(items.find((i) => i.key === 'ExportText')?.icon).toBe('si-file-text');
    });

    it('Delete should always be the last item', () => {
      const report = openAndGetFirst();
      const items = component.reportMenuItemsCache.get(report.oid);
      expect(items[items.length - 1].key).toBe('Delete');
    });

    it('should clear cache when sidebar is closed', () => {
      openAndGetFirst();
      component.closeSidebar();
      expect(component.reportMenuItemsCache.size).toBe(0);
    });
  });
});
