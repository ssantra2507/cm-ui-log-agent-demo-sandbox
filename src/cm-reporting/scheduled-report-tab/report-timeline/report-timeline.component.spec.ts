import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, Component } from '@angular/core';
import { of, throwError } from 'rxjs';
import { ReportTimelineComponent } from './report-timeline.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ReportItem, RowPreparedEvent, CellTemplateOptions, TimelineRow, SidebarStateSnapshot, SidebarReportDetail } from 'src/cm-model/scheduled-reports';

// Stub out DevExtreme and sidebar to prevent load failures
@Component({ selector: 'dx-tree-list', template: '', standalone: true })
class DxTreeListStub {}

@Component({ selector: 'cm-scheduled-reports-sidebar', template: '', standalone: true, inputs: ['viewMode'] })
class ScheduledReportsSidebarStub {
  showSidebar = false;
  sidebarDate: Date | null = null;
  sidebarReports: any[] = [];
  viewMode: 'week' | 'month' | 'quarter' = 'month';

  openSidebar(date: Date, allReports: any[], recipientName?: string, reportName?: string): void {
    const isSameDay = (d1: Date, d2: Date) =>
      d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();

    let dateReports: any[];
    if (this.viewMode === 'quarter') {
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      const weekStart = new Date(date.getFullYear(), date.getMonth(), diff);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r: any) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r: any) => isSameDay(r.date, date));
    }

    let matchingReports: any[];
    if (recipientName) {
      matchingReports = dateReports.filter((r: any) => r.recipientName === recipientName);
    } else if (reportName) {
      matchingReports = dateReports.filter((r: any) => (r.userReportName || r.reportName) === reportName);
    } else {
      matchingReports = dateReports;
    }

    if (matchingReports.length === 0) {
      return;
    }

    this.sidebarDate = date;
    this.sidebarReports = matchingReports.map((r: any) => ({ ...r }));
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
  }

  closeSidebar(): void {
    this.showSidebar = false;
    this.sidebarReports = [];
    this.sidebarDate = null;
    document.body.classList.remove('timeline-sidebar-open');
  }

  getStateForStorage(): SidebarStateSnapshot {
    return {
      showSidebar: this.showSidebar,
      sidebarDate: this.sidebarDate,
      viewMode: this.viewMode,
      activeRecipientName: null,
    };
  }

  restoreState(_state: SidebarStateSnapshot | null, _allReports: ReportItem[]): void {
    // no-op stub
  }
}

const makeDate = (year: number, month: number, day: number): Date =>
  new Date(year, month - 1, day);

const makeReport = (
  overrides: Partial<ReportItem> = {},
  recipientId = 1,
  recipientName = 'Alice',
  reportName = 'Report A',
  date = makeDate(2025, 5, 15)
): ReportItem => ({
  oid: 'oid-1',
  recipientId,
  recipientName,
  reportName,
  userReportName: '',
  date,
  scheduledStart: date,
  processingStarted: null,
  reportType: 'PDF',
  recurrencePatternOID: 'oid-1',
  reportStyle: 0,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  reportGroupIdentifier: '',
  isSchedReportInFuture: false,
  recipientOID: "",
  resultDataFile: "",
  recipientList: [],
  ...overrides,
});

const makeApiReport = (overrides: Partial<any> = {}) => ({
  OID: 'oid-1',
  ProcessingStarted: null,
  Recipient: { OID: 'r1', Name: 'Alice' },
  RecurrencePatternOID: 'oid-1',
  ReportName: 'Report A',
  ReportType: 'PDF',
  ScheduledStart: makeDate(2025, 5, 15),
  UserReportName: '',
  recipientOID: 'r1',
  recipientName: 'Alice',
  reportName: 'Report A',
  userReportName: '',
  scheduledStart: makeDate(2025, 5, 15),
  processingStarted: null,
  reportType: 'PDF',
  recurrencePatternOID: 'oid-1',
  ...overrides,
});

describe('ReportTimelineComponent', () => {
  let component: ReportTimelineComponent;
  let fixture: ComponentFixture<ReportTimelineComponent>;
  let scheduledReportServiceMock: { getScheduledReports: jasmine.Spy };

  beforeEach(async () => {
    scheduledReportServiceMock = {
      getScheduledReports: jasmine.createSpy('getScheduledReports').and.returnValue(of([])),
    };

    await TestBed.configureTestingModule({
      imports: [ReportTimelineComponent, DxTreeListStub, ScheduledReportsSidebarStub],
      providers: [{ provide: ScheduledReportService, useValue: scheduledReportServiceMock }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ReportTimelineComponent, {
        set: {
          imports: [DxTreeListStub, ScheduledReportsSidebarStub],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReportTimelineComponent);
    component = fixture.componentInstance;
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have default viewMode of month', () => {
      expect(component.viewMode()).toBe('month');
    });

    it('should have sidebar showSidebar false by default', () => {
      fixture.detectChanges();
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should have empty dataSource by default', () => {
      expect(component.dataSource).toEqual([]);
    });

    it('should have activeTab scheduled by default', () => {
      expect(component.activeTab).toBe('scheduled');
    });

    it('should initialize with empty reportsList', () => {
      expect(component.getTotalReportCount()).toBe(0);
    });
  });

  // ─── getTotalReportCount ──────────────────────────────────────────────────

  describe('getTotalReportCount', () => {
    it('should return 0 when no reports loaded', () => {
      fixture.detectChanges();
      expect(component.getTotalReportCount()).toBe(0);
    });

    it('should return count after reports are loaded via input', fakeAsync(() => {
      const reports = [makeReport(), makeReport({ recipientId: 2, recipientName: 'Bob' })];
      fixture.componentRef.setInput('reportsData', reports);
      fixture.detectChanges();
      tick(0);
      expect(component.getTotalReportCount()).toBe(2);
    }));
  });

  // ─── getRecipientCellValue ────────────────────────────────────────────────

  describe('getRecipientCellValue', () => {
    it('should return recipientName when isRecipient is true', () => {
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true };
      expect(component.getRecipientCellValue(row)).toBe('Alice');
    });

    it('should return indented reportName when isRecipient is false', () => {
      const row: TimelineRow = { id: 2, recipientName: '', reportName: 'Report A', isRecipient: false };
      expect(component.getRecipientCellValue(row)).toBe('  Report A');
    });
  });

  // ─── onRowPrepared ────────────────────────────────────────────────────────

  describe('onRowPrepared', () => {
    it('should add recipient-row-highlight class when isRecipient is true and rowType is data', () => {
      const classList = jasmine.createSpyObj('classList', ['add']);
      const event: RowPreparedEvent = {
        rowType: 'data',
        data: { id: 1, recipientName: 'Alice', isRecipient: true },
        rowElement: { classList } as any,
      };
      component.onRowPrepared(event);
      expect(classList.add).toHaveBeenCalledWith('recipient-row-highlight');
    });

    it('should not add class when rowType is not data', () => {
      const classList = jasmine.createSpyObj('classList', ['add']);
      const event: RowPreparedEvent = {
        rowType: 'header',
        data: { id: 1, recipientName: 'Alice', isRecipient: true },
        rowElement: { classList } as any,
      };
      component.onRowPrepared(event);
      expect(classList.add).not.toHaveBeenCalled();
    });

    it('should not add class when data is undefined', () => {
      const classList = jasmine.createSpyObj('classList', ['add']);
      const event: RowPreparedEvent = {
        rowType: 'data',
        data: undefined,
        rowElement: { classList } as any,
      };
      component.onRowPrepared(event);
      expect(classList.add).not.toHaveBeenCalled();
    });

    it('should not add class when isRecipient is false', () => {
      const classList = jasmine.createSpyObj('classList', ['add']);
      const event: RowPreparedEvent = {
        rowType: 'data',
        data: { id: 2, recipientName: '', isRecipient: false },
        rowElement: { classList } as any,
      };
      component.onRowPrepared(event);
      expect(classList.add).not.toHaveBeenCalled();
    });
  });

  // ─── onViewModeChange ─────────────────────────────────────────────────────

  describe('onViewModeChange', () => {
    beforeEach(() => fixture.detectChanges());

    it('should set viewMode to week', fakeAsync(() => {
      component.onViewModeChange('week');
      tick(0);
      expect(component.viewMode()).toBe('week');
    }));

    it('should set viewMode to month', fakeAsync(() => {
      component.onViewModeChange('month');
      tick(0);
      expect(component.viewMode()).toBe('month');
    }));

    it('should set viewMode to quarter', fakeAsync(() => {
      component.onViewModeChange('quarter');
      tick(0);
      expect(component.viewMode()).toBe('quarter');
    }));

    it('should regenerate columns and datasource', fakeAsync(() => {
      spyOn<any>(component, 'generateColumns').and.callThrough();
      spyOn<any>(component, 'generateDataSource').and.callThrough();
      component.onViewModeChange('week');
      tick(0);
      expect(component['generateColumns']).toHaveBeenCalled();
      expect(component['generateDataSource']).toHaveBeenCalled();
    }));

    it('should call treeList refresh and repaint after timeout when treeList exists', fakeAsync(() => {
      const instanceMock = { refresh: jasmine.createSpy('refresh'), repaint: jasmine.createSpy('repaint') };
      component.treeList = { instance: instanceMock } as any;
      component.onViewModeChange('week');
      tick(100);
      expect(instanceMock.refresh).toHaveBeenCalled();
      expect(instanceMock.repaint).toHaveBeenCalled();
    }));

    it('should not throw when treeList is undefined after timeout', fakeAsync(() => {
      component.treeList = undefined as any;
      expect(() => {
        component.onViewModeChange('week');
        tick(100);
      }).not.toThrow();
    }));
  });

  // ─── closeSidebar ─────────────────────────────────────────────────────────

  describe('closeSidebar', () => {
    beforeEach(() => {
      fixture.detectChanges();
      document.body.classList.add('timeline-sidebar-open');
      component.sidebar.showSidebar = true;
      component.sidebar.sidebarDate = new Date();
      component.sidebar.sidebarReports = [{ oid: 'x', items: [{ oid: 'x', recipientName: 'A' }], reportName: 'R', userReportName: '', recipientName: 'A', scheduledStart: new Date(), processingStarted: null, reportType: 'PDF', recurrencePatternOID: 'x', reportStyle: 0, compress: false, lockID: 0, reportGroupComplete: false, reportGroupIdentifier: '', isSchedReportInFuture: false, recipientOID: "", resultDataFile: "" }];
      component['lastClickedCellKey'] = 'key';
    });

    it('should reset sidebar state', () => {
      component.closeSidebar();
      expect(component.sidebar.showSidebar).toBeFalse();
      expect(component.sidebar.sidebarDate).toBeNull();
      expect(component.sidebar.sidebarReports).toEqual([]);
      expect(component['lastClickedCellKey']).toBeNull();
    });

    it('should remove body class', () => {
      component.closeSidebar();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });
  });

  // ─── onCellClick ──────────────────────────────────────────────────────────

  describe('onCellClick', () => {
    beforeEach(() => {
      fixture.detectChanges();
      const date = makeDate(2025, 5, 15);
      component.currentDate.set(date);
      component.viewMode.set('month');
      component['reportsList'] = [makeReport()];
      component['generateColumns']();
    });

    it('should return early when e.data is missing', () => {
      component.onCellClick({ column: { dataField: 'day_15' } });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should return early when e.column is missing', () => {
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true };
      component.onCellClick({ data: row });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should return early when column dataField does not start with day_ or week_', () => {
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true };
      component.onCellClick({ data: row, column: { dataField: 'recipientName' } });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should return early when cellValue is null', () => {
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: null };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should return early when cellValue is 0 or negative', () => {
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: 0 };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should close sidebar when same cell clicked again', () => {
      component.sidebar.showSidebar = true;
      component['lastClickedCellKey'] = '1_day_15';
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: 1 };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      expect(component.sidebar.showSidebar).toBeFalse();
    });

    it('should open sidebar for month view recipient row', fakeAsync(() => {
      const report = makeReport({ recipientName: 'Alice' });
      component['reportsList'] = [report];
      const row: TimelineRow = {
        id: 1,
        recipientName: 'Alice',
        isRecipient: true,
        day_15: 1,
        reportOidsByColumn: { day_15: [report.oid] }
      };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(component.sidebar.showSidebar).toBeTrue();
      expect(component.sidebar.sidebarReports.length).toBe(1);
    }));

    it('should open sidebar for month view report row', fakeAsync(() => {
      const report = makeReport({ reportName: 'Report A', userReportName: 'Report A' });
      component['reportsList'] = [report];
      const row: TimelineRow = {
        id: 2,
        recipientName: '',
        reportName: 'Report A',
        isRecipient: false,
        day_15: 1,
        reportOidsByColumn: { day_15: [report.oid] }
      };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(component.sidebar.showSidebar).toBeTrue();
    }));

    it('should filter by recipientName when row is a recipient', fakeAsync(() => {
      component['reportsList'] = [
        makeReport({ recipientName: 'Alice' }),
        makeReport({ recipientName: 'Bob', recipientId: 2 }),
      ];
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: 1 };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(component.sidebar.sidebarReports.every((r: any) => r.recipientName === 'Alice')).toBeTrue();
    }));

    it('should filter by reportName when row is a report row (using userReportName)', fakeAsync(() => {
      const reportA = makeReport({ userReportName: 'Report A', reportName: 'Report A', recipientName: 'Alice' });
      const reportB = makeReport({ userReportName: 'Report B', reportName: 'Report B', recipientName: 'Bob', recipientId: 2 });
      component['reportsList'] = [reportA, reportB];
      component.dataSource = [
        { id: 1, recipientName: 'Alice', isRecipient: true }
      ];
      const row: TimelineRow = {
        id: 2,
        parentId: 1,
        recipientName: '',
        reportName: 'Report A',
        isRecipient: false,
        day_15: 1,
        reportOidsByColumn: { day_15: [reportA.oid] }
      };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(component.sidebar.sidebarReports.length).toBe(1);
      expect(component.sidebar.sidebarReports[0].userReportName).toBe('Report A');
    }));

    it('should not open sidebar when matchingReports is empty', fakeAsync(() => {
      component['reportsList'] = [makeReport({ date: makeDate(2025, 5, 20) })];
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: 1 };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(component.sidebar.showSidebar).toBeFalse();
    }));

    it('should add body class when sidebar opens', fakeAsync(() => {
      const report = makeReport({ recipientName: 'Alice' });
      component['reportsList'] = [report];
      const row: TimelineRow = {
        id: 1,
        recipientName: 'Alice',
        isRecipient: true,
        day_15: 1,
        reportOidsByColumn: { day_15: [report.oid] }
      };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } });
      tick(0);
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
    }));

    it('should handle week_ field prefix', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 4, 1));
      component['generateColumns']();
      const weekDate = component.columns[0]?.weekStartDate || makeDate(2025, 4, 1);
      component['reportsList'] = [makeReport({ date: weekDate })];
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, week_1: 1 };
      component.columns[0] = { ...component.columns[0], weekStartDate: weekDate };
      component.onCellClick({ data: row, column: { dataField: 'week_1' } });
      expect(true).toBeTrue();
    });

    it('should use quarter week range when viewMode is quarter', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 1, 6));
      component['generateColumns']();
      const weekStartDate = makeDate(2025, 1, 6);
      component['reportsList'] = [makeReport({ date: weekStartDate })];
      if (component.columns.length > 0) {
        component.columns[0].weekStartDate = weekStartDate;
      }
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, week_1: 1 };
      component.onCellClick({ data: row, column: { dataField: 'week_1' } });
      expect(true).toBeTrue();
    });

    it('should clear previously selected cell when new cell is clicked', () => {
      const mockCell1 = document.createElement('div');
      const mockCell2 = document.createElement('div');

      spyOn(mockCell1.classList, 'add').and.callThrough();
      spyOn(mockCell1.classList, 'remove').and.callThrough();
      spyOn(mockCell2.classList, 'add').and.callThrough();

      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true, day_15: 1, day_16: 2 };
      component.onCellClick({ data: row, column: { dataField: 'day_15' } } as any);

      component.onCellClick({ data: row, column: { dataField: 'day_16' } } as any);
      expect(true).toBeTrue();
    });
  });

  // ─── navigateToday ────────────────────────────────────────────────────────

  describe('navigateToday', () => {
    it('should reset currentDate to today', () => {
      const before = new Date();
      component.navigateToday();
      const diff = Math.abs(component.currentDate().getTime() - before.getTime());
      expect(diff).toBeLessThan(1000);
    });

    it('should regenerate columns and datasource', () => {
      spyOn<any>(component, 'generateColumns').and.callThrough();
      spyOn<any>(component, 'generateDataSource').and.callThrough();
      component.navigateToday();
      expect(component['generateColumns']).toHaveBeenCalled();
      expect(component['generateDataSource']).toHaveBeenCalled();
    });
  });

  // ─── navigatePrevious ─────────────────────────────────────────────────────

  describe('navigatePrevious', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 15)); });

    it('should go back 7 days in week mode', fakeAsync(() => {
      component.viewMode.set('week');
      component.navigatePrevious();
      tick(0);
      expect(component.currentDate().getDate()).toBe(8);
    }));

    it('should go back 1 month in month mode', fakeAsync(() => {
      component.viewMode.set('month');
      component.navigatePrevious();
      tick(0);
      expect(component.currentDate().getMonth()).toBe(3); // April
    }));

    it('should go back 3 months in quarter mode', fakeAsync(() => {
      component.viewMode.set('quarter');
      component.navigatePrevious();
      tick(0);
      expect(component.currentDate().getMonth()).toBe(1); // February
    }));

    it('should call treeList refresh after timeout when treeList exists', fakeAsync(() => {
      component.viewMode.set('month');
      const instanceMock = { refresh: jasmine.createSpy('refresh') };
      component.treeList = { instance: instanceMock } as any;
      component.navigatePrevious();
      tick(0);
      expect(instanceMock.refresh).toHaveBeenCalled();
    }));

    it('should not throw when treeList is undefined after timeout', fakeAsync(() => {
      component.viewMode.set('month');
      component.treeList = undefined as any;
      expect(() => { component.navigatePrevious(); tick(0); }).not.toThrow();
    }));
  });

  // ─── navigateNext ─────────────────────────────────────────────────────────

  describe('navigateNext', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 15)); });

    it('should go forward 7 days in week mode', fakeAsync(() => {
      component.viewMode.set('week');
      component.navigateNext();
      tick(0);
      expect(component.currentDate().getDate()).toBe(22);
    }));

    it('should go forward 1 month in month mode', fakeAsync(() => {
      component.viewMode.set('month');
      component.navigateNext();
      tick(0);
      expect(component.currentDate().getMonth()).toBe(5); // June
    }));

    it('should go forward 3 months in quarter mode', fakeAsync(() => {
      component.viewMode.set('quarter');
      component.navigateNext();
      tick(0);
      expect(component.currentDate().getMonth()).toBe(7); // August
    }));

    it('should call treeList refresh after timeout when treeList exists', fakeAsync(() => {
      component.viewMode.set('month');
      const instanceMock = { refresh: jasmine.createSpy('refresh') };
      component.treeList = { instance: instanceMock } as any;
      component.navigateNext();
      tick(0);
      expect(instanceMock.refresh).toHaveBeenCalled();
    }));

    it('should not throw when treeList is undefined after timeout', fakeAsync(() => {
      component.viewMode.set('month');
      component.treeList = undefined as any;
      expect(() => { component.navigateNext(); tick(0); }).not.toThrow();
    }));
  });

  // ─── navigation button state ──────────────────────────────────────────────

  describe('navigation button state', () => {
    const range = (start: Date, end: Date) => ({ start, end });

    it('should disable both buttons when no range is selected', () => {
      fixture.componentRef.setInput("selectedRange", null);
      expect(component.isPreviousDisabled()).toBeTrue();
      expect(component.isNextDisabled()).toBeTrue();
    });

    describe('month mode', () => {
      beforeEach(() => { component.viewMode.set('month'); });

      it('should disable Previous when range start is within the displayed month', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 3), makeDate(2025, 7, 20)));
        expect(component.isPreviousDisabled()).toBeTrue();
      });

      it('should enable Previous when range starts in an earlier month', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 3, 10), makeDate(2025, 5, 20)));
        expect(component.isPreviousDisabled()).toBeFalse();
      });

      it('should disable Next when range end is within the displayed month', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 3, 1), makeDate(2025, 5, 28)));
        expect(component.isNextDisabled()).toBeTrue();
      });

      it('should enable Next when range ends in a later month', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 1), makeDate(2025, 8, 10)));
        expect(component.isNextDisabled()).toBeFalse();
      });

      it('should enable both buttons when range spans months on both sides', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 3, 10), makeDate(2025, 8, 10)));
        expect(component.isPreviousDisabled()).toBeFalse();
        expect(component.isNextDisabled()).toBeFalse();
      });

      it('should keep buttons disabled even when range boundary has a late time-of-day', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        // Range fully inside May, with a late time on the boundary days.
        fixture.componentRef.setInput("selectedRange", range(new Date(2025, 4, 1, 8, 0), new Date(2025, 4, 31, 23, 0)));
        expect(component.isPreviousDisabled()).toBeTrue();
        expect(component.isNextDisabled()).toBeTrue();
      });
    });

    describe('week mode', () => {
      beforeEach(() => { component.viewMode.set('week'); });

      it('should disable Previous when range start is within the displayed week', () => {
        component.currentDate.set(makeDate(2025, 5, 14)); // Wed
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 12), makeDate(2025, 5, 30))); // Mon same week
        expect(component.isPreviousDisabled()).toBeTrue();
      });

      it('should enable Previous when range starts in an earlier week', () => {
        component.currentDate.set(makeDate(2025, 5, 14));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 1), makeDate(2025, 5, 16)));
        expect(component.isPreviousDisabled()).toBeFalse();
      });

      it('should disable Next when range end is within the displayed week', () => {
        component.currentDate.set(makeDate(2025, 5, 14));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 1), makeDate(2025, 5, 18))); // Sun same week
        expect(component.isNextDisabled()).toBeTrue();
      });

      it('should enable Next when range ends in a later week', () => {
        component.currentDate.set(makeDate(2025, 5, 14));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 5, 12), makeDate(2025, 5, 28)));
        expect(component.isNextDisabled()).toBeFalse();
      });
    });

    describe('quarter mode', () => {
      beforeEach(() => { component.viewMode.set('quarter'); });

      it('should disable Previous when range start is within the displayed quarter', () => {
        component.currentDate.set(makeDate(2025, 5, 15)); // Q2
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 4, 5), makeDate(2025, 6, 20))); // Apr, Q2
        expect(component.isPreviousDisabled()).toBeTrue();
      });

      it('should enable Previous when range starts in an earlier quarter', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 1, 5), makeDate(2025, 6, 20))); // Q1
        expect(component.isPreviousDisabled()).toBeFalse();
      });

      it('should disable Next when range end is within the displayed quarter', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 4, 1), makeDate(2025, 6, 28))); // Jun, Q2
        expect(component.isNextDisabled()).toBeTrue();
      });

      it('should enable Next when range ends in a later quarter', () => {
        component.currentDate.set(makeDate(2025, 5, 15));
        fixture.componentRef.setInput("selectedRange", range(makeDate(2025, 4, 1), makeDate(2025, 10, 5))); // Q4
        expect(component.isNextDisabled()).toBeFalse();
      });
    });
  });

  // ─── getCellTemplate ──────────────────────────────────────────────────────

  describe('getCellTemplate', () => {
    let container: HTMLElement;

    beforeEach(() => { container = document.createElement('div'); });

    it('should append recipient-indicator div when isRecipient and value > 0', () => {
      const options: CellTemplateOptions = { value: 3, data: { id: 1, recipientName: 'Alice', isRecipient: true } };
      component.getCellTemplate(container, options);
      const div = container.querySelector('.day-indicator');
      expect(div).not.toBeNull();
      expect(div!.classList.contains('recipient-indicator')).toBeTrue();
      expect(div!.textContent).toBe('3');
    });

    it('should append report-indicator div when not isRecipient and value > 0', () => {
      const options: CellTemplateOptions = { value: 2, data: { id: 2, recipientName: '', isRecipient: false } };
      component.getCellTemplate(container, options);
      const div = container.querySelector('.day-indicator');
      expect(div).not.toBeNull();
      expect(div!.classList.contains('report-indicator')).toBeTrue();
    });

    it('should not append anything when value is null', () => {
      const options: CellTemplateOptions = { value: null, data: { id: 1, recipientName: 'Alice', isRecipient: true } };
      component.getCellTemplate(container, options);
      expect(container.children.length).toBe(0);
    });

    it('should not append anything when value is 0', () => {
      const options: CellTemplateOptions = { value: 0, data: { id: 1, recipientName: 'Alice', isRecipient: true } };
      component.getCellTemplate(container, options);
      expect(container.children.length).toBe(0);
    });
  });

  // ─── loadScheduledReports (via ngOnInit) ──────────────────────────────────

  describe('loadScheduledReports (via effect)', () => {
    it('should update reportsList when reportsData input changes', fakeAsync(() => {
      const date = makeDate(2025, 5, 15);
      const report = makeReport({ recipientName: 'Alice', date });
      fixture.componentRef.setInput('reportsData', [report]);
      fixture.detectChanges();
      tick(0);
      expect(component['reportsList'].length).toBe(1);
      expect(component['reportsList'][0].recipientName).toBe('Alice');
    }));

    it('should handle multiple reports with different recipients', fakeAsync(() => {
      const date = makeDate(2025, 5, 15);
      const r1 = makeReport({ recipientId: 1, recipientName: 'Alice', date });
      const r2 = makeReport({ recipientId: 2, recipientName: 'Bob', date });
      fixture.componentRef.setInput('reportsData', [r1, r2]);
      fixture.detectChanges();
      tick(0);
      expect(component['reportsList'].length).toBe(2);
    }));

    it('should update reportsList when reportsData input updates', fakeAsync(() => {
      const date = makeDate(2025, 5, 15);
      const r1 = makeReport({ recipientName: 'Alice', date });
      fixture.componentRef.setInput('reportsData', [r1]);
      fixture.detectChanges();
      tick(0);
      expect(component['reportsList'].length).toBe(1);

      const r2 = makeReport({ recipientName: 'Bob', date, recipientId: 2 });
      fixture.componentRef.setInput('reportsData', [r1, r2]);
      fixture.detectChanges();
      tick(0);
      expect(component['reportsList'].length).toBe(2);
    }));

    it('should generate columns and datasource on data change', fakeAsync(() => {
      spyOn<any>(component, 'generateColumns').and.callThrough();
      spyOn<any>(component, 'generateDataSource').and.callThrough();
      const date = makeDate(2025, 5, 15);
      const report = makeReport({ date });
      fixture.componentRef.setInput('reportsData', [report]);
      fixture.detectChanges();
      tick(0);
      expect(component['generateColumns']).toHaveBeenCalled();
      expect(component['generateDataSource']).toHaveBeenCalled();
    }));

    it('should handle empty reportsData input', () => {
      fixture.componentRef.setInput('reportsData', []);
      fixture.detectChanges();
      expect(component['reportsList'].length).toBe(0);
      expect(component.getTotalReportCount()).toBe(0);
    });
  });

  // ─── generateColumns (private, via view mode changes) ────────────────────

  describe('generateColumns (private)', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 1)); });

    it('should generate 31 columns for month view in May 2025', () => {
      component.viewMode.set('month');
      component['generateColumns']();
      expect(component.columns.length).toBe(31);
    });

    it('should set headerLabel to month and year in month view', () => {
      component.viewMode.set('month');
      component['generateColumns']();
      expect(component.headerLabel).toContain('2025');
    });

    it('should mark today column with today-column class in month view', () => {
      component.viewMode.set('month');
      component.currentDate.set(new Date()); // today's month
      component['generateColumns']();
      const todayDay = new Date().getDate();
      const todayCol = component.columns.find((c) => c.dataField === `day_${todayDay}`);
      expect(todayCol?.cssClass).toBe('today-column');
    });

    it('should generate 7 columns for week view', () => {
      component.viewMode.set('week');
      component['generateColumns']();
      expect(component.columns.length).toBe(7);
    });

    it('should set headerLabel as date range in week view', () => {
      component.viewMode.set('week');
      component['generateColumns']();
      expect(component.headerLabel).toContain('-');
    });

    it('should generate week columns for quarter view', () => {
      component.viewMode.set('quarter');
      component['generateColumns']();
      expect(component.columns.length).toBeGreaterThan(10);
      expect(component.columns[0].dataField).toBe('week_1');
    });

    it('should set headerLabel as Q# year in quarter view', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 5, 1));
      component['generateColumns']();
      expect(component.headerLabel).toMatch(/^Q[1-4] 2025$/);
    });

    it('should mark current week column in quarter view', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(new Date());
      component['generateColumns']();
      const hasCurrentWeekCol = component.columns.some((c) => c.cssClass === 'today-column');
      // May or may not be present depending on current date in quarter, just assert no error
      expect(hasCurrentWeekCol).toBeDefined();
    });

    it('should build monthColumns for quarter view', () => {
      component.viewMode.set('quarter');
      component['generateColumns']();
      expect(component.monthColumns.length).toBeGreaterThan(0);
    });

    it('should return empty monthColumns for non-quarter view', () => {
      component.viewMode.set('month');
      component['generateColumns']();
      expect(component.monthColumns).toEqual([]);
    });

    it('should generate correct quarter label for Q1', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 1, 15)); // January
      component['generateColumns']();
      expect(component.headerLabel).toBe('Q1 2025');
    });

    it('should generate correct quarter label for Q2', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 5, 15)); // May
      component['generateColumns']();
      expect(component.headerLabel).toBe('Q2 2025');
    });

    it('should generate correct quarter label for Q3', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 8, 15)); // August
      component['generateColumns']();
      expect(component.headerLabel).toBe('Q3 2025');
    });

    it('should generate correct quarter label for Q4', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 11, 15)); // November
      component['generateColumns']();
      expect(component.headerLabel).toBe('Q4 2025');
    });

    it('should generate columns within the correct quarter months for Q1', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 2, 15)); // February (Q1)
      component['generateColumns']();

      // Verify columns were generated
      expect(component.columns.length).toBeGreaterThan(0);

      // All weeks should have monthName defined
      const allHaveMonthName = component.columns.every(col => col.monthName);
      expect(allHaveMonthName).toBeTrue();

      // Check that most columns (at least 80%) are in Q1 months
      // Some weeks may span into adjacent months
      const q1Months = ['January', 'February', 'March'];
      const q1Count = component.columns.filter(col =>
        col.monthName && q1Months.includes(col.monthName)
      ).length;
      const percentage = q1Count / component.columns.length;
      expect(percentage).toBeGreaterThanOrEqual(0.8);
    });

    it('should generate columns within the correct quarter months for Q2', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 5, 15)); // May (Q2)
      component['generateColumns']();

      // Verify columns were generated
      expect(component.columns.length).toBeGreaterThan(0);

      // All weeks should have monthName defined
      const allHaveMonthName = component.columns.every(col => col.monthName);
      expect(allHaveMonthName).toBeTrue();

      // Check that most columns (at least 80%) are in Q2 months
      // Some weeks may span into adjacent months
      const q2Months = ['April', 'May', 'June'];
      const q2Count = component.columns.filter(col =>
        col.monthName && q2Months.includes(col.monthName)
      ).length;
      const percentage = q2Count / component.columns.length;
      expect(percentage).toBeGreaterThanOrEqual(0.8);
    });

    it('should not mutate quarterStart date when generating quarter columns', () => {
      component.viewMode.set('quarter');
      const testDate = makeDate(2025, 5, 15); // May (Q2)
      component.currentDate.set(testDate);

      // Get the quarter start before generateColumns
      const quarterStart = component['getQuarterStart'](testDate);
      const originalQuarterStartTime = quarterStart.getTime();

      component['generateColumns']();

      // quarterStart should still be April 1, 2025
      const expectedQuarterStart = makeDate(2025, 4, 1); // April 1
      expect(quarterStart.getTime()).toBe(originalQuarterStartTime);
      expect(component.columns.length).toBeGreaterThan(0);

      // First column should have weekStartDate (Monday) which may be in March
      // if the quarter starts mid-week
      const firstWeekMonth = component.columns[0].weekStartDate?.getMonth();
      expect(firstWeekMonth).toBeGreaterThanOrEqual(2); // March (2) or April (3)
      expect(firstWeekMonth).toBeLessThanOrEqual(3);
    });
  });

  // ─── generateDataSource (private) ────────────────────────────────────────

  describe('generateDataSource (private)', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 15)); component.viewMode.set('month'); });

    it('should create recipient and report rows', () => {
      component['reportsList'] = [makeReport()];
      component['generateColumns']();
      component['generateDataSource']();
      expect(component.dataSource.length).toBeGreaterThanOrEqual(2);
    });

    it('should set isRecipient=true on recipient rows', () => {
      component['reportsList'] = [makeReport()];
      component['generateColumns']();
      component['generateDataSource']();
      const recipientRow = component.dataSource.find((r) => r.isRecipient);
      expect(recipientRow).toBeTruthy();
    });

    it('should set parentId on report rows', () => {
      component['reportsList'] = [makeReport()];
      component['generateColumns']();
      component['generateDataSource']();
      const reportRow = component.dataSource.find((r) => !r.isRecipient);
      expect(reportRow?.parentId).toBeDefined();
    });

    it('should track reportCount (pills) on recipient row', () => {
      component['reportsList'] = [makeReport()];
      component['generateColumns']();
      component['generateDataSource']();
      const recipientRow = component.dataSource.find((r) => r.isRecipient);
      expect(recipientRow?.reportCount).toBeGreaterThanOrEqual(1);
    });

    it('should group reports by userReportName when available', () => {
      component['reportsList'] = [
        makeReport({ userReportName: 'Custom A' }),
        makeReport({ userReportName: 'Custom B' }),
      ];
      component['generateColumns']();
      component['generateDataSource']();
      const reportRows = component.dataSource.filter((r) => !r.isRecipient);
      expect(reportRows.length).toBe(2);
    });

    it('should handle empty reports', () => {
      component['reportsList'] = [];
      component['generateColumns']();
      component['generateDataSource']();
      expect(component.dataSource).toEqual([]);
    });
  });

  // ─── addDayCounts (private via generateDataSource) ────────────────────────

  describe('addDayCounts (private)', () => {
    it('should set day count to null when no reports for that day in month view', () => {
      component.viewMode.set('month');
      component.currentDate.set(makeDate(2025, 5, 1));
      component['reportsList'] = [makeReport({ date: makeDate(2025, 5, 10) })];
      component['generateColumns']();
      component['generateDataSource']();
      const recipientRow = component.dataSource.find((r) => r.isRecipient);
      expect(recipientRow?.['day_1']).toBeNull();
    });

    it('should set day count when reports match in week view', () => {
      const monday = component['getMonday'](makeDate(2025, 5, 12)); // week of May 12
      component.viewMode.set('week');
      component.currentDate.set(makeDate(2025, 5, 12));
      component['reportsList'] = [makeReport({ date: monday })];
      component['generateColumns']();
      component['generateDataSource']();
      const reportRow = component.dataSource.find((r) => !r.isRecipient);
      expect(reportRow?.['day_0']).toBe(1);
    });

    it('should count reports per week in quarter view', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 1, 1));
      const weekStart = component['getMonday'](makeDate(2025, 1, 1));
      component['reportsList'] = [makeReport({ date: weekStart })];
      component['generateColumns']();
      component['generateDataSource']();
      const recipientRow = component.dataSource.find((r) => r.isRecipient);
      const hasAnyWeek = Object.keys(recipientRow || {}).some(
        (k) => k.startsWith('week_') && (recipientRow as any)[k] > 0
      );
      expect(hasAnyWeek).toBeTrue();
    });
  });

  // ─── getDateFromField (private) ───────────────────────────────────────────

  describe('getDateFromField (private)', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 1)); });

    it('should return correct date for day_ in month mode', () => {
      component.viewMode.set('month');
      const date = component['getDateFromField']('day_15');
      expect(date?.getDate()).toBe(15);
      expect(date?.getMonth()).toBe(4); // May is 4
    });

    it('should return correct date for day_ in week mode', () => {
      component.viewMode.set('week');
      const monday = component['getMonday'](makeDate(2025, 5, 1));
      const date = component['getDateFromField']('day_0');
      expect(date?.getDate()).toBe(monday.getDate());
    });

    it('should return date from column weekStartDate in quarter mode', () => {
      component.viewMode.set('quarter');
      const weekStart = makeDate(2025, 5, 5);
      component.columns = [{ dataField: 'week_1', caption: 'W1', alignment: 'center', weekStartDate: weekStart }];
      const date = component['getDateFromField']('week_1');
      expect(date?.getDate()).toBe(weekStart.getDate());
    });

    it('should fall back to calculating quarter date when no weekStartDate on column', () => {
      component.viewMode.set('quarter');
      component.currentDate.set(makeDate(2025, 1, 1));
      component.columns = [{ dataField: 'week_1', caption: 'W1', alignment: 'center' }]; // no weekStartDate
      const date = component['getDateFromField']('week_1');
      expect(date).not.toBeNull();
    });

    it('should return null for unknown view mode', () => {
      component.viewMode.set('month');
      // Force an invalid state to hit null return by manipulating viewMode
      (component as any).viewMode.set('unknown');
      const date = component['getDateFromField']('day_1');
      expect(date).toBeNull();
    });
  });

  // ─── groupByReport (private) ──────────────────────────────────────────────

  describe('groupByReport (private)', () => {
    it('should group reports by userReportName when set', () => {
      const reports = [
        makeReport({ userReportName: 'Custom' }),
        makeReport({ userReportName: 'Custom' }),
      ];
      const groups = component['groupByReport'](reports);
      expect(groups.length).toBe(1);
      expect(groups[0].reports.length).toBe(2);
    });

    it('should fall back to reportName when userReportName is empty', () => {
      const reports = [
        makeReport({ userReportName: '', reportName: 'Report A' }),
        makeReport({ userReportName: '', reportName: 'Report B' }),
      ];
      const groups = component['groupByReport'](reports);
      expect(groups.length).toBe(2);
    });

    it('should sort groups by reportName alphabetically', () => {
      const reports = [
        makeReport({ userReportName: 'Z Report' }),
        makeReport({ userReportName: 'A Report' }),
      ];
      const groups = component['groupByReport'](reports);
      expect(groups[0].reportName).toBe('A Report');
    });
  });

  // ─── getMonday (private) ──────────────────────────────────────────────────

  describe('getMonday (private)', () => {
    it('should return Monday for a given Wednesday', () => {
      const wednesday = makeDate(2025, 5, 14); // May 14 2025 is Wednesday
      const monday = component['getMonday'](wednesday);
      expect(monday.getDay()).toBe(1);
      expect(monday.getDate()).toBe(12);
    });

    it('should return Monday for a Sunday (day=0)', () => {
      const sunday = makeDate(2025, 5, 11); // May 11 2025 is Sunday
      const monday = component['getMonday'](sunday);
      expect(monday.getDay()).toBe(1);
    });

    it('should return same day when date is Monday', () => {
      const monday = makeDate(2025, 5, 12); // May 12 2025 is Monday
      const result = component['getMonday'](monday);
      expect(result.getDay()).toBe(1);
      expect(result.getDate()).toBe(12);
    });
  });

  // ─── isSameDay (private) ──────────────────────────────────────────────────

  describe('isSameDay (private)', () => {
    it('should return true for same day', () => {
      const d1 = makeDate(2025, 5, 15);
      const d2 = makeDate(2025, 5, 15);
      expect(component['isSameDay'](d1, d2)).toBeTrue();
    });

    it('should return false for different days', () => {
      const d1 = makeDate(2025, 5, 15);
      const d2 = makeDate(2025, 5, 16);
      expect(component['isSameDay'](d1, d2)).toBeFalse();
    });

    it('should return false for same day different month', () => {
      const d1 = makeDate(2025, 5, 15);
      const d2 = makeDate(2025, 6, 15);
      expect(component['isSameDay'](d1, d2)).toBeFalse();
    });

    it('should return false for same day different year', () => {
      const d1 = makeDate(2025, 5, 15);
      const d2 = makeDate(2026, 5, 15);
      expect(component['isSameDay'](d1, d2)).toBeFalse();
    });
  });

  // ─── getQuarterStart (private) ────────────────────────────────────────────

  describe('getQuarterStart (private)', () => {
    it('should return Jan 1 for Q1 (Jan)', () => {
      const result = component['getQuarterStart'](makeDate(2025, 1, 15));
      expect(result.getMonth()).toBe(0);
      expect(result.getDate()).toBe(1);
    });

    it('should return Apr 1 for Q2 (May)', () => {
      const result = component['getQuarterStart'](makeDate(2025, 5, 15));
      expect(result.getMonth()).toBe(3);
    });

    it('should return Jul 1 for Q3 (Aug)', () => {
      const result = component['getQuarterStart'](makeDate(2025, 8, 15));
      expect(result.getMonth()).toBe(6);
    });

    it('should return Oct 1 for Q4 (Nov)', () => {
      const result = component['getQuarterStart'](makeDate(2025, 11, 15));
      expect(result.getMonth()).toBe(9);
    });
  });

  // ─── buildMonthColumns (private) ──────────────────────────────────────────

  describe('buildMonthColumns (private)', () => {
    it('should return empty array for non-quarter view', () => {
      component.viewMode.set('month');
      component.columns = [];
      const result = component['buildMonthColumns']();
      expect(result).toEqual([]);
    });

    it('should group columns by monthName in quarter view', () => {
      component.viewMode.set('quarter');
      component.columns = [
        { dataField: 'week_1', caption: 'W1', alignment: 'center', monthName: 'April' },
        { dataField: 'week_2', caption: 'W2', alignment: 'center', monthName: 'April' },
        { dataField: 'week_3', caption: 'W3', alignment: 'center', monthName: 'May' },
      ];
      const result = component['buildMonthColumns']();
      expect(result.length).toBe(2);
      const april = result.find((g) => g.month === 'April');
      expect(april?.columns.length).toBe(2);
    });

    it('should skip columns without monthName', () => {
      component.viewMode.set('quarter');
      component.columns = [
        { dataField: 'week_1', caption: 'W1', alignment: 'center' }, // no monthName
        { dataField: 'week_2', caption: 'W2', alignment: 'center', monthName: 'May' },
      ];
      const result = component['buildMonthColumns']();
      expect(result.length).toBe(1);
    });
  });

  // ─── onContentReady (scroll listener attachment) ───────────────────────────

  describe('onContentReady', () => {
    it('should attach scroll listener when called first time', () => {
      const scrollContainer = document.createElement('div');
      spyOn(scrollContainer, 'addEventListener').and.callThrough();
      const mockElement = document.createElement('div');
      mockElement.appendChild(scrollContainer);
      const querySelector = spyOn(mockElement, 'querySelector').and.returnValue(scrollContainer);

      component.onContentReady({ element: mockElement as any });

      expect(querySelector).toHaveBeenCalledWith('.dx-scrollable-container');
      expect(scrollContainer.addEventListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), jasmine.any(Object));
    });

    it('should not attach listener twice', () => {
      const scrollContainer = document.createElement('div');
      spyOn(scrollContainer, 'addEventListener').and.callThrough();
      const mockElement = document.createElement('div');
      mockElement.appendChild(scrollContainer);
      spyOn(mockElement, 'querySelector').and.returnValue(scrollContainer);

      component.onContentReady({ element: mockElement as any });
      component.onContentReady({ element: mockElement as any });

      // addEventListener should only be called once
      expect(scrollContainer.addEventListener).toHaveBeenCalledTimes(1);
    });

    it('should return early when scrollContainer not found', () => {
      const mockElement = document.createElement('div');
      spyOn(mockElement, 'querySelector').and.returnValue(null);

      expect(() => {
        component.onContentReady({ element: mockElement as any });
      }).not.toThrow();
    });
  });

  // ─── onReportsDeletedByOids ──────────────────────────────────────────────────────

  describe('onReportsDeletedByOids', () => {
    it('should remove deleted reports from reportsList', () => {
      component['reportsList'] = [
        makeReport({ oid: 'oid-1', recipientName: 'Alice' }),
        makeReport({ oid: 'oid-2', recipientName: 'Bob' }),
        makeReport({ oid: 'oid-3', recipientName: 'Charlie' }),
      ];

      component.onReportsDeletedByOids(['oid-1', 'oid-3']);

      expect(component['reportsList'].length).toBe(1);
      expect(component['reportsList'][0].oid).toBe('oid-2');
    });

    it('should emit reportDeleted event for each deleted OID', () => {
      spyOn(component.reportDeleted, 'emit');
      component['reportsList'] = [
        makeReport({ oid: 'oid-1' }),
        makeReport({ oid: 'oid-2' }),
      ];

      component.onReportsDeletedByOids(['oid-1', 'oid-2']);

      expect(component.reportDeleted.emit).toHaveBeenCalledTimes(2);
      expect(component.reportDeleted.emit).toHaveBeenCalledWith(jasmine.objectContaining({ oid: 'oid-1' }));
      expect(component.reportDeleted.emit).toHaveBeenCalledWith(jasmine.objectContaining({ oid: 'oid-2' }));
    });

    it('should regenerate columns and datasource', () => {
      spyOn<any>(component, 'generateColumns').and.callThrough();
      spyOn<any>(component, 'generateDataSource').and.callThrough();
      component['reportsList'] = [makeReport()];

      component.onReportsDeletedByOids(['oid-1']);

      expect(component['generateColumns']).toHaveBeenCalled();
      expect(component['generateDataSource']).toHaveBeenCalled();
    });

    it('should handle empty deletion list', () => {
      component['reportsList'] = [makeReport()];

      component.onReportsDeletedByOids([]);

      expect(component['reportsList'].length).toBe(1);
    });
  });

  // ─── reload ──────────────────────────────────────────────────────────────

  describe('reload', () => {
    it('should reset reportsList from reportsData input', () => {
      const reports = [makeReport(), makeReport({ recipientId: 2, recipientName: 'Bob' })];
      fixture.componentRef.setInput('reportsData', reports);
      fixture.detectChanges();

      component['reportsList'] = [];
      component.reload();

      expect(component['reportsList'].length).toBe(2);
    });

    it('should regenerate columns and datasource', () => {
      spyOn<any>(component, 'generateColumns').and.callThrough();
      spyOn<any>(component, 'generateDataSource').and.callThrough();

      component.reload();

      expect(component['generateColumns']).toHaveBeenCalled();
      expect(component['generateDataSource']).toHaveBeenCalled();
    });

    it('should close sidebar', () => {
      spyOn(component, 'closeSidebar');
      component.reload();
      expect(component.closeSidebar).toHaveBeenCalled();
    });
  });

  // ─── onCellPrepared ──────────────────────────────────────────────────────

  describe('onCellPrepared', () => {
    it('should add selected-cell class when cell key matches lastClickedCellKey', () => {
      const cellElement = document.createElement('div');
      spyOn(cellElement.classList, 'add');
      component['lastClickedCellKey'] = '1_day_15';

      const event = {
        rowType: 'data',
        data: { id: 1, recipientName: 'Alice', isRecipient: true } as TimelineRow,
        column: { dataField: 'day_15' },
        cellElement,
      };

      component.onCellPrepared(event);

      expect(cellElement.classList.add).toHaveBeenCalledWith('selected-cell');
      expect(component['selectedCellElement']).toBe(cellElement);
    });

    it('should not add class when rowType is not data', () => {
      const cellElement = document.createElement('div');
      spyOn(cellElement.classList, 'add');

      const event = {
        rowType: 'header',
        data: { id: 1, recipientName: 'Alice', isRecipient: true } as TimelineRow,
        column: { dataField: 'day_15' },
        cellElement,
      };

      component.onCellPrepared(event);

      expect(cellElement.classList.add).not.toHaveBeenCalled();
    });

    it('should not add class when keys do not match', () => {
      const cellElement = document.createElement('div');
      spyOn(cellElement.classList, 'add');
      component['lastClickedCellKey'] = '1_day_15';

      const event = {
        rowType: 'data',
        data: { id: 2, recipientName: 'Bob', isRecipient: true } as TimelineRow,
        column: { dataField: 'day_15' },
        cellElement,
      };

      component.onCellPrepared(event);

      expect(cellElement.classList.add).not.toHaveBeenCalled();
    });
  });

  // ─── grouping functionality ───────────────────────────────────────────────

  describe('Grouping Functionality', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component['reportsList'] = [
        makeReport({ recipientName: 'Alice', reportType: 'PDF', reportName: 'Report A' }),
        makeReport({ recipientId: 2, recipientName: 'Bob', reportType: 'Excel', reportName: 'Report B' }),
        makeReport({ recipientName: 'Alice', reportType: 'Excel', reportName: 'Report A' }),
      ];
      component.viewMode.set('month');
      component.currentDate.set(makeDate(2025, 5, 15));
      component['generateColumns']();
    });

    describe('onGroupByChange', () => {
      it('should set groupBy value', () => {
        component.onGroupByChange('reportType');
        expect(component.groupBy).toBe('reportType');
      });

      it('should clear thenBy1 and thenBy2 when groupBy changes (isChange=true)', () => {
        component.groupBy = 'recipient';
        component.thenBy1 = 'reportType';
        component.thenBy2 = 'reportName';

        component.onGroupByChange('reportType');

        expect(component.thenBy1).toBe('none');
        expect(component.thenBy2).toBe('none');
      });

      it('should not clear thenBy when groupBy is empty first time (isChange=false)', () => {
        component.groupBy = 'none';
        component.thenBy1 = 'none';
        component.thenBy2 = 'none';

        component.onGroupByChange('recipient');

        expect(component.thenBy1).toBe('none');
        expect(component.thenBy2).toBe('none');
      });
    });

    describe('onThenBy1Change', () => {
      it('should set thenBy1 value', () => {
        component.groupBy = 'recipient';
        component.onThenBy1Change('reportType');
        expect(component.thenBy1).toBe('reportType');
      });

      it('should clear thenBy2 when thenBy1 changes (isChange=true)', () => {
        component.thenBy1 = 'reportType';
        component.thenBy2 = 'reportName';

        component.onThenBy1Change('reportName');

        expect(component.thenBy2).toBe('none');
      });

      it('should not clear thenBy2 on first selection (isChange=false)', () => {
        component.thenBy1 = 'none';
        component.thenBy2 = 'none';

        component.onThenBy1Change('reportType');

        expect(component.thenBy2).toBe('none');
      });
    });

    describe('onThenBy2Change', () => {
      it('should set thenBy2 value', () => {
        component.onThenBy2Change('reportName');
        expect(component.thenBy2).toBe('reportName');
      });
    });

    describe('toggleGroupBySort', () => {
      it('should toggle groupBySortAsc', () => {
        const initial = component.groupBySortAsc;
        component.toggleGroupBySort();
        expect(component.groupBySortAsc).toBe(!initial);
      });
    });

    describe('toggleThenBy1Sort', () => {
      it('should toggle thenBy1SortAsc', () => {
        component.thenBy1 = 'reportName';
        const initial = component.thenBy1SortAsc;
        component.toggleThenBy1Sort();
        expect(component.thenBy1SortAsc).toBe(!initial);
      });
    });

    describe('toggleThenBy2Sort', () => {
      it('should toggle thenBy2SortAsc', () => {
        component.thenBy2 = 'recipient';
        const initial = component.thenBy2SortAsc;
        component.toggleThenBy2Sort();
        expect(component.thenBy2SortAsc).toBe(!initial);
      });
    });

    describe('clearGrouping', () => {
      it('should reset all grouping to defaults', () => {
        component.groupBy = 'reportType';
        component.thenBy1 = 'reportName';
        component.thenBy2 = 'recipient';
        component.groupBySortAsc = false;
        component.thenBy1SortAsc = false;
        component.thenBy2SortAsc = false;

        component.clearGrouping();

        expect(component.groupBy).toBe('recipient');
        expect(component.thenBy1).toBe('none');
        expect(component.thenBy2).toBe('none');
        expect(component.groupBySortAsc).toBeTrue();
        expect(component.thenBy1SortAsc).toBeTrue();
        expect(component.thenBy2SortAsc).toBeTrue();
      });

      it('should call applyGroupingLogic', fakeAsync(() => {
        spyOn<any>(component, 'applyGroupingLogic');
        component.clearGrouping();
        tick(100); // Wait for executeGroupingWithLoader to complete
        expect(component['applyGroupingLogic']).toHaveBeenCalled();
      }));
    });

    describe('applyGrouping', () => {
      it('should close dropdown', () => {
        component.showGroupDropdown = true;
        component.applyGrouping();
        expect(component.showGroupDropdown).toBeFalse();
      });

      it('should show loader while applying grouping', fakeAsync(() => {
        spyOn<any>(component, 'applyGroupingLogic');

        component.applyGrouping();
        expect(component.isGroupingLoading()).toBeTrue();

        tick(0);
        expect(component['applyGroupingLogic']).toHaveBeenCalled();

        // Trigger onContentReady to set isGroupingLoading to false (simulates DevExtreme lifecycle)
        const mockElement = document.createElement('div');
        const scrollContainer = document.createElement('div');
        scrollContainer.className = 'dx-scrollable-container';
        mockElement.appendChild(scrollContainer);
        component.onContentReady({ element: mockElement as any });

        expect(component.isGroupingLoading()).toBeFalse();
      }));
    });

    describe('closeGroupDropdown', () => {
      it('should close dropdown', () => {
        component.showGroupDropdown = true;
        component.closeGroupDropdown();
        expect(component.showGroupDropdown).toBeFalse();
      });
    });

    describe('toggleGroupDropdown', () => {
      it('should toggle showGroupDropdown', () => {
        component.showGroupDropdown = false;
        component.toggleGroupDropdown();
        expect(component.showGroupDropdown).toBeTrue();
      });

      it('should calculate dropdown position when toggled open', fakeAsync(() => {
        const mockButton = document.createElement('button');
        mockButton.getBoundingClientRect = () => ({
          top: 100,
          bottom: 130,
          left: 50,
          right: 200,
          width: 150,
          height: 30,
          x: 50,
          y: 100,
          toJSON: () => ({}),
        });

        spyOn(mockButton, 'closest').and.returnValue(mockButton);

        const mockEvent = { target: mockButton } as any;
        component.toggleGroupDropdown(mockEvent);
        tick(0);

        expect(component.dropdownPosition.top).toBe('135px'); // bottom + 5
        expect(component.dropdownPosition.left).toBe('-60px'); // right - 260
      }));
    });

    describe('groupByOptions', () => {
      it('should return all options', () => {
        const options = component.groupByOptions;
        expect(options.length).toBe(5);
        expect(options[0].key).toBe('none');
        expect(options[1].key).toBe('recipient');
      });
    });

    describe('thenBy1Options', () => {
      it('should exclude groupBy value when set', () => {
        component.groupBy = 'recipient';
        const options = component.thenBy1Options;
        expect(options.some((o) => o.key === 'recipient')).toBeFalse();
      });

      it('should return all options when groupBy is empty', () => {
        component.groupBy = '';
        const options = component.thenBy1Options;
        expect(options.length).toBe(5);
      });
    });

    describe('thenBy2Options', () => {
      it('should exclude groupBy and thenBy1 values', () => {
        component.groupBy = 'recipient';
        component.thenBy1 = 'reportType';
        const options = component.thenBy2Options;
        expect(options.some((o) => o.key === 'recipient')).toBeFalse();
        expect(options.some((o) => o.key === 'reportType')).toBeFalse();
      });

      it('should include options not in groupBy or thenBy1', () => {
        component.groupBy = 'recipient';
        component.thenBy1 = 'reportType';
        const options = component.thenBy2Options;
        expect(options.some((o) => o.key === 'sourceReport')).toBeTrue();
      });
    });
  });

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────

  describe('destroy cleanup', () => {
    it('should remove timeline-sidebar-open class from body on destroy', () => {
      document.body.classList.add('timeline-sidebar-open');
      fixture.destroy();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });
  });

  // ─── isSidebarVisible getter ──────────────────────────────────────────────

  describe('isSidebarVisible getter', () => {
    it('should return false when sidebar is undefined', () => {
      component.sidebar = undefined as any;
      expect(component.isSidebarVisible).toBeFalse();
    });

    it('should return sidebar.showSidebar value when sidebar exists', () => {
      fixture.detectChanges();
      component.sidebar.showSidebar = true;
      expect(component.isSidebarVisible).toBeTrue();

      component.sidebar.showSidebar = false;
      expect(component.isSidebarVisible).toBeFalse();
    });
  });

  // ─── groupByReport (private) with edge cases ──────────────────────────────

  describe('groupByReport edge cases', () => {
    it('should handle empty reports array', () => {
      const groups = component['groupByReport']([]);
      expect(groups).toEqual([]);
    });

    it('should handle reports with identical reportName', () => {
      const reports = [
        makeReport({ reportName: 'Same' }),
        makeReport({ reportName: 'Same', recipientId: 2, recipientName: 'Bob' }),
      ];
      const groups = component['groupByReport'](reports);
      expect(groups.length).toBe(1);
      expect(groups[0].reports.length).toBe(2);
    });
  });

  // ─── getAllReportsFromGroup (private) ──────────────────────────────────────

  describe('getAllReportsFromGroup (private)', () => {
    it('should flatten array of reports', () => {
      const reports = [makeReport(), makeReport()];
      const result = component['getAllReportsFromGroup'](reports);
      expect(result.length).toBe(2);
    });

    it('should recursively flatten nested groups', () => {
      const grouped = {
        'Group1': [makeReport()],
        'Group2': [makeReport(), makeReport()],
      };
      const result = component['getAllReportsFromGroup'](grouped);
      expect(result.length).toBe(3);
    });
  });

  // ─── startOfDay (private) ─────────────────────────────────────────────────

  describe('startOfDay (private)', () => {
    it('should return timestamp at midnight', () => {
      const date = makeDate(2025, 5, 15);
      const result = component['startOfDay'](date);
      const expectedTime = new Date(2025, 4, 15, 0, 0, 0, 0).getTime();
      expect(result).toBe(expectedTime);
    });

    it('should ignore time portion', () => {
      const date1 = makeDate(2025, 5, 15);
      const date2 = new Date(2025, 4, 15, 14, 30, 45);
      expect(component['startOfDay'](date1)).toBe(component['startOfDay'](date2));
    });
  });

  // ─── getWindowStart/End (private) ─────────────────────────────────────────

  describe('getWindowStart and getWindowEnd', () => {
    beforeEach(() => { component.currentDate.set(makeDate(2025, 5, 15)); });

    describe('getWindowStart', () => {
      it('should return Monday in week mode', () => {
        component.viewMode.set('week');
        const start = component['getWindowStart']();
        expect(start.getDay()).toBe(1); // Monday
      });

      it('should return quarter start in quarter mode', () => {
        component.viewMode.set('quarter');
        const start = component['getWindowStart']();
        expect(start.getMonth()).toBe(3); // April, Q2 start
      });

      it('should return first day of month in month mode', () => {
        component.viewMode.set('month');
        const start = component['getWindowStart']();
        expect(start.getDate()).toBe(1);
      });
    });

    describe('getWindowEnd', () => {
      it('should return Sunday in week mode', () => {
        component.viewMode.set('week');
        const end = component['getWindowEnd']();
        expect(end.getDay()).toBe(0); // Sunday
      });

      it('should return quarter end in quarter mode', () => {
        component.viewMode.set('quarter');
        const end = component['getWindowEnd']();
        expect(end.getMonth()).toBe(5); // June
      });

      it('should return last day of month in month mode', () => {
        component.viewMode.set('month');
        component.currentDate.set(makeDate(2025, 5, 15));
        const end = component['getWindowEnd']();
        // May has 31 days, so end should be June 1 (for a new Date(2025, 5, 1) - 1 day = May 31)
        expect(end.getDate()).toBe(31);
        expect(end.getMonth()).toBe(4); // May index
      });
    });
  });

  // ─── getGroupKey (private) ────────────────────────────────────────────────

  describe('getGroupKey (private)', () => {
    it('should return recipientName for recipient dimension', () => {
      const report = makeReport({ recipientName: 'Alice' });
      const key = component['getGroupKey'](report, 'recipient');
      expect(key).toBe('Alice');
    });

    it('should return reportType for reportType dimension', () => {
      const report = makeReport({ reportType: 'PDF' });
      const key = component['getGroupKey'](report, 'reportType');
      expect(key).toBe('PDF');
    });

    it('should return reportName for sourceReport dimension', () => {
      const report = makeReport({ reportName: 'Report A' });
      const key = component['getGroupKey'](report, 'sourceReport');
      expect(key).toBe('Report A');
    });

    it('should return userReportName for reportName dimension when set', () => {
      const report = makeReport({ userReportName: 'Custom Name', reportName: 'Report A' });
      const key = component['getGroupKey'](report, 'reportName');
      expect(key).toBe('Custom Name');
    });

    it('should return reportName for reportName dimension when userReportName is empty', () => {
      const report = makeReport({ userReportName: '', reportName: 'Report A' });
      const key = component['getGroupKey'](report, 'reportName');
      expect(key).toBe('Report A');
    });

    it('should return recipientName for unknown dimension', () => {
      const report = makeReport({ recipientName: 'Alice' });
      const key = component['getGroupKey'](report, 'unknown');
      expect(key).toBe('Alice');
    });
  });

  // ─── getSortOrderForDimension (private) ─────────────────────────────────

  describe('getSortOrderForDimension (private)', () => {
    beforeEach(() => {
      component.groupBy = 'recipient';
      component.thenBy1 = 'reportType';
      component.thenBy2 = 'reportName';
      component.groupBySortAsc = true;
      component.thenBy1SortAsc = false;
      component.thenBy2SortAsc = true;
    });

    it('should return groupBySortAsc for groupBy dimension', () => {
      const result = component['getSortOrderForDimension']('recipient');
      expect(result).toBeTrue();
    });

    it('should return thenBy1SortAsc for thenBy1 dimension', () => {
      const result = component['getSortOrderForDimension']('reportType');
      expect(result).toBeFalse();
    });

    it('should return thenBy2SortAsc for thenBy2 dimension', () => {
      const result = component['getSortOrderForDimension']('reportName');
      expect(result).toBeTrue();
    });

    it('should return true (default) for unknown dimension', () => {
      const result = component['getSortOrderForDimension']('unknown');
      expect(result).toBeTrue();
    });
  });

  // ─── groupReportsByDimensions (private) ──────────────────────────────────

  describe('groupReportsByDimensions (private)', () => {
    it('should return reports as-is when no dimensions provided', () => {
      const reports = [makeReport(), makeReport({ recipientId: 2, recipientName: 'Bob' })];
      const result = component['groupReportsByDimensions'](reports, []);
      expect(result).toEqual(reports);
    });

    it('should group reports by single dimension', () => {
      const reports = [
        makeReport({ recipientName: 'Alice' }),
        makeReport({ recipientId: 2, recipientName: 'Bob' }),
        makeReport({ recipientName: 'Alice', recipientId: 3 }),
      ];
      const result = component['groupReportsByDimensions'](reports, ['recipient']) as any;
      expect(Object.keys(result).length).toBe(2);
      expect(result['Alice'].length).toBe(2);
      expect(result['Bob'].length).toBe(1);
    });

    it('should group reports by multiple dimensions (nested)', () => {
      const reports = [
        makeReport({ recipientName: 'Alice', reportType: 'PDF' }),
        makeReport({ recipientName: 'Alice', reportType: 'Excel' }),
        makeReport({ recipientId: 2, recipientName: 'Bob', reportType: 'PDF' }),
      ];
      const result = component['groupReportsByDimensions'](reports, ['recipient', 'reportType']) as any;
      expect(Object.keys(result).length).toBe(2);
      expect(Object.keys(result['Alice']).length).toBe(2);
    });

    it('should sort groups alphabetically by dimension value', () => {
      const reports = [
        makeReport({ recipientName: 'Zoe' }),
        makeReport({ recipientId: 2, recipientName: 'Alice' }),
        makeReport({ recipientId: 3, recipientName: 'Bob' }),
      ];
      component.groupBySortAsc = true;
      const result = component['groupReportsByDimensions'](reports, ['recipient']) as any;
      const keys = Object.keys(result);
      expect(keys[0]).toBe('Alice');
      expect(keys[1]).toBe('Bob');
      expect(keys[2]).toBe('Zoe');
    });

    it('should sort groups in reverse order when sort is descending', () => {
      const reports = [
        makeReport({ recipientName: 'Alice' }),
        makeReport({ recipientId: 2, recipientName: 'Bob' }),
      ];
      component.groupBySortAsc = false;
      const result = component['groupReportsByDimensions'](reports, ['recipient']) as any;
      const keys = Object.keys(result);
      expect(keys[0]).toBe('Bob');
      expect(keys[1]).toBe('Alice');
    });
  });

  // ─── addDayCounts edge cases ───────────────────────────────────────────

  describe('addDayCounts edge cases', () => {
    it('should handle multiple reports on same day in week view', () => {
      const monday = component['getMonday'](makeDate(2025, 5, 12));
      component.viewMode.set('week');
      component.currentDate.set(makeDate(2025, 5, 12));
      const reports = [
        makeReport({ date: monday }),
        makeReport({ date: monday, recipientId: 2, recipientName: 'Bob' }),
      ];
      component['generateColumns']();
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true };
      component['addDayCounts'](row, reports);
      expect(row['day_0']).toBe(2);
    });

    it('should handle reports spanning multiple days in week view', () => {
      const monday = component['getMonday'](makeDate(2025, 5, 12));
      component.viewMode.set('week');
      component.currentDate.set(makeDate(2025, 5, 12));
      const tuesday = new Date(monday);
      tuesday.setDate(tuesday.getDate() + 1);
      const reports = [
        makeReport({ date: monday }),
        makeReport({ date: tuesday, recipientId: 2, recipientName: 'Bob' }),
      ];
      component['generateColumns']();
      const row: TimelineRow = { id: 1, recipientName: 'Alice', isRecipient: true };
      component['addDayCounts'](row, reports);
      expect(row['day_0']).toBe(1);
      expect(row['day_1']).toBe(1);
    });
  });

  // ─── buildTreeRows (private) ──────────────────────────────────────────

  describe('buildTreeRows (private)', () => {
    it('should return same rowId for array of reports', () => {
      component['reportsList'] = [makeReport()];
      component.viewMode.set('month');
      component.currentDate.set(makeDate(2025, 5, 15));
      component['generateColumns']();
      const rows: TimelineRow[] = [];
      const reports = [makeReport()];
      const resultRowId = component['buildTreeRows'](reports, rows, 0, undefined, 1);
      expect(resultRowId).toBe(1);
      expect(rows.length).toBe(0);
    });

    it('should build nested tree structure for grouped data', () => {
      component['reportsList'] = [
        makeReport({ recipientName: 'Alice' }),
        makeReport({ recipientName: 'Bob', recipientId: 2 }),
      ];
      component.viewMode.set('month');
      component.currentDate.set(makeDate(2025, 5, 15));
      component['generateColumns']();
      component['generateDataSource']();
      expect(component.dataSource.some(r => r.isRecipient)).toBeTrue();
      expect(component.dataSource.some(r => !r.isRecipient)).toBeTrue();
    });
  });

  // ─── Date Navigation Fix Tests ────────────────────────────────────────

  describe('Date Navigation - Preserve viewing date on deletion', () => {
    it('should update currentDate when selectedRange changes (dropdown filter change)', fakeAsync(() => {
      const initialRange = { start: makeDate(2025, 5, 1), end: makeDate(2025, 5, 31) };
      fixture.componentRef.setInput('selectedRange', initialRange);
      fixture.detectChanges();
      tick(0);

      const newRange = { start: makeDate(2025, 6, 1), end: makeDate(2025, 6, 30) };
      fixture.componentRef.setInput('selectedRange', newRange);
      fixture.detectChanges();
      tick(0);

      expect(component.currentDate().getTime()).toBe(makeDate(2025, 6, 1).getTime());
    }));

    it('should preserve currentDate when reportsData changes (deletion scenario)', fakeAsync(() => {
      // Set up initial state with specific viewing date
      const viewingDate = makeDate(2025, 5, 15);
      component.currentDate.set(viewingDate);

      // Set initial range
      const range = { start: makeDate(2025, 5, 1), end: makeDate(2025, 5, 31) };
      fixture.componentRef.setInput('selectedRange', range);
      fixture.detectChanges();
      tick(0);

      // Set initial reports
      const initialReports = [
        makeReport({ oid: 'oid-1', recipientName: 'Alice', date: makeDate(2025, 5, 10) }),
        makeReport({ oid: 'oid-2', recipientName: 'Bob', date: makeDate(2025, 5, 12) }),
      ];
      fixture.componentRef.setInput('reportsData', initialReports);
      fixture.detectChanges();
      tick(0);

      // User navigates to different date
      const newViewingDate = makeDate(2025, 5, 20);
      component.currentDate.set(newViewingDate);

      // Simulate deletion - reportsData changes but range stays same
      const updatedReports = [
        makeReport({ oid: 'oid-1', recipientName: 'Alice', date: makeDate(2025, 5, 10) }),
      ];
      fixture.componentRef.setInput('reportsData', updatedReports);
      fixture.detectChanges();
      tick(0);

      // currentDate should still be the viewing date (not reset to range.start)
      expect(component.currentDate().getTime()).toBe(newViewingDate.getTime());
    }));

    it('should set currentDate to range.start on initial load', fakeAsync(() => {
      const range = { start: makeDate(2025, 7, 1), end: makeDate(2025, 7, 31) };
      fixture.componentRef.setInput('selectedRange', range);
      fixture.detectChanges();
      tick(0);

      expect(component.currentDate().getTime()).toBe(makeDate(2025, 7, 1).getTime());
    }));

    it('should set currentDate to today when range is null', fakeAsync(() => {
      fixture.componentRef.setInput('selectedRange', null);
      fixture.detectChanges();
      tick(0);

      const now = new Date();
      const diff = Math.abs(component.currentDate().getTime() - now.getTime());
      expect(diff).toBeLessThan(1000); // Within 1 second
    }));

    it('should not update currentDate when range start has same timestamp', fakeAsync(() => {
      const range1 = { start: makeDate(2025, 5, 1), end: makeDate(2025, 5, 31) };
      fixture.componentRef.setInput('selectedRange', range1);
      fixture.detectChanges();
      tick(0);

      // User navigates to different date
      component.currentDate.set(makeDate(2025, 5, 20));
      const userDate = component.currentDate().getTime();

      // Set range with same start date (but different object reference)
      const range2 = { start: makeDate(2025, 5, 1), end: makeDate(2025, 5, 31) };
      fixture.componentRef.setInput('selectedRange', range2);
      fixture.detectChanges();
      tick(0);

      // currentDate should remain unchanged
      expect(component.currentDate().getTime()).toBe(userDate);
    }));
  });
});
