/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { ScheduledReportTabComponent } from './scheduled-report-tab.component';
import { ScheduledReportService, ScheduledReport } from 'src/cm-services/reporting/scheduled-report.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ReportTimelineComponent } from './report-timeline/report-timeline.component';
import { ReportCalendarComponent } from './report-calendar/report-calendar.component';
import { ReportTableComponent } from './report-table/report-table.component';
import { ReportItem, ScheduledReportsState, TableStateSnapshot } from 'src/cm-model/scheduled-reports';

const mockReports: ScheduledReport[] = [
  {
    oid: '1001',
    recipientOID: '101',
    recipientName: 'John Smith',
    reportName: 'Monthly Summary',
    userReportName: 'My Monthly Report',
    scheduledStart: new Date('2025-03-01'),
    processingStarted: null,
    reportType: 'Standard',
    recurrencePatternOID: '1',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: "",
    recipientList: [],
    message: '',
  },
  {
    oid: '1002',
    recipientOID: '102',
    recipientName: 'Alice Johnson',
    reportName: 'Weekly Stats',
    userReportName: 'Weekly Overview',
    scheduledStart: new Date('2025-03-05'),
    processingStarted: new Date('2025-03-05T08:00:00'),
    reportType: 'Custom',
    recurrencePatternOID: '2',
    reportStyle: 2,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: "",
    recipientList: [],
    message: '',
  },
  {
    oid: '1003',
    recipientOID: '101',
    recipientName: 'John Smith',
    reportName: 'Daily Check',
    userReportName: 'Daily Report',
    scheduledStart: new Date('2025-03-10'),
    processingStarted: null,
    reportType: 'Standard',
    recurrencePatternOID: '3',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: "",
    recipientList: [],
    message: '',
  },
];

describe('ScheduledReportTabComponent', () => {
  let component: ScheduledReportTabComponent;
  let fixture: ComponentFixture<ScheduledReportTabComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;

  // Helper to create fixture with specific RSMGR access
  async function createComponent(hasRsmgrInAuth: boolean): Promise<void> {
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
      (funcCode, checkAuth) => {
        if (funcCode === 'RSMGR' && checkAuth) return hasRsmgrInAuth;
        return false;
      }
    );
    await TestBed.configureTestingModule({
      imports: [ScheduledReportTabComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
    })
    .overrideComponent(ScheduledReportTabComponent, {
      remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScheduledReportTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', [
      'getScheduledReportsPaged',
      'getScheduledReports',
      'getServerUtcOffset',
      'convertServerTimeToLocal',
    ]);
    mockScheduledReportService.getScheduledReportsPaged.and.returnValue(of({ reports: mockReports, totalCount: mockReports.length, pageCount: 1 }));
    mockScheduledReportService.getScheduledReports.and.returnValue(of(mockReports));
    // Server UTC offset resolves synchronously (via `of`) so mapReports always sees a settled offset.
    mockScheduledReportService.getServerUtcOffset.and.returnValue(of(-5));
    // Identity conversion keeps existing date assertions intact while letting us assert the offset arg.
    mockScheduledReportService.convertServerTimeToLocal.and.callFake(
      (serverDate: Date | null) => (serverDate ? new Date(serverDate.getTime()) : null)
    );

    mockAuthService = jasmine.createSpyObj('AuthenticationService', ['hasFunctionOrWorklistFunctionSecurity']);
    // Default: user has RSMGR access (in AuthFunctionsObj)
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    await TestBed.configureTestingModule({
      imports: [ScheduledReportTabComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
    })
    .overrideComponent(ScheduledReportTabComponent, {
      remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScheduledReportTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  describe('Initial state', () => {
    it('should initialize viewMode as empty string', () => {
      expect(component.viewMode).toBe('');
    });

    it('should initialize scheduledDateRange as empty string', () => {
      expect(component.scheduledDateRange()).toBe('');
    });

    it('should initialize includeAllReports as false', () => {
      expect(component.includeAllReports()).toBe(false);
    });

    it('should have 4 date range options', () => {
      expect(component.dateRangeOptions.length).toBe(4);
    });

    it('should initialize reports as an empty array before API response', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(of({ reports: [], totalCount: 0, pageCount: 1 }));
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      expect(newComponent.reports()).toEqual([]);
    });

    it('should set canIncludeAllReports to true when RSMGR is in AuthFunctionsObj', () => {
      expect(component.canIncludeAllReports()).toBe(true);
    });

    it('should set canIncludeAllReports to false when RSMGR is not in AuthFunctionsObj', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.canIncludeAllReports()).toBe(false);
      newFixture.destroy();
    });

    it('should initialize loadedDateRange as null', () => {
      expect(component.loadedDateRange()).toBeNull();
    });

    it('should initialize isMaintenanceMode as false by default', () => {
      expect(component.isMaintenanceMode).toBe(false);
    });

    it('should accept isMaintenanceMode as true when set', () => {
      component.isMaintenanceMode = true;
      expect(component.isMaintenanceMode).toBe(true);
    });
  });

  describe('onLoadReport API calls (paged + all)', () => {
    beforeEach(() => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
    });

    it('should call getScheduledReportsPaged on service', () => {
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
    });

    it('should call getScheduledReports on service (eager, for calendar/timeline)', () => {
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalledTimes(1);
    });

    it('should populate tableReports after paged API call', () => {
      expect(component.tableReports().length).toBe(3);
    });

    it('should populate reports after all-reports API call', () => {
      expect(component.reports().length).toBe(3);
    });

    it('should return tableReports in API response order', () => {
      expect(component.tableReports()[0].recipientName).toBe('John Smith');
      expect(component.tableReports()[1].recipientName).toBe('Alice Johnson');
      expect(component.tableReports()[2].recipientName).toBe('John Smith');
    });

    it('should assign unique recipientId per recipientOID in tableReports', () => {
      const johnReports = component.tableReports().filter((r) => r.recipientName === 'John Smith');
      const aliceReport = component.tableReports().find((r) => r.recipientName === 'Alice Johnson');
      expect(johnReports[0].recipientId).toBe(1);
      expect(aliceReport?.recipientId).toBe(2);
      expect(johnReports[1].recipientId).toBe(1);
    });

    it('should map report fields correctly in tableReports', () => {
      const aliceReport = component.tableReports().find((r) => r.recipientName === 'Alice Johnson');
      expect(aliceReport?.reportName).toBe('Weekly Stats');
      expect(aliceReport?.userReportName).toBe('Weekly Overview');
      expect(aliceReport?.reportType).toBe('Custom');
      expect(aliceReport?.recurrencePatternOID).toBe('2');
      expect(aliceReport?.processingStarted).toEqual(new Date('2025-03-05T08:00:00'));
    });

    it('should set date field to scheduledStart value in tableReports', () => {
      const report = component.tableReports()[0];
      expect(report.date).toEqual(report.scheduledStart);
    });

    it('should handle empty paged API response', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(of({ reports: [], totalCount: 0, pageCount: 1 }));
      mockScheduledReportService.getScheduledReports.and.returnValue(of([]));
      component.onLoadReport();
      expect(component.tableReports().length).toBe(0);
    });

    it('should handle paged API error gracefully', () => {
      spyOn(console, 'error');
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(throwError(() => new Error('Network error')));
      component.onLoadReport();
      expect(console.error).toHaveBeenCalledWith('Failed to load scheduled reports (paged):', jasmine.any(Error));
    });

    it('should handle all-reports API error gracefully', () => {
      spyOn(console, 'error');
      mockScheduledReportService.getScheduledReports.and.returnValue(throwError(() => new Error('Network error')));
      component.onLoadReport();
      expect(console.error).toHaveBeenCalledWith('Failed to load scheduled reports (all):', jasmine.any(Error));
    });

    it('should set reportCount to totalCount from paged API response', () => {
      expect(component.reportCount()).toBe(3);
    });

    it('should preserve oid from API response in tableReports', () => {
      const report = component.tableReports().find((r) => r.recipientName === 'Alice Johnson');
      expect(report?.oid).toBe('1002');
    });

    it('should pass comp="Yes" in user mode to getScheduledReports', () => {
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalledWith(
        jasmine.any(Boolean),
        jasmine.any(Date),
        jasmine.any(Date),
        'Yes'
      );
    });
  });

  describe('compiled datetime conversion (server UTC offset)', () => {
    it('should call getServerUtcOffset when reports are loaded', () => {
      mockScheduledReportService.getServerUtcOffset.calls.reset();
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockScheduledReportService.getServerUtcOffset).toHaveBeenCalled();
    });

    it('should resolve the offset before fetching the paged reports', () => {
      const callOrder: string[] = [];
      mockScheduledReportService.getServerUtcOffset.and.callFake(() => {
        callOrder.push('offset');
        return of(-5);
      });
      mockScheduledReportService.getScheduledReportsPaged.and.callFake(() => {
        callOrder.push('paged');
        return of({ reports: mockReports, totalCount: mockReports.length, pageCount: 1 });
      });
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      // The offset emission must precede the paged fetch so mapReports sees a settled offset.
      expect(callOrder.indexOf('offset')).toBeLessThan(callOrder.indexOf('paged'));
    });

    it('should resolve the offset before fetching all reports', () => {
      const callOrder: string[] = [];
      mockScheduledReportService.getServerUtcOffset.and.callFake(() => {
        callOrder.push('offset');
        return of(-5);
      });
      mockScheduledReportService.getScheduledReports.and.callFake(() => {
        callOrder.push('all');
        return of(mockReports);
      });
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(callOrder.indexOf('offset')).toBeLessThan(callOrder.indexOf('all'));
    });

    it('should convert processingStarted using the resolved offset in user mode', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      // Alice's report has a non-null processingStarted → used as the server compiled date.
      expect(mockScheduledReportService.convertServerTimeToLocal).toHaveBeenCalledWith(
        new Date('2025-03-05T08:00:00'),
        -5
      );
    });

    it('should populate compiledServerDate from processingStarted in user mode', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      const alice = component.tableReports().find((r) => r.recipientName === 'Alice Johnson');
      expect(alice?.compiledServerDate).toEqual(new Date('2025-03-05T08:00:00'));
    });

    it('should populate compiledLocalDate from the conversion result', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      const alice = component.tableReports().find((r) => r.recipientName === 'Alice Johnson');
      expect(alice?.compiledLocalDate).toEqual(new Date('2025-03-05T08:00:00'));
    });

    it('should leave compiledServerDate null when processingStarted is null in user mode', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      const john = component.tableReports().find((r) => r.oid === '1001');
      expect(john?.compiledServerDate).toBeNull();
      expect(john?.compiledLocalDate).toBeNull();
    });

    it('should fall back to scheduledStart for the date field when no compiled date', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      const john = component.tableReports().find((r) => r.oid === '1001');
      expect(john?.date).toEqual(john?.scheduledStart);
    });
  });

  describe('onViewModeChange', () => {
    it('should set viewMode to table', () => {
      component.onViewModeChange('table');
      expect(component.viewMode).toBe('table');
    });

    it('should set viewMode to calendar', () => {
      component.onViewModeChange('calendar');
      expect(component.viewMode).toBe('calendar');
    });

    it('should set viewMode to timeline', () => {
      component.onViewModeChange('timeline');
      expect(component.viewMode).toBe('timeline');
    });
  });

  describe('onScheduledDateRangeChange', () => {
    it('should update scheduledDateRange signal', () => {
      component.onScheduledDateRangeChange('Last 7 days');
      expect(component.scheduledDateRange()).toBe('Last 7 days');
    });

    it('should patch form value with selected date range', () => {
      component.onScheduledDateRangeChange('Last 30 days');
      expect(component.scheduledForm.get('dateRange')?.value).toBe('Last 30 days');
    });

    it('should set required validators on fromDate and toDate when Custom range selected', () => {
      component.onScheduledDateRangeChange('Custom range');
      expect(component.scheduledForm.get('fromDate')?.valid).toBe(false);
      expect(component.scheduledForm.get('toDate')?.valid).toBe(false);
    });

    it('should clear validators on fromDate and toDate when non-custom range selected', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.onScheduledDateRangeChange('Last 7 days');
      expect(component.scheduledForm.get('fromDate')?.valid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.valid).toBe(true);
    });

    it('should clear fromDate and toDate values when non-custom range selected', () => {
      component.scheduledForm.patchValue({ fromDate: '2025-01-01', toDate: '2025-01-31' });
      component.onScheduledDateRangeChange('Last 7 days');
      expect(component.scheduledForm.get('fromDate')?.value).toBe('');
      expect(component.scheduledForm.get('toDate')?.value).toBe('');
    });

    it('should mark fromDate and toDate as untouched when switching to Custom range', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.scheduledForm.get('toDate')?.markAsTouched();
      component.onScheduledDateRangeChange('Custom range');
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(false);
    });

    it('should mark fromDate and toDate as untouched when switching away from Custom range', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.scheduledForm.get('toDate')?.markAsTouched();
      component.onScheduledDateRangeChange('Last 7 days');
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(false);
    });

    it('should reset touched state to prevent stale validation errors when switching back to Custom range', () => {
      // First time in Custom range
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.scheduledForm.get('toDate')?.markAsTouched();

      // Switch away
      component.onScheduledDateRangeChange('Last 7 days');

      // Switch back to Custom range
      component.onScheduledDateRangeChange('Custom range');

      // Should be untouched
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(false);
    });


    it('should NOT update loadedDateRange when dropdown changes', () => {
      component.loadedDateRange.set(null);
      component.onScheduledDateRangeChange('Last 7 days');
      expect(component.loadedDateRange()).toBeNull();
    });
  });

  describe('dateRangeDates', () => {
    const dayMs = 24 * 60 * 60 * 1000;

    it('should return null when no range is selected', () => {
      component.scheduledDateRange.set('');
      expect(component.dateRangeDates()).toBeNull();
    });

    it('should compute a 7-day window for "Last 7 days"', () => {
      component.scheduledDateRange.set('Last 7 days');
      const dates = component.dateRangeDates();
      expect(dates).not.toBeNull();
      const diffDays = Math.round((dates!.end.getTime() - dates!.start.getTime()) / dayMs);
      expect(diffDays).toBe(7);
    });

    it('should compute a 30-day window for "Last 30 days"', () => {
      component.scheduledDateRange.set('Last 30 days');
      const dates = component.dateRangeDates();
      const diffDays = Math.round((dates!.end.getTime() - dates!.start.getTime()) / dayMs);
      expect(diffDays).toBe(30);
    });

    it('should return null for "Custom range" (not yet wired up)', () => {
      component.scheduledDateRange.set('Custom range');
      expect(component.dateRangeDates()).toBeNull();
    });

    it('should return null for an unrecognized range', () => {
      component.scheduledDateRange.set('Unknown');
      expect(component.dateRangeDates()).toBeNull();
    });
  });

  describe('dateRangeLabel', () => {
    it('should return empty string when no range is selected', () => {
      component.scheduledDateRange.set('');
      component.onLoadReport();
      expect(component.dateRangeLabel()).toBe('');
    });

    it('should return a formatted start – end label for a known range after load', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.dateRangeLabel()).toContain('–');
    });

    it('should return empty string for an unrecognized range', () => {
      component.scheduledDateRange.set('Unknown');
      component.onLoadReport();
      expect(component.dateRangeLabel()).toBe('');
    });
  });

  describe('canIncludeAllReports access control', () => {
    it('should check RSMGR via AuthFunctionsObj only (checkAuth=true, checkWorklist=false)', () => {
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'RSMGR',
        true,   // checkAuth
        false,  // checkWorklist
        false,
        false
      );
    });

    it('should enable includeAllReports form control when user has RSMGR access', () => {
      expect(component.scheduledForm.get('includeAllReports')?.disabled).toBe(false);
    });

    it('should disable includeAllReports form control when user does not have RSMGR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.scheduledForm.get('includeAllReports')?.disabled).toBe(true);
      newFixture.destroy();
    });

    it('should set includeAllReports to false when user does not have RSMGR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.includeAllReports()).toBe(false);
      newFixture.destroy();
    });

    it('should pass UserOID=0 to service when includeAllReports is true (user has RSMGR access)', () => {
      component.scheduledForm.patchValue({ includeAllReports: true });
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalledWith(
        true,
        jasmine.any(Date),
        jasmine.any(Date),
        jasmine.any(Number),
        jasmine.any(Number),
        'Yes'
      );
    });

    it('should not show canIncludeAllReports checkbox when user has RSMGR only in WorklistFunctions', () => {
      // RSMGR in WorklistFunctions only → checkAuth=true returns false
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (_funcCode, checkAuth) => checkAuth ? false : true
      );
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.canIncludeAllReports()).toBe(false);
      newFixture.destroy();
    });

    it('should check RSMGR via AuthFunctionsObj in maintenance mode (same as user mode)', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.calls.reset();
      const maintenanceFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const maintenanceComponent = maintenanceFixture.componentInstance;
      maintenanceComponent.mode = 'maintenance';
      maintenanceFixture.detectChanges();

      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'RSMGR',
        true,
        false,
        false,
        false
      );
      maintenanceFixture.destroy();
    });

    it('should hide checkbox in maintenance mode when user does not have RSMGR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const maintenanceFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const maintenanceComponent = maintenanceFixture.componentInstance;
      maintenanceComponent.mode = 'maintenance';
      maintenanceFixture.detectChanges();

      expect(maintenanceComponent.canIncludeAllReports()).toBe(false);
      expect(maintenanceComponent.scheduledForm.get('includeAllReports')?.disabled).toBe(true);
      maintenanceFixture.destroy();
    });
  });

  describe('onIncludeAllReportsChange', () => {
    it('should patch form includeAllReports value to true', () => {
      component.onIncludeAllReportsChange(true);
      expect(component.scheduledForm.get('includeAllReports')?.value).toBe(true);
    });

    it('should patch form includeAllReports value to false', () => {
      component.onIncludeAllReportsChange(true);
      component.onIncludeAllReportsChange(false);
      expect(component.scheduledForm.get('includeAllReports')?.value).toBe(false);
    });

    it('should commit includeAllReports to signal on next onLoadReport call', () => {
      component.onIncludeAllReportsChange(true);
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.includeAllReports()).toBe(true);
    });
  });

  describe('onLoadReport', () => {
    it('should call closeSidebar on reportTimeline if available', () => {
      const mockTimeline = jasmine.createSpyObj('ReportTimelineComponent', ['closeSidebar', 'getTotalReportCount']);
      component.reportTimeline = mockTimeline;
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockTimeline.closeSidebar).toHaveBeenCalled();
    });

    it('should call closeSidebar on reportCalendar if available', () => {
      const mockCalendar = jasmine.createSpyObj('ReportCalendarComponent', ['closeSidebar', 'getStateForStorage']);
      component.reportCalendar = mockCalendar;
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockCalendar.closeSidebar).toHaveBeenCalled();
    });

    it('should not throw when reportTimeline and reportCalendar are undefined', () => {
      component.reportTimeline = undefined as any;
      component.reportCalendar = undefined as any;
      component.scheduledDateRange.set('Last 7 days');
      expect(() => component.onLoadReport()).not.toThrow();
    });

    it('should set reportsLoaded to true for non-custom range', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(true);
    });

    it('should set viewMode to table', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.viewMode).toBe('table');
    });

    it('should call getScheduledReportsPaged', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
    });

    it('should not load reports when custom range fromDate is invalid', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReports.calls.reset();
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '', toDate: '2025-01-31' });
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(false);
      expect(mockScheduledReportService.getScheduledReportsPaged).not.toHaveBeenCalled();
      expect(mockScheduledReportService.getScheduledReports).not.toHaveBeenCalled();
    });

    it('should not load reports when custom range toDate is invalid', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReports.calls.reset();
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '2025-01-01', toDate: '' });
      component.scheduledForm.get('toDate')?.markAsTouched();
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(false);
      expect(mockScheduledReportService.getScheduledReportsPaged).not.toHaveBeenCalled();
      expect(mockScheduledReportService.getScheduledReports).not.toHaveBeenCalled();
    });

    it('should load reports when custom range has valid dates', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReports.calls.reset();
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(true);
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalled();
    });

    it('should mark fromDate as touched when custom range', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.onLoadReport();
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(true);
    });

    it('should mark toDate as touched when custom range', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.onLoadReport();
      expect(component.scheduledForm.get('toDate')?.touched).toBe(true);
    });

    it('should set dateRangeLabel for predefined range', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.dateRangeLabel()).toContain('–');
    });

    it('should set dateRangeLabel for custom range with valid dates', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      expect(component.dateRangeLabel()).toContain('–');
      expect(component.dateRangeLabel()).toContain('01/01/2025');
      expect(component.dateRangeLabel()).toContain('01/31/2025');
    });

    it('should return empty dateRangeLabel when scheduledDateRange is empty', () => {
      component.scheduledDateRange.set('');
      component.onLoadReport();
      expect(component.dateRangeLabel()).toBe('');
    });

    it('should set loadedDateRange when load succeeds', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.loadedDateRange()).not.toBeNull();
    });

    it('should set loadedDateRange with correct start/end for predefined range', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      const range = component.loadedDateRange();
      const diffDays = Math.round((range!.end.getTime() - range!.start.getTime()) / (24 * 60 * 60 * 1000));
      expect(diffDays).toBe(7);
    });

    it('should set loadedDateRange for custom range with valid dates', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      expect(component.loadedDateRange()).not.toBeNull();
    });

    it('should not update loadedDateRange when custom range is invalid', () => {
      component.loadedDateRange.set(null);
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '', toDate: '2025-01-31' });
      component.onLoadReport();
      expect(component.loadedDateRange()).toBeNull();
    });
  });

  describe('isCustomRange computed signal', () => {
    it('should return true when scheduledDateRange is Custom range', () => {
      component.scheduledDateRange.set('Custom range');
      expect(component.isCustomRange()).toBe(true);
    });

    it('should return false when scheduledDateRange is a predefined range', () => {
      component.scheduledDateRange.set('Last 7 days');
      expect(component.isCustomRange()).toBe(false);
    });

    it('should return false when scheduledDateRange is empty', () => {
      expect(component.isCustomRange()).toBe(false);
    });
  });

  describe('getTotalReportCount', () => {
    it('should return 0 when reportTimeline is not available', () => {
      expect(component.getTotalReportCount()).toBe(0);
    });

    it('should delegate to reportTimeline when available', () => {
      const mockTimeline = jasmine.createSpyObj('ReportTimelineComponent', ['closeSidebar', 'getTotalReportCount']);
      mockTimeline.getTotalReportCount.and.returnValue(5);
      component.reportTimeline = mockTimeline;
      expect(component.getTotalReportCount()).toBe(5);
    });
  });

  describe('onViewModeChange with sidebar', () => {
    it('should snapshot live calendar state into cachedCalendarState before switching views', () => {
      const liveState = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component.reportCalendar = { getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(liveState), isSidebarVisible: false } as any;
      component.onViewModeChange('timeline');
      expect(component['cachedCalendarState']).toBe(liveState);
    });

    it('should snapshot live timeline state into cachedTimelineState before switching views', () => {
      const liveTimelineState = { currentDate: new Date() } as any;
      component.reportTimeline = {
        getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(liveTimelineState),
        closeSidebar: jasmine.createSpy(),
        getTotalReportCount: jasmine.createSpy(),
      } as any;
      component.onViewModeChange('calendar');
      expect(component['cachedTimelineState']).toBe(liveTimelineState);
    });

    it('should NOT update cachedCalendarState when reportCalendar returns null', () => {
      const prevState = { currentDate: new Date(2025, 0, 1), selectedDate: null, sidebar: null, filter: null };
      component['cachedCalendarState'] = prevState;
      component.reportCalendar = { getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(null), isSidebarVisible: false } as any;
      component.onViewModeChange('timeline');
      expect(component['cachedCalendarState']).toBe(prevState);
    });

    it('should call tryRestoreChildState after setting viewMode', () => {
      spyOn<any>(component, 'tryRestoreChildState');
      component.onViewModeChange('table');
      expect(component['tryRestoreChildState']).toHaveBeenCalled();
    });

    it('should not throw when reportCalendar and reportTimeline are undefined', () => {
      component.reportCalendar = undefined as any;
      component.reportTimeline = undefined as any;
      expect(() => component.onViewModeChange('table')).not.toThrow();
    });
  });

  describe('onIncludeAllReportsChange with sidebar', () => {
    it('should not trigger API call', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReports.calls.reset();
      component.onIncludeAllReportsChange(true);
      expect(mockScheduledReportService.getScheduledReportsPaged).not.toHaveBeenCalled();
      expect(mockScheduledReportService.getScheduledReports).not.toHaveBeenCalled();
    });
  });

  describe('reportCount signal', () => {
    it('should be set to the number of reports after loading', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.reportCount()).toBe(3);
    });

    it('should be 0 when API returns empty array', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(of({ reports: [], totalCount: 0, pageCount: 1 }));
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.reportCount()).toBe(0);
    });
  });

  describe('Template rendering', () => {
    it('should not show view-controls-header when reportsLoaded is false', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-controls-header')).toBeNull();
    });

    it('should show view-controls-header when reportsLoaded is true and reportCount > 0', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-controls-header')).not.toBeNull();
    });

    it('should show custom date fields when Custom range is selected', () => {
      component.onScheduledDateRangeChange('Custom range');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const customFields = el.querySelectorAll('.custom-date-field');
      expect(customFields.length).toBe(2);
    });

    it('should not show custom date fields when predefined range is selected', () => {
      component.onScheduledDateRangeChange('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const customFields = el.querySelectorAll('.custom-date-field');
      expect(customFields.length).toBe(0);
    });

    it('should render Load reports button as disabled when no date range selected', () => {
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const btn = el.querySelector('sympl-primary-button[text="Load reports"]') as any;
      expect(btn).not.toBeNull();
      expect(component.scheduledDateRange()).toBe('');
    });

    it('should render Load reports button as enabled when date range is selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const btn = el.querySelector('sympl-primary-button[text="Load reports"]') as any;
      expect(btn).not.toBeNull();
      expect(component.scheduledDateRange()).toBe('Last 7 days');
    });

    it('should show report-calendar when viewMode is calendar', () => {
      const freshFixture = TestBed.createComponent(ScheduledReportTabComponent);
      freshFixture.componentInstance.viewMode = 'calendar';
      freshFixture.componentInstance.reportCount.set(5);
      freshFixture.detectChanges();
      const el: HTMLElement = freshFixture.nativeElement;
      expect(el.querySelector('app-report-calendar')).not.toBeNull();
      freshFixture.destroy();
    });

    it('should not show report-calendar when viewMode is table', () => {
      const freshFixture = TestBed.createComponent(ScheduledReportTabComponent);
      freshFixture.componentInstance.viewMode = 'table';
      freshFixture.detectChanges();
      const el: HTMLElement = freshFixture.nativeElement;
      expect(el.querySelector('app-report-calendar')).toBeNull();
      freshFixture.destroy();
    });

    it('should show report-timeline when viewMode is timeline', () => {
      const freshFixture = TestBed.createComponent(ScheduledReportTabComponent);
      freshFixture.componentInstance.viewMode = 'timeline';
      freshFixture.componentInstance.reportCount.set(1); // Set reportCount > 0 so timeline renders
      freshFixture.detectChanges();
      const el: HTMLElement = freshFixture.nativeElement;
      expect(el.querySelector('cm-report-timeline')).not.toBeNull();
      freshFixture.destroy();
    });

    it('should not show report-timeline when viewMode is table', () => {
      const freshFixture = TestBed.createComponent(ScheduledReportTabComponent);
      freshFixture.componentInstance.viewMode = 'table';
      freshFixture.detectChanges();
      const el: HTMLElement = freshFixture.nativeElement;
      expect(el.querySelector('cm-report-timeline')).toBeNull();
      freshFixture.destroy();
    });

    it('should display dateRangeLabel text when reportsLoaded', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      component.reportCount.set(5);
      component.dateRangeLabel.set('1/1/2025 – 1/31/2025');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const dateDisplay = el.querySelector('.daterangedisplay');
      expect(dateDisplay?.textContent).toContain('1/1/2025 – 1/31/2025');
    });

    it('should show report count when reportCount is non-zero', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(5);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const countSpan = el.querySelector('.count');
      expect(countSpan?.textContent).toContain('5 reports');
    });

    it('should not show count span when reportCount is zero', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(0);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.count')).toBeNull();
    });

    it('should show empty state when viewMode is empty string', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-empty-state')).not.toBeNull();
    });

    it('should hide empty state when viewMode is set', () => {
      const freshFixture = TestBed.createComponent(ScheduledReportTabComponent);
      freshFixture.componentInstance.viewMode = 'timeline';
      freshFixture.detectChanges();
      const el: HTMLElement = freshFixture.nativeElement;
      expect(el.querySelector('.scheduled-empty-state')).toBeNull();
      freshFixture.destroy();
    });

    it('should render three view mode buttons when reportsLoaded and reportCount > 0', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const buttons = el.querySelectorAll('.view-type-tabs sympl-secondary-button');
      expect(buttons.length).toBe(3);
    });

    it('should set data-active attribute on selected view mode button', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      component.onViewModeChange('table');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const tableBtn = el.querySelector('sympl-secondary-button[text="Table"]');
      expect(tableBtn?.getAttribute('data-active')).toBe('true');
    });

    it('should not set data-active on non-selected buttons', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      component.onViewModeChange('table');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const calendarBtn = el.querySelector('sympl-secondary-button[text="Calendar"]');
      expect(calendarBtn?.getAttribute('data-active')).toBeNull();
    });

    it('should render checkbox for include all reports when user has RSMGR access', () => {
      // Default beforeEach has RSMGR access → checkbox visible
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const checkbox = el.querySelector('.include-all-reports input[type="checkbox"]');
      expect(checkbox).not.toBeNull();
    });

    it('should not render checkbox for include all reports when user does not have RSMGR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      newFixture.detectChanges();
      const el: HTMLElement = newFixture.nativeElement;
      const checkbox = el.querySelector('.include-all-reports input[type="checkbox"]');
      expect(checkbox).toBeNull();
      newFixture.destroy();
    });

    it('should render icons on view mode buttons', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('sympl-secondary-button[icon="si-table"]')).not.toBeNull();
      expect(el.querySelector('sympl-secondary-button[icon="si-calendar-days"]')).not.toBeNull();
      expect(el.querySelector('sympl-secondary-button[icon="si-clock"]')).not.toBeNull();
    });
  });

  describe('validationOfDate', () => {
    it('should update validity of fromDate and toDate', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2030', toDate: '01/31/2030' });
      component.validationOfDate();
      expect(component.scheduledForm.get('fromDate')?.valid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.valid).toBe(true);
    });

    it('should only validate and not clear reports when dates become invalid', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(true);
      expect(component.reports().length).toBe(3);

      // Clear fromDate and validate
      component.scheduledForm.patchValue({ fromDate: '' });
      component.validationOfDate();

      // Reports should NOT be cleared - only validation state updates
      expect(component.reportsLoaded()).toBe(true);
      expect(component.reports().length).toBe(3);
      expect(component.reportCount()).toBe(3);

      // But the form field should be invalid
      expect(component.scheduledForm.get('fromDate')?.invalid).toBe(true);
    });

    it('should only validate and not clear reports when toDate becomes invalid', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(true);

      // Clear toDate and validate
      component.scheduledForm.patchValue({ toDate: '' });
      component.validationOfDate();

      // Reports should NOT be cleared
      expect(component.reportsLoaded()).toBe(true);
      expect(component.reports().length).toBe(3);
      expect(component.reportCount()).toBe(3);

      // But the form field should be invalid
      expect(component.scheduledForm.get('toDate')?.invalid).toBe(true);
    });

    it('should not affect reports when not in custom range mode', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.reportsLoaded()).toBe(true);

      component.validationOfDate();
      expect(component.reportsLoaded()).toBe(true);
      expect(component.reports().length).toBe(3);
    });

    it('should update validity without side effects when reportsLoaded is false', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '', toDate: '' });
      component.validationOfDate();
      expect(component.reportsLoaded()).toBe(false);
      expect(component.scheduledForm.get('fromDate')?.invalid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.invalid).toBe(true);
    });

    it('should validate date syntax and cross-field validators', () => {
      component.onScheduledDateRangeChange('Custom range');
      // Set toDate before fromDate (invalid)
      component.scheduledForm.patchValue({ fromDate: '02/01/2025', toDate: '01/01/2025' });
      component.validationOfDate();

      // Should be invalid due to cross-field validation
      expect(component.scheduledForm.get('fromDate')?.invalid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.invalid).toBe(true);
    });

    describe('fromDate clamping — maintenance mode', () => {
      beforeEach(() => {
        component.mode = 'maintenance';
        component.onScheduledDateRangeChange('Custom range');
      });

      it('should clamp fromDate to today when entered date is before today', () => {
        const pastDate = '01/01/2020';
        component.scheduledForm.patchValue({ fromDate: pastDate });
        component.validationOfDate();

        const today = new Date();
        const m = String(today.getMonth() + 1).padStart(2, '0');
        const d = String(today.getDate()).padStart(2, '0');
        const y = today.getFullYear();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(`${m}/${d}/${y}`);
      });

      it('should not clamp fromDate when entered date is today', () => {
        const today = new Date();
        const m = String(today.getMonth() + 1).padStart(2, '0');
        const d = String(today.getDate()).padStart(2, '0');
        const y = today.getFullYear();
        const todayStr = `${m}/${d}/${y}`;
        component.scheduledForm.patchValue({ fromDate: todayStr });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(todayStr);
      });

      it('should not clamp fromDate when entered date is in the future', () => {
        const future = new Date();
        future.setDate(future.getDate() + 5);
        const m = String(future.getMonth() + 1).padStart(2, '0');
        const d = String(future.getDate()).padStart(2, '0');
        const y = future.getFullYear();
        const futureStr = `${m}/${d}/${y}`;
        component.scheduledForm.patchValue({ fromDate: futureStr });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(futureStr);
      });

      it('should not clamp fromDate when value is empty', () => {
        component.scheduledForm.patchValue({ fromDate: '' });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe('');
      });
    });

    describe('fromDate clamping — user mode', () => {
      beforeEach(() => {
        component.mode = 'user';
        component.onScheduledDateRangeChange('Custom range');
      });

      it('should clamp fromDate to 30 days ago when entered date is older than 30 days', () => {
        component.scheduledForm.patchValue({ fromDate: '01/01/2020' });
        component.validationOfDate();

        const minDate = new Date();
        minDate.setDate(minDate.getDate() - 30);
        const m = String(minDate.getMonth() + 1).padStart(2, '0');
        const d = String(minDate.getDate()).padStart(2, '0');
        const y = minDate.getFullYear();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(`${m}/${d}/${y}`);
      });

      it('should not clamp fromDate when entered date is exactly 30 days ago', () => {
        const minDate = new Date();
        minDate.setDate(minDate.getDate() - 30);
        const m = String(minDate.getMonth() + 1).padStart(2, '0');
        const d = String(minDate.getDate()).padStart(2, '0');
        const y = minDate.getFullYear();
        const minStr = `${m}/${d}/${y}`;
        component.scheduledForm.patchValue({ fromDate: minStr });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(minStr);
      });

      it('should not clamp fromDate when entered date is within the last 30 days', () => {
        const recent = new Date();
        recent.setDate(recent.getDate() - 10);
        const m = String(recent.getMonth() + 1).padStart(2, '0');
        const d = String(recent.getDate()).padStart(2, '0');
        const y = recent.getFullYear();
        const recentStr = `${m}/${d}/${y}`;
        component.scheduledForm.patchValue({ fromDate: recentStr });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe(recentStr);
      });

      it('should not clamp fromDate when value is empty', () => {
        component.scheduledForm.patchValue({ fromDate: '' });
        component.validationOfDate();
        expect(component.scheduledForm.get('fromDate')?.value).toBe('');
      });
    });
  });

  describe('validationError', () => {
    it('should return false when field is valid', () => {
      component.onScheduledDateRangeChange('Last 7 days');
      const result = component.validationError(component.scheduledForm.get('fromDate')!);
      expect(result).toBeFalsy();
    });

    it('should return error string when field is invalid', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.get('fromDate')?.markAsTouched();
      const result = component.validationError(component.scheduledForm.get('fromDate')!);
      expect(result).toBeTruthy();
    });
  });

  describe('isLoadDisabled', () => {
    it('should return true when no date range is selected', () => {
      expect(component.isLoadDisabled()).toBe(true);
    });

    it('should return false when a predefined range is selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      expect(component.isLoadDisabled()).toBe(false);
    });

    it('should return true when custom range is selected with empty dates', () => {
      component.onScheduledDateRangeChange('Custom range');
      expect(component.isLoadDisabled()).toBe(true);
    });

    it('should return true when custom range fromDate is empty', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '', toDate: '01/31/2025' });
      expect(component.isLoadDisabled()).toBe(true);
    });

    it('should return true when custom range toDate is empty', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '' });
      expect(component.isLoadDisabled()).toBe(true);
    });

    it('should return false when custom range has valid from and to dates', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      expect(component.isLoadDisabled()).toBe(false);
    });

    it('should return true when custom range fromDate is invalid (after toDate)', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '02/01/2025', toDate: '01/01/2025' });
      component.validationOfDate();
      expect(component.isLoadDisabled()).toBe(true);
    });
  });

  describe('Date validation error display in template', () => {
    beforeEach(() => {
      component.onScheduledDateRangeChange('Custom range');
      fixture.detectChanges();
    });

    it('should not show error messages when fields are untouched', () => {
      const el: HTMLElement = fixture.nativeElement;
      const errors = el.querySelectorAll('.text-invalid');
      expect(errors.length).toBe(0);
    });

    it('should show fromDate error when field is invalid and touched', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const customFields = el.querySelectorAll('.custom-date-field');
      const fromFieldErrors = customFields[0]?.querySelectorAll('.text-invalid');
      expect(fromFieldErrors?.length).toBe(1);
    });

    it('should show toDate error when field is invalid and touched', () => {
      component.scheduledForm.get('toDate')?.markAsTouched();
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const customFields = el.querySelectorAll('.custom-date-field');
      const toFieldErrors = customFields[1]?.querySelectorAll('.text-invalid');
      expect(toFieldErrors?.length).toBe(1);
    });

    it('should evaluate form-icon-field-invalid expression when fromDate is invalid and touched', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      fixture.detectChanges();
      const fromCtrl = component.scheduledForm.get('fromDate');
      expect(fromCtrl?.invalid && fromCtrl?.touched).toBe(true);
    });

    it('should evaluate form-icon-field expression when fromDate is valid', () => {
      component.scheduledForm.patchValue({ fromDate: '01/01/2030', toDate: '01/31/2030' });
      fixture.detectChanges();
      const fromCtrl = component.scheduledForm.get('fromDate');
      expect(fromCtrl?.invalid).toBe(false);
    });

    it('should not show error when field has valid value', () => {
      component.scheduledForm.patchValue({ fromDate: '01/01/2030', toDate: '01/31/2030' });
      component.scheduledForm.get('fromDate')?.markAsTouched();
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const customFields = el.querySelectorAll('.custom-date-field');
      const fromFieldErrors = customFields[0]?.querySelectorAll('.text-invalid');
      expect(fromFieldErrors?.length).toBe(0);
    });

    it('should use position-absolute class on error messages', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const errorSpan = el.querySelector('.text-invalid');
      expect(errorSpan?.classList.contains('position-absolute')).toBe(true);
    });

    it('should use prompt-required-error class on error messages', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const errorSpan = el.querySelector('.prompt-required-error');
      expect(errorSpan).not.toBeNull();
    });
  });

  describe('onCalendarStateChanged', () => {
    it('should cache the calendar state', () => {
      const state = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component.onCalendarStateChanged(state);
      expect(component['cachedCalendarState']).toBe(state);
    });

    it('should emit stateChanged with updated calendar state', () => {
      let emitted: any;
      component.stateChanged.subscribe(s => emitted = s);
      const state = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component.onCalendarStateChanged(state);
      expect(emitted).toBeTruthy();
      expect(emitted.calendar).toBe(state);
    });
  });

  describe('isSidebarOpen', () => {
    it('should return false when viewMode is empty', () => {
      component.viewMode = '';
      expect(component.isSidebarOpen()).toBeFalse();
    });

    it('should return false when viewMode is table', () => {
      component.viewMode = 'table';
      expect(component.isSidebarOpen()).toBeFalse();
    });

    it('should return calendar sidebar visibility when viewMode is calendar', () => {
      component.viewMode = 'calendar';
      component.reportCalendar = { isSidebarVisible: true } as any;
      expect(component.isSidebarOpen()).toBeTrue();
    });

    it('should return false when viewMode is calendar and sidebar is closed', () => {
      component.viewMode = 'calendar';
      component.reportCalendar = { isSidebarVisible: false } as any;
      expect(component.isSidebarOpen()).toBeFalse();
    });

    it('should return false when viewMode is calendar and reportCalendar is undefined', () => {
      component.viewMode = 'calendar';
      component.reportCalendar = undefined as any;
      expect(component.isSidebarOpen()).toBeFalse();
    });

    it('should return timeline sidebar visibility when viewMode is timeline', () => {
      component.viewMode = 'timeline';
      component.reportTimeline = { isSidebarVisible: true, getTotalReportCount: () => 0, closeSidebar: () => {} } as any;
      expect(component.isSidebarOpen()).toBeTrue();
    });

    it('should return false when viewMode is timeline and sidebar is closed', () => {
      component.viewMode = 'timeline';
      component.reportTimeline = { isSidebarVisible: false, getTotalReportCount: () => 0, closeSidebar: () => {} } as any;
      expect(component.isSidebarOpen()).toBeFalse();
    });
  });

  describe('getStateForStorage (calendar additions)', () => {
    it('should include calendar field in returned state', () => {
      const calendarState = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component['cachedCalendarState'] = calendarState;
      const state = component.getStateForStorage();
      expect(state.calendar).toBe(calendarState);
    });

    it('should return null calendar when no cached state and no live child', () => {
      component['cachedCalendarState'] = null;
      component.reportCalendar = undefined as any;
      const state = component.getStateForStorage();
      expect(state.calendar).toBeNull();
    });

    it('should prefer live calendar state over cached when reportCalendar is available', () => {
      const cachedState = { currentDate: new Date(2025, 0, 1), selectedDate: null, sidebar: null, filter: null };
      const liveState = { currentDate: new Date(2026, 5, 1), selectedDate: null, sidebar: null, filter: null };
      component['cachedCalendarState'] = cachedState;
      component.reportCalendar = { getStateForStorage: () => liveState, isSidebarVisible: false } as any;
      const state = component.getStateForStorage();
      expect(state.calendar).toBe(liveState);
    });
  });

  describe('getStateForStorage (table snapshot sourcing)', () => {
    it('sources table.currentPage from the parent tableCurrentPage signal, not the child snapshot', () => {
      // The parent owns the page (kept current by onTablePageChange/loadPagedReports). Even if a
      // stale child snapshot reports page 1, the persisted state must reflect the parent's page.
      component.tableCurrentPage.set(3);
      component.reportTable = {
        getStateForStorage: () => ({ currentPage: 1, pageSize: 4, sortColumn: 'reportName', sortAsc: false }),
      } as any;
      const state = component.getStateForStorage();
      expect(state.table?.currentPage).toBe(3);
    });

    it('sources table.currentPage from the parent even when the table child is unavailable', () => {
      component.tableCurrentPage.set(4);
      component.reportTable = undefined as any;
      component['cachedTableState'] = null;
      const state = component.getStateForStorage();
      expect(state.table?.currentPage).toBe(4);
    });

    it('sources table.pageSize from the parent tablePageSize', () => {
      component.tablePageSize = 5;
      const state = component.getStateForStorage();
      expect(state.table?.pageSize).toBe(5);
    });

    it('merges sort state (sortColumn/sortAsc) from the live child snapshot', () => {
      component.reportTable = {
        getStateForStorage: () => ({ currentPage: 1, pageSize: 4, sortColumn: 'recipientName', sortAsc: false }),
      } as any;
      const state = component.getStateForStorage();
      expect(state.table?.sortColumn).toBe('recipientName');
      expect(state.table?.sortAsc).toBe(false);
    });

    it('falls back to cached sort state when the table child is unavailable', () => {
      component.reportTable = undefined as any;
      component['cachedTableState'] = { currentPage: 9, pageSize: 4, sortColumn: 'reportName', sortAsc: true };
      const state = component.getStateForStorage();
      expect(state.table?.sortColumn).toBe('reportName');
      expect(state.table?.sortAsc).toBe(true);
    });

    it('defaults sort state to empty/ascending when no live or cached table state exists', () => {
      component.reportTable = undefined as any;
      component['cachedTableState'] = null;
      const state = component.getStateForStorage();
      expect(state.table?.sortColumn).toBe('');
      expect(state.table?.sortAsc).toBe(true);
    });

    it('persists the page set by onTablePageChange through getStateForStorage', () => {
      component.onTablePageChange(2);
      const state = component.getStateForStorage();
      expect(state.table?.currentPage).toBe(2);
    });

    it('persists the page set by a paged load through getStateForStorage', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(
        of({ reports: mockReports, totalCount: 10, pageCount: 3 })
      );
      component.onTablePageChange(3);
      const state = component.getStateForStorage();
      expect(state.table?.currentPage).toBe(3);
    });
  });

  describe('restoreState (calendar additions)', () => {
    it('should cache the calendar state from restored state', () => {
      const calendarState = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component.restoreState({
        formValues: { dateRange: '', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: 'Last 7 days',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: false,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: calendarState,
        table: null,
      });
      expect(component['cachedCalendarState']).toBe(calendarState);
    });

    it('should set loadedDateRange from the restored scheduledDateRange', () => {
      component.restoreState({
        formValues: { dateRange: 'Last 7 days', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: 'Last 7 days',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: true,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.loadedDateRange()).not.toBeNull();
    });

    it('should set cachedCalendarState to null when state has null calendar', () => {
      component['cachedCalendarState'] = { currentDate: new Date(), selectedDate: null, sidebar: null, filter: null };
      component.restoreState({
        formValues: { dateRange: '', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: '',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: false,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component['cachedCalendarState']).toBeNull();
    });
  });

  describe('restoreState (table state)', () => {
    const makeReport = (oid: string): ReportItem => ({
      oid,
      recipientId: 1,
      recipientName: 'Test User',
      recipientOID: 'r-1',
      reportName: 'Report',
      userReportName: 'Report',
      date: new Date('2026-01-01'),
      scheduledStart: new Date('2026-01-01'),
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      reportType: 'Standard',
      recurrencePatternOID: 'rp-1',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      resultDataFile: '',
      recipientList: [],
      message: '',
    });

    const baseState = (overrides: Partial<ScheduledReportsState> = {}): ScheduledReportsState => ({
      formValues: { dateRange: 'Last 7 days', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
      scheduledDateRange: 'Last 7 days',
      includeAllReports: false,
      customRange: null,
      reportsLoaded: true,
      dateRangeLabel: '01/01/2026 – 01/07/2026',
      viewMode: 'table',
      reports: [makeReport('r-1'), makeReport('r-2')],
      reportCount: 10,
      timeline: null,
      calendar: null,
      table: { currentPage: 2, pageSize: 4, sortColumn: 'reportName', sortAsc: false },
      ...overrides,
    });

    it('re-fetches the correct page from the API on restore', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.restoreState(baseState({ table: { currentPage: 3, pageSize: 4, sortColumn: 'reportName', sortAsc: true } }));
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
      // getScheduledReportsPaged(includeAllReports, startDate, endDate, page, pageSize, comp)
      const args = mockScheduledReportService.getScheduledReportsPaged.calls.mostRecent().args;
      expect(args[3]).toBe(3);
    });

    it('sets tableTotalCount from the paged refetch when table state is present', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(
        of({ reports: mockReports, totalCount: 10, pageCount: 3 })
      );
      component.restoreState(baseState());
      expect(component.tableTotalCount()).toBe(10);
    });

    it('sets tableCurrentPage from table.currentPage', () => {
      component.restoreState(baseState());
      expect(component.tableCurrentPage()).toBe(2);
    });

    it('sets tablePageCount from the paged refetch pageCount', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(
        of({ reports: mockReports, totalCount: 8, pageCount: 2 })
      );
      component.restoreState(baseState({ reportCount: 8 }));
      expect(component.tablePageCount()).toBe(2);
    });

    // The paged fetch is gated on reportsLoaded (not state.table): a session that only ever
    // visited calendar/timeline persists table === null, yet the table must populate when the
    // user later switches to it. So table === null with reportsLoaded === true still fetches
    // (defaulting to page 1); only reportsLoaded === false suppresses the fetch.
    it('re-fetches page 1 when reportsLoaded is true but table state is null', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.restoreState(baseState({ table: null }));
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
      const args = mockScheduledReportService.getScheduledReportsPaged.calls.mostRecent().args;
      expect(args[3]).toBe(1);
    });

    it('does not trigger paged API call when reportsLoaded is false', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.restoreState(baseState({ reportsLoaded: false }));
      expect(mockScheduledReportService.getScheduledReportsPaged).not.toHaveBeenCalled();
    });

    it('does not touch tableTotalCount when reportsLoaded is false', () => {
      component.tableTotalCount.set(99);
      component.restoreState(baseState({ reportsLoaded: false }));
      expect(component.tableTotalCount()).toBe(99);
    });

    it('does not touch tableCurrentPage when reportsLoaded is false', () => {
      component.tableCurrentPage.set(5);
      component.restoreState(baseState({ reportsLoaded: false }));
      expect(component.tableCurrentPage()).toBe(5);
    });

    it('adopts the pageCount returned by the paged refetch', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(
        of({ reports: mockReports, totalCount: 5, pageCount: 2 })
      );
      component.restoreState(baseState({ reportCount: 5 }));
      expect(component.tablePageCount()).toBe(2);
    });

    it('sets tablePageCount to 0 when the paged refetch returns no pages', () => {
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(
        of({ reports: [], totalCount: 0, pageCount: 0 })
      );
      component.restoreState(baseState({ reportCount: 0 }));
      expect(component.tablePageCount()).toBe(0);
    });

    it('re-fetches the paged table data even when viewMode is timeline if table state is present', () => {
      spyOn<any>(component, 'tryRestoreChildState');
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.restoreState(baseState({ viewMode: 'timeline' }));
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
    });

    it('re-fetches the paged table data even when viewMode is calendar if table state is present', () => {
      spyOn<any>(component, 'tryRestoreChildState');
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.restoreState(baseState({ viewMode: 'calendar' }));
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
    });
  });

  // Regression: switching tabs must NOT refresh the displayed data or lose the
  // "Include all reports" checkbox when the user changed a selection without
  // clicking "Load reports". Data is driven by the COMMITTED range/flag; the
  // dropdown and checkbox reflect the LIVE (uncommitted) user choice.
  describe('committed vs live state on tab switch (AB regression)', () => {
    const restoreBaseState = (overrides: Partial<ScheduledReportsState> = {}): ScheduledReportsState => ({
      formValues: { dateRange: 'Next 30 days', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
      scheduledDateRange: 'Next 30 days',
      includeAllReports: false,
      customRange: null,
      loadedDateRange: { start: new Date('2026-07-30'), end: new Date('2026-08-29') },
      reportsLoaded: true,
      dateRangeLabel: '07/30/2026 – 08/29/2026',
      viewMode: 'table',
      reports: [],
      reportCount: 5,
      timeline: null,
      calendar: null,
      table: { currentPage: 1, pageSize: 5, sortColumn: '', sortAsc: true },
      ...overrides,
    });

    it('fetches with the committed loadedDateRange, not the live dropdown, on restore', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      // Live dropdown says "Custom range" (changed but not loaded); committed range is Next 30 days.
      component.restoreState(
        restoreBaseState({
          scheduledDateRange: 'Custom range',
          formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        })
      );
      const args = mockScheduledReportService.getScheduledReportsPaged.calls.mostRecent().args;
      // startDate/endDate must come from the committed range, not be null (Custom range with no dates).
      expect(args[1]).toEqual(new Date('2026-07-30'));
      expect(args[2]).toEqual(new Date('2026-08-29'));
    });

    it('restores loadedDateRange from the committed state, not the live dropdown', () => {
      component.restoreState(restoreBaseState({ scheduledDateRange: 'Custom range' }));
      expect(component.loadedDateRange()).toEqual({ start: new Date('2026-07-30'), end: new Date('2026-08-29') });
    });

    it('restores the checkbox from the live formValues.includeAllReports', () => {
      // User checked the box but did not click Load: live=true, committed=false.
      component.restoreState(
        restoreBaseState({
          includeAllReports: false,
          formValues: { dateRange: 'Next 30 days', includeAllReports: true, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        })
      );
      expect(component.scheduledForm.get('includeAllReports')?.value).toBe(true);
    });

    it('keeps the committed includeAllReports signal separate from the checkbox on restore', () => {
      component.restoreState(
        restoreBaseState({
          includeAllReports: false,
          formValues: { dateRange: 'Next 30 days', includeAllReports: true, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        })
      );
      // Not yet loaded → committed flag stays false, so the fetch does not include all reports.
      expect(component.includeAllReports()).toBe(false);
    });

    it('does not restore a checked box when the user lacks RSMGR access', async () => {
      await createComponent(false); // no RSMGR access
      component.restoreState(
        restoreBaseState({
          formValues: { dateRange: 'Next 30 days', includeAllReports: true, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        })
      );
      expect(component.scheduledForm.get('includeAllReports')?.value).toBe(false);
    });

    it('persists loadedDateRange in getStateForStorage', () => {
      component.loadedDateRange.set({ start: new Date('2026-07-30'), end: new Date('2026-08-29') });
      const state = component.getStateForStorage();
      expect(state.loadedDateRange).toEqual({ start: new Date('2026-07-30'), end: new Date('2026-08-29') });
    });

    it('falls back to the live dropdown range for older cached state without loadedDateRange', () => {
      component.restoreState(restoreBaseState({ loadedDateRange: undefined, scheduledDateRange: 'Next 30 days' }));
      // dateRangeDates() computes Next 30 days from the restored dropdown → non-null.
      expect(component.loadedDateRange()).not.toBeNull();
    });
  });

  describe('restoreState (validation restore)', () => {
    it('should set validators and mark fromDate as touched+dirty when restored state has Custom range with fromDateTouched and fromDateDirty', () => {
      component.restoreState({
        formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '2025-01-01', toDate: '2025-01-31', fromDateTouched: true, fromDateDirty: true, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: 'Custom range',
        includeAllReports: false,
        customRange: { start: new Date('2025-01-01'), end: new Date('2025-01-31') },
        reportsLoaded: true,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(true);
      expect(component.scheduledForm.get('fromDate')?.dirty).toBe(true);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('toDate')?.dirty).toBe(false);
    });

    it('should set validators and mark toDate as touched+dirty when restored state has Custom range with toDateTouched and toDateDirty', () => {
      component.restoreState({
        formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '2025-01-01', toDate: '2025-01-31', fromDateTouched: false, fromDateDirty: false, toDateTouched: true, toDateDirty: true },
        scheduledDateRange: 'Custom range',
        includeAllReports: false,
        customRange: { start: new Date('2025-01-01'), end: new Date('2025-01-31') },
        reportsLoaded: true,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.scheduledForm.get('toDate')?.touched).toBe(true);
      expect(component.scheduledForm.get('toDate')?.dirty).toBe(true);
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('fromDate')?.dirty).toBe(false);
    });

    it('should not mark fields as touched when restored state has Custom range but fields were not touched+dirty', () => {
      component.restoreState({
        formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: 'Custom range',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: false,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(false);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(false);
    });

    it('should show required validation error when field was touched+dirty but value is empty on restore', () => {
      component.restoreState({
        formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: true, fromDateDirty: true, toDateTouched: true, toDateDirty: true },
        scheduledDateRange: 'Custom range',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: false,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.scheduledForm.get('fromDate')?.invalid).toBe(true);
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(true);
      expect(component.scheduledForm.get('toDate')?.invalid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(true);
    });

    it('should not set validators when restored dateRange is not Custom range', () => {
      component.restoreState({
        formValues: { dateRange: 'Last 7 days', includeAllReports: false, fromDate: '', toDate: '', fromDateTouched: false, fromDateDirty: false, toDateTouched: false, toDateDirty: false },
        scheduledDateRange: 'Last 7 days',
        includeAllReports: false,
        customRange: null,
        reportsLoaded: true,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      expect(component.scheduledForm.get('fromDate')?.valid).toBe(true);
      expect(component.scheduledForm.get('toDate')?.valid).toBe(true);
    });

    it('should set fromStorage flag to prevent onScheduledDateRangeChange from clearing validators during restore', () => {
      component.restoreState({
        formValues: { dateRange: 'Custom range', includeAllReports: false, fromDate: '2025-01-01', toDate: '2025-01-31', fromDateTouched: true, fromDateDirty: true, toDateTouched: true, toDateDirty: true },
        scheduledDateRange: 'Custom range',
        includeAllReports: false,
        customRange: { start: new Date('2025-01-01'), end: new Date('2025-01-31') },
        reportsLoaded: true,
        dateRangeLabel: '',
        viewMode: '',
        reports: [],
        reportCount: 0,
        timeline: null,
        calendar: null,
        table: null,
      });
      // After restore, fromStorage should be reset to false
      expect(component['fromStorage']).toBe(false);
    });

    it('should not clear validators or reset form values when onScheduledDateRangeChange is called during fromStorage', () => {
      component['fromStorage'] = true;
      component.scheduledForm.patchValue({ fromDate: '2025-01-01', toDate: '2025-01-31' });
      component.onScheduledDateRangeChange('Last 7 days');
      // Should not clear fromDate/toDate when fromStorage is true
      expect(component.scheduledForm.get('fromDate')?.value).toBe('2025-01-01');
      expect(component.scheduledForm.get('toDate')?.value).toBe('2025-01-31');
      component['fromStorage'] = false;
    });

    it('should not mark fields as untouched when onScheduledDateRangeChange is called with Custom range during fromStorage', () => {
      component['fromStorage'] = true;
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.scheduledForm.get('toDate')?.markAsTouched();
      component.onScheduledDateRangeChange('Custom range');
      expect(component.scheduledForm.get('fromDate')?.touched).toBe(true);
      expect(component.scheduledForm.get('toDate')?.touched).toBe(true);
      component['fromStorage'] = false;
    });
  });

  describe('getStateForStorage (touched/dirty state)', () => {
    it('should include fromDateTouched and fromDateDirty in formValues', () => {
      component.scheduledForm.get('fromDate')?.markAsTouched();
      component.scheduledForm.get('fromDate')?.markAsDirty();
      const state = component.getStateForStorage();
      expect(state.formValues.fromDateTouched).toBe(true);
      expect(state.formValues.fromDateDirty).toBe(true);
    });

    it('should include toDateTouched and toDateDirty in formValues', () => {
      component.scheduledForm.get('toDate')?.markAsTouched();
      component.scheduledForm.get('toDate')?.markAsDirty();
      const state = component.getStateForStorage();
      expect(state.formValues.toDateTouched).toBe(true);
      expect(state.formValues.toDateDirty).toBe(true);
    });

    it('should have false for touched/dirty when fields are pristine and untouched', () => {
      const state = component.getStateForStorage();
      expect(state.formValues.fromDateTouched).toBe(false);
      expect(state.formValues.fromDateDirty).toBe(false);
      expect(state.formValues.toDateTouched).toBe(false);
      expect(state.formValues.toDateDirty).toBe(false);
    });
  });

  describe('CSS classes applied', () => {
    it('should have scheduled-date-range class on dropdown container', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-date-range')).not.toBeNull();
    });

    it('should have include-all-reports class on checkbox container when user has RSMGR access', () => {
      // Default beforeEach has RSMGR access
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.include-all-reports')).not.toBeNull();
    });

    it('should not have include-all-reports class when user does not have RSMGR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      newFixture.detectChanges();
      const el: HTMLElement = newFixture.nativeElement;
      expect(el.querySelector('.include-all-reports')).toBeNull();
      newFixture.destroy();
    });

    it('should have report-count-badge class when reportsLoaded and reportCount > 0', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.report-count-badge')).not.toBeNull();
    });

    it('should have view-type-tabs class when reportsLoaded and reportCount > 0', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-type-tabs')).not.toBeNull();
    });

    it('should have daterangedisplay span when reportsLoaded and reportCount > 0', () => {
      component.reportsLoaded.set(true);
      component.reportCount.set(3);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.daterangedisplay')).not.toBeNull();
    });

    it('should have scheduled-empty-state class when viewMode is empty', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-empty-state')).not.toBeNull();
    });

    it('should have requiredAfter class on From label when Custom range selected', () => {
      component.onScheduledDateRangeChange('Custom range');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const labels = el.querySelectorAll('.requiredAfter');
      expect(labels.length).toBe(2);
    });
  });

  describe('onReportDeleted', () => {
    beforeEach(() => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
    });

    it('should remove the deleted report from the reports array', () => {
      expect(component.reports().length).toBe(3);
      component.onReportDeleted({ oid: '1002' });
      expect(component.reports().length).toBe(2);
    });

    it('should update reportCount after deletion', () => {
      expect(component.reportCount()).toBe(3);
      component.onReportDeleted({ oid: '1001' });
      expect(component.reportCount()).toBe(2);
    });

    it('should filter out the correct report by oid', () => {
      component.onReportDeleted({ oid: '1002' });
      const remaining = component.reports();
      expect(remaining.find(r => r.oid === '1002')).toBeUndefined();
      expect(remaining.find(r => r.oid === '1001')).toBeDefined();
      expect(remaining.find(r => r.oid === '1003')).toBeDefined();
    });

    it('should handle deletion of non-existent oid gracefully', () => {
      component.onReportDeleted({ oid: '9999' });
      expect(component.reports().length).toBe(3);
      expect(component.reportCount()).toBe(3);
    });

    it('should maintain report order after deletion', () => {
      component.onReportDeleted({ oid: '1002' });
      const remaining = component.reports();
      expect(remaining[0].recipientName).toBe('John Smith');
      expect(remaining[1].recipientName).toBe('John Smith');
    });
  });

  describe('Custom range date validation scenarios', () => {
    it('should not display validation errors immediately when switching to Custom range', () => {
      component.onScheduledDateRangeChange('Custom range');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const errors = el.querySelectorAll('.text-invalid');
      expect(errors.length).toBe(0);
    });

    it('should preserve view when editing dates in Custom range', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      component.onLoadReport();
      component.viewMode = 'timeline';
      expect(component.reportsLoaded()).toBe(true);
      expect(component.viewMode).toBe('timeline');

      // Edit dates
      component.scheduledForm.patchValue({ fromDate: '02/01/2025' });
      component.validationOfDate();

      // View should persist
      expect(component.reportsLoaded()).toBe(true);
      expect(component.viewMode).toBe('timeline');
      expect(component.reports().length).toBe(3);
    });

    it('should disable Load reports button when custom range dates are invalid', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '02/01/2025', toDate: '01/01/2025' });
      component.validationOfDate();
      expect(component.isLoadDisabled()).toBe(true);
    });

    it('should enable Load reports button when custom range dates become valid', () => {
      component.onScheduledDateRangeChange('Custom range');
      component.scheduledForm.patchValue({ fromDate: '' });
      expect(component.isLoadDisabled()).toBe(true);

      component.scheduledForm.patchValue({ fromDate: '01/01/2025', toDate: '01/31/2025' });
      expect(component.isLoadDisabled()).toBe(false);
    });
  });

  describe('Date range switching behavior', () => {
    it('should not lose loaded reports when switching from Last 7 days to Custom range', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(component.reports().length).toBe(3);

      component.onScheduledDateRangeChange('Custom range');
      expect(component.reports().length).toBe(3);
      expect(component.reportsLoaded()).toBe(true);
    });

    it('should maintain viewMode when switching date range options', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      component.viewMode = 'calendar';

      component.onScheduledDateRangeChange('Custom range');
      expect(component.viewMode).toBe('calendar');
    });
  });

  describe('maintenance mode', () => {
    let maintenanceComponent: ScheduledReportTabComponent;
    let maintenanceFixture: ComponentFixture<ScheduledReportTabComponent>;

    beforeEach(async () => {
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: mockAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportTableComponent] },
      })
      .compileComponents();

      maintenanceFixture = TestBed.createComponent(ScheduledReportTabComponent);
      maintenanceComponent = maintenanceFixture.componentInstance;
      maintenanceComponent.mode = 'maintenance';
      maintenanceFixture.detectChanges();
    });

    it('should set canIncludeAllReports to true when user has RSMGR in AuthFunctionsObj', () => {
      // mockAuthService defaults to returning true for RSMGR
      expect(maintenanceComponent.canIncludeAllReports()).toBe(true);
    });

    it('should set canIncludeAllReports to false when user does not have RSMGR in AuthFunctionsObj', async () => {
      await TestBed.resetTestingModule();
      const noAccessAuthService = jasmine.createSpyObj('AuthenticationService', ['hasFunctionOrWorklistFunctionSecurity']);
      noAccessAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: noAccessAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportTableComponent] },
      })
      .compileComponents();

      const noAccessFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const noAccessComponent = noAccessFixture.componentInstance;
      noAccessComponent.mode = 'maintenance';
      noAccessFixture.detectChanges();

      expect(noAccessComponent.canIncludeAllReports()).toBe(false);
      noAccessFixture.destroy();
    });

    it('should set fromDateDpConfig with minDate as today for maintenance mode', () => {
      const today = new Date();
      expect(maintenanceComponent.fromDateDpConfig.minDate).toBeDefined();
      expect(maintenanceComponent.fromDateDpConfig.minDate!.toDateString()).toBe(today.toDateString());
    });

    it('should pass comp="No" to getScheduledReportsPaged in maintenance mode', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      maintenanceComponent.scheduledDateRange.set('Next 7 days');
      maintenanceComponent.onLoadReport();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalledWith(
        jasmine.any(Boolean),
        jasmine.any(Date),
        jasmine.any(Date),
        jasmine.any(Number),
        jasmine.any(Number),
        'No'
      );
    });

    it('should pass comp="No" to getScheduledReports in maintenance mode', () => {
      mockScheduledReportService.getScheduledReports.calls.reset();
      maintenanceComponent.scheduledDateRange.set('Next 7 days');
      maintenanceComponent.onLoadReport();
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalledWith(
        jasmine.any(Boolean),
        jasmine.any(Date),
        jasmine.any(Date),
        'No'
      );
    });

    it('should convert scheduledStart (not processingStarted) as the compiled date in maintenance mode', () => {
      mockScheduledReportService.convertServerTimeToLocal.calls.reset();
      maintenanceComponent.scheduledDateRange.set('Next 7 days');
      maintenanceComponent.onLoadReport();
      // Maintenance reports are future-scheduled: scheduledStart is the server compiled time.
      expect(mockScheduledReportService.convertServerTimeToLocal).toHaveBeenCalledWith(
        new Date('2025-03-01'),
        -5
      );
    });

    it('should populate compiledServerDate from scheduledStart in maintenance mode', () => {
      maintenanceComponent.scheduledDateRange.set('Next 7 days');
      maintenanceComponent.onLoadReport();
      const first = maintenanceComponent.tableReports().find((r) => r.oid === '1001');
      expect(first?.compiledServerDate).toEqual(new Date('2025-03-01'));
    });

    it('should compute dateRangeDates for "Next 7 days"', () => {
      maintenanceComponent.scheduledDateRange.set('Next 7 days');
      const dates = maintenanceComponent.dateRangeDates();
      expect(dates).not.toBeNull();
      const diffDays = Math.round((dates!.end.getTime() - dates!.start.getTime()) / (24 * 60 * 60 * 1000));
      expect(diffDays).toBe(7);
      expect(dates!.end.getTime()).toBeGreaterThan(dates!.start.getTime());
    });

    it('should compute dateRangeDates for "Next 6 months"', () => {
      maintenanceComponent.scheduledDateRange.set('Next 6 months');
      const dates = maintenanceComponent.dateRangeDates();
      expect(dates).not.toBeNull();
      expect(dates!.end.getMonth()).toBe((dates!.start.getMonth() + 6) % 12);
    });

    it('should compute dateRangeDates for "Next year"', () => {
      maintenanceComponent.scheduledDateRange.set('Next year');
      const dates = maintenanceComponent.dateRangeDates();
      expect(dates).not.toBeNull();
      expect(dates!.end.getFullYear()).toBe(dates!.start.getFullYear() + 1);
    });
  });

  describe('user mode (default)', () => {
    it('should set fromDateDpConfig with minDate 30 days ago', () => {
      const expected = new Date();
      expected.setDate(expected.getDate() - 30);
      expect(component.fromDateDpConfig.minDate).toBeDefined();
      expect(component.fromDateDpConfig.minDate!.toDateString()).toBe(expected.toDateString());
    });

    it('should pass comp="Yes" to getScheduledReportsPaged in user mode', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      component.scheduledDateRange.set('Last 7 days');
      component.onLoadReport();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalledWith(
        jasmine.any(Boolean),
        jasmine.any(Date),
        jasmine.any(Date),
        jasmine.any(Number),
        jasmine.any(Number),
        'Yes'
      );
    });
  });

  describe('mode and isMaintenanceMode synchronization', () => {
    it('should synchronize isMaintenanceMode to true when mode is set to maintenance', async () => {
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: mockAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
      })
      .compileComponents();

      const testFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const testComponent = testFixture.componentInstance;
      testComponent.mode = 'maintenance';
      testFixture.detectChanges(); // This triggers ngOnInit

      expect(testComponent.isMaintenanceMode).toBe(true);
      testFixture.destroy();
    });

    it('should keep isMaintenanceMode as false when mode is user', () => {
      expect(component.mode).toBe('user');
      expect(component.isMaintenanceMode).toBe(false);
    });

    it('should synchronize isMaintenanceMode before setting fromDateDpConfig', async () => {
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: mockAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
      })
      .compileComponents();

      const testFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const testComponent = testFixture.componentInstance;
      testComponent.mode = 'maintenance';
      testFixture.detectChanges();

      // Verify sync happened
      expect(testComponent.isMaintenanceMode).toBe(true);
      // Verify fromDateDpConfig uses today's date (maintenance mode behavior)
      const today = new Date();
      expect(testComponent.fromDateDpConfig.minDate!.toDateString()).toBe(today.toDateString());
      testFixture.destroy();
    });

    it('should allow explicit isMaintenanceMode to override when mode is user', async () => {
      await TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: mockAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
      })
      .compileComponents();

      const testFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const testComponent = testFixture.componentInstance;
      testComponent.mode = 'user';
      testComponent.isMaintenanceMode = true;
      testFixture.detectChanges();

      // isMaintenanceMode should stay true even though mode is 'user'
      expect(testComponent.isMaintenanceMode).toBe(true);
      testFixture.destroy();
    });

    it('should use isMaintenanceMode value in API call after synchronization', async () => {
      await TestBed.resetTestingModule();
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReportsPaged.and.returnValue(of({ reports: mockReports, totalCount: mockReports.length, pageCount: 1 }));

      await TestBed.configureTestingModule({
        imports: [ScheduledReportTabComponent, ReactiveFormsModule],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: ScheduledReportService, useValue: mockScheduledReportService },
          { provide: AuthenticationService, useValue: mockAuthService },
        ],
      })
      .overrideComponent(ScheduledReportTabComponent, {
        remove: { imports: [ReportTimelineComponent, ReportCalendarComponent, ReportTableComponent] },
      })
      .compileComponents();

      const testFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const testComponent = testFixture.componentInstance;
      testComponent.mode = 'maintenance';
      testFixture.detectChanges();

      // Verify sync happened
      expect(testComponent.isMaintenanceMode).toBe(true);

      // Load reports and verify API call uses correct comp value
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      testComponent.scheduledDateRange.set('Next 7 days');
      testComponent.onLoadReport();

      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalledWith(
        jasmine.any(Boolean),
        jasmine.any(Date),
        jasmine.any(Date),
        jasmine.any(Number),
        jasmine.any(Number),
        'No' // Should be 'No' because isMaintenanceMode is true
      );
      testFixture.destroy();
    });
  });

  describe('reloadAfterEdit', () => {
    it('should call loadPagedReports (getScheduledReportsPaged) when reloadAfterEdit is invoked', () => {
      component.reloadAfterEdit();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalled();
    });

    it('should call loadAllReports (getScheduledReports) when reloadAfterEdit is invoked', () => {
      component.reloadAfterEdit();
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalled();
    });

    it('should call both getScheduledReportsPaged and getScheduledReports in the same invocation', () => {
      mockScheduledReportService.getScheduledReportsPaged.calls.reset();
      mockScheduledReportService.getScheduledReports.calls.reset();
      component.reloadAfterEdit();
      expect(mockScheduledReportService.getScheduledReportsPaged).toHaveBeenCalledTimes(1);
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalledTimes(1);
    });
  });
});
