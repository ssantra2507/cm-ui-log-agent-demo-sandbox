import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of } from 'rxjs';
import { ReportTableComponent } from './report-table.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ReportItem, TableStateSnapshot } from 'src/cm-model/scheduled-reports';

const mockReport = (overrides: Partial<ReportItem> = {}): ReportItem => ({
  oid: 'oid-1',
  recipientId: 1,
  recipientName: 'Rodriguez, Emily',
  recipientOID: 'r-1',
  reportName: 'ptr-ar-2026',
  userReportName: 'Avoidable Days - HD',
  date: new Date('2026-01-02'),
  scheduledStart: new Date('2026-01-02T02:15:00'),
  processingStarted: new Date('2026-01-02T10:15:00'),
  reportType: 'ReportTrack',
  recurrencePatternOID: 'rp-1',
  reportStyle: 1,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  isSchedReportInFuture: false,
  resultDataFile: '',
  ...overrides,
});

describe('ReportTableComponent', () => {
  let component: ReportTableComponent;
  let fixture: ComponentFixture<ReportTableComponent>;
  let serviceSpy: jasmine.SpyObj<ScheduledReportService>;

  beforeEach(async () => {
    serviceSpy = jasmine.createSpyObj('ScheduledReportService', ['getScheduledReportsPaged']);
    serviceSpy.getScheduledReportsPaged.and.returnValue(
      of({ reports: [mockReport()], totalCount: 1, pageCount: 1 })
    );

    await TestBed.configureTestingModule({
      imports: [ReportTableComponent],
      providers: [{ provide: ScheduledReportService, useValue: serviceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads first page on init', () => {
    expect(serviceSpy.getScheduledReportsPaged).toHaveBeenCalledWith(false, undefined, undefined, 1, 25);
    expect(component.tableData().length).toBe(1);
    expect(component.totalCount()).toBe(1);
    expect(component.pageCount()).toBe(1);
  });

  it('sorts ascending on first click', () => {
    component.onSort('reportName');
    expect(component.sortColumn()).toBe('reportName');
    expect(component.sortAsc()).toBeTrue();
  });

  it('sorts descending on second click of same column', () => {
    component.onSort('reportName');
    component.onSort('reportName');
    expect(component.sortAsc()).toBeFalse();
  });

  it('resets sort direction when switching columns', () => {
    component.onSort('reportName');
    component.onSort('reportName'); // desc
    component.onSort('recipient');
    expect(component.sortColumn()).toBe('recipient');
    expect(component.sortAsc()).toBeTrue();
  });

  it('onPageChange calls service with new page', fakeAsync(() => {
    serviceSpy.getScheduledReportsPaged.and.returnValue(
      of({ reports: [mockReport({ oid: 'oid-2' })], totalCount: 50, pageCount: 5 })
    );
    component['totalCount'].set(50);
    component['pageCount'].set(5);
    component.onPageChange(new CustomEvent('paginate', { detail: { page: 2, pageSize: 10 } }) as any);
    tick();
    expect(serviceSpy.getScheduledReportsPaged).toHaveBeenCalledWith(false, undefined, undefined, 2, 10);
  }));

  it('onPageChange does nothing when same page', () => {
    const callsBefore = serviceSpy.getScheduledReportsPaged.calls.count();
    component.onPageChange(new CustomEvent('paginate', { detail: { page: 1, pageSize: 10 } }) as any);
    expect(serviceSpy.getScheduledReportsPaged.calls.count()).toBe(callsBefore);
  });

  it('toggleRecipientExpand adds and removes oid', () => {
    expect(component.isRecipientExpanded('oid-1')).toBeFalse();
    component.toggleRecipientExpand('oid-1');
    expect(component.isRecipientExpanded('oid-1')).toBeTrue();
    component.toggleRecipientExpand('oid-1');
    expect(component.isRecipientExpanded('oid-1')).toBeFalse();
  });

  it('getRecipientsForRow splits on double space', () => {
    const report = mockReport({ recipientName: 'Alice  Bob  Carol' });
    expect(component.getRecipientsForRow(report)).toEqual(['Alice', 'Bob', 'Carol']);
  });

  it('getStateForStorage returns correct snapshot', () => {
    const state: TableStateSnapshot = component.getStateForStorage();
    expect(state.currentPage).toBe(1);
    expect(state.pageSize).toBe(25);
    expect(state.sortColumn).toBe('reportName');
    expect(state.sortAsc).toBeTrue();
  });

  it('restoreState restores page and sort, then reloads', fakeAsync(() => {
    const state: TableStateSnapshot = { currentPage: 3, pageSize: 25, sortColumn: 'recipient', sortAsc: false };
    serviceSpy.getScheduledReportsPaged.and.returnValue(
      of({ reports: [], totalCount: 75, pageCount: 3 })
    );
    component.restoreState(state);
    tick();
    expect(component.sortColumn()).toBe('recipient');
    expect(component.sortAsc()).toBeFalse();
    expect(serviceSpy.getScheduledReportsPaged).toHaveBeenCalledWith(false, undefined, undefined, 3, 25);
  }));

  it('emits stateChanged after load', fakeAsync(() => {
    const spy = jasmine.createSpy('stateChanged');
    component.stateChanged.subscribe(spy);
    serviceSpy.getScheduledReportsPaged.and.returnValue(
      of({ reports: [], totalCount: 0, pageCount: 0 })
    );
    component['loadPage'](1);
    tick();
    expect(spy).toHaveBeenCalled();
  }));
});
