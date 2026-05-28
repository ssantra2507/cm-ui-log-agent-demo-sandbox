import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReportSchedulerComponent, ScheduledReport } from './report-scheduler.component';

describe('ReportSchedulerComponent', () => {
  let component: ReportSchedulerComponent;
  let fixture: ComponentFixture<ReportSchedulerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportSchedulerComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportSchedulerComponent);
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

    it('should initialize appointments as empty array', () => {
      expect(component.appointments).toEqual([]);
    });

    it('should set maxAppointmentsPerCell based on window height', () => {
      if (window.innerHeight >= 800) {
        expect(component.maxAppointmentsPerCell).toBe(2);
      } else {
        expect(component.maxAppointmentsPerCell).toBe(1);
      }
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
  });

  describe('PUBLIC METHODS - navigatePrevious', () => {
    it('should navigate to previous month', () => {
      component.currentDate.set(new Date(2026, 4, 1));
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(3);
      expect(result.getDate()).toBe(1);
    });

    it('should wrap to December of previous year from January', () => {
      component.currentDate.set(new Date(2026, 0, 1));
      component.navigatePrevious();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2025);
      expect(result.getMonth()).toBe(11);
    });
  });

  describe('PUBLIC METHODS - navigateNext', () => {
    it('should navigate to next month', () => {
      component.currentDate.set(new Date(2026, 4, 1));
      component.navigateNext();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2026);
      expect(result.getMonth()).toBe(5);
      expect(result.getDate()).toBe(1);
    });

    it('should wrap to January of next year from December', () => {
      component.currentDate.set(new Date(2026, 11, 1));
      component.navigateNext();
      const result = component.currentDate();
      expect(result.getFullYear()).toBe(2027);
      expect(result.getMonth()).toBe(0);
    });
  });

  describe('PUBLIC METHODS - onAppointmentClick', () => {
    it('should cancel the event', () => {
      const event = { cancel: false } as any;
      component.onAppointmentClick(event);
      expect(event.cancel).toBeTrue();
    });
  });

  describe('PUBLIC METHODS - onCellClick', () => {
    it('should cancel event and return early when cell date is in the future', () => {
      const futureDate = new Date(component.today.getFullYear() + 1, 0, 1);
      const event = { cancel: false, cellData: { startDate: futureDate } } as any;
      component.onCellClick(event);
      expect(event.cancel).toBeTrue();
      expect(component['selectedDate']).toBeNull();
    });

    it('should set selectedDate when cell date is today or in the past', fakeAsync(() => {
      const pastDate = new Date(2020, 0, 1);
      const mockElement = createMockSchedulerElement(5);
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
      const mockElement = createMockSchedulerElement(5);
      component['schedulerElement'] = mockElement;
      component.currentDate.set(new Date(2020, 0, 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      const event = { cellData: { startDate: pastDate } } as any;
      component.onCellClick(event);
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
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
      const mockElement = createMockSchedulerElement(7);
      component.currentDate.set(new Date(2026, 4, 1));
      spyOn<any>(component, 'applyCellStyling').and.callThrough();

      const event = { element: mockElement } as any;
      component.onContentReady(event);
      tick();

      expect(component['applyCellStyling']).toHaveBeenCalled();
    }));
  });

  describe('PRIVATE METHODS - applyCellStyling', () => {
    it('should return early if schedulerElement is null', () => {
      component['schedulerElement'] = null;
      expect(() => component['applyCellStyling']()).not.toThrow();
    });

    it('should add future-date-disabled class to cells after today', fakeAsync(() => {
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
    }));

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
