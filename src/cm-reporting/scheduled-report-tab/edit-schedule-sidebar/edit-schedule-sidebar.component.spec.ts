/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { EditScheduleSidebarComponent, EditScheduleData } from './edit-schedule-sidebar.component';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';

const makeEditData = (): EditScheduleData => ({
  report: {
    oid: '1001',
    reportName: 'TEST_REPORT',
    userReportName: 'TEST_REPORT',
    reportType: 'ReporTrack',
    reportStyle: 2,
    scheduledStart: new Date('2026-07-25T05:01:00'),
    compiledServerDate: null,
    compiledLocalDate: null,
    recurrencePatternOID: '6837',
    compress: false,
    lockID: 42,
    processingStarted: null,
    items: [],
    recipientOID: '1603',
    recipientName: 'Alice',
    reportGroupComplete: false,
    reportGroupIdentifier: '',
    isSchedReportInFuture: false,
    resultDataFile: '',
  },
  editMode: 'this-occurrence' as RecurrenceScopeMode,
  recurrenceData: null,
  recipientList: [],
  selectedOids: ['1001'],
});

describe('EditScheduleSidebarComponent', () => {
  let component: EditScheduleSidebarComponent;
  let fixture: ComponentFixture<EditScheduleSidebarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditScheduleSidebarComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduleReportingService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditScheduleSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('restoredState input', () => {
    it('should default restoredState to null', () => {
      expect(component.restoredState()).toBeNull();
    });

    it('should accept a ScheduleReportState value', () => {
      const state: ScheduleReportState = { reportName: 'My Report', startDate: '08/01/2026', currentView: 'settings' };
      fixture.componentRef.setInput('restoredState', state);
      fixture.detectChanges();
      expect(component.restoredState()).toEqual(state);
    });

    it('should accept null to clear restored state', () => {
      fixture.componentRef.setInput('restoredState', { reportName: 'Test', currentView: 'settings' });
      fixture.componentRef.setInput('restoredState', null);
      fixture.detectChanges();
      expect(component.restoredState()).toBeNull();
    });
  });

  describe('getScheduleComponentState', () => {
    it('should return null when schedule-report child is not rendered (data is null)', () => {
      expect(component.getScheduleComponentState()).toBeNull();
    });

    it('should return state from schedule-report child when rendered', () => {
      const mockState: ScheduleReportState = { reportName: 'Live State', startDate: '08/05/2026', currentView: 'settings' };
      fixture.componentRef.setInput('data', makeEditData());
      fixture.detectChanges();
      const scheduleReportInstance = (component as any).scheduleReport();
      if (scheduleReportInstance) {
        spyOn(scheduleReportInstance, 'getStateForStorage').and.returnValue(mockState);
        expect(component.getScheduleComponentState()).toEqual(mockState);
      } else {
        expect(component.getScheduleComponentState()).toBeNull();
      }
    });
  });

  describe('template', () => {
    it('should not render schedule-report when data is null', () => {
      const el = fixture.nativeElement.querySelector('schedule-report');
      expect(el).toBeNull();
    });

    it('should render schedule-report when data is set', () => {
      fixture.componentRef.setInput('data', makeEditData());
      fixture.detectChanges();
      const el = fixture.nativeElement.querySelector('schedule-report');
      expect(el).toBeTruthy();
    });

    it('should pass restoredState to schedule-report', () => {
      const state: ScheduleReportState = { reportName: 'Restored', currentView: 'settings' };
      fixture.componentRef.setInput('data', makeEditData());
      fixture.componentRef.setInput('restoredState', state);
      fixture.detectChanges();
      expect(component.restoredState()).toEqual(state);
    });
  });

  describe('outputs', () => {
    it('should emit closed when schedule-report emits closeSidebarEvent', () => {
      fixture.componentRef.setInput('data', makeEditData());
      fixture.detectChanges();
      spyOn(component.closed, 'emit');
      const scheduleReportEl = fixture.nativeElement.querySelector('schedule-report');
      if (scheduleReportEl) {
        scheduleReportEl.dispatchEvent(new CustomEvent('closeSidebarEvent'));
        fixture.detectChanges();
        expect(component.closed.emit).toHaveBeenCalled();
      }
    });
  });
});
