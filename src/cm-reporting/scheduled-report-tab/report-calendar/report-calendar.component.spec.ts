import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReportCalendarComponent, CalendarAppointment } from './report-calendar.component';
import { ReportItem, SidebarReportDetail } from 'src/cm-model/report-timeline';

describe('ReportCalendarComponent', () => {
  let component: ReportCalendarComponent;
  let fixture: ComponentFixture<ReportCalendarComponent>;

  const bsModalServiceMock = {
    show: jasmine.createSpy('show'),
    onHidden: of({}),
  };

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
      reportType: 'Compliance',
      recurrencePatternOID: 'RP001',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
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
      reportType: 'Summary',
      recurrencePatternOID: 'RP002',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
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
      reportType: 'Daily',
      recurrencePatternOID: 'RP003',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCalendarComponent],
      providers: [
        { provide: BsModalService, useValue: bsModalServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportCalendarComponent);
    component = fixture.componentInstance;
    component.sidebar = {
      openSidebar: jasmine.createSpy('openSidebar'),
      closeSidebar: jasmine.createSpy('closeSidebar'),
      showSidebar: false,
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

    it('should set maxAppointmentsPerCell based on window height', () => {
      if (window.innerHeight >= 800) {
        expect(component.maxAppointmentsPerCell).toBe(2);
      } else {
        expect(component.maxAppointmentsPerCell).toBe(1);
      }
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

    it('should initialize isPrevDisabled as true when no dateRange', () => {
      expect(component.isPrevDisabled()).toBeTrue();
    });

    it('should initialize isNextDisabled as true when no dateRange', () => {
      expect(component.isNextDisabled()).toBeTrue();
    });

    it('should return false for isSidebarVisible when sidebar is not set', () => {
      expect(component.isSidebarVisible).toBeFalse();
    });

    it('should have reportData input defaulting to empty array', () => {
      expect(component.reportData()).toEqual([]);
    });

    it('should have dateRange input defaulting to null', () => {
      expect(component.dateRange()).toBeNull();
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

  describe('GETTER - isSidebarVisible', () => {
    it('should return true when sidebar showSidebar is true', () => {
      component.sidebar = { showSidebar: true, closeSidebar: jasmine.createSpy() } as any;
      expect(component.isSidebarVisible).toBeTrue();
    });

    it('should return false when sidebar showSidebar is false', () => {
      component.sidebar = { showSidebar: false, closeSidebar: jasmine.createSpy() } as any;
      expect(component.isSidebarVisible).toBeFalse();
    });
  });

  describe('PUBLIC METHODS - goToToday', () => {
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

    it('should call applyCellStyling after setTimeout', fakeAsync(() => {
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2026, 4, 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      component.goToToday();
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));
  });

  describe('PUBLIC METHODS - navigatePrevious', () => {
    beforeEach(() => {
      const rangeStart = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      const rangeEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      fixture.componentRef.setInput('dateRange', { start: rangeStart, end: rangeEnd });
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
      const apptDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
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

    it('should set selectedDate when cell date is today or in the past', fakeAsync(() => {
      const pastDate = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 5);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));

      const event = { cancel: false, cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(event.cancel).toBeFalsy();
      expect(component['selectedDate']).toBe(pastDate);
    }));

    it('should call applyCellStyling after setTimeout', fakeAsync(() => {
      const pastDate = new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 5);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(pastMonth.getFullYear(), pastMonth.getMonth(), 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      const event = { cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));

    it('should call sidebar.openSidebar with date and reports', fakeAsync(() => {
      const cellDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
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

    it('should call applyCellStyling after setTimeout', fakeAsync(() => {
      const mockElement = createMockSchedulerElement(35);
      component.currentDate.set(new Date(2026, 4, 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      const event = { element: mockElement } as any;
      component.onContentReady(event);
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));
  });

  describe('PUBLIC METHODS - closeSidebar', () => {
    it('should call sidebar.closeSidebar and reset calendarMinWidth', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true } as any;
      component.calendarMinWidth = '800px';

      component.closeSidebar();

      expect(component.sidebar.closeSidebar).toHaveBeenCalled();
      expect(component.calendarMinWidth).toBeNull();
    });

    it('should not throw when sidebar is undefined', () => {
      component.sidebar = undefined as any;
      expect(() => component.closeSidebar()).not.toThrow();
    });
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
        reportType: 'Compliance',
        recurrencePatternOID: 'RP001',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
        isSchedReportInFuture: false,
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
        reportType: 'Compliance',
        recurrencePatternOID: 'RP001',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
        isSchedReportInFuture: false,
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
        reportType: 'Summary',
        recurrencePatternOID: 'RP002',
        reportStyle: 0,
        compress: false,
        lockID: 0,
        reportGroupComplete: false,
        isSchedReportInFuture: false,
      };

      let emittedReport: SidebarReportDetail | undefined;
      component.reportDeleted.subscribe(r => emittedReport = r);

      component.onReportDeleted(deletedReport);

      expect(emittedReport).toEqual(deletedReport);
    });
  });

  describe('PRIVATE METHODS - transformReports', () => {
    it('should group reports by name, scheduledStart, and reportType', () => {
      const result: CalendarAppointment[] = component['transformReports'](mockReports);
      expect(result.length).toBe(3);
    });

    it('should increment recipients count for same report key', () => {
      const duplicateReports: ReportItem[] = [
        { ...mockReports[0], oid: '1', recipientName: 'John Doe' },
        { ...mockReports[0], oid: '4', recipientName: 'Jane Smith' },
      ];
      const result = component['transformReports'](duplicateReports);
      expect(result.length).toBe(1);
      expect(result[0].recipients).toBe(2);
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
    it('should call sidebar.openSidebar with correct date and reports', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.sidebar.openSidebar).toHaveBeenCalledWith(targetDate, mockReports);
    });

    it('should set calendarMinWidth when container element exists', () => {
      component.reports.set(mockReports);
      component.sidebar = { openSidebar: jasmine.createSpy('openSidebar'), closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: false } as any;
      const containerEl = document.createElement('section');
      containerEl.classList.add('report-calendar-container');
      component['el'].nativeElement.appendChild(containerEl);
      const targetDate = new Date(reportDate1.getFullYear(), reportDate1.getMonth(), reportDate1.getDate());

      component['openSidebarForDate'](targetDate);

      expect(component.calendarMinWidth).toContain('px');
      component['el'].nativeElement.removeChild(containerEl);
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
      const pastMonth = new Date(today.getFullYear() - 2, today.getMonth(), 1);
      component.currentDate.set(pastMonth);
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
      const pastMonth = new Date(today.getFullYear() - 2, 0, 1);
      component.currentDate.set(pastMonth);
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

  describe('LIFECYCLE - ngOnDestroy', () => {
    it('should call sidebar.closeSidebar', () => {
      component.sidebar = { closeSidebar: jasmine.createSpy('closeSidebar'), showSidebar: true } as any;
      component.ngOnDestroy();
      expect(component.sidebar.closeSidebar).toHaveBeenCalled();
    });

    it('should not throw when sidebar is undefined', () => {
      component.sidebar = undefined as any;
      expect(() => component.ngOnDestroy()).not.toThrow();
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
