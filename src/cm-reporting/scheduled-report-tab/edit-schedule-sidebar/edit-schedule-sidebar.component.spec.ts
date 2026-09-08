/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { EditScheduleSidebarComponent, EditScheduleData } from './edit-schedule-sidebar.component';
import { ScheduleReportComponent } from '../../indicator-landing/schedule-report/schedule-report.component';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';

const mockEditData: EditScheduleData = {
  report: {
    oid: '1001',
    reportName: 'TEST_REPORT',
    userReportName: 'Test Report',
    recurrencePatternOID: '6837',
    scheduledStart: new Date('2026-07-25T05:01:00'),
    processingStarted: null,
    compiledServerDate: null,
    compiledLocalDate: null,
    recipientName: 'Dinesh,V',
    recipientOID: '1603',
    reportType: 'IndGraph',
    reportStyle: 9,
    compress: false,
    lockID: 42,
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: '',
    items: [{ oid: '1001', recipientName: 'Dinesh,V' }],
  },
  editMode: 'all-future' as RecurrenceScopeMode,
  recurrenceData: null,
  recipientList: [],
  selectedOids: ['1001'],
};

const mockReportState: ScheduleReportState = {
  startDate: '08/10/2026',
  startTime: '10:00 AM',
  setupRecurrence: true,
  recurrenceTab: 'weekly',
  currentView: 'settings',
} as any;

describe('EditScheduleSidebarComponent', () => {
  let component: EditScheduleSidebarComponent;
  let fixture: ComponentFixture<EditScheduleSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditScheduleSidebarComponent],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(EditScheduleSidebarComponent, {
        remove: { imports: [ScheduleReportComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(EditScheduleSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('restoredState input', () => {
    it('should accept a ScheduleReportState value', () => {
      fixture.componentRef.setInput('restoredState', mockReportState);
      fixture.detectChanges();
      expect(component.restoredState()).toEqual(mockReportState);
    });

    it('should default to null when not provided', () => {
      expect(component.restoredState()).toBeNull();
    });
  });

  describe('getScheduleComponentState', () => {
    it('should return null when no inner ScheduleReportComponent is mounted', () => {
      expect(component.getScheduleComponentState()).toBeNull();
    });

    it('should delegate to scheduleReport.getStateForStorage when child is present', () => {
      const mockChild = { getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(mockReportState) };
      (component as any).scheduleReport = jasmine.createSpy('scheduleReport').and.returnValue(mockChild);

      const result = component.getScheduleComponentState();

      expect(result).toEqual(mockReportState);
    });

    it('should return null when scheduleReport() returns undefined', () => {
      (component as any).scheduleReport = jasmine.createSpy('scheduleReport').and.returnValue(undefined);

      const result = component.getScheduleComponentState();

      expect(result).toBeNull();
    });
  });

  describe('template — restoredState binding', () => {
    it('should not render schedule-report when data is null', () => {
      fixture.componentRef.setInput('data', null);
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('schedule-report');
      expect(el).toBeNull();
    });

    it('should render schedule-report when data is set', () => {
      fixture.componentRef.setInput('data', mockEditData);
      fixture.detectChanges();
      // With NO_ERRORS_SCHEMA the element renders as an unknown element — just check it exists
      const el = fixture.nativeElement.querySelector('schedule-report');
      expect(el).toBeTruthy();
    });
  });

  describe('outputs', () => {
    it('should emit closed when closed output fires', () => {
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));
      component.closed.emit();
      expect(emitted).toBe(true);
    });

    it('should emit saved when saved output fires', () => {
      let emitted = false;
      component.saved.subscribe(() => (emitted = true));
      component.saved.emit();
      expect(emitted).toBe(true);
    });
  });
});
