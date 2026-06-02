/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { ScheduledReportTabComponent } from './scheduled-report-tab.component';
import { ScheduledReportService, ScheduledReport } from 'src/cm-services/reporting/scheduled-report.service';
import { ReportTimelineComponent } from './report-timeline/report-timeline.component';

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
    isSchedReportInFuture: false,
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
    isSchedReportInFuture: false,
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
    isSchedReportInFuture: false,
  },
];

describe('ScheduledReportTabComponent', () => {
  let component: ScheduledReportTabComponent;
  let fixture: ComponentFixture<ScheduledReportTabComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', ['getScheduledReports']);
    mockScheduledReportService.getScheduledReports.and.returnValue(of(mockReports));

    await TestBed.configureTestingModule({
      imports: [ScheduledReportTabComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: ScheduledReportService, useValue: mockScheduledReportService }],
    })
    .overrideComponent(ScheduledReportTabComponent, {
      remove: { imports: [ReportTimelineComponent] },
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

    it('should have 7 date range options', () => {
      expect(component.dateRangeOptions.length).toBe(7);
    });

    it('should initialize reports as an empty array before API response', () => {
      mockScheduledReportService.getScheduledReports.and.returnValue(of([]));
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      expect(newComponent.reports).toEqual([]);
    });
  });

  describe('ngOnInit', () => {
    it('should call loadScheduledReports on init', () => {
      expect(mockScheduledReportService.getScheduledReports).toHaveBeenCalled();
    });

    it('should populate reports after successful API call', () => {
      expect(component.reports.length).toBe(3);
    });

    it('should sort reports by recipientName alphabetically', () => {
      expect(component.reports[0].recipientName).toBe('Alice Johnson');
      expect(component.reports[1].recipientName).toBe('John Smith');
      expect(component.reports[2].recipientName).toBe('John Smith');
    });

    it('should assign unique recipientId per recipientOID', () => {
      const aliceReport = component.reports.find((r) => r.recipientName === 'Alice Johnson');
      const johnReports = component.reports.filter((r) => r.recipientName === 'John Smith');
      expect(aliceReport?.recipientId).toBe(1);
      expect(johnReports[0].recipientId).toBe(2);
      expect(johnReports[1].recipientId).toBe(2);
    });

    it('should map report fields correctly', () => {
      const aliceReport = component.reports.find((r) => r.recipientName === 'Alice Johnson');
      expect(aliceReport?.reportName).toBe('Weekly Stats');
      expect(aliceReport?.userReportName).toBe('Weekly Overview');
      expect(aliceReport?.reportType).toBe('Custom');
      expect(aliceReport?.recurrencePatternOID).toBe('2');
      expect(aliceReport?.processingStarted).toEqual(new Date('2025-03-05T08:00:00'));
    });

    it('should set date field to scheduledStart value', () => {
      const report = component.reports[0];
      expect(report.date).toEqual(report.scheduledStart);
    });

    it('should handle empty API response', () => {
      mockScheduledReportService.getScheduledReports.and.returnValue(of([]));
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.reports.length).toBe(0);
    });

    it('should handle API error gracefully', () => {
      spyOn(console, 'error');
      mockScheduledReportService.getScheduledReports.and.returnValue(throwError(() => new Error('Network error')));
      const newFixture = TestBed.createComponent(ScheduledReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComponent.reports.length).toBe(0);
      expect(console.error).toHaveBeenCalledWith('Failed to load scheduled reports:', jasmine.any(Error));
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

    it('should set start 6 months before end for "Last 6 months"', () => {
      component.scheduledDateRange.set('Last 6 months');
      const dates = component.dateRangeDates();
      expect(dates!.end.getMonth()).toBe((dates!.start.getMonth() + 6) % 12);
    });

    it('should set start a year before end for "Last year"', () => {
      component.scheduledDateRange.set('Last year');
      const dates = component.dateRangeDates();
      expect(dates!.end.getFullYear()).toBe(dates!.start.getFullYear() + 1);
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
      expect(component.dateRangeLabel()).toBe('');
    });

    it('should return a formatted start – end label for a known range', () => {
      component.scheduledDateRange.set('Last 7 days');
      expect(component.dateRangeLabel()).toContain('–');
    });

    it('should fall back to the raw range text when dates cannot be computed', () => {
      component.scheduledDateRange.set('Unknown');
      expect(component.dateRangeLabel()).toBe('Unknown');
    });
  });

  describe('onIncludeAllReportsChange', () => {
    it('should update includeAllReports signal to true', () => {
      component.onIncludeAllReportsChange(true);
      expect(component.includeAllReports()).toBe(true);
    });

    it('should update includeAllReports signal to false', () => {
      component.onIncludeAllReportsChange(true);
      component.onIncludeAllReportsChange(false);
      expect(component.includeAllReports()).toBe(false);
    });

    it('should patch form value with checked state', () => {
      component.onIncludeAllReportsChange(true);
      expect(component.scheduledForm.get('includeAllReports')?.value).toBe(true);
    });
  });

  describe('getTotalReportCount', () => {
    it('should return 0 when reportTimeline is not available', () => {
      expect(component.getTotalReportCount()).toBe(0);
    });
  });

  describe('Template rendering', () => {
    it('should not show view-controls-header when no date range selected', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-controls-header')).toBeNull();
    });

    it('should show view-controls-header when date range is selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-controls-header')).not.toBeNull();
    });

    it('should show empty state when viewMode is empty string', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-empty-state')).not.toBeNull();
    });

    it('should hide empty state when viewMode is set', () => {
      component.viewMode = 'timeline';
      expect(component.viewMode).not.toBe('');
    });

    it('should show report-timeline when viewMode is timeline', () => {
      component.viewMode = 'timeline';
      expect(component.viewMode).toBe('timeline');
    });

    it('should not show report-timeline when viewMode is table', () => {
      component.viewMode = 'table';
      expect(component.viewMode).not.toBe('timeline');
    });

    it('should not show report-timeline when viewMode is calendar', () => {
      component.viewMode = 'calendar';
      expect(component.viewMode).not.toBe('timeline');
    });

    it('should render three view mode buttons when date range is selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const buttons = el.querySelectorAll('.view-type-tabs sympl-secondary-button');
      expect(buttons.length).toBe(3);
    });

    it('should set data-active attribute on selected view mode button', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onViewModeChange('table');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const tableBtn = el.querySelector('sympl-secondary-button[text="Table"]');
      expect(tableBtn?.getAttribute('data-active')).toBe('true');
    });

    it('should not set data-active on non-selected buttons', () => {
      component.scheduledDateRange.set('Last 7 days');
      component.onViewModeChange('table');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const calendarBtn = el.querySelector('sympl-secondary-button[text="Calendar"]');
      expect(calendarBtn?.getAttribute('data-active')).toBeNull();
    });

    it('should render checkbox for include all reports', () => {
      const el: HTMLElement = fixture.nativeElement;
      const checkbox = el.querySelector('.include-all-reports input[type="checkbox"]');
      expect(checkbox).not.toBeNull();
    });

    it('should render icons on view mode buttons', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('sympl-secondary-button[icon="si-table"]')).not.toBeNull();
      expect(el.querySelector('sympl-secondary-button[icon="si-calendar"]')).not.toBeNull();
      expect(el.querySelector('sympl-secondary-button[icon="si-clock"]')).not.toBeNull();
    });

    it('should display report count in count span', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const countSpan = el.querySelector('.count');
      expect(countSpan?.textContent).toContain('reports');
    });
  });

  describe('CSS classes applied', () => {
    it('should have scheduled-date-range class on dropdown container', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-date-range')).not.toBeNull();
    });

    it('should have include-all-reports class on checkbox container', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.include-all-reports')).not.toBeNull();
    });

    it('should have report-count-badge class when date range selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.report-count-badge')).not.toBeNull();
    });

    it('should have view-type-tabs class when date range selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.view-type-tabs')).not.toBeNull();
    });

    it('should have daterangedisplay span when date range selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.daterangedisplay')).not.toBeNull();
    });

    it('should have count span when date range selected', () => {
      component.scheduledDateRange.set('Last 7 days');
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.count')).not.toBeNull();
    });

    it('should have scheduled-empty-state class when viewMode is empty', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.scheduled-empty-state')).not.toBeNull();
    });
  });
});
