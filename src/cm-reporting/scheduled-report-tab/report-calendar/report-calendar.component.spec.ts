import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReportCalendarComponent, CalendarAppointment } from './report-calendar.component';
import { ReportItem } from 'src/cm-model/report-timeline';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

describe('ReportCalendarComponent', () => {
  let component: ReportCalendarComponent;
  let fixture: ComponentFixture<ReportCalendarComponent>;

  const scheduledReportServiceMock = {
    getScheduledReports: jasmine.createSpy('getScheduledReports').and.returnValue(of([])),
    deleteScheduledReport: jasmine.createSpy('deleteScheduledReport').and.returnValue(of({})),
  };

  const bsModalServiceMock = {
    show: jasmine.createSpy('show'),
    onHidden: of({}),
  };

  const mockReports: ReportItem[] = [
    {
      oid: '1',
      recipientId: 1,
      recipientName: 'John Doe',
      reportName: 'Monthly Compliance',
      userReportName: 'My Compliance Report',
      date: new Date(2026, 4, 10, 9, 30),
      scheduledStart: new Date(2026, 4, 10, 9, 30),
      processingStarted: null,
      reportType: 'Compliance',
      recurrencePatternOID: 'RP001',
    },
    {
      oid: '2',
      recipientId: 2,
      recipientName: 'Jane Smith',
      reportName: 'Weekly Summary',
      userReportName: 'Summary Report',
      date: new Date(2026, 4, 15, 14, 0),
      scheduledStart: new Date(2026, 4, 15, 14, 0),
      processingStarted: new Date(2026, 4, 15, 14, 5),
      reportType: 'Summary',
      recurrencePatternOID: 'RP002',
    },
    {
      oid: '3',
      recipientId: 1,
      recipientName: 'John Doe',
      reportName: 'Daily Check',
      userReportName: 'Check Report',
      date: new Date(2026, 4, 10, 11, 0),
      scheduledStart: new Date(2026, 4, 10, 11, 0),
      processingStarted: null,
      reportType: 'Daily',
      recurrencePatternOID: 'RP003',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportCalendarComponent],
      providers: [
        { provide: ScheduledReportService, useValue: scheduledReportServiceMock },
        { provide: BsModalService, useValue: bsModalServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportCalendarComponent);
    component = fixture.componentInstance;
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

    it('should initialize showSidebar as false', () => {
      expect(component.showSidebar()).toBeFalse();
    });

    it('should initialize sidebarDate as null', () => {
      expect(component.sidebarDate()).toBeNull();
    });

    it('should initialize sidebarReports as empty array', () => {
      expect(component.sidebarReports()).toEqual([]);
    });

    it('should initialize calendarMinWidth as null', () => {
      expect(component.calendarMinWidth).toBeNull();
    });

    it('should initialize isPrevDisabled as false', () => {
      expect(component.isPrevDisabled()).toBeFalse();
    });

    it('should initialize isNextDisabled as true', () => {
      expect(component.isNextDisabled()).toBeTrue();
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
    it('should navigate to previous month when not disabled', () => {
      component.isPrevDisabled.set(false);
      component.currentDate.set(new Date(2026, 4, 1));
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(3);
      expect(result.getDate()).toBe(1);
    });

    it('should wrap to December of previous year from January', () => {
      component.isPrevDisabled.set(false);
      component.currentDate.set(new Date(2026, 0, 1));
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2025);
      expect(result.getMonth()).toBe(11);
    });

    it('should NOT navigate when isPrevDisabled is true', () => {
      component.isPrevDisabled.set(true);
      component.currentDate.set(new Date(2026, 4, 1));
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getMonth()).toBe(4);
    });
  });

  describe('PUBLIC METHODS - navigateNext', () => {
    it('should navigate to next month when not disabled', () => {
      component.isNextDisabled.set(false);
      component.currentDate.set(new Date(2020, 4, 1));
      component.navigateNext();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2020);
      expect(result.getMonth()).toBe(5);
      expect(result.getDate()).toBe(1);
    });

    it('should wrap to January of next year from December', () => {
      component.isNextDisabled.set(false);
      component.currentDate.set(new Date(2020, 11, 1));
      component.navigateNext();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2021);
      expect(result.getMonth()).toBe(0);
    });

    it('should NOT navigate when isNextDisabled is true', () => {
      component.isNextDisabled.set(true);
      component.currentDate.set(new Date(2020, 4, 1));
      component.navigateNext();
      expect(component.currentDate().getMonth()).toBe(4);
    });
  });

  describe('PUBLIC METHODS - onAppointmentClick', () => {
    it('should cancel the event', () => {
      const event = { cancel: false, appointmentData: undefined } as any;
      component.onAppointmentClick(event);
      expect(event.cancel).toBeTrue();
    });

    it('should set selectedDate and open sidebar when appointmentData has startDate', fakeAsync(() => {
      const apptDate = new Date(2026, 4, 10);
      component.reports.set(mockReports);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2026, 4, 1));

      const event = { cancel: false, appointmentData: { startDate: apptDate } } as any;
      component.onAppointmentClick(event);
      tick();

      expect(component['selectedDate']!.getDate()).toBe(10);
      expect(component.showSidebar()).toBeTrue();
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
      const pastDate = new Date(2020, 0, 1);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2020, 0, 1));

      const event = { cancel: false, cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(event.cancel).toBeFalsy();
      expect(component['selectedDate']).toBe(pastDate);
    }));

    it('should call applyCellStyling after setTimeout', fakeAsync(() => {
      const pastDate = new Date(2020, 0, 1);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2020, 0, 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      const event = { cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));

    it('should open sidebar when cell has matching reports', fakeAsync(() => {
      const cellDate = new Date(2026, 4, 10);
      component.reports.set(mockReports);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2026, 4, 1));

      const event = { cellData: { startDate: cellDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component.showSidebar()).toBeTrue();
      expect(component.sidebarReports().length).toBe(2);
      expect(component.sidebarDate()!.getDate()).toBe(10);
    }));

    it('should close sidebar when cell has no matching reports', fakeAsync(() => {
      const cellDate = new Date(2020, 0, 5);
      component.reports.set(mockReports);
      component.showSidebar.set(true);
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2020, 0, 1));

      const event = { cellData: { startDate: cellDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component.showSidebar()).toBeFalse();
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
    it('should reset all sidebar state', () => {
      component.showSidebar.set(true);
      component.sidebarDate.set(new Date());
      component.sidebarReports.set([{ oid: '1', reportName: 'Test', userReportName: '', recipientName: 'A', scheduledStart: new Date(), processingStarted: null, reportType: 'T', recurrencePatternOID: 'R' }]);
      component.calendarMinWidth = '800px';
      document.body.classList.add('calendar-sidebar-open');

      component.closeSidebar();

      expect(component.showSidebar()).toBeFalse();
      expect(component.sidebarDate()).toBeNull();
      expect(component.sidebarReports()).toEqual([]);
      expect(component.calendarMinWidth).toBeNull();
      expect(document.body.classList.contains('calendar-sidebar-open')).toBeFalse();
    });
  });

  describe('PUBLIC METHODS - onReportDeleted', () => {
    it('should refresh appointments from current reports', () => {
      component.reports.set(mockReports);
      component.onReportDeleted();
      expect(component.appointments().length).toBe(3);
    });
  });

  describe('PRIVATE METHODS - transformReports', () => {
    it('should map each report to a CalendarAppointment', () => {
      const result: CalendarAppointment[] = component['transformReports'](mockReports);
      expect(result.length).toBe(3);
    });

    it('should set text to reportName', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].text).toBe('Monthly Compliance');
      expect(result[1].text).toBe('Weekly Summary');
    });

    it('should set startDate as date-only (no time)', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].startDate.getHours()).toBe(0);
      expect(result[0].startDate.getMinutes()).toBe(0);
      expect(result[0].startDate.getDate()).toBe(10);
      expect(result[0].startDate.getMonth()).toBe(4);
    });

    it('should set endDate equal to startDate', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].endDate.getTime()).toBe(result[0].startDate.getTime());
    });

    it('should format scheduledTime in 12-hour format', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].scheduledTime).toContain('9:30');
      expect(result[0].scheduledTime.toLowerCase()).toContain('am');
      expect(result[1].scheduledTime).toContain('2:00');
      expect(result[1].scheduledTime.toLowerCase()).toContain('pm');
    });

    it('should set reportType from source report', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].reportType).toBe('Compliance');
      expect(result[1].reportType).toBe('Summary');
    });

    it('should set recipients to 1 for each appointment', () => {
      const result = component['transformReports'](mockReports);
      result.forEach((appt) => {
        expect(appt.recipients).toBe(1);
      });
    });

    it('should set recipientName from source report', () => {
      const result = component['transformReports'](mockReports);
      expect(result[0].recipientName).toBe('John Doe');
      expect(result[1].recipientName).toBe('Jane Smith');
    });

    it('should handle empty reports array', () => {
      const result = component['transformReports']([]);
      expect(result).toEqual([]);
    });
  });

  describe('PRIVATE METHODS - openSidebarForDate', () => {
    it('should close sidebar when no reports match the date', () => {
      component.reports.set(mockReports);
      component.showSidebar.set(true);

      component['openSidebarForDate'](new Date(2020, 0, 1));

      expect(component.showSidebar()).toBeFalse();
    });

    it('should populate sidebarReports with matching reports', () => {
      component.reports.set(mockReports);

      component['openSidebarForDate'](new Date(2026, 4, 10));

      expect(component.sidebarReports().length).toBe(2);
      expect(component.sidebarReports()[0].reportName).toBe('Monthly Compliance');
      expect(component.sidebarReports()[1].reportName).toBe('Daily Check');
    });

    it('should set sidebarDate to the clicked date', () => {
      component.reports.set(mockReports);
      const date = new Date(2026, 4, 15);

      component['openSidebarForDate'](date);

      expect(component.sidebarDate()).toBe(date);
    });

    it('should set showSidebar to true when reports found', () => {
      component.reports.set(mockReports);

      component['openSidebarForDate'](new Date(2026, 4, 10));

      expect(component.showSidebar()).toBeTrue();
    });

    it('should add calendar-sidebar-open class to body', () => {
      component.reports.set(mockReports);
      document.body.classList.remove('calendar-sidebar-open');

      component['openSidebarForDate'](new Date(2026, 4, 10));

      expect(document.body.classList.contains('calendar-sidebar-open')).toBeTrue();
      document.body.classList.remove('calendar-sidebar-open');
    });

    it('should map sidebarReports with correct fields', () => {
      component.reports.set(mockReports);

      component['openSidebarForDate'](new Date(2026, 4, 15));

      const report = component.sidebarReports()[0];
      expect(report.oid).toBe('2');
      expect(report.recipientName).toBe('Jane Smith');
      expect(report.reportType).toBe('Summary');
      expect(report.recurrencePatternOID).toBe('RP002');
    });

    it('should include userReportName and processingStarted in sidebarReports', () => {
      component.reports.set(mockReports);

      component['openSidebarForDate'](new Date(2026, 4, 15));

      const report = component.sidebarReports()[0];
      expect(report.userReportName).toBe('Summary Report');
      expect(report.processingStarted).toEqual(new Date(2026, 4, 15, 14, 5));
    });

    it('should handle null processingStarted in sidebarReports', () => {
      component.reports.set(mockReports);

      component['openSidebarForDate'](new Date(2026, 4, 10));

      expect(component.sidebarReports()[0].processingStarted).toBeNull();
    });

    it('should set calendarMinWidth based on container width', () => {
      component.reports.set(mockReports);
      const containerEl = document.createElement('section');
      containerEl.classList.add('report-calendar-container');
      component['el'].nativeElement.appendChild(containerEl);

      component['openSidebarForDate'](new Date(2026, 4, 10));

      expect(component.calendarMinWidth).toContain('px');
      component['el'].nativeElement.removeChild(containerEl);
      document.body.classList.remove('calendar-sidebar-open');
    });
  });

  describe('PRIVATE METHODS - applyCellStyling', () => {
    it('should return early if schedulerElement is null', () => {
      component['schedulerElement'] = null;
      expect(() => component['applyCellStyling']()).not.toThrow();
    });

    it('should add future-date-disabled class to cells after today', () => {
      component.currentDate.set(new Date(2026, 4, 1));
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const todayStart = new Date(component.today.getFullYear(), component.today.getMonth(), component.today.getDate());
      const firstOfMonth = new Date(2026, 4, 1);
      const startDay = firstOfMonth.getDay();

      let hasFutureDisabled = false;
      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(2026, 4, 1 + dayOffset);
        if (cellDate > todayStart) {
          expect(cell.classList.contains('future-date-disabled')).toBeTrue();
          hasFutureDisabled = true;
        }
      });
      expect(hasFutureDisabled).toBeTrue();
    });

    it('should not add future-date-disabled to cells on or before today', () => {
      const pastMonth = new Date(2020, 0, 1);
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
      const targetDate = new Date(2026, 4, 5);
      component.currentDate.set(new Date(2026, 4, 1));
      component['selectedDate'] = targetDate;
      const mockElement = createMockSchedulerElement(35);
      component['schedulerElement'] = mockElement;

      component['applyCellStyling']();

      const cells = mockElement.querySelectorAll('.dx-scheduler-date-table-cell');
      const firstOfMonth = new Date(2026, 4, 1);
      const startDay = firstOfMonth.getDay();

      let selectedFound = false;
      cells.forEach((cell: Element, index: number) => {
        const row = Math.floor(index / 7);
        const col = index % 7;
        const dayOffset = (row * 7 + col) - startDay;
        const cellDate = new Date(2026, 4, 1 + dayOffset);
        if (cellDate.getTime() === targetDate.getTime()) {
          expect(cell.classList.contains('selected-date')).toBeTrue();
          selectedFound = true;
        }
      });
      expect(selectedFound).toBeTrue();
    });

    it('should not add selected-date when selectedDate is null', () => {
      component.currentDate.set(new Date(2026, 4, 1));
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
      component.currentDate.set(new Date(2020, 0, 1));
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
    it('should remove calendar-sidebar-open class from body', () => {
      document.body.classList.add('calendar-sidebar-open');
      component.ngOnDestroy();
      expect(document.body.classList.contains('calendar-sidebar-open')).toBeFalse();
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
