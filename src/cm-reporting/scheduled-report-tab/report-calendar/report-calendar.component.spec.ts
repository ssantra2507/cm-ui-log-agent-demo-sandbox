import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { animationFrameScheduler, of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReportCalendarComponent, CalendarAppointment } from './report-calendar.component';
import { ReportItem, SidebarReportDetail, CalendarStateSnapshot, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

describe('ReportCalendarComponent', () => {
  let component: ReportCalendarComponent;
  let fixture: ComponentFixture<ReportCalendarComponent>;

  const authServiceMock = {
    sideBarVisibilityChanged: new EventEmitter<boolean>(),
  };

  const bsModalServiceMock = {
    show: jasmine.createSpy('show'),
    onHidden: of({}),
  };

  const coreServiceMock = {
    getUserRoleName: jasmine.createSpy('getUserRoleName').and.returnValue('Admin'),
  };

  const lockingServiceMock = {};

  const openitemsServiceMock = {};

  const dashboardServiceMock = {};

  const today = new Date();
  const pastMonth = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const reportDate1 = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 10, 9, 30);
  const reportDate2 = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 15, 14, 0);
  const reportDate3 = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 10, 11, 0);

  const mockReports: ReportItem[] = [
    {
      oid: '1',
      recipientId: 1,
      recipientName: 'John Doe',
      reportName: 'Monthly Compliance',
      userReportName: 'My Compliance Report',
      date: reportDate1,
      scheduledStart: reportDate1,
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'Compliance',
      recurrencePatternOID: 'RP001',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      recipientOID: "OID001",
      resultDataFile: "",
      recipientList: [],
      message: '',
    },
    {
      oid: '2',
      recipientId: 2,
      recipientName: 'Jane Smith',
      reportName: 'Weekly Summary',
      userReportName: 'Summary Report',
      date: reportDate2,
      scheduledStart: reportDate2,
      processingStarted: new Date(reportDate2.getTime() + 5 * 60000),
      compiledServerDate: new Date(reportDate2.getTime() + 5 * 60000),
      compiledLocalDate: new Date(reportDate2.getTime() + 5 * 60000),
      reportType: 'Summary',
      recurrencePatternOID: 'RP002',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      recipientOID: "OID002",
      resultDataFile: "",
      recipientList: [],
      message: '',
    },
    {
      oid: '3',
      recipientId: 1,
      recipientName: 'John Doe',
      reportName: 'Daily Check',
      userReportName: 'Check Report',
      date: reportDate3,
      scheduledStart: reportDate3,
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'Daily',
      recurrencePatternOID: 'RP003',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      recipientOID: "OID001",
      resultDataFile: "",
      recipientList: [],
      message: '',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCalendarComponent],
      providers: [
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: BsModalService, useValue: bsModalServiceMock },
        { provide: ScheduledReportService, useValue: {} },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: OpenitemsService, useValue: openitemsServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportCalendarComponent);
    component = fixture.componentInstance;
    component.sidebar = {
      openSidebar: jasmine.createSpy('openSidebar'),
      closeSidebar: jasmine.createSpy('closeSidebar'),
      showSidebar: false,
      getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue({ showSidebar: false, sidebarDate: null, viewMode: 'month', activeRecipientName: null }),
      restoreState: jasmine.createSpy('restoreState'),
    } as any;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize currentDate to today', () => {
      const now = new Date();
      const currentDate = component.currentDate();
      expect(currentDate.getFullYear()).toBe(now.getFullYear());
      expect(currentDate.getMonth()).toBe(now.getMonth());
      expect(currentDate.getDate()).toBe(now.getDate());
    });

    it('should initialize today as current date', () => {
      const now = new Date();
      expect(component.today.getFullYear()).toBe(now.getFullYear());
      expect(component.today.getMonth()).toBe(now.getMonth());
      expect(component.today.getDate()).toBe(now.getDate());
    });

    it('should initialize appointments signal as empty array', () => {
      expect(component.appointments()).toEqual([]);
    });

    it('should initialize reports signal as empty array', () => {
      expect(component.reports()).toEqual([]);
    });

    it('should initialize schedulerElement as null', () => {
      expect(component['schedulerElement']).toBeNull();
    });

    it('should initialize selectedDate as null', () => {
      expect(component['selectedDate']).toBeNull();
    });

    it('should initialize calendarMinWidth as null', () => {
      expect(component.calendarMinWidth).toBeNull();
    });

    it('should initialize appSidebarOpen as false', () => {
      expect(component['appSidebarOpen']).toBeFalse();
    });

    it('should initialize lastContainerWidth as null', () => {
      expect(component['lastContainerWidth']).toBeNull();
    });

    it('should initialize sidebarChangeGen as 0', () => {
      expect(component['sidebarChangeGen']).toBe(0);
    });

    it('should subscribe to sideBarVisibilityChanged without throwing', () => {
      expect(() => authServiceMock.sideBarVisibilityChanged.emit(false)).not.toThrow();
    });

    it('should initialize sidebarVisible signal as false', () => {
      expect(component.sidebarVisible()).toBeFalse();
    });

    it('should initialize draftRecipientFilters as empty array', () => {
      expect(component.draftRecipientFilters()).toEqual([]);
    });

    it('should initialize draftReportTypeFilters as empty array', () => {
      expect(component.draftReportTypeFilters()).toEqual([]);
    });

    it('should initialize isPrevDisabled as true when no dateRange', () => {
      expect(component.isPrevDisabled()).toBeTrue();
    });

    it('should initialize isNextDisabled as true when no dateRange', () => {
      expect(component.isNextDisabled()).toBeTrue();
    });

    it('should return false for isSidebarVisible when sidebarVisible signal is false', () => {
      expect(component.isSidebarVisible).toBeFalse();
    });

    it('should have reportData input defaulting to empty array', () => {
      expect(component.reportData()).toEqual([]);
    });

    it('should have dateRange input defaulting to null', () => {
      expect(component.dateRange()).toBeNull();
    });

    it('should have default isMaintenanceMode as false', () => {
      expect(component.isMaintenanceMode()).toBe(false);
    });
  });

  describe('COMPUTED - currentMonthYear', () => {
    it('should return formatted month and year string', () => {
      component.currentDate.set(new Date(2026, 4, 1));
      expect(component.currentMonthYear()).toBe('May 2026');
    });

    it('should update when currentDate changes', () => {
      component.currentDate.set(new Date(2026, 0, 15));
      expect(component.currentMonthYear()).toBe('January 2026');
    });

    it('should handle December correctly', () => {
      component.currentDate.set(new Date(2025, 11, 1));
      expect(component.currentMonthYear()).toBe('December 2025');
    });
  });

  describe('COMPUTED - isPrevDisabled', () => {
    it('should return true when dateRange is null', () => {
      expect(component.isPrevDisabled()).toBeTrue();
    });

    it('should return true when currentDate is at range start month', () => {
      const rangeStart = new Date(2026, 3, 1);
      const rangeEnd = new Date(2026, 5, 3);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
      component.currentDate.set(new Date(2026, 3, 15));
      expect(component.isPrevDisabled()).toBeTrue();
    });

    it('should return false when currentDate is after range start month', () => {
      const rangeStart = new Date(2026, 3, 1);
      const rangeEnd = new Date(2026, 5, 3);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
      component.currentDate.set(new Date(2026, 4, 1));
      expect(component.isPrevDisabled()).toBeFalse();
    });
  });

  describe('COMPUTED - isNextDisabled', () => {
    it('should return true when dateRange is null', () => {
      expect(component.isNextDisabled()).toBeTrue();
    });

    it('should return true when currentDate is at range end month', () => {
      const rangeStart = new Date(2026, 3, 1);
      const rangeEnd = new Date(2026, 5, 3);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
      component.currentDate.set(new Date(2026, 5, 1));
      expect(component.isNextDisabled()).toBeTrue();
    });

    it('should return false when currentDate is before range end month', () => {
      const rangeStart = new Date(2026, 3, 1);
      const rangeEnd = new Date(2026, 5, 3);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
      component.currentDate.set(new Date(2026, 4, 1));
      expect(component.isNextDisabled()).toBeFalse();
    });
  });

  describe('COMPUTED - isTodayDisabled', () => {
    it('should return false when dateRange is null', () => {
      expect(component.isTodayDisabled()).toBeFalse();
    });

    it('should return false when today is within range', () => {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 28);
      fixture.componentRef.setInput('dateRange', { start, end });
      expect(component.isTodayDisabled()).toBeFalse();
    });

    it('should return true when today is after range end', () => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear() - 1, 2, 3);
      fixture.componentRef.setInput('dateRange', { start, end });
      expect(component.isTodayDisabled()).toBeTrue();
    });

    it('should return true when today is before range start', () => {
      const start = new Date(today.getFullYear() + 1, 0, 1);
      const end = new Date(today.getFullYear() + 1, 2, 3);
      fixture.componentRef.setInput('dateRange', { start, end });
      expect(component.isTodayDisabled()).toBeTrue();
    });

    it('should return false when today equals range start (boundary, ignoring time)', () => {
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
      const end = new Date(today.getFullYear() + 1, 0, 1);
      fixture.componentRef.setInput('dateRange', { start, end });
      expect(component.isTodayDisabled()).toBeFalse();
    });

    it('should return false when today equals range end (boundary, ignoring time)', () => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 1);
      fixture.componentRef.setInput('dateRange', { start, end });
      expect(component.isTodayDisabled()).toBeFalse();
    });
  });

  describe('GETTER - isSidebarVisible', () => {
    it('should return true when sidebarVisible signal is true', () => {
      component.sidebarVisible.set(true);
      expect(component.isSidebarVisible).toBeTrue();
    });

    it('should return false when sidebarVisible signal is false', () => {
      component.sidebarVisible.set(false);
      expect(component.isSidebarVisible).toBeFalse();
    });

    it('should reflect changes to sidebarVisible signal', () => {
      component.sidebarVisible.set(false);
      expect(component.isSidebarVisible).toBeFalse();
      component.sidebarVisible.set(true);
      expect(component.isSidebarVisible).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - goToToday', () => {
    it('should close sidebar before navigating', () => {
      component.sidebarVisible.set(true);
      const closeSpy = jasmine.createSpy('closeSidebar');
      component.sidebar = { closeSidebar: closeSpy, showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.goToToday();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should set currentDate to today', () => {
      component.currentDate.set(new Date(2020, 0, 1));
      component.goToToday();
      const now = new Date();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(now.getFullYear());
      expect(result.getMonth()).toBe(now.getMonth());
      expect(result.getDate()).toBe(now.getDate());
    });

    it('should set selectedDate to today date-only', () => {
      component.goToToday();
      const selected = component['selectedDate']!;
      expect(selected).toBeTruthy();
      expect(selected.getFullYear()).toBe(component.today.getFullYear());
      expect(selected.getMonth()).toBe(component.today.getMonth());
      expect(selected.getDate()).toBe(component.today.getDate());
      expect(selected.getHours()).toBe(0);
      expect(selected.getMinutes()).toBe(0);
    });

    it('should return early without changing currentDate when isTodayDisabled is true', () => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear() - 1, 2, 3);
      fixture.componentRef.setInput('dateRange', { start, end });
      const before = component.currentDate();
      component['selectedDate'] = null;

      component.goToToday();

      expect(component.currentDate()).toBe(before);
      expect(component['selectedDate']).toBeNull();
    });
  });

  describe('PRIVATE METHODS - isTodayWithin', () => {
    it('should return true when today is within the range', () => {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 28);
      expect(component['isTodayWithin']({ start, end })).toBeTrue();
    });

    it('should return false when today is after end', () => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear() - 1, 11, 31);
      expect(component['isTodayWithin']({ start, end })).toBeFalse();
    });

    it('should return false when today is before start', () => {
      const start = new Date(today.getFullYear() + 1, 0, 1);
      const end = new Date(today.getFullYear() + 1, 11, 31);
      expect(component['isTodayWithin']({ start, end })).toBeFalse();
    });

    it('should return true when today equals start (time-of-day ignored)', () => {
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 18, 0, 0);
      const end = new Date(today.getFullYear() + 1, 0, 1);
      expect(component['isTodayWithin']({ start, end })).toBeTrue();
    });

    it('should return true when today equals end (time-of-day ignored)', () => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 1);
      expect(component['isTodayWithin']({ start, end })).toBeTrue();
    });
  });

  describe('EFFECT - dateRangeEffect', () => {
    it('should land on the end month when today is outside the range', fakeAsync(() => {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear() - 1, 2, 3);
      fixture.componentRef.setInput('dateRange', { start, end });
      fixture.detectChanges();
      tick();

      const result = component.currentDate();
      expect(result.getFullYear()).toBe(end.getFullYear());
      expect(result.getMonth()).toBe(end.getMonth());
      expect(result.getDate()).toBe(1);
    }));

    it('should land on today when today is within the range', fakeAsync(() => {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 28);
      fixture.componentRef.setInput('dateRange', { start, end });
      fixture.detectChanges();
      tick();

      const result = component.currentDate();
      expect(result.getFullYear()).toBe(today.getFullYear());
      expect(result.getMonth()).toBe(today.getMonth());
    }));

    it('should not change currentDate when dateRange is null', fakeAsync(() => {
      const initial = component.currentDate();
      fixture.detectChanges();
      tick();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(initial.getFullYear());
      expect(result.getMonth()).toBe(initial.getMonth());
    }));
  });

  describe('PUBLIC METHODS - navigatePrevious', () => {
    beforeEach(() => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      const rangeEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
    });

    it('should close sidebar before navigating', () => {
      component.sidebarVisible.set(true);
      const closeSpy = jasmine.createSpy('closeSidebar');
      component.sidebar = { closeSidebar: closeSpy, showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigatePrevious();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should navigate to previous month', () => {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      component.currentDate.set(start);
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getMonth()).toBe(new Date(today.getFullYear(), today.getMonth() - 2, 1).getMonth());
    });

    it('should NOT navigate when isPrevDisabled is true', () => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth(), 1);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: new Date(today.getFullYear(), today.getMonth(), today.getDate()) });
      component.currentDate.set(rangeStart);
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getMonth()).toBe(rangeStart.getMonth());
    });
  });

  describe('PUBLIC METHODS - navigateNext', () => {
    beforeEach(() => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      const rangeEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
    });

    it('should close sidebar before navigating', () => {
      component.sidebarVisible.set(true);
      const closeSpy = jasmine.createSpy('closeSidebar');
      component.sidebar = { closeSidebar: closeSpy, showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigateNext();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should navigate to next month when not disabled', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigateNext();
      const result = component.currentDate();
      expect(result.getMonth()).toBe(new Date(today.getFullYear(), today.getMonth() - 1, 1).getMonth());
    });

    it('should NOT navigate when isNextDisabled is true', () => {
      component.currentDate.set(new Date(today.getFullYear(), today.getMonth(), 1));
      component.navigateNext();
      expect(component.currentDate().getMonth()).toBe(today.getMonth());
    });
  });

  describe('PUBLIC METHODS - onAppointmentClick', () => {
    it('should cancel the event', () => {
      const event = { cancel: false, appointmentData: undefined } as any;
      component.onAppointmentClick(event);
      expect(event.cancel).toBeTrue();
    });

    it('should set selectedDate and call openSidebarForDate when appointmentData has startDate', fakeAsync(() => {
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      const apptDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));

      const event = { cancel: false, appointmentData: { startDate: apptDate } } as any;
      component.onAppointmentClick(event);
      tick();

      expect(component['selectedDate']!.getDate()).toBe(reportDate1.getDate());
      expect(component.sidebar.openSidebar).toHaveBeenCalledWith(jasmine.any(Date), mockReports);
    }));
  });

  describe('PUBLIC METHODS - onAppointmentDblClick', () => {
    it('should cancel the double-click event to suppress the DX tooltip', () => {
      const event = { cancel: false } as any;
      component.onAppointmentDblClick(event);
      expect(event.cancel).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - onCellClick', () => {
    it('should cancel event when cellData is undefined', () => {
      const event = { cancel: false, cellData: undefined } as any;
      component.onCellClick(event);
      expect(event.cancel).toBeTrue();
    });

    it('should cancel event when cellData.startDate is null', () => {
      const event = { cancel: false, cellData: { startDate: null } } as any;
      component.onCellClick(event);
      expect(event.cancel).toBeTrue();
    });

    it('should cancel event and return early when cell date is in the future', () => {
      const futureDate = new Date(component.today.getFullYear() + 1, 0, 1);
      const event = { cancel: false, cellData: { startDate: futureDate } } as any;
      component.onCellClick(event);
      expect(event.cancel).toBeTrue();
      expect(component['selectedDate']).toBeNull();
    });

    it('should re-apply cell styling after cancelling a future date click', fakeAsync(() => {
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(component.today.getFullYear(), component.today.getMonth(), 1));
      spyOn<any>(component, 'applyCellStyling');

      const futureDate = new Date(component.today.getFullYear() + 1, 0, 1);
      const event = { cancel: false, cellData: { startDate: futureDate } } as any;
      component.onCellClick(event);
      tick(16); // requestAnimationFrame

      expect(event.cancel).toBeTrue();
      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));

    it('should set selectedDate when cell date is today or in the past', fakeAsync(() => {
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      const pastDate = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 5);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));

      const event = { cancel: false, cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(event.cancel).toBeFalsy();
      expect(component['selectedDate']).toBe(pastDate);
    }));

    it('should call sidebar.openSidebar with date and reports', fakeAsync(() => {
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      const cellDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));

      const event = { cellData: { startDate: cellDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component.sidebar.openSidebar).toHaveBeenCalledWith(cellDate, mockReports);
    }));
  });

  describe('PUBLIC METHODS - onContentReady', () => {
    it('should store the scheduler element', () => {
      const mockElement = document.createElement('div');
      const event = { element: mockElement } as any;
      component.onContentReady(event);
      expect(component['schedulerElement']).toBe(mockElement);
    });

    it('should call applyCellStyling synchronously', () => {
      const mockElement = createMockSchedulerElement(35);
      component.currentDate.set(new Date(2026, 4, 1));
      spyOn<any>(component, 'applyCellStyling');

      component.onContentReady({ element: mockElement } as any);

      expect(component['applyCellStyling']).toHaveBeenCalled();
    });

    it('should call observeLayoutAndRepaintOnce only on the first content-ready', () => {
      spyOn<any>(component, 'observeLayoutAndRepaintOnce');
      spyOn<any>(component, 'scheduleCollectorReposition');
      spyOn<any>(component, 'ensureCollectorObserver');
      const mockElement = document.createElement('div');

      component.onContentReady({ element: mockElement } as any);
      component.onContentReady({ element: mockElement } as any);

      expect(component['observeLayoutAndRepaintOnce']).toHaveBeenCalledTimes(1);
      expect(component['firstContentReadyHandled']).toBeTrue();
    });

    it('should call repositionCollectors and ensureCollectorObserver every time', () => {
      spyOn<any>(component, 'observeLayoutAndRepaintOnce');
      spyOn<any>(component, 'repositionCollectors');
      spyOn<any>(component, 'ensureCollectorObserver');
      const mockElement = document.createElement('div');

      component.onContentReady({ element: mockElement } as any);
      component.onContentReady({ element: mockElement } as any);

      expect(component['repositionCollectors']).toHaveBeenCalledTimes(2);
      expect(component['ensureCollectorObserver']).toHaveBeenCalledTimes(2);
    });

    it('should call scheduler repaint on subsequent content-ready when pendingRepaintAfterRestore is true', fakeAsync(() => {
      spyOn<any>(component, 'observeLayoutAndRepaintOnce');
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      const mockElement = document.createElement('div');

      component.onContentReady({ element: mockElement } as any); // first — sets firstContentReadyHandled
      component['pendingRepaintAfterRestore'] = true;
      component.onContentReady({ element: mockElement } as any); // second — pendingRepaintAfterRestore true
      tick();

      expect(repaintSpy).toHaveBeenCalled();
      expect(component['pendingRepaintAfterRestore']).toBeFalse();
    }));

    it('should NOT call scheduler repaint on subsequent content-ready when pendingRepaintAfterRestore is false', fakeAsync(() => {
      spyOn<any>(component, 'observeLayoutAndRepaintOnce');
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      const mockElement = document.createElement('div');

      component.onContentReady({ element: mockElement } as any);
      component['pendingRepaintAfterRestore'] = false;
      component.onContentReady({ element: mockElement } as any);
      tick();

      expect(repaintSpy).not.toHaveBeenCalled();
    }));
  });

  describe('PRIVATE METHODS - ensureCollectorObserver', () => {
    it('should return early when schedulerElement is null', () => {
      component['schedulerElement'] = null;
      component['ensureCollectorObserver']();
      expect(component['collectorObserver']).toBeNull();
    });

    it('should return early when collectorObserver already exists', () => {
      component['schedulerElement'] = document.createElement('div');
      const existing = { disconnect: jasmine.createSpy('disconnect'), observe: jasmine.createSpy('observe') } as unknown as MutationObserver;
      component['collectorObserver'] = existing;
      component['ensureCollectorObserver']();
      expect(component['collectorObserver']).toBe(existing);
    });

    it('should return early when overlay element is missing', () => {
      component['schedulerElement'] = document.createElement('div');
      component['ensureCollectorObserver']();
      expect(component['collectorObserver']).toBeNull();
    });

    it('should attach a MutationObserver to the appointments overlay', () => {
      const root = document.createElement('div');
      const overlay = document.createElement('div');
      overlay.classList.add('dx-scheduler-appointments');
      root.appendChild(overlay);
      component['schedulerElement'] = root;

      component['ensureCollectorObserver']();
      expect(component['collectorObserver']).toBeTruthy();

      component['collectorObserver']?.disconnect();
      component['collectorObserver'] = null;
    });

    function withSyncMutationObserver<T>(run: (invoke: (records: Array<Partial<MutationRecord>>) => void) => T): T {
      const original = (window as any).MutationObserver;
      let stored: ((records: any) => void) | undefined;
      (window as any).MutationObserver = function (cb: (records: any) => void) {
        stored = cb;
        return { observe: () => undefined, disconnect: () => undefined };
      };
      try {
        return run((records) => stored?.(records));
      } finally {
        (window as any).MutationObserver = original;
      }
    }

    it('should schedule reposition when DX adds a child collector node', () => {
      withSyncMutationObserver((invoke) => {
        const root = document.createElement('div');
        const overlay = document.createElement('div');
        overlay.classList.add('dx-scheduler-appointments');
        root.appendChild(overlay);
        component['schedulerElement'] = root;
        const spy = spyOn<any>(component, 'scheduleCollectorReposition');

        component['ensureCollectorObserver']();
        invoke([{ type: 'childList', target: overlay }]);

        expect(spy).toHaveBeenCalled();
      });
    });

    it('should not schedule reposition for unrelated style mutations', () => {
      withSyncMutationObserver((invoke) => {
        const root = document.createElement('div');
        const overlay = document.createElement('div');
        overlay.classList.add('dx-scheduler-appointments');
        const child = document.createElement('div');
        overlay.appendChild(child);
        root.appendChild(overlay);
        component['schedulerElement'] = root;
        const spy = spyOn<any>(component, 'scheduleCollectorReposition');

        component['ensureCollectorObserver']();
        invoke([{ type: 'attributes', target: child }]);

        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should not schedule reposition when collector style.top matches lastAppliedTop (our own write)', () => {
      withSyncMutationObserver((invoke) => {
        const root = document.createElement('div');
        const overlay = document.createElement('div');
        overlay.classList.add('dx-scheduler-appointments');
        const collector = document.createElement('div');
        collector.classList.add('dx-scheduler-appointment-collector');
        collector.style.top = '50px';
        collector.dataset.lastAppliedTop = '50px';
        overlay.appendChild(collector);
        root.appendChild(overlay);
        component['schedulerElement'] = root;
        const spy = spyOn<any>(component, 'scheduleCollectorReposition');

        component['ensureCollectorObserver']();
        invoke([{ type: 'attributes', target: collector }]);

        expect(spy).not.toHaveBeenCalled();
      });
    });

    it('should schedule reposition when collector style.top differs from lastAppliedTop (DX moved it)', () => {
      withSyncMutationObserver((invoke) => {
        const root = document.createElement('div');
        const overlay = document.createElement('div');
        overlay.classList.add('dx-scheduler-appointments');
        const collector = document.createElement('div');
        collector.classList.add('dx-scheduler-appointment-collector');
        collector.style.top = '120px';
        collector.dataset.lastAppliedTop = '174px';
        overlay.appendChild(collector);
        root.appendChild(overlay);
        component['schedulerElement'] = root;
        const spy = spyOn<any>(component, 'scheduleCollectorReposition');

        component['ensureCollectorObserver']();
        invoke([{ type: 'attributes', target: collector }]);

        expect(spy).toHaveBeenCalled();
      });
    });
  });

  describe('PRIVATE METHODS - scheduleCollectorReposition', () => {
    it('should run repositionCollectors via requestAnimationFrame', fakeAsync(() => {
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { cb(0); return 0; });
      const spy = spyOn<any>(component, 'repositionCollectors');
      component['collectorRepositionScheduled'] = false;
      component['scheduleCollectorReposition']();

      expect(spy).toHaveBeenCalled();
      expect(component['collectorRepositionScheduled']).toBeFalse();
    }));

    it('should de-duplicate concurrent schedule calls', fakeAsync(() => {
      const rafQueue: FrameRequestCallback[] = [];
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { rafQueue.push(cb); return 0; });
      const spy = spyOn<any>(component, 'repositionCollectors');
      component['collectorRepositionScheduled'] = false;
      component['scheduleCollectorReposition']();
      component['scheduleCollectorReposition']();
      component['scheduleCollectorReposition']();

      rafQueue.forEach(cb => cb(0));
      expect(spy).toHaveBeenCalledTimes(1);
    }));
  });

  describe('PRIVATE METHODS - repositionCollectors', () => {
    it('should return early when schedulerElement is null', () => {
      component['schedulerElement'] = null;
      expect(() => component['repositionCollectors']()).not.toThrow();
    });

    it('should return early when there are no collectors', () => {
      component['schedulerElement'] = document.createElement('div');
      expect(() => component['repositionCollectors']()).not.toThrow();
    });

    it('should return early when there is no date-table cell', () => {
      const root = document.createElement('div');
      const collector = document.createElement('div');
      collector.classList.add('dx-scheduler-appointment-collector');
      root.appendChild(collector);
      component['schedulerElement'] = root;
      expect(() => component['repositionCollectors']()).not.toThrow();
    });

    it('should return early when row height is zero', () => {
      const root = document.createElement('div');
      const cell = document.createElement('div');
      cell.classList.add('dx-scheduler-date-table-cell');
      const collector = document.createElement('div');
      collector.classList.add('dx-scheduler-appointment-collector');
      collector.style.top = '0px';
      root.appendChild(cell);
      root.appendChild(collector);
      component['schedulerElement'] = root;
      component['repositionCollectors']();
      expect(collector.dataset.lastAppliedTop).toBeUndefined();
    });

    it('should snap collector to the bottom of its row using DX natural top', () => {
      const root = document.createElement('div');
      const cell = document.createElement('div');
      cell.classList.add('dx-scheduler-date-table-cell');
      spyOn(cell, 'getBoundingClientRect').and.returnValue({ height: 100 } as DOMRect);
      const collector = document.createElement('div');
      collector.classList.add('dx-scheduler-appointment-collector');
      collector.style.top = '120px';
      Object.defineProperty(collector, 'offsetHeight', { value: 20, configurable: true });
      root.appendChild(cell);
      root.appendChild(collector);
      component['schedulerElement'] = root;

      component['repositionCollectors']();
      expect(collector.style.top).toBe('174px');
      expect(collector.dataset.lastAppliedTop).toBe('174px');
      expect(collector.dataset.dxNaturalTop).toBe('120px');
    });

    it('should reuse the cached natural top when style.top equals our last write', () => {
      const root = document.createElement('div');
      const cell = document.createElement('div');
      cell.classList.add('dx-scheduler-date-table-cell');
      spyOn(cell, 'getBoundingClientRect').and.returnValue({ height: 100 } as DOMRect);
      const collector = document.createElement('div');
      collector.classList.add('dx-scheduler-appointment-collector');
      collector.style.top = '174px';
      collector.dataset.lastAppliedTop = '174px';
      collector.dataset.dxNaturalTop = '120px';
      Object.defineProperty(collector, 'offsetHeight', { value: 20, configurable: true });
      root.appendChild(cell);
      root.appendChild(collector);
      component['schedulerElement'] = root;

      component['repositionCollectors']();
      expect(collector.dataset.dxNaturalTop).toBe('120px');
      expect(collector.style.top).toBe('174px');
    });
  });

  describe('PRIVATE METHODS - observeLayoutAndRepaintOnce', () => {
    it('should return early when schedulerElement is null', () => {
      component['schedulerElement'] = null;
      expect(() => component['observeLayoutAndRepaintOnce']()).not.toThrow();
      expect(component['layoutResizeObserver']).toBeNull();
    });

    it('should return early when layoutResizeObserver already exists', () => {
      component['schedulerElement'] = document.createElement('div');
      const existing = { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') } as unknown as ResizeObserver;
      component['layoutResizeObserver'] = existing;
      component['observeLayoutAndRepaintOnce']();
      expect(component['layoutResizeObserver']).toBe(existing);
    });

    it('should fall back to a single repaint when ResizeObserver is unavailable', () => {
      const original = (window as any).ResizeObserver;
      (window as any).ResizeObserver = undefined;
      try {
        component['schedulerElement'] = document.createElement('div');
        const repaintSpy = jasmine.createSpy('repaint');
        component.scheduler = { instance: { repaint: repaintSpy } } as any;
        const scheduleSpy = spyOn(animationFrameScheduler, 'schedule').and.callFake((work: any) => {
          work();
          return { unsubscribe: () => undefined } as any;
        });

        component['observeLayoutAndRepaintOnce']();

        expect(scheduleSpy).toHaveBeenCalled();
        expect(repaintSpy).toHaveBeenCalled();
        expect(component['layoutResizeObserver']).toBeNull();
      } finally {
        (window as any).ResizeObserver = original;
      }
    });

    it('should observe scheduler element and trigger repaint after debounce', fakeAsync(() => {
      const root = document.createElement('div');
      component['schedulerElement'] = root;
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      const observeSpy = jasmine.createSpy('observe');
      let storedCallback: ResizeObserverCallback | undefined;
      const original = (window as any).ResizeObserver;
      (window as any).ResizeObserver = function (cb: ResizeObserverCallback) {
        storedCallback = cb;
        return { observe: observeSpy, disconnect: jasmine.createSpy('disconnect') };
      };

      try {
        component['observeLayoutAndRepaintOnce']();
        expect(observeSpy).toHaveBeenCalledWith(root);
        storedCallback?.([] as any, {} as any);
        tick(99);
        expect(repaintSpy).not.toHaveBeenCalled();
        tick(1);
        expect(repaintSpy).toHaveBeenCalled();
        expect(component['layoutResizeObserver']).toBeNull();
        expect(component['layoutSettledTimer']).toBeNull();
      } finally {
        (window as any).ResizeObserver = original;
      }
    }));

    it('should reset the debounce timer on consecutive resize events', fakeAsync(() => {
      const root = document.createElement('div');
      component['schedulerElement'] = root;
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      let storedCallback: ResizeObserverCallback | undefined;
      const original = (window as any).ResizeObserver;
      (window as any).ResizeObserver = function (cb: ResizeObserverCallback) {
        storedCallback = cb;
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };

      try {
        component['observeLayoutAndRepaintOnce']();
        storedCallback?.([] as any, {} as any);
        tick(80);
        storedCallback?.([] as any, {} as any);
        tick(80);
        expect(repaintSpy).not.toHaveBeenCalled();
        tick(20);
        expect(repaintSpy).toHaveBeenCalledTimes(1);
      } finally {
        (window as any).ResizeObserver = original;
      }
    }));
  });

  describe('PUBLIC METHODS - closeSidebar', () => {
    beforeEach(() => {
      // Prevent cdRef.detectChanges() from re-resolving @ViewChild('sidebarRef')
      // and overwriting the inline sidebar spy set in each test.
      spyOn(component['cdRef'], 'detectChanges').and.stub();
    });

    it('should call sidebar.closeSidebar and set sidebarVisible to false', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.sidebarVisible.set(true);

      component.closeSidebar();

      expect(component.sidebar.closeSidebar).toHaveBeenCalled();
      expect(component.sidebarVisible()).toBeFalse();
    });

    it('should reset calendarMinWidth to null when appSidebarOpen is false', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component['appSidebarOpen'] = false;
      component.calendarMinWidth = '800px';

      component.closeSidebar();

      expect(component.calendarMinWidth).toBeNull();
    });

    it('should KEEP calendarMinWidth when appSidebarOpen is true', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component['appSidebarOpen'] = true;
      component.calendarMinWidth = '1200px';

      component.closeSidebar();

      expect(component.calendarMinWidth).toBe('1200px');
    });

    it('should not throw when sidebar is undefined', () => {
      component.sidebar = undefined as any;
      expect(() => component.closeSidebar()).not.toThrow();
    });

    it('should call scheduler.instance.repaint after closing', fakeAsync(() => {
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { cb(0); return 0; });
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;

      component.closeSidebar();

      expect(repaintSpy).toHaveBeenCalled();
    }));

    it('should call applyCellStyling and repositionCollectors via requestAnimationFrame after repaint', fakeAsync(() => {
      const rafQueue: FrameRequestCallback[] = [];
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { rafQueue.push(cb); return 0; });
      const stylingSpy = spyOn<any>(component, 'applyCellStyling');
      const collectorSpy = spyOn<any>(component, 'repositionCollectors');
      component.scheduler = { instance: { repaint: jasmine.createSpy('repaint') } } as any;
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;

      component.closeSidebar();

      // First rAF for repaint
      rafQueue[0](0);
      expect(component.scheduler.instance.repaint).toHaveBeenCalled();

      // Second rAF for styling
      rafQueue[1](0);
      expect(stylingSpy).toHaveBeenCalled();
      expect(collectorSpy).toHaveBeenCalled();
    }));
  });

  describe('PUBLIC METHODS - onReportDeleted', () => {
    it('should remove the deleted report from reports signal', () => {
      component.reports.set(mockReports);
      const deletedReport: SidebarReportDetail = {
        oid: '1',
        items: [{ oid: '1', recipientName: 'John Doe' }],
        reportName: 'Monthly Compliance',
        userReportName: 'My Compliance Report',
        recipientName: 'John Doe',
        scheduledStart: reportDate1,
        processingStarted: null,
        compiledServerDate: null,
        compiledLocalDate: null,
        reportType: 'Compliance',
        recurrencePatternOID: 'RP001',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
      reportGroupIdentifier: '',
        isSchedReportInFuture: false,
        recipientOID: "",
        resultDataFile: "",
      };

      component.onReportDeleted(deletedReport);

      expect(component.reports().length).toBe(2);
      expect(component.reports().find(r => r.oid === '1')).toBeUndefined();
    });

    it('should update appointments after deletion', () => {
      component.reports.set(mockReports);
      const deletedReport: SidebarReportDetail = {
        oid: '1',
        items: [{ oid: '1', recipientName: 'John Doe' }],
        reportName: 'Monthly Compliance',
        userReportName: 'My Compliance Report',
        recipientName: 'John Doe',
        scheduledStart: reportDate1,
        processingStarted: null,
        compiledServerDate: null,
        compiledLocalDate: null,
        reportType: 'Compliance',
        recurrencePatternOID: 'RP001',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
      reportGroupIdentifier: '',
        isSchedReportInFuture: false,
        recipientOID: "",
        resultDataFile: "",
      };

      component.onReportDeleted(deletedReport);

      const appointments = component.appointments();
      expect(appointments.find(a => a.text === 'Monthly Compliance')).toBeUndefined();
    });

    it('should emit reportDeleted output', () => {
      component.reports.set(mockReports);
      const deletedReport: SidebarReportDetail = {
        oid: '2',
        items: [{ oid: '2', recipientName: 'Jane Smith' }],
        reportName: 'Weekly Summary',
        userReportName: 'Summary Report',
        recipientName: 'Jane Smith',
        scheduledStart: reportDate2,
        processingStarted: null,
        compiledServerDate: null,
        compiledLocalDate: null,
        reportType: 'Summary',
        recurrencePatternOID: 'RP002',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
      reportGroupIdentifier: '',
        isSchedReportInFuture: false,
        recipientOID: "",
        resultDataFile: "",
      };

      let emittedReport: SidebarReportDetail | undefined;
      component.reportDeleted.subscribe(r => emittedReport = r);

      component.onReportDeleted(deletedReport);

      expect(emittedReport).toEqual(deletedReport);
    });
  });

  describe('PUBLIC METHODS - onReportsDeleted', () => {
    it('should remove reports with deleted OIDs from reports signal', () => {
      component.reports.set(mockReports);
      const deletedOids = ['1', '2'];

      component.onReportsDeleted(deletedOids);

      expect(component.reports().length).toBe(1);
      expect(component.reports().find(r => r.oid === '1')).toBeUndefined();
      expect(component.reports().find(r => r.oid === '2')).toBeUndefined();
      expect(component.reports().find(r => r.oid === '3')).toBeDefined();
    });

    it('should update appointments signal after deletion', () => {
      component.reports.set(mockReports);
      const deletedOids = ['1'];
      spyOn(component as any, 'transformReports').and.returnValue([]);

      component.onReportsDeleted(deletedOids);

      expect((component as any).transformReports).toHaveBeenCalledWith(component.reports());
      expect(component.appointments()).toEqual([]);
    });

    it('should schedule scheduler repaint after deletion', () => {
      component.reports.set(mockReports);
      const deletedOids = ['1'];
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      spyOn(animationFrameScheduler, 'schedule').and.callFake((work: any) => {
        work();
        return { unsubscribe: () => undefined } as any;
      });

      component.onReportsDeleted(deletedOids);

      expect(repaintSpy).toHaveBeenCalled();
    });

    it('should call emitStateChanged after deletion', () => {
      component.reports.set(mockReports);
      const deletedOids = ['1'];
      spyOn(component as any, 'emitStateChanged');

      component.onReportsDeleted(deletedOids);

      expect((component as any).emitStateChanged).toHaveBeenCalled();
    });

    it('should handle empty deletedOids array', () => {
      component.reports.set(mockReports);
      const initialLength = component.reports().length;

      component.onReportsDeleted([]);

      expect(component.reports().length).toBe(initialLength);
    });

    it('should not error when scheduler instance is undefined', () => {
      component.reports.set(mockReports);
      const deletedOids = ['1'];
      component.scheduler = undefined as any;

      expect(() => component.onReportsDeleted(deletedOids)).not.toThrow();
    });

    it('should handle deleting all reports', () => {
      component.reports.set(mockReports);
      const allOids = mockReports.map(r => r.oid);

      component.onReportsDeleted(allOids);

      expect(component.reports().length).toBe(0);
      expect(component.appointments().length).toBe(0);
    });

    it('should handle deleting non-existent OIDs gracefully', () => {
      component.reports.set(mockReports);
      const initialLength = component.reports().length;

      component.onReportsDeleted(['non-existent-1', 'non-existent-2']);

      expect(component.reports().length).toBe(initialLength);
    });

    it('should handle mix of existing and non-existing OIDs', () => {
      component.reports.set(mockReports);

      component.onReportsDeleted(['1', 'non-existent', '2']);

      expect(component.reports().length).toBe(1);
      expect(component.reports().find(r => r.oid === '1')).toBeUndefined();
      expect(component.reports().find(r => r.oid === '2')).toBeUndefined();
      expect(component.reports().find(r => r.oid === '3')).toBeDefined();
    });
  });

  describe('PRIVATE METHODS - transformReports', () => {
    it('should produce one tile per unique report name, type, scheduledStart minute, and processingStarted minute', () => {
      const result: CalendarAppointment[] = component['transformReports'](mockReports);
      expect(result.length).toBe(3);
    });

    it('should count distinct recipients for same report key', () => {
      const duplicateReports: ReportItem[] = [
        { ...mockReports[0], oid: '1', recipientName: 'John Doe', recipientOID: 'OID001' },
        { ...mockReports[0], oid: '4', recipientName: 'Jane Smith', recipientOID: 'OID002' },
      ];
      const result = component['transformReports'](duplicateReports);
      expect(result.length).toBe(1);
      expect(result[0].recipients).toBe(2);
    });

    it('should create separate tiles for same report run at same scheduledStart but different processingStarted', () => {
      const base = { ...mockReports[0], oid: '1', recipientName: 'John Doe' };
      const run2 = { ...base, oid: '2', processingStarted: new Date(reportDate1.getTime() + 10 * 60000) };
      const result = component['transformReports']([base, run2]);
      expect(result.length).toBe(2);
    });

    it('should not double-count the same recipient via multiple recurrence patterns', () => {
      const sameRecipientReports: ReportItem[] = [
        { ...mockReports[0], oid: '1', recipientName: 'John Doe', recipientOID: 'OID001' },
        { ...mockReports[0], oid: '2', recipientName: 'John Doe', recipientOID: 'OID001' },
      ];
      const result = component['transformReports'](sameRecipientReports);
      expect(result.length).toBe(1);
      expect(result[0].recipients).toBe(1);
    });

    it('should set text to reportName', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].text).toBe('Monthly Compliance');
    });

    it('should set startDate as date-only (no time)', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].startDate.getHours()).toBe(0);
      expect(result[0].startDate.getMinutes()).toBe(0);
      expect(result[0].startDate.getDate()).toBe(reportDate1.getDate());
      expect(result[0].startDate.getMonth()).toBe(reportDate1.getMonth());
    });

    it('should set endDate equal to startDate', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].endDate.getTime()).toBe(result[0].startDate.getTime());
    });

    it('should format scheduledTime in 12-hour format', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].scheduledTime).toContain('9:30');
      expect(result[0].scheduledTime.toLowerCase()).toContain('am');
    });

    it('should set reportType from source report', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].reportType).toBe('Compliance');
    });

    it('should set recipients to 1 for unique reports', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].recipients).toBe(1);
    });

    it('should set recipientName from first report in group', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].recipientName).toBe('John Doe');
    });

    it('should handle empty reports array', () => {
      const result = component['transformReports']([]);
      expect(result).toEqual([]);
    });
  });

  describe('PRIVATE METHODS - openSidebarForDate', () => {
    beforeEach(() => {
      // Prevent cdRef.detectChanges() from re-resolving @ViewChild('sidebarRef')
      // and overwriting the inline sidebar spy set in each test.
      spyOn(component['cdRef'], 'detectChanges').and.stub();
    });

    it('should call sidebar.openSidebar with correct date and reports', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.sidebarVisible.set(false);
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.sidebar.openSidebar).toHaveBeenCalledWith(targetDate, mockReports);
    });

    it('should set calendarMinWidth from lastContainerWidth when calendarMinWidth is null', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.calendarMinWidth = null;
      component['lastContainerWidth'] = 950;
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.calendarMinWidth).toBe('950px');
    });

    it('should NOT set calendarMinWidth when lastContainerWidth is null', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.calendarMinWidth = null;
      component['lastContainerWidth'] = null;
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.calendarMinWidth).toBeNull();
    });

    it('should NOT update calendarMinWidth when it is already set', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: true }) } as any;
      component.calendarMinWidth = '900px';
      component['lastContainerWidth'] = 800;
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.calendarMinWidth).toBe('900px');
    });
  });

  describe('PRIVATE METHODS - applyCellStyling', () => {
    it('should return early if schedulerElement is null', () => {
      component['schedulerElement'] = null;
      expect(() => component['applyCellStyling']()).not.toThrow();
    });

    it('should add future-date-disabled class to cells after today', () => {
      const today = component.today;
      const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      component.currentDate.set(firstOfMonth);
      const mockElement = createMockSchedulerElement(42);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const startDay = firstOfMonth.getDay();

      let hasFutureDisabled = false;
      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);
        if (cellDate > todayStart) {
          expect(cell.classList.contains('future-date-disabled')).toBeTrue();
          hasFutureDisabled = true;
        }
      });
      expect(hasFutureDisabled).toBeTrue();
    });

    it('should not add future-date-disabled to cells when viewing a past month', () => {
      const today = component.today;
      const past = new Date(today.getFullYear() - 2, today.getMonth(), 1);
      component.currentDate.set(past);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      cells.forEach((cell: Element) => {
        expect(cell.classList.contains('future-date-disabled')).toBeFalse();
      });
    });

    it('should add selected-date class to cell matching selectedDate', () => {
      const today = component.today;
      const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const targetDate = new Date(today.getFullYear(), today.getMonth(), 3);
      component.currentDate.set(firstOfMonth);
      component['selectedDate'] = targetDate;
      const mockElement = createMockSchedulerElement(42);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const startDay = firstOfMonth.getDay();

      let selectedFound = false;
      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);
        if (cellDate.getTime() === targetDate.getTime()) {
          expect(cell.classList.contains('selected-date')).toBeTrue();
          selectedFound = true;
        }
      });
      expect(selectedFound).toBeTrue();
    });

    it('should not add selected-date when selectedDate is null', () => {
      const today = component.today;
      component.currentDate.set(new Date(today.getFullYear(), today.getMonth(), 1));
      component['selectedDate'] = null;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      cells.forEach((cell: Element) => {
        expect(cell.classList.contains('selected-date')).toBeFalse();
      });
    });

    it('should remove previous future-date-disabled and selected-date classes', () => {
      const today = component.today;
      const past = new Date(today.getFullYear() - 2, 0, 1);
      component.currentDate.set(past);
      const mockElement = createMockSchedulerElement(35);
      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      cells[0].classList.add('future-date-disabled');
      cells[1].classList.add('selected-date');
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      expect(cells[0].classList.contains('future-date-disabled')).toBeFalse();
      expect(cells[1].classList.contains('selected-date')).toBeFalse();
    });
  });

  describe('PRIVATE METHODS - onAppSidebarVisibilityChanged', () => {
    beforeEach(() => {
      spyOn<any>(component, 'resolveFullContainerWidth').and.returnValue(1200);
      // Stub detectChanges to prevent ViewChild re-query from overwriting our scheduler spy
      // and to prevent onContentReady → observeContainerWidth from resetting appSidebarOpen.
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      component['firstContentReadyHandled'] = true;
    });

    it('should set appSidebarOpen to true on open', () => {
      component['onAppSidebarVisibilityChanged'](true);
      expect(component['appSidebarOpen']).toBeTrue();
    });

    it('should set calendarMinWidth on open when resolveFullContainerWidth returns > 0', () => {
      component['onAppSidebarVisibilityChanged'](true);
      expect(component.calendarMinWidth).toBe('1200px');
    });

    it('should NOT update lastContainerWidth on open (it is managed by containerResizeObserver)', () => {
      component['lastContainerWidth'] = 999;
      component['onAppSidebarVisibilityChanged'](true);
      expect(component['lastContainerWidth']).toBe(999);
    });

    it('should use lastContainerWidth as the lock width when it is set', () => {
      component['lastContainerWidth'] = 850;
      component['onAppSidebarVisibilityChanged'](true);
      expect(component.calendarMinWidth).toBe('850px');
    });

    it('should fall back to resolveFullContainerWidth when lastContainerWidth is null', () => {
      component['lastContainerWidth'] = null;
      component['onAppSidebarVisibilityChanged'](true);
      expect(component.calendarMinWidth).toBe('1200px');
    });

    it('should preserve calendarMinWidth and skip DOM update when lock already held on open', fakeAsync(() => {
      component.calendarMinWidth = '900px';
      component['lastContainerWidth'] = 850;
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;

      component['onAppSidebarVisibilityChanged'](true);
      tick();

      expect(component.calendarMinWidth).toBe('900px');
      expect(repaintSpy).toHaveBeenCalled();
    }));

    it('should NOT set calendarMinWidth on open when resolveFullContainerWidth returns 0', () => {
      (component['resolveFullContainerWidth'] as jasmine.Spy).and.returnValue(0);
      component.calendarMinWidth = null;
      component['onAppSidebarVisibilityChanged'](true);
      expect(component.calendarMinWidth).toBeNull();
    });

    it('should call repaint after open', fakeAsync(() => {
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { cb(0); return 0; });
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      component['onAppSidebarVisibilityChanged'](true);
      expect(repaintSpy).toHaveBeenCalled();
    }));

    it('should cancel pending close timer when opened', fakeAsync(() => {
      const clearSpy = spyOn(window, 'clearTimeout').and.callThrough();
      const timerId = window.setTimeout(() => {}, 10000);
      component['appSidebarCloseTimer'] = timerId;

      component['onAppSidebarVisibilityChanged'](true);

      expect(clearSpy).toHaveBeenCalledWith(timerId);
      expect(component['appSidebarCloseTimer']).toBeNull();
      tick(10000);
    }));

    it('should null calendarMinWidth on close when sidebarVisible is false', fakeAsync(() => {
      component.calendarMinWidth = '1200px';
      component.sidebarVisible.set(false);
      component['onAppSidebarVisibilityChanged'](false);
      tick();
      expect(component.calendarMinWidth).toBeNull();
    }));

    it('should NOT null calendarMinWidth on close when sidebarVisible is true', fakeAsync(() => {
      component.calendarMinWidth = '1200px';
      component.sidebarVisible.set(true);
      component['onAppSidebarVisibilityChanged'](false);
      tick();
      expect(component.calendarMinWidth).toBe('1200px');
    }));

    it('should call repaint after close', fakeAsync(() => {
      spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => { cb(0); return 0; });
      const repaintSpy = jasmine.createSpy('repaint');
      component.scheduler = { instance: { repaint: repaintSpy } } as any;
      component.sidebarVisible.set(false);
      component['onAppSidebarVisibilityChanged'](false);
      flush(); // flush setTimeout
      expect(repaintSpy).toHaveBeenCalled();
    }));

    it('should skip stale close callback when a newer event increments the generation', fakeAsync(() => {
      component.calendarMinWidth = '1200px';
      component.sidebarVisible.set(false);

      // Close — queues a setTimeout; then open — increments gen, so close callback should be discarded
      component['onAppSidebarVisibilityChanged'](false);
      component['onAppSidebarVisibilityChanged'](true);

      tick();

      // calendarMinWidth should be '1200px' (open logic ran), not null (stale close ran)
      expect(component.calendarMinWidth).toBe('1200px');
    }));

    it('should set appSidebarOpen to false on close', fakeAsync(() => {
      component['appSidebarOpen'] = true;
      component.sidebarVisible.set(false);
      component['onAppSidebarVisibilityChanged'](false);
      tick();
      expect(component['appSidebarOpen']).toBeFalse();
    }));
  });

  describe('PRIVATE METHODS - resolveFullContainerWidth', () => {
    afterEach(() => {
      document.body.classList.remove('sidebar-is-open');
    });

    function stubContainerWidth(width: number): void {
      // The template always renders .report-calendar-container — find the real element and stub its offsetWidth.
      fixture.detectChanges();
      const containerEl = component['el'].nativeElement.querySelector('.report-calendar-container');
      if (containerEl) {
        Object.defineProperty(containerEl, 'offsetWidth', { value: width, configurable: true });
      }
    }

    it('should return offsetWidth when sidebar-is-open is NOT on body', () => {
      document.body.classList.remove('sidebar-is-open');
      stubContainerWidth(800);

      const result = component['resolveFullContainerWidth']();

      expect(result).toBe(800);
    });

    it('should back-compute full width (/ 0.75) when sidebar-is-open is on body and wide viewport', () => {
      document.body.classList.add('sidebar-is-open');
      Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
      stubContainerWidth(900);

      const result = component['resolveFullContainerWidth']();

      expect(result).toBe(Math.round(900 / 0.75));
    });

    it('should return plain offsetWidth when sidebar-is-open is on body but viewport <= 1024', () => {
      document.body.classList.add('sidebar-is-open');
      Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
      stubContainerWidth(600);

      const result = component['resolveFullContainerWidth']();

      expect(result).toBe(600);
    });

    it('should return 0 when container element is not found', () => {
      // Stub querySelector to return null so no container is found
      spyOn(component['el'].nativeElement, 'querySelector').and.returnValue(null);

      const result = component['resolveFullContainerWidth']();

      expect(result).toBe(0);
    });
  });

  describe('PRIVATE METHODS - observeContainerWidth', () => {
    let originalResizeObserver: any;

    beforeEach(() => {
      originalResizeObserver = (window as any).ResizeObserver;
      // Stub resolveFullContainerWidth so init does not interfere with lastContainerWidth assertions
      spyOn<any>(component, 'resolveFullContainerWidth').and.returnValue(750);
      // Ensure containerResizeObserver is null so observeContainerWidth doesn't return early
      component['containerResizeObserver']?.disconnect();
      component['containerResizeObserver'] = null;
    });

    afterEach(() => {
      (window as any).ResizeObserver = originalResizeObserver;
      document.body.classList.remove('sidebar-is-open');
      component['containerResizeObserver']?.disconnect();
      component['containerResizeObserver'] = null;
    });

    it('should return early if containerResizeObserver already exists', () => {
      const existing = { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') } as unknown as ResizeObserver;
      component['containerResizeObserver'] = existing;
      component['observeContainerWidth']();
      expect(component['containerResizeObserver']).toBe(existing);
    });

    it('should return early when container element is not found', () => {
      spyOn(component['el'].nativeElement, 'querySelector').and.returnValue(null);
      (window as any).ResizeObserver = function () {
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };
      component['observeContainerWidth']();
      expect(component['containerResizeObserver']).toBeNull();
    });

    it('should set calendarMinWidth when appSidebarOpen is true on init', () => {
      document.body.classList.add('sidebar-is-open');
      Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });

      (window as any).ResizeObserver = function () {
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };

      component['observeContainerWidth']();

      expect(component['appSidebarOpen']).toBeTrue();
      expect(component.calendarMinWidth).toBe('750px');
    });

    it('should NOT set calendarMinWidth when appSidebarOpen is false on init', () => {
      document.body.classList.remove('sidebar-is-open');

      (window as any).ResizeObserver = function () {
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };

      component.calendarMinWidth = null;
      component['observeContainerWidth']();

      expect(component.calendarMinWidth).toBeNull();
    });

    it('should update lastContainerWidth via ResizeObserver when calendarMinWidth and appSidebarOpen are both falsy', () => {
      document.body.classList.remove('sidebar-is-open');

      let storedCallback: ResizeObserverCallback | undefined;
      (window as any).ResizeObserver = function (cb: ResizeObserverCallback) {
        storedCallback = cb;
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };

      component.calendarMinWidth = null;
      component['appSidebarOpen'] = false;
      component['observeContainerWidth']();

      // Simulate a resize event — should update lastContainerWidth
      storedCallback?.([{ contentRect: { width: 900 } } as any], {} as any);
      expect(component['lastContainerWidth']).toBe(900);
    });

    it('should NOT update lastContainerWidth when calendarMinWidth is set', () => {
      document.body.classList.remove('sidebar-is-open');

      let storedCallback: ResizeObserverCallback | undefined;
      (window as any).ResizeObserver = function (cb: ResizeObserverCallback) {
        storedCallback = cb;
        return { observe: jasmine.createSpy('observe'), disconnect: jasmine.createSpy('disconnect') };
      };

      component.calendarMinWidth = null;
      component['appSidebarOpen'] = false;
      component['observeContainerWidth']();

      // Lock min-width after init, then fire resize — should NOT update
      component.calendarMinWidth = '800px';
      component['lastContainerWidth'] = 800;

      storedCallback?.([{ contentRect: { width: 400 } } as any], {} as any);
      expect(component['lastContainerWidth']).toBe(800);
    });
  });

  describe('LIFECYCLE - ngOnDestroy', () => {
    it('should NOT call sidebar.closeSidebar', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: true }) } as any;
      component.ngOnDestroy();
      expect(component.sidebar.closeSidebar).not.toHaveBeenCalled();
    });

    it('should not throw when sidebar is undefined', () => {
      component.sidebar = undefined as any;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should disconnect layoutResizeObserver, containerResizeObserver, and collectorObserver', () => {
      const layoutDisconnect = jasmine.createSpy('layoutDisconnect');
      const containerDisconnect = jasmine.createSpy('containerDisconnect');
      const collectorDisconnect = jasmine.createSpy('collectorDisconnect');
      component['layoutResizeObserver'] = { disconnect: layoutDisconnect } as unknown as ResizeObserver;
      component['containerResizeObserver'] = { disconnect: containerDisconnect } as unknown as ResizeObserver;
      component['collectorObserver'] = { disconnect: collectorDisconnect } as unknown as MutationObserver;

      component.ngOnDestroy();

      expect(layoutDisconnect).toHaveBeenCalled();
      expect(containerDisconnect).toHaveBeenCalled();
      expect(collectorDisconnect).toHaveBeenCalled();
      expect(component['layoutResizeObserver']).toBeNull();
      expect(component['containerResizeObserver']).toBeNull();
      expect(component['collectorObserver']).toBeNull();
    });

    it('should clear pending layoutSettledTimer', () => {
      spyOn(window, 'clearTimeout');
      component['layoutSettledTimer'] = 123 as unknown as number;

      component.ngOnDestroy();

      expect(window.clearTimeout).toHaveBeenCalledWith(123 as any);
      expect(component['layoutSettledTimer']).toBeNull();
    });

    it('should clear pending appSidebarCloseTimer', fakeAsync(() => {
      const clearSpy = spyOn(window, 'clearTimeout').and.callThrough();
      const timerId = window.setTimeout(() => {}, 10000);
      component['appSidebarCloseTimer'] = timerId;

      component.ngOnDestroy();

      expect(clearSpy).toHaveBeenCalledWith(timerId);
      expect(component['appSidebarCloseTimer']).toBeNull();
      tick(10000);
    }));

    it('should set isDestroying to true so emitStateChanged is suppressed', () => {
      component.ngOnDestroy();
      expect(component['isDestroying']).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - toggleFilterPopup', () => {
    it('should call buildFilterOptions', () => {
      spyOn<any>(component, 'buildFilterOptions');
      component.filterOverlay = { nativeElement: { visible: false, show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') } } as any;
      component.toggleFilterPopup();
      expect(component['buildFilterOptions']).toHaveBeenCalled();
    });

    it('should initialise draft signals from committed state on open', () => {
      spyOn<any>(component, 'buildFilterOptions');
      spyOn<any>(component, 'updateDraftFilterCounts');
      component.recipientFilters.set([{ name: 'John Doe', checked: false, count: 2 }]);
      component.reportTypeFilters.set([{ name: 'Compliance', checked: true, count: 1 }]);
      const panel = { visible: false, show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
      component.filterOverlay = { nativeElement: panel } as any;

      component.toggleFilterPopup();

      expect(component.draftRecipientFilters()).toEqual([{ name: 'John Doe', checked: false, count: 2 }]);
      expect(component.draftReportTypeFilters()).toEqual([{ name: 'Compliance', checked: true, count: 1 }]);
      expect(component['updateDraftFilterCounts']).toHaveBeenCalled();
      expect(panel.show).toHaveBeenCalled();
    });

    it('should discard draft changes and reset to committed state on close', () => {
      spyOn<any>(component, 'buildFilterOptions');
      component.recipientFilters.set([{ name: 'John Doe', checked: true, count: 2 }]);
      // Simulate user unchecking something in the draft
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: false, count: 2 }]);
      const panel = { visible: true, show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
      component.filterOverlay = { nativeElement: panel } as any;

      component.toggleFilterPopup();

      // Draft should be reset to committed (checked: true)
      expect(component.draftRecipientFilters()[0].checked).toBeTrue();
      expect(panel.hide).toHaveBeenCalled();
    });

    it('should not throw when filterOverlay nativeElement is null', () => {
      spyOn<any>(component, 'buildFilterOptions');
      component.filterOverlay = { nativeElement: null } as any;
      expect(() => component.toggleFilterPopup()).not.toThrow();
    });
  });

  describe('PUBLIC METHODS - onRecipientCheckChange', () => {
    it('should toggle checked state in draftRecipientFilters for matching recipient', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 3 },
        { name: 'Jane Smith', checked: true, count: 2 },
      ]);
      component.onRecipientCheckChange('John Doe');
      expect(component.draftRecipientFilters()[0].checked).toBeFalse();
      expect(component.draftRecipientFilters()[1].checked).toBeTrue();
    });

    it('should NOT modify committed recipientFilters', () => {
      component.recipientFilters.set([{ name: 'John Doe', checked: true, count: 3 }]);
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: true, count: 3 }]);
      component.onRecipientCheckChange('John Doe');
      expect(component.recipientFilters()[0].checked).toBeTrue();
    });

    it('should not change non-matching recipients', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: false, count: 3 },
        { name: 'Jane Smith', checked: true, count: 2 },
      ]);
      component.onRecipientCheckChange('John Doe');
      expect(component.draftRecipientFilters()[1].checked).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - onReportTypeCheckChange', () => {
    it('should toggle checked state in draftReportTypeFilters for matching report type', () => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 5 },
        { name: 'Summary', checked: false, count: 3 },
      ]);
      component.onReportTypeCheckChange('Compliance');
      expect(component.draftReportTypeFilters()[0].checked).toBeFalse();
      expect(component.draftReportTypeFilters()[1].checked).toBeFalse();
    });

    it('should NOT modify committed reportTypeFilters', () => {
      component.reportTypeFilters.set([{ name: 'Compliance', checked: true, count: 5 }]);
      component.draftReportTypeFilters.set([{ name: 'Compliance', checked: true, count: 5 }]);
      component.onReportTypeCheckChange('Compliance');
      expect(component.reportTypeFilters()[0].checked).toBeTrue();
    });
  });

  describe('COMPUTED - allFiltersSelected', () => {
    it('should return true when all draft recipient and type filters are checked', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 3 },
        { name: 'Jane Smith', checked: true, count: 2 },
      ]);
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 5 },
      ]);
      expect(component.allFiltersSelected()).toBeTrue();
    });

    it('should return false when a draft recipient filter is unchecked', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: false, count: 3 },
        { name: 'Jane Smith', checked: true, count: 2 },
      ]);
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 5 },
      ]);
      expect(component.allFiltersSelected()).toBeFalse();
    });

    it('should return false when a draft report type filter is unchecked', () => {
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: true, count: 3 }]);
      component.draftReportTypeFilters.set([{ name: 'Compliance', checked: false, count: 5 }]);
      expect(component.allFiltersSelected()).toBeFalse();
    });

    it('should return true when both draft filter arrays are empty', () => {
      component.draftRecipientFilters.set([]);
      component.draftReportTypeFilters.set([]);
      expect(component.allFiltersSelected()).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - applyFilters', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: true, count: 1 },
        { name: 'Daily', checked: true, count: 1 },
      ]);
      component.filterOverlay = { nativeElement: { hide: jasmine.createSpy('hide') } } as any;
    });

    it('should commit draft filters to committed state', () => {
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: false, count: 2 }]);
      component.applyFilters();
      expect(component.recipientFilters()[0].checked).toBeFalse();
    });

    it('should filter reports by selected recipients and types from draft', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: false, count: 1 },
      ]);
      component.applyFilters();
      expect(component.reports().length).toBe(2);
      expect(component.reports().every(r => r.recipientName === 'John Doe')).toBeTrue();
    });

    it('should filter reports by selected report types from draft', () => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: false, count: 1 },
      ]);
      component.applyFilters();
      expect(component.reports().length).toBe(1);
      expect(component.reports()[0].reportType).toBe('Compliance');
    });

    it('should update appointments signal after filtering', () => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: false, count: 1 },
      ]);
      component.applyFilters();
      expect(component.appointments().length).toBe(1);
      expect(component.appointments()[0].text).toBe('Monthly Compliance');
    });

    it('should close sidebar when no reports remain for selected date', () => {
      const closeSpy = jasmine.createSpy('closeSidebar');
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: closeSpy, showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.sidebarVisible.set(true);
      component['selectedDate'] = new Date(2099, 0, 1);
      component.applyFilters();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should update sidebar when reports remain for selected date', () => {
      const selectedDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: true }) } as any;
      component.sidebarVisible.set(true);
      component['selectedDate'] = selectedDate;
      component.applyFilters();
      expect(component.sidebar.openSidebar).toHaveBeenCalled();
    });

    it('should not touch sidebar when sidebar is not visible', () => {
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      component.sidebarVisible.set(false);
      component['selectedDate'] = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.applyFilters();
      expect(component.sidebar.openSidebar).not.toHaveBeenCalled();
      expect(component.sidebar.closeSidebar).not.toHaveBeenCalled();
    });

    it('should hide the filter panel', () => {
      component.applyFilters();
      expect((component.filterOverlay.nativeElement as any).hide).toHaveBeenCalled();
    });

    it('should not throw when filterOverlay panel is null', () => {
      component.filterOverlay = { nativeElement: null } as any;
      expect(() => component.applyFilters()).not.toThrow();
    });

    it('should persist filter state to monthFilterState for current month', () => {
      component.currentDate.set(new Date(2024, 6, 1));
      component.applyFilters();

      const saved = component['monthFilterState'].get('2024-6');
      expect(saved).toBeTruthy();
      expect(saved?.recipientFilters).toEqual(component.draftRecipientFilters());
      expect(saved?.reportTypeFilters).toEqual(component.draftReportTypeFilters());
    });

    it('should overwrite previous month state when applying filters', () => {
      component.currentDate.set(new Date(2024, 6, 1));
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: true, count: 2 }]);
      component.applyFilters();

      const firstSave = component['monthFilterState'].get('2024-6');
      expect(firstSave?.recipientFilters.length).toBe(1);

      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: false, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);
      component.applyFilters();

      const secondSave = component['monthFilterState'].get('2024-6');
      expect(secondSave?.recipientFilters.length).toBe(2);
    });
  });

  describe('PUBLIC METHODS - selectAllFilters', () => {
    it('should set all draft recipient filters to checked', () => {
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: false, count: 3 },
        { name: 'Jane Smith', checked: false, count: 2 },
      ]);
      component.selectAllFilters();
      expect(component.draftRecipientFilters().every(f => f.checked)).toBeTrue();
    });

    it('should set all draft report type filters to checked', () => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: false, count: 5 },
        { name: 'Summary', checked: false, count: 3 },
      ]);
      component.selectAllFilters();
      expect(component.draftReportTypeFilters().every(f => f.checked)).toBeTrue();
    });

    it('should NOT modify committed filter signals', () => {
      component.recipientFilters.set([{ name: 'John Doe', checked: false, count: 3 }]);
      component.reportTypeFilters.set([{ name: 'Compliance', checked: false, count: 5 }]);
      component.draftRecipientFilters.set([{ name: 'John Doe', checked: false, count: 3 }]);
      component.draftReportTypeFilters.set([{ name: 'Compliance', checked: false, count: 5 }]);
      component.selectAllFilters();
      expect(component.recipientFilters()[0].checked).toBeFalse();
      expect(component.reportTypeFilters()[0].checked).toBeFalse();
    });
  });

  describe('PRIVATE METHODS - monthKey', () => {
    it('should return correct key format for a date', () => {
      const date = new Date(2024, 6, 15);
      expect(component['monthKey'](date)).toBe('2024-6');
    });

    it('should return same key for different days in same month', () => {
      const date1 = new Date(2024, 6, 1);
      const date2 = new Date(2024, 6, 31);
      expect(component['monthKey'](date1)).toBe(component['monthKey'](date2));
    });

    it('should return different keys for different months', () => {
      const july = new Date(2024, 6, 15);
      const august = new Date(2024, 7, 15);
      expect(component['monthKey'](july)).not.toBe(component['monthKey'](august));
    });

    it('should return different keys for different years', () => {
      const year2024 = new Date(2024, 6, 15);
      const year2025 = new Date(2025, 6, 15);
      expect(component['monthKey'](year2024)).not.toBe(component['monthKey'](year2025));
    });
  });

  describe('PRIVATE METHODS - resetFilterScroll', () => {
    it('should set scrollTop to 0 on filter panel content', fakeAsync(() => {
      const mockElement = document.createElement('div');
      mockElement.scrollTop = 100;
      component.filterPanelContent = { nativeElement: mockElement } as any;

      component['resetFilterScroll']();
      tick();

      expect(mockElement.scrollTop).toBe(0);
    }));

    it('should not throw when filterPanelContent is undefined', fakeAsync(() => {
      component.filterPanelContent = undefined as any;
      expect(() => component['resetFilterScroll']()).not.toThrow();
      tick();
    }));

    it('should defer scroll reset with setTimeout', fakeAsync(() => {
      const mockElement = { scrollTop: 100 };
      component.filterPanelContent = { nativeElement: mockElement } as any;

      component['resetFilterScroll']();
      expect(mockElement.scrollTop).toBe(100); // Not reset yet

      tick();
      expect(mockElement.scrollTop).toBe(0); // Reset after tick
    }));
  });

  describe('PRIVATE METHODS - getTileKey', () => {
    const sameTimestamp = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 10, 9, 30);
    const baseKeyReport: ReportItem = {
      oid: 'k1',
      recipientId: 1,
      recipientName: 'Alice',
      recipientOID: 'OID-A',
      reportName: 'Key Report',
      userReportName: 'Key Report',
      date: sameTimestamp,
      scheduledStart: sameTimestamp,
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'KeyType',
      recurrencePatternOID: 'RP-K',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      resultDataFile: '',
      recipientList: [],
      message: '',
    };

    it('should use 0 for serverKey when processingStarted is null', () => {
      const key = component['getTileKey']({ ...baseKeyReport, processingStarted: null });
      expect(key.endsWith('|0')).toBeTrue();
    });

    it('should compute a non-zero serverKey from processingStarted when set', () => {
      const ps = new Date(sameTimestamp.getTime() + 5 * 60000);
      const keyWithPs = component['getTileKey']({ ...baseKeyReport, processingStarted: ps });
      const keyNullPs = component['getTileKey']({ ...baseKeyReport, processingStarted: null });
      expect(keyWithPs).not.toBe(keyNullPs);
    });

    it('should return the same key for two reports differing only in recipientName and recipientOID', () => {
      const r1 = { ...baseKeyReport, recipientName: 'Alice', recipientOID: 'OID-A' };
      const r2 = { ...baseKeyReport, recipientName: 'Bob', recipientOID: 'OID-B' };
      expect(component['getTileKey'](r1)).toBe(component['getTileKey'](r2));
    });

    it('should return the same key for reports scheduled seconds apart within the same minute', () => {
      const d1 = new Date(sameTimestamp); d1.setSeconds(5);
      const d2 = new Date(sameTimestamp); d2.setSeconds(55);
      expect(component['getTileKey']({ ...baseKeyReport, scheduledStart: d1 }))
        .toBe(component['getTileKey']({ ...baseKeyReport, scheduledStart: d2 }));
    });

    it('should return different keys for reports scheduled in different minutes', () => {
      const d1 = new Date(sameTimestamp); d1.setMinutes(30);
      const d2 = new Date(sameTimestamp); d2.setMinutes(31);
      expect(component['getTileKey']({ ...baseKeyReport, scheduledStart: d1 }))
        .not.toBe(component['getTileKey']({ ...baseKeyReport, scheduledStart: d2 }));
    });

    it('should return different keys for reports with different reportName', () => {
      const r1 = { ...baseKeyReport, reportName: 'Report A' };
      const r2 = { ...baseKeyReport, reportName: 'Report B' };
      expect(component['getTileKey'](r1)).not.toBe(component['getTileKey'](r2));
    });

    it('should return different keys for reports with different reportType', () => {
      const r1 = { ...baseKeyReport, reportType: 'TypeA' };
      const r2 = { ...baseKeyReport, reportType: 'TypeB' };
      expect(component['getTileKey'](r1)).not.toBe(component['getTileKey'](r2));
    });

    it('should return different keys for reports with different processingStarted minutes', () => {
      const ps1 = new Date(sameTimestamp.getTime() + 5 * 60000);
      const ps2 = new Date(sameTimestamp.getTime() + 10 * 60000);
      const r1 = { ...baseKeyReport, processingStarted: ps1 };
      const r2 = { ...baseKeyReport, processingStarted: ps2 };
      expect(component['getTileKey'](r1)).not.toBe(component['getTileKey'](r2));
    });

    it('should ignore oid when computing the key', () => {
      const r1 = { ...baseKeyReport, oid: 'X' };
      const r2 = { ...baseKeyReport, oid: 'Y' };
      expect(component['getTileKey'](r1)).toBe(component['getTileKey'](r2));
    });
  });

  describe('PRIVATE METHODS - buildFilterOptions', () => {
    it('should populate recipientFilters from reports in current month', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component['buildFilterOptions']();
      const recipients = component.recipientFilters();
      expect(recipients.length).toBe(2);
      expect(recipients.find(r => r.name === 'John Doe')!.count).toBe(2);
      expect(recipients.find(r => r.name === 'Jane Smith')!.count).toBe(1);
    });

    it('should populate reportTypeFilters from reports in current month', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component['buildFilterOptions']();
      const types = component.reportTypeFilters();
      expect(types.length).toBe(3);
      expect(types.find(t => t.name === 'Compliance')!.count).toBe(1);
    });

    it('should preserve existing checked state for known filters', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component.recipientFilters.set([{ name: 'John Doe', checked: false, count: 0 }]);
      component['buildFilterOptions']();
      const johnFilter = component.recipientFilters().find(r => r.name === 'John Doe');
      expect(johnFilter!.checked).toBeFalse();
    });

    it('should default new filters to checked true', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component.recipientFilters.set([]);
      component['buildFilterOptions']();
      expect(component.recipientFilters().every(f => f.checked)).toBeTrue();
    });

    it('should return empty filters when no reports in current month and no prior committed filters', () => {
      component.currentDate.set(new Date(2099, 0, 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component['buildFilterOptions']();
      expect(component.recipientFilters().length).toBe(0);
      expect(component.reportTypeFilters().length).toBe(0);
    });

    it('should return empty arrays when no reports exist in the visible date range', () => {
      component.currentDate.set(new Date(2099, 0, 1));
      fixture.componentRef.setInput('reportData', mockReports);
      component.recipientFilters.set([
        { name: 'John Doe', checked: false, count: 2 },
        { name: 'Jane Smith', checked: false, count: 1 },
      ]);
      component.reportTypeFilters.set([
        { name: 'Compliance', checked: false, count: 1 },
      ]);

      component['buildFilterOptions']();

      // Stale-padding was removed: no reports in 2099 → empty filter lists
      expect(component.recipientFilters().length).toBe(0);
      expect(component.reportTypeFilters().length).toBe(0);
    });

    it('should include overflow reports from adjacent months in filter options', () => {
      // June 2026 starts on Monday → visibleStart = May 31 (Sunday)
      component.currentDate.set(new Date(2026, 5, 1));
      const may31Report: ReportItem = {
        ...mockReports[0],
        oid: 'overflow',
        scheduledStart: new Date(2026, 4, 31, 10, 0),
        date: new Date(2026, 4, 31),
        recipientName: 'Overflow User',
        reportType: 'Overflow Type',
      };
      fixture.componentRef.setInput('reportData', [may31Report]);

      component['buildFilterOptions']();

      expect(component.recipientFilters().find(r => r.name === 'Overflow User')).toBeTruthy();
      expect(component.reportTypeFilters().find(t => t.name === 'Overflow Type')).toBeTruthy();
    });

    it('should preserve unchecked committed state for items that exist in the current visible range', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      // All previously committed filters are unchecked (user narrowed the view)
      component.recipientFilters.set([
        { name: 'John Doe', checked: false, count: 2 },
        { name: 'Jane Smith', checked: false, count: 1 },
      ]);
      component.reportTypeFilters.set([
        { name: 'Compliance', checked: false, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: false, count: 1 },
      ]);

      component['buildFilterOptions']();

      // Items that ARE in the current month should still carry their unchecked state
      const recipients = component.recipientFilters();
      expect(recipients.find(r => r.name === 'John Doe')!.checked).toBeFalse();
      expect(recipients.find(r => r.name === 'Jane Smith')!.checked).toBeFalse();
      const types = component.reportTypeFilters();
      expect(types.every(t => !t.checked)).toBeTrue();
    });

    it('should count 1 tile not N rows when the same report run is sent to multiple recipients', () => {
      // Same reportName, reportType, scheduledStart, processingStarted → one tile regardless of recipient count
      const sharedDate = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 12, 10, 0);
      const multiRecipientReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: 'm1',
          recipientName: 'Alice',
          recipientOID: 'OID-A',
          reportName: 'Shared Report',
          reportType: 'Shared',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
        {
          ...mockReports[0],
          oid: 'm2',
          recipientName: 'Alice',
          recipientOID: 'OID-A',
          reportName: 'Shared Report',
          reportType: 'Shared',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
        {
          ...mockReports[0],
          oid: 'm3',
          recipientName: 'Alice',
          recipientOID: 'OID-A',
          reportName: 'Shared Report',
          reportType: 'Shared',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
      ];
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', multiRecipientReports);
      component['buildFilterOptions']();
      const aliceFilter = component.recipientFilters().find(r => r.name === 'Alice');
      expect(aliceFilter).toBeTruthy();
      // 3 raw rows but they all map to 1 unique tile → count must be 1
      expect(aliceFilter!.count).toBe(1);
    });

    it('should count N distinct tiles for the same recipient across N different report runs', () => {
      const date1 = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 12, 9, 0);
      const date2 = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 12, 10, 0);
      const multiRunReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: 'r1',
          recipientName: 'Bob',
          recipientOID: 'OID-B',
          reportName: 'Run Report',
          reportType: 'RunType',
          scheduledStart: date1,
          date: date1,
          processingStarted: null,
        },
        {
          ...mockReports[0],
          oid: 'r2',
          recipientName: 'Bob',
          recipientOID: 'OID-B',
          reportName: 'Run Report',
          reportType: 'RunType',
          scheduledStart: date2,
          date: date2,
          processingStarted: null,
        },
      ];
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', multiRunReports);
      component['buildFilterOptions']();
      const bobFilter = component.recipientFilters().find(r => r.name === 'Bob');
      expect(bobFilter).toBeTruthy();
      expect(bobFilter!.count).toBe(2);
    });

    it('should count tile-based report type totals matching calendar tile count, not raw row count', () => {
      // 3 raw rows for the same (name+type+time) combination → reportType count must be 1, not 3
      const sharedDate = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 14, 8, 30);
      const duplicateTypeReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: 't1',
          recipientName: 'Carol',
          recipientOID: 'OID-C1',
          reportName: 'Type Test',
          reportType: 'TileType',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
        {
          ...mockReports[0],
          oid: 't2',
          recipientName: 'Dave',
          recipientOID: 'OID-C2',
          reportName: 'Type Test',
          reportType: 'TileType',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
        {
          ...mockReports[0],
          oid: 't3',
          recipientName: 'Eve',
          recipientOID: 'OID-C3',
          reportName: 'Type Test',
          reportType: 'TileType',
          scheduledStart: sharedDate,
          date: sharedDate,
          processingStarted: null,
        },
      ];
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', duplicateTypeReports);
      component['buildFilterOptions']();
      const tileTypeFilter = component.reportTypeFilters().find(t => t.name === 'TileType');
      expect(tileTypeFilter).toBeTruthy();
      expect(tileTypeFilter!.count).toBe(1);
    });
  });

  describe('PUBLIC METHODS - getStateForStorage', () => {
    it('should return current date, selectedDate, sidebar state, and filters', () => {
      const date = new Date(2026, 4, 1);
      component.currentDate.set(date);
      component['selectedDate'] = new Date(2026, 4, 10);
      component.recipientFilters.set([{ name: 'John Doe', checked: true, count: 2 }]);
      component.reportTypeFilters.set([{ name: 'Compliance', checked: false, count: 1 }]);

      const state = component.getStateForStorage();

      expect(state.currentDate.getFullYear()).toBe(2026);
      expect(state.currentDate.getMonth()).toBe(4);
      expect(state.selectedDate!.getDate()).toBe(10);
      expect(state.filter!.recipientFilters[0].name).toBe('John Doe');
      expect(state.filter!.reportTypeFilters[0].checked).toBeFalse();
    });

    it('should include sidebar state from sidebar.getStateForStorage', () => {
      const sidebarState: SidebarStateSnapshot = { showSidebar: true, sidebarDate: new Date(), viewMode: 'month', activeRecipientName: null };
      component.sidebar = {
        getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(sidebarState),
        closeSidebar: jasmine.createSpy(),
        showSidebar: true,
      } as any;

      const state = component.getStateForStorage();

      expect(state.sidebar).toEqual(sidebarState);
    });

    it('should return null sidebar when sidebar is not set', () => {
      component.sidebar = undefined as any;
      const state = component.getStateForStorage();
      expect(state.sidebar).toBeNull();
    });
  });

  describe('PUBLIC METHODS - restoreState', () => {
    it('should do nothing when state is null', () => {
      const before = component.currentDate();
      component.restoreState(null);
      expect(component.currentDate()).toEqual(before);
    });

    it('should restore currentDate from state', () => {
      const state: CalendarStateSnapshot = {
        currentDate: new Date(2025, 3, 1),
        selectedDate: null,
        sidebar: null,
        filter: null,
      };
      component.restoreState(state);
      expect(component.currentDate().getFullYear()).toBe(2025);
      expect(component.currentDate().getMonth()).toBe(3);
    });

    it('should restore selectedDate from state', () => {
      const state: CalendarStateSnapshot = {
        currentDate: new Date(2025, 3, 1),
        selectedDate: new Date(2025, 3, 15),
        sidebar: null,
        filter: null,
      };
      component.restoreState(state);
      expect(component['selectedDate']!.getDate()).toBe(15);
    });

    it('should set selectedDate to null when state has null selectedDate', () => {
      component['selectedDate'] = new Date();
      const state: CalendarStateSnapshot = {
        currentDate: new Date(),
        selectedDate: null,
        sidebar: null,
        filter: null,
      };
      component.restoreState(state);
      expect(component['selectedDate']).toBeNull();
    });

    it('should restore recipient and report type filter signals', () => {
      const state: CalendarStateSnapshot = {
        currentDate: new Date(),
        selectedDate: null,
        sidebar: null,
        filter: {
          showFilterPopup: false,
          recipientFilters: [{ name: 'John Doe', checked: false, count: 2 }],
          reportTypeFilters: [{ name: 'Compliance', checked: true, count: 1 }],
        },
      };
      component.restoreState(state);
      expect(component.recipientFilters()[0].checked).toBeFalse();
      expect(component.reportTypeFilters()[0].name).toBe('Compliance');
    });

    it('should NOT call sidebar.restoreState when sidebar was closed', (done) => {
      const sidebarState: SidebarStateSnapshot = { showSidebar: false, sidebarDate: null, viewMode: 'month', activeRecipientName: null };
      const state: CalendarStateSnapshot = {
        currentDate: new Date(),
        selectedDate: null,
        sidebar: sidebarState,
        filter: null,
      };
      const restoreSpy = jasmine.createSpy('restoreState');
      component.sidebar = {
        restoreState: restoreSpy,
        getStateForStorage: jasmine.createSpy().and.returnValue(sidebarState),
        showSidebar: false,
        closeSidebar: jasmine.createSpy(),
      } as any;

      component.restoreState(state);

      setTimeout(() => {
        expect(restoreSpy).not.toHaveBeenCalled();
        done();
      }, 50);
    });
  });

  describe('PRIVATE METHODS - clearFilterState', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      component.currentDate.set(pastMonth);
      fixture.detectChanges();
    });

    it('should restore saved month filters when available', fakeAsync(() => {
      const savedFilters = {
        recipientFilters: [{ name: 'John Doe', checked: false, count: 2 }],
        reportTypeFilters: [{ name: 'Compliance', checked: true, count: 1 }],
      };
      component['monthFilterState'].set(component['monthKey'](component.currentDate()), savedFilters);
      tick();

      component['clearFilterState']();

      expect(component.recipientFilters()).toEqual(savedFilters.recipientFilters);
      expect(component.reportTypeFilters()).toEqual(savedFilters.reportTypeFilters);
    }));

    it('should restore draft filters from saved state', fakeAsync(() => {
      const savedFilters = {
        recipientFilters: [{ name: 'John Doe', checked: true, count: 2 }],
        reportTypeFilters: [{ name: 'Compliance', checked: false, count: 1 }],
      };
      component['monthFilterState'].set(component['monthKey'](component.currentDate()), savedFilters);
      tick();

      component['clearFilterState']();

      expect(component.draftRecipientFilters()).toEqual(savedFilters.recipientFilters);
      expect(component.draftReportTypeFilters()).toEqual(savedFilters.reportTypeFilters);
    }));

    it('should filter reports based on saved checked state', fakeAsync(() => {
      const savedFilters = {
        recipientFilters: [
          { name: 'John Doe', checked: true, count: 2 },
          { name: 'Jane Smith', checked: false, count: 1 },
        ],
        reportTypeFilters: [{ name: 'Compliance', checked: true, count: 1 }],
      };
      component['monthFilterState'].set(component['monthKey'](component.currentDate()), savedFilters);
      tick();

      component['clearFilterState']();

      // Should only have reports matching: John Doe + Compliance
      const filteredReports = component.reports();
      expect(filteredReports.every(r => r.recipientName === 'John Doe' && r.reportType === 'Compliance')).toBe(true);
    }));

    it('should reset filters to empty when no saved state exists', () => {
      component.recipientFilters.set([{ name: 'John Doe', checked: false, count: 2 }]);
      component.reportTypeFilters.set([{ name: 'Compliance', checked: false, count: 1 }]);

      component['clearFilterState']();

      expect(component.recipientFilters()).toEqual([]);
      expect(component.reportTypeFilters()).toEqual([]);
      expect(component.draftRecipientFilters()).toEqual([]);
      expect(component.draftReportTypeFilters()).toEqual([]);
    });

    it('should restore all reports when no saved state exists', () => {
      component.reports.set([mockReports[0]]);

      component['clearFilterState']();

      expect(component.reports()).toEqual(mockReports);
    });

    it('should not throw when scheduler instance is undefined', fakeAsync(() => {
      component.scheduler = undefined as any;
      expect(() => component['clearFilterState']()).not.toThrow();
      tick();
    }));
  });

  describe('PRIVATE METHODS - getVisibleDateRange', () => {
    it('should return visibleStart on the Sunday on or before the 1st of the month', () => {
      // July 2026: 1st is a Wednesday → visibleStart should be Jun 28 (Sunday)
      const { visibleStart } = component['getVisibleDateRange'](new Date(2026, 6, 1));
      expect(visibleStart.getFullYear()).toBe(2026);
      expect(visibleStart.getMonth()).toBe(5);
      expect(visibleStart.getDate()).toBe(28);
      expect(visibleStart.getDay()).toBe(0);
    });

    it('should return visibleStart equal to the 1st when it falls on a Sunday', () => {
      // March 2026: 1st is a Sunday
      const { visibleStart } = component['getVisibleDateRange'](new Date(2026, 2, 1));
      expect(visibleStart.getMonth()).toBe(2);
      expect(visibleStart.getDate()).toBe(1);
      expect(visibleStart.getDay()).toBe(0);
    });

    it('should return visibleEnd (exclusive) on the day after the Saturday on or after the last day', () => {
      // July 2026: last day is July 31 (Friday) → next Saturday is Aug 1 → visibleEnd = Aug 2
      const { visibleEnd } = component['getVisibleDateRange'](new Date(2026, 6, 1));
      expect(visibleEnd.getFullYear()).toBe(2026);
      expect(visibleEnd.getMonth()).toBe(7);
      expect(visibleEnd.getDate()).toBe(2);
    });

    it('should return visibleEnd equal to the day after the last day when last day is Saturday', () => {
      // January 2026: last day is Jan 31 (Saturday) → visibleEnd = Feb 1
      const { visibleEnd } = component['getVisibleDateRange'](new Date(2026, 0, 1));
      expect(visibleEnd.getMonth()).toBe(1);
      expect(visibleEnd.getDate()).toBe(1);
    });

    it('visibleStart should be before or equal to the 1st of the month', () => {
      const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      for (const m of months) {
        const { visibleStart } = component['getVisibleDateRange'](new Date(2026, m, 1));
        expect(visibleStart.getTime()).toBeLessThanOrEqual(new Date(2026, m, 1).getTime());
        expect(visibleStart.getDay()).toBe(0);
      }
    });

    it('visibleEnd should be after the last day of the month', () => {
      const months = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      for (const m of months) {
        const lastDay = new Date(2026, m + 1, 0);
        const { visibleEnd } = component['getVisibleDateRange'](new Date(2026, m, 1));
        expect(visibleEnd.getTime()).toBeGreaterThan(lastDay.getTime());
        // Day before visibleEnd should be a Saturday
        const dayBeforeEnd = new Date(visibleEnd);
        dayBeforeEnd.setDate(visibleEnd.getDate() - 1);
        expect(dayBeforeEnd.getDay()).toBe(6);
      }
    });
  });

  describe('COMPUTED - isFilterDisabled', () => {
    it('should return true when there are no reports in the visible date range', () => {
      component.currentDate.set(new Date(2099, 0, 1));
      fixture.componentRef.setInput('reportData', mockReports);
      expect(component.isFilterDisabled()).toBeTrue();
    });

    it('should return false when at least one report falls within the visible date range', () => {
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      fixture.componentRef.setInput('reportData', mockReports);
      expect(component.isFilterDisabled()).toBeFalse();
    });

    it('should return true when reportData is empty', () => {
      component.currentDate.set(new Date());
      fixture.componentRef.setInput('reportData', []);
      expect(component.isFilterDisabled()).toBeTrue();
    });

    it('should return false when a report falls on an overflow day visible in the grid', () => {
      // July 2026 starts on Wed → visibleStart = Jun 28 (Sunday)
      component.currentDate.set(new Date(2026, 6, 1));
      const overflowReport: ReportItem = {
        ...mockReports[0],
        oid: 'overflow1',
        scheduledStart: new Date(2026, 5, 28, 9, 0),
        date: new Date(2026, 5, 28),
      };
      fixture.componentRef.setInput('reportData', [overflowReport]);
      expect(component.isFilterDisabled()).toBeFalse();
    });
  });

  describe('FILTER RESET on navigation', () => {
    beforeEach(() => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      const rangeEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
      fixture.componentRef.setInput('reportData', mockReports);
      component.recipientFilters.set([{ name: 'John Doe', checked: false, count: 2 }]);
      component.reportTypeFilters.set([{ name: 'Compliance', checked: false, count: 1 }]);
      component.reports.set([mockReports[0]]);
    });

    it('navigatePrevious should clear recipientFilters', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigatePrevious();
      expect(component.recipientFilters()).toEqual([]);
    });

    it('navigatePrevious should clear reportTypeFilters', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigatePrevious();
      expect(component.reportTypeFilters()).toEqual([]);
    });

    it('navigatePrevious should restore reports to full reportData', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigatePrevious();
      expect(component.reports()).toEqual(mockReports);
    });

    it('navigateNext should clear recipientFilters', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigateNext();
      expect(component.recipientFilters()).toEqual([]);
    });

    it('navigateNext should clear reportTypeFilters', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigateNext();
      expect(component.reportTypeFilters()).toEqual([]);
    });

    it('navigateNext should restore reports to full reportData', () => {
      const twoMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      component.currentDate.set(twoMonthsAgo);
      component.navigateNext();
      expect(component.reports()).toEqual(mockReports);
    });

    it('goToToday should clear recipientFilters', () => {
      component.goToToday();
      expect(component.recipientFilters()).toEqual([]);
    });

    it('goToToday should clear reportTypeFilters', () => {
      component.goToToday();
      expect(component.reportTypeFilters()).toEqual([]);
    });

    it('goToToday should restore reports to full reportData', () => {
      component.goToToday();
      expect(component.reports()).toEqual(mockReports);
    });

    it('navigatePrevious should NOT clear filters when isPrevDisabled', () => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth(), 1);
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: new Date(today.getFullYear(), today.getMonth(), today.getDate()) });
      component.currentDate.set(rangeStart);
      component.navigatePrevious();
      expect(component.recipientFilters()).toEqual([{ name: 'John Doe', checked: false, count: 2 }]);
    });

    it('navigateNext should NOT clear filters when isNextDisabled', () => {
      component.currentDate.set(new Date(today.getFullYear(), today.getMonth(), 1));
      component.navigateNext();
      expect(component.recipientFilters()).toEqual([{ name: 'John Doe', checked: false, count: 2 }]);
    });
  });

  describe('EFFECT - reportDataEffect', () => {
    it('should update reports and appointments when reportData input changes', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      fixture.detectChanges();
      tick();

      expect(component.reports()).toEqual(mockReports);
      expect(component.appointments().length).toBe(3);
    }));

    it('should clear reports and appointments when reportData is empty', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      fixture.detectChanges();
      tick();

      fixture.componentRef.setInput('reportData', []);
      fixture.detectChanges();
      tick();

      expect(component.reports()).toEqual([]);
      expect(component.appointments()).toEqual([]);
    }));
  });

  describe('updateDraftFilterCounts', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      // Set currentDate to the month where mock reports are scheduled
      component.currentDate.set(pastMonth);
      fixture.detectChanges();
    });

    it('should update recipient counts based on checked report types', fakeAsync(() => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: true, count: 1 },
        { name: 'Daily', checked: true, count: 1 },
      ]);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);

      component['updateDraftFilterCounts']();
      tick();

      const recipientFilters = component.draftRecipientFilters();
      expect(recipientFilters.find(f => f.name === 'John Doe')?.count).toBe(2);
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.count).toBe(1);
    }));

    it('should uncheck recipients when their report types are unchecked', fakeAsync(() => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: false, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: true, count: 1 },
      ]);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);

      component['updateDraftFilterCounts']();
      tick();

      const recipientFilters = component.draftRecipientFilters();
      // John Doe has Daily report, so should remain checked with count 1
      expect(recipientFilters.find(f => f.name === 'John Doe')?.checked).toBe(true);
      expect(recipientFilters.find(f => f.name === 'John Doe')?.count).toBe(1);
      // Jane Smith has no Daily reports, so should be unchecked with count 0
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.checked).toBe(false);
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.count).toBe(0);
    }));

    it('should check recipients when their report types are re-checked', fakeAsync(() => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: false, count: 1 },
      ]);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: false, count: 0 },
        { name: 'Jane Smith', checked: false, count: 0 },
      ]);

      component['updateDraftFilterCounts']();
      tick();

      const recipientFilters = component.draftRecipientFilters();
      // John Doe has Compliance report, should be checked with count 1
      expect(recipientFilters.find(f => f.name === 'John Doe')?.checked).toBe(true);
      expect(recipientFilters.find(f => f.name === 'John Doe')?.count).toBe(1);
      // Jane Smith has no Compliance reports, should remain unchecked with count 0
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.checked).toBe(false);
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.count).toBe(0);
    }));

    it('should handle all types unchecked scenario', fakeAsync(() => {
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: false, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: false, count: 1 },
      ]);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);

      component['updateDraftFilterCounts']();
      tick();

      const recipientFilters = component.draftRecipientFilters();
      // All recipients should be unchecked when no types are selected
      expect(recipientFilters.every(f => !f.checked)).toBe(true);
      expect(recipientFilters.every(f => f.count === 0)).toBe(true);
    }));

    it('should maintain correct counts with mixed type selections', fakeAsync(() => {
      // Select only Compliance and Daily, exclude Summary
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: false, count: 1 },
        { name: 'Daily', checked: true, count: 1 },
      ]);
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);

      component['updateDraftFilterCounts']();
      tick();

      const recipientFilters = component.draftRecipientFilters();
      // John Doe has Compliance + Daily (2 reports), should be checked
      expect(recipientFilters.find(f => f.name === 'John Doe')?.checked).toBe(true);
      expect(recipientFilters.find(f => f.name === 'John Doe')?.count).toBe(2);
      // Jane Smith only has Summary (excluded), should be unchecked with count 0
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.checked).toBe(false);
      expect(recipientFilters.find(f => f.name === 'Jane Smith')?.count).toBe(0);
    }));
  });

  describe('currentDateEffect - filter rebuild on data/month change', () => {
    beforeEach(() => {
      component.currentDate.set(pastMonth);
      fixture.detectChanges();
    });

    it('should rebuild filter options when reportData changes', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      tick();

      const recipientFilters = component.recipientFilters();
      const typeFilters = component.reportTypeFilters();

      expect(recipientFilters.length).toBe(2); // John Doe, Jane Smith
      expect(typeFilters.length).toBe(3); // Compliance, Summary, Daily
      expect(recipientFilters.every(f => f.checked)).toBe(true);
      expect(typeFilters.every(f => f.checked)).toBe(true);
    }));

    it('should preserve checked state when new data arrives (same month)', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      tick();

      // Uncheck a filter
      component.recipientFilters.update(filters =>
        filters.map(f => f.name === 'John Doe' ? { ...f, checked: false } : f)
      );
      expect(component.recipientFilters().find(f => f.name === 'John Doe')?.checked).toBe(false);

      // New data arrives (same month)
      const newReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: '4',
          reportType: 'Audit',
        },
      ];
      fixture.componentRef.setInput('reportData', newReports);
      tick();

      // John Doe's unchecked state should be preserved
      const recipientFilters = component.recipientFilters();
      expect(recipientFilters.find(f => f.name === 'John Doe')?.checked).toBe(false);
    }));

    it('should rebuild filter options when month changes', fakeAsync(() => {
      const range = { start: pastMonth, end: new Date(pastMonth.getFullYear(), pastMonth.getMonth() + 2, 0) };
      fixture.componentRef.setInput('dateRange', range);
      fixture.componentRef.setInput('reportData', mockReports);
      tick();

      // dateRangeEffect may have shifted currentDate — pin it back to pastMonth
      component.currentDate.set(pastMonth);
      tick();

      // Set up draft state and apply to save month filter state
      component.draftRecipientFilters.set([
        { name: 'John Doe', checked: true, count: 2 },
        { name: 'Jane Smith', checked: true, count: 1 },
      ]);
      component.draftReportTypeFilters.set([
        { name: 'Compliance', checked: true, count: 1 },
        { name: 'Summary', checked: true, count: 1 },
        { name: 'Daily', checked: true, count: 1 },
      ]);
      component.filterOverlay = { nativeElement: { hide: jasmine.createSpy('hide') } } as any;
      component.applyFilters();
      tick();

      const expectedKey = component['monthKey'](pastMonth);
      const savedState = component['monthFilterState'].get(expectedKey);
      expect(savedState).toBeTruthy();

      // Navigate to next month
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth() + 1, 1));
      tick();

      // buildFilterOptions should still run; filters rebuilt for new month
      const recipientFilters = component.recipientFilters();
      expect(Array.isArray(recipientFilters)).toBe(true);
    }));

    it('should correctly count unique tiles for recipients with multiple report types', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      tick();

      const recipientFilters = component.recipientFilters();
      const johnDoe = recipientFilters.find(f => f.name === 'John Doe');

      // John Doe has 2 unique tiles (Compliance at 9:30 on 10th, Daily at 11:00 on 10th)
      expect(johnDoe?.count).toBe(2);
      expect(johnDoe?.checked).toBe(true);

      const janeSmith = recipientFilters.find(f => f.name === 'Jane Smith');
      // Jane Smith has 1 unique tile (Summary at 14:00 on 15th)
      expect(janeSmith?.count).toBe(1);
      expect(janeSmith?.checked).toBe(true);
    }));

    it('should rebuild filters with new recipients when data changes', fakeAsync(() => {
      fixture.componentRef.setInput('reportData', mockReports);
      tick();

      const initialRecipients = component.recipientFilters();
      expect(initialRecipients.find(f => f.name === 'John Doe')).toBeTruthy();

      // New data with different recipients
      const newReports: ReportItem[] = [
        {
          ...mockReports[0],
          oid: '5',
          recipientName: 'Alice Johnson',
        },
      ];
      fixture.componentRef.setInput('reportData', newReports);
      tick();

      // buildFilterOptions should rebuild with new recipients
      const newRecipients = component.recipientFilters();
      expect(newRecipients.find(f => f.name === 'Alice Johnson')).toBeTruthy();
      expect(newRecipients.find(f => f.name === 'Alice Johnson')?.checked).toBe(true);
      // Old recipient might still be listed if they're in the old reports still in memory
      // (buildFilterOptions counts tiles from current visible date range)
    }));
  });

  describe('MAINTENANCE MODE - host class binding', () => {
    it('should add schedule-report-maintenance class to host when isMaintenanceMode is true', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      fixture.detectChanges();
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.classList.contains('schedule-report-maintenance')).toBeTrue();
    });

    it('should NOT add schedule-report-maintenance class when isMaintenanceMode is false', () => {
      fixture.componentRef.setInput('isMaintenanceMode', false);
      fixture.detectChanges();
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.classList.contains('schedule-report-maintenance')).toBeFalse();
    });

    it('should toggle schedule-report-maintenance class when isMaintenanceMode changes', () => {
      fixture.componentRef.setInput('isMaintenanceMode', false);
      fixture.detectChanges();
      const hostEl = fixture.nativeElement as HTMLElement;
      expect(hostEl.classList.contains('schedule-report-maintenance')).toBeFalse();

      fixture.componentRef.setInput('isMaintenanceMode', true);
      fixture.detectChanges();
      expect(hostEl.classList.contains('schedule-report-maintenance')).toBeTrue();
    });
  });

  describe('MAINTENANCE MODE - applyCellStyling', () => {
    it('should add future-date-disabled to cells outside current real-world month', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const todayDate = component.today;
      // View the current month so some cells (overflow from adjacent months) are outside it
      const firstOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      component.currentDate.set(firstOfMonth);
      const mockElement = createMockSchedulerElement(42);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const startDay = firstOfMonth.getDay();

      let hasDisabledOutsideMonth = false;
      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

        if (cellDate.getMonth() !== todayDate.getMonth() || cellDate.getFullYear() !== todayDate.getFullYear()) {
          expect(cell.classList.contains('future-date-disabled')).toBeTrue();
          hasDisabledOutsideMonth = true;
        }
      });
      expect(hasDisabledOutsideMonth).toBeTrue();
    });

    it('should NOT add future-date-disabled to cells within current real-world month (even past dates)', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const todayDate = component.today;
      const firstOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      component.currentDate.set(firstOfMonth);
      const mockElement = createMockSchedulerElement(42);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const startDay = firstOfMonth.getDay();

      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

        if (cellDate.getMonth() === todayDate.getMonth() && cellDate.getFullYear() === todayDate.getFullYear()) {
          expect(cell.classList.contains('future-date-disabled')).toBeFalse();
        }
      });
    });

    it('should disable ALL cells when viewing a different month in maintenance mode', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const todayDate = component.today;
      // View a month that is 2 months in the past — all cells belong to a non-current month
      const pastMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() - 2, 1);
      component.currentDate.set(pastMonthDate);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      cells.forEach((cell: Element) => {
        expect(cell.classList.contains('future-date-disabled')).toBeTrue();
      });
    });

    it('should use default mode logic (disable after today) when NOT in maintenance mode', () => {
      fixture.componentRef.setInput('isMaintenanceMode', false);
      const todayDate = component.today;
      const firstOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      component.currentDate.set(firstOfMonth);
      const mockElement = createMockSchedulerElement(42);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const todayStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
      const startDay = firstOfMonth.getDay();

      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

        if (cellDate > todayStart) {
          expect(cell.classList.contains('future-date-disabled')).toBeTrue();
        } else {
          expect(cell.classList.contains('future-date-disabled')).toBeFalse();
        }
      });
    });
  });

  describe('MAINTENANCE MODE - onCellClick', () => {
    it('should cancel click on dates outside current real-world month in maintenance mode', fakeAsync(() => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const todayDate = component.today;
      // A date in the previous month
      const prevMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() - 1, 15);
      const event = { cancel: false, cellData: { startDate: prevMonthDate } } as any;

      component.onCellClick(event);

      expect(event.cancel).toBeTrue();
      expect(component['selectedDate']).toBeNull();
    }));

    it('should cancel click on dates in a future year in maintenance mode', fakeAsync(() => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      // A date in a different year but same month number (edge case)
      const todayDate = component.today;
      const differentYear = new Date(todayDate.getFullYear() - 1, todayDate.getMonth(), 10);
      const event = { cancel: false, cellData: { startDate: differentYear } } as any;

      component.onCellClick(event);

      expect(event.cancel).toBeTrue();
      expect(component['selectedDate']).toBeNull();
    }));

    it('should re-apply cell styling after cancelling click on date outside current month in maintenance mode', fakeAsync(() => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(component.today.getFullYear(), component.today.getMonth(), 1));
      spyOn<any>(component, 'applyCellStyling');

      const todayDate = component.today;
      const prevMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() - 1, 15);
      const event = { cancel: false, cellData: { startDate: prevMonthDate } } as any;

      component.onCellClick(event);
      tick(16); // requestAnimationFrame

      expect(event.cancel).toBeTrue();
      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));

    it('should allow click on dates within current real-world month in maintenance mode', fakeAsync(() => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      const todayDate = component.today;
      // A past date within the current month
      const currentMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
      component.currentDate.set(currentMonthDate);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      const event = { cancel: false, cellData: { startDate: currentMonthDate } } as any;
      component.onCellClick(event);
      tick();

      expect(event.cancel).toBeFalsy();
      expect(component['selectedDate']).toEqual(currentMonthDate);
    }));

    it('should NOT block clicks on previous month dates when NOT in maintenance mode', fakeAsync(() => {
      fixture.componentRef.setInput('isMaintenanceMode', false);
      spyOn(component['cdRef'], 'detectChanges').and.stub();
      const todayDate = component.today;
      const prevMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() - 1, 15);
      component.currentDate.set(new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 1));
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false, getStateForStorage: jasmine.createSpy().and.returnValue({ showSidebar: false }) } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      const event = { cancel: false, cellData: { startDate: prevMonthDate } } as any;
      component.onCellClick(event);
      tick();

      expect(event.cancel).toBeFalsy();
      expect(component['selectedDate']).toEqual(prevMonthDate);
    }));

    it('should still cancel future dates in maintenance mode (inherits base check)', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      const futureDate = new Date(component.today.getFullYear() + 1, 0, 1);
      const event = { cancel: false, cellData: { startDate: futureDate } } as any;

      component.onCellClick(event);

      expect(event.cancel).toBeTrue();
      expect(component['selectedDate']).toBeNull();
    });
  });
});

function createMockSchedulerElement(cellCount: number): HTMLElement {
  const container = document.createElement('div');
  for (let i = 0; i < cellCount; i++) {
    const cell = document.createElement('td');
    cell.classList.add('dx-scheduler-date-table-cell');
    container.appendChild(cell);
  }
  return container;
}
