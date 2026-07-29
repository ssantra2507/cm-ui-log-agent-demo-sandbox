import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { Component, NO_ERRORS_SCHEMA } from '@angular/core';

import { ScheduleReportComponent } from './schedule-report.component';
import { ReportSelectionCriteriaComponent } from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

const mockScheduledReportService = {
  scheduleReport: jasmine.createSpy('scheduleReport').and.returnValue(of(123)),
  insertIndicatorGraphData: jasmine.createSpy('insertIndicatorGraphData').and.returnValue(of(123)),
  insertIndicatorProfileData: jasmine.createSpy('insertIndicatorProfileData').and.returnValue(of(123)),
};

const mockScheduleReportingService = {
  // Return null to simulate no server time offset, so tests use client date/time directly
  serverTimeGet: jasmine.createSpy('serverTimeGet').and.returnValue(of(null)),
  reporTrackReportIsNameUnique: jasmine.createSpy('reporTrackReportIsNameUnique').and.returnValue(of(true)),
  userDefnCheckMailID: jasmine.createSpy('userDefnCheckMailID').and.returnValue(of(true)),
  stdReportStart: jasmine.createSpy('stdReportStart').and.returnValue(of({ MessageError: '' })),
  schedReportMaint: jasmine.createSpy('schedReportMaint').and.returnValue(of({ Items: [] })),
};

const mockToastService = {
  genericToast: jasmine.createSpy('genericToast'),
  ErrorToast: jasmine.createSpy('ErrorToast'),
};

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 1 }),
  getSessionId: jasmine.createSpy('getSessionId').and.returnValue(99),
};

const mockCoreService = {
  dictItemGet: jasmine.createSpy('dictItemGet').and.returnValue(of([])),
};

const mockDictionaryService = {
  // Add any methods that might be called from CmCoreModule components
};

// The real selection-criteria child pulls in a deep service graph (ParameterProcessorService ->
// ReporTrackService -> PatientService ...). These navigation tests only need the child to exist
// as a queryable viewChild, so swap in a lightweight stub with the same selector.
@Component({
  selector: 'cm-report-selection-criteria',
  standalone: true,
  template: '',
})
class StubReportSelectionCriteriaComponent {
  public isValid = (): boolean => true;
  public buildPayload = (): unknown => ({ parameters: [], predefined: [] });
  public buildSnapshot = (): unknown => ({});
}

describe('ScheduleReportComponent', () => {
  let component: ScheduleReportComponent;
  let fixture: ComponentFixture<ScheduleReportComponent>;

  beforeEach(async () => {
    mockScheduledReportService.scheduleReport.calls.reset();
    mockScheduledReportService.scheduleReport.and.returnValue(of(123));
    mockScheduledReportService.insertIndicatorGraphData.calls.reset();
    mockScheduledReportService.insertIndicatorGraphData.and.returnValue(of(123));
    mockScheduledReportService.insertIndicatorProfileData.calls.reset();
    mockScheduledReportService.insertIndicatorProfileData.and.returnValue(of(123));
    mockScheduleReportingService.serverTimeGet.calls.reset();
    mockScheduleReportingService.serverTimeGet.and.returnValue(of(null));
    mockScheduleReportingService.reporTrackReportIsNameUnique.calls.reset();
    mockScheduleReportingService.reporTrackReportIsNameUnique.and.returnValue(of(true));
    mockScheduleReportingService.userDefnCheckMailID.calls.reset();
    mockScheduleReportingService.stdReportStart.calls.reset();
    mockScheduleReportingService.stdReportStart.and.returnValue(of({ MessageError: '' }));
    mockScheduleReportingService.userDefnCheckMailID.and.returnValue(of(true));
    mockScheduleReportingService.schedReportMaint.calls.reset();
    mockScheduleReportingService.schedReportMaint.and.returnValue(of({ Items: [] }));
    mockToastService.genericToast.calls.reset();
    mockToastService.ErrorToast.calls.reset();

    await TestBed.configureTestingModule({
      imports: [ScheduleReportComponent, HttpClientTestingModule, CmCoreModule],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: ScheduleReportingService, useValue: mockScheduleReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: DictionaryService, useValue: mockDictionaryService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // Swap the heavy selection-criteria child for a stub so its service graph is never resolved.
      .overrideComponent(ScheduleReportComponent, {
        remove: { imports: [ReportSelectionCriteriaComponent] },
        add: { imports: [StubReportSelectionCriteriaComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ScheduleReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('user-report mode', () => {
    it('should report isUserReport=true when scheduleType is user-report', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.detectChanges();
      expect(component.isUserReport()).toBeTrue();
    });

    it('should report isUserReport=false for graph and profile', () => {
      fixture.componentRef.setInput('scheduleType', 'graph');
      fixture.detectChanges();
      expect(component.isUserReport()).toBeFalse();

      fixture.componentRef.setInput('scheduleType', 'profile');
      fixture.detectChanges();
      expect(component.isUserReport()).toBeFalse();
    });

    it('should jump straight to criteria view when scheduleType=user-report', () => {
      // The entry redirect only fires once report data is available (reportDefinition or a
      // group) and the report has a selection-criteria step (a prompt-for-values param here).
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', {
        Parameters: [{ OID: 1, DisplayName: 'P1', PromptForValues: true }],
      });
      fixture.detectChanges();
      expect(component.currentView()).toBe('criteria');
    });

    it('should keep general view as the entry point for graph mode', () => {
      // graph is the default; ensure the user-report effect did not flip to criteria
      expect(component.currentView()).toBe('general');
    });

    it('should seed reportNameCtrl from initialReportName when in user-report mode', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('initialReportName', 'My Report');
      fixture.detectChanges();
      expect(component.reportNameCtrl.value).toBe('My Report');
    });

    it('should not overwrite reportNameCtrl with initialReportName outside user-report mode', () => {
      // graph mode: user-report seed effect is gated on isUserReport, so the field
      // remains empty unless the user types into it.
      fixture.componentRef.setInput('initialReportName', 'My Report');
      fixture.detectChanges();
      expect(component.reportNameCtrl.value).toBe('');
    });
  });

  describe('reportParameters computed', () => {
    it('should default to empty array when reportDefinition is null', () => {
      expect(component.reportParameters()).toEqual([]);
    });

    it('should expose Parameters from reportDefinition input', () => {
      fixture.componentRef.setInput('reportDefinition', {
        Parameters: [
          { OID: 1, DisplayName: 'P1' },
          { OID: 2, DisplayName: 'P2' },
        ],
      });
      fixture.detectChanges();
      expect(component.reportParameters().length).toBe(2);
    });
  });

  describe('scheduleButtonText', () => {
    it('should return "Schedule graph" for graph mode (default)', () => {
      expect(component.scheduleButtonText()).toBe('Schedule graph');
    });

    it('should return "Schedule profile" for profile mode', () => {
      fixture.componentRef.setInput('scheduleType', 'profile');
      fixture.detectChanges();
      expect(component.scheduleButtonText()).toBe('Schedule profile');
    });

    it('should return "Schedule report" for user-report mode', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.detectChanges();
      expect(component.scheduleButtonText()).toBe('Schedule report');
    });
  });

  describe('view navigation', () => {
    // A prompt-for-values (non-date) param makes hasSelectionCriteria() true so the
    // criteria step is part of the flow; it is not a date range, so hasDateParameters()
    // stays false and onCriteriaContinue advances straight to settings.
    const promptParamDef = { Parameters: [{ OID: 1, DisplayName: 'P1', PromptForValues: true }] };

    it('onCriteriaContinue should advance to settings view', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', promptParamDef);
      fixture.detectChanges();
      // No real criteria child renders under NO_ERRORS_SCHEMA — stub a valid ref so the
      // guard in onCriteriaContinue passes.
      (component as any).selectionCriteriaRef = () => ({
        isValid: () => true,
        buildPayload: () => ({ parameters: [], predefined: [] }),
        buildSnapshot: () => ({}),
      });
      component.currentView.set('criteria');
      component.onCriteriaContinue();
      expect(component.currentView()).toBe('settings');
    });

    it('onBack should return to criteria view in user-report mode', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', promptParamDef);
      fixture.detectChanges();
      component.currentView.set('settings');
      component.onBack();
      expect(component.currentView()).toBe('criteria');
    });

    it('onBack should return to general view in graph mode', () => {
      // default scheduleType=graph, currentView starts at 'general'.
      component.currentView.set('settings');
      component.onBack();
      expect(component.currentView()).toBe('general');
    });
  });

  describe('closeSidebar', () => {
    it('should emit closeSidebarEvent', () => {
      const spy = spyOn(component.closeSidebarEvent, 'emit');
      component.closeSidebar();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onScheduleGraph (save)', () => {
    const fillSettings = () => {
      component.reportNameCtrl.setValue('NIGHTLY_GRAPH');
      component.startDateCtrl.setValue('06/09/2026');
      component.startTimeCtrl.setValue('08:00 AM');
      component.recipients.set([{ id: 5, name: 'Jane', sendEmail: true, hasEmail: true }]);
    };

    it('should not call the service when settings form is invalid', () => {
      component.onScheduleGraph();
      expect(mockScheduledReportService.scheduleReport).not.toHaveBeenCalled();
    });

    it('should warn and not save when there are no recipients', () => {
      fillSettings();
      component.recipients.set([]);
      component.onScheduleGraph();
      expect(mockScheduledReportService.scheduleReport).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(jasmine.any(String), jasmine.any(String), 'error');
    });

    it('should send IndGraph report type and a descriptor param row for graph mode', () => {
      fillSettings();
      component.onScheduleGraph();
      const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(req.reportType).toBe('IndGraph');
      expect(req.params?.length).toBe(1);
      expect(req.params[0].ReportType).toBe('IndGraph');
      expect(req.params[0].ProductAccess).toBe('Credentialling');
      expect(req.recipients).toEqual([{ id: 5, name: 'Jane', sendEmail: true }]);
    });

    it('should send IndProfile report type for profile mode', () => {
      fixture.componentRef.setInput('scheduleType', 'profile');
      fixture.detectChanges();
      fillSettings();
      component.onScheduleGraph();
      const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(req.reportType).toBe('IndProfile');
    });

    it('should normalize ReporTrack descriptor to "ReporTrack" and carry no params for user reports', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportType', 'ReporTrack Document');
      fixture.componentRef.setInput('initialReportName', 'MY_USER_REPORT');
      fixture.componentRef.setInput('reportDefinition', { Name: 'UNDERLYING_RPT' });
      fixture.detectChanges();
      component.startDateCtrl.setValue('06/09/2026');
      component.startTimeCtrl.setValue('08:00 AM');
      component.recipients.set([{ id: 5, name: 'Jane', sendEmail: false, hasEmail: false }]);

      component.onScheduleGraph();
      const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(req.reportType).toBe('ReporTrack');
      expect(req.reportName).toBe('UNDERLYING_RPT');
      expect(req.userReportName).toBe('MY_USER_REPORT');
      expect(req.params).toBeUndefined();
      expect(req.reportGroup).toBeFalsy();
    });

    it('should use the group name and group report names for ReporTrack Group', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportType', 'ReporTrack Group');
      fixture.componentRef.setInput('initialReportName', 'MY_GROUP_REPORT');
      fixture.componentRef.setInput('groupName', 'GROUP_KEY');
      fixture.componentRef.setInput('groupItemDefinitions', [
        { reportOID: 1, reportName: 'ITEM_A', parameters: [] },
        { reportOID: 2, reportName: 'ITEM_B', parameters: [] },
      ]);
      fixture.detectChanges();
      component.startDateCtrl.setValue('06/09/2026');
      component.startTimeCtrl.setValue('08:00 AM');
      component.recipients.set([{ id: 5, name: 'Jane', sendEmail: false, hasEmail: false }]);

      component.onScheduleGraph();
      const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(req.reportType).toBe('ReporTrack');
      expect(req.reportName).toBe('GROUP_KEY');
      expect(req.reportGroup).toBeTrue();
      expect(req.groupReportNames).toEqual(['ITEM_A', 'ITEM_B']);
    });

    it('should emit scheduled with the returned OID and close on success', () => {
      const scheduledSpy = spyOn(component.scheduled, 'emit');
      const closeSpy = spyOn(component.closeSidebarEvent, 'emit');
      fillSettings();
      component.onScheduleGraph();
      expect(scheduledSpy).toHaveBeenCalledWith(123);
      expect(closeSpy).toHaveBeenCalled();
      expect(component.isSaving()).toBeFalse();
    });

    it('should surface an error toast and clear saving state on failure', () => {
      mockScheduledReportService.scheduleReport.and.returnValue(throwError(() => new Error('boom')));
      fillSettings();
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(jasmine.any(String), jasmine.any(String), 'error');
      expect(component.isSaving()).toBeFalse();
    });
  });

  // ─── getStateForStorage ───────────────────────────────────────────────────

  describe('getStateForStorage', () => {
    it('should return a snapshot with current form values', () => {
      component.reportNameCtrl.setValue('My Report');
      component.startDateCtrl.setValue('06/01/2026');
      component.startTimeCtrl.setValue('09:00 AM');
      component.dateSettings.set('auto');
      component.setupRecurrence.set(true);
      component.currentView.set('settings');

      const state = component.getStateForStorage();

      expect(state.reportName).toBe('My Report');
      expect(state.startDate).toBe('06/01/2026');
      expect(state.startTime).toBe('09:00 AM');
      expect(state.dateSettings).toBe('auto');
      expect(state.setupRecurrence).toBeTrue();
      expect(state.currentView).toBe('settings');
    });

    it('should include recipients in the snapshot', () => {
      component.recipients.set([{ id: 1, name: 'Alice', sendEmail: true, hasEmail: true }]);

      const state = component.getStateForStorage();

      expect(state.recipients).toEqual([{ id: 1, name: 'Alice', sendEmail: true, hasEmail: true }]);
    });

    it('should return general view when currentView is general (default)', () => {
      const state = component.getStateForStorage();
      expect(state.currentView).toBe('general');
    });

    it('should include the submitted flags so validation errors persist across pill switches', () => {
      component.generalSubmitted.set(true);
      component.settingsSubmitted.set(true);

      const state = component.getStateForStorage();

      expect(state.generalSubmitted).toBeTrue();
      expect(state.settingsSubmitted).toBeTrue();
    });

    it('should include capturedDateRangesMap as a plain object so "Last N days" survives a pill switch', () => {
      (component as any).capturedDateRangesMap.set(new Map([['1', { start: '6/15/2025', end: '6/18/2025' }]]));

      const state = component.getStateForStorage();

      expect(state.capturedDateRangesMap).toEqual({ '1': { start: '6/15/2025', end: '6/18/2025' } });
    });

    it('should include lastDaysMap and expandedParamKeys (as an array) in the snapshot', () => {
      component.setLastDaysValue('1', 45);
      component.toggleParamAccordion('1');

      const state = component.getStateForStorage();

      expect(state.lastDaysMap).toEqual({ '1': 45 });
      expect(state.expandedParamKeys).toEqual(['1']);
    });

    it('should include the recurrence panel signals in the snapshot', () => {
      component.setupRecurrence.set(true);
      component.relativeToSelectedDateMap.set({ '1': true });
      component.monthlyRelativeMap.set({ '1': true });
      component.recurrenceTab.set('weekly');
      component.weekly.set({ every: 2, days: ['Monday', 'Friday'] });
      component.recurrenceEnd.set({ type: 'by', afterCount: 1 });
      component.endByDateCtrl.setValue('12/31/2026');

      const state = component.getStateForStorage();

      expect(state.relativeToSelectedDateMap).toEqual({ '1': true });
      expect(state.monthlyRelativeMap).toEqual({ '1': true });
      expect(state.recurrenceTab).toBe('weekly');
      expect(state.weekly).toEqual({ every: 2, days: ['Monday', 'Friday'] });
      expect(state.recurrenceEnd).toEqual({ type: 'by', afterCount: 1 });
      expect(state.endByDate).toBe('12/31/2026');
      expect(state.daily).toEqual({ type: 'every', every: 1 });
      expect(state.monthly).toEqual({ type: 'day', day: 1, every: 1, week: 'First', weekDay: 'Monday', weekEvery: 1 });
      expect(state.yearly).toEqual({
        type: 'month',
        month: 'January',
        day: 1,
        week: 'First',
        weekDay: 'Monday',
        weekMonth: 'January',
      });
    });
  });

  // ─── restoreState ─────────────────────────────────────────────────────────

  describe('restoreState', () => {
    it('should restore reportName into the form control', () => {
      component.restoreState({ reportName: 'Restored Report' });
      expect(component.reportNameCtrl.value).toBe('Restored Report');
    });

    it('should restore startDate and startTime', () => {
      component.restoreState({ startDate: '07/01/2026', startTime: '10:30 AM' });
      expect(component.startDateCtrl.value).toBe('07/01/2026');
      expect(component.startTimeCtrl.value).toBe('10:30 AM');
    });

    it('should restore the saved dateSettings value', () => {
      component.restoreState({ dateSettings: 'auto' });
      expect(component.dateSettings()).toBe('auto');
    });

    it('should default dateSettings to "keep" when state omits it', () => {
      component.dateSettings.set('auto');
      component.restoreState({});
      expect(component.dateSettings()).toBe('keep');
    });

    it('should restore recipients signal', () => {
      const recipients = [{ id: 3, name: 'Bob', sendEmail: false, hasEmail: false }];
      component.restoreState({ recipients });
      expect(component.recipients()).toEqual(recipients);
    });

    it('should default recipients to empty array when not provided', () => {
      component.recipients.set([{ id: 1, name: 'Alice', sendEmail: true, hasEmail: true }]);
      component.restoreState({});
      expect(component.recipients()).toEqual([]);
    });

    it('should restore setupRecurrence signal', () => {
      component.restoreState({ setupRecurrence: true });
      expect(component.setupRecurrence()).toBeTrue();
    });

    it('should restore currentView signal', () => {
      component.restoreState({ currentView: 'criteria' });
      expect(component.currentView()).toBe('criteria');
    });

    it('should default currentView to "general" when not provided', () => {
      component.currentView.set('settings');
      component.restoreState({});
      expect(component.currentView()).toBe('general');
    });

    it('should do nothing and not throw when called with null', () => {
      expect(() => component.restoreState(null as any)).not.toThrow();
    });

    it('should restore capturedDateRangesMap as a Map after a pill switch', () => {
      component.restoreState({ capturedDateRangesMap: { '1': { start: '6/15/2025', end: '6/18/2025' } } });

      const restored = (component as any).capturedDateRangesMap() as Map<string, { start: string; end: string }>;
      expect(restored.get('1')).toEqual({ start: '6/15/2025', end: '6/18/2025' });
    });

    it('should skip setting reportName when not provided in state', () => {
      component.reportNameCtrl.setValue('Existing');
      component.restoreState({ startDate: '01/2026' });
      expect(component.reportNameCtrl.value).toBe('Existing');
    });

    it('should restore the submitted flags so validation errors reappear', () => {
      component.restoreState({ generalSubmitted: true, settingsSubmitted: true });
      expect(component.generalSubmitted()).toBeTrue();
      expect(component.settingsSubmitted()).toBeTrue();
    });

    it('should default the submitted flags to false when not provided', () => {
      component.generalSubmitted.set(true);
      component.settingsSubmitted.set(true);
      component.restoreState({});
      expect(component.generalSubmitted()).toBeFalse();
      expect(component.settingsSubmitted()).toBeFalse();
    });

    it('should restore lastDaysMap and expandedParamKeys (as a Set)', () => {
      component.restoreState({ lastDaysMap: { '1': 45 }, expandedParamKeys: ['1', '2'] });
      expect(component.getLastDaysValue('1')).toBe(45);
      expect(component.isParamExpanded('1')).toBeTrue();
      expect(component.isParamExpanded('2')).toBeTrue();
      expect(component.isParamExpanded('3')).toBeFalse();
    });

    it('should default lastDaysMap/expandedParamKeys to empty when not provided', () => {
      component.setLastDaysValue('1', 10);
      component.toggleParamAccordion('1');
      component.restoreState({});
      expect(component.getLastDaysValue('1')).toBe(10);
      expect(component.isParamExpanded('1')).toBeTrue();
    });

    it('should restore the recurrence panel signals', () => {
      component.restoreState({
        setupRecurrence: true,
        relativeToSelectedDateMap: { '1': true },
        monthlyRelativeMap: { '1': true },
        recurrenceTab: 'monthly',
        daily: { type: 'weekday', every: 3 },
        weekly: { every: 2, days: ['Tuesday'] },
        monthly: { type: 'weekday', day: 5, every: 1, week: 'Second', weekDay: 'Friday', weekEvery: 2 },
        yearly: { type: 'weekday', month: 'March', day: 1, week: 'Last', weekDay: 'Sunday', weekMonth: 'June' },
        recurrenceEnd: { type: 'after', afterCount: 7 },
        endByDate: '01/01/2027',
      });

      expect(component.setupRecurrence()).toBeTrue();
      expect(component.relativeToSelectedDateMap()).toEqual({ '1': true });
      expect(component.monthlyRelativeMap()).toEqual({ '1': true });
      expect(component.recurrenceTab()).toBe('monthly');
      expect(component.daily()).toEqual({ type: 'weekday', every: 3 });
      expect(component.weekly()).toEqual({ every: 2, days: ['Tuesday'] });
      expect(component.monthly()).toEqual({
        type: 'weekday',
        day: 5,
        every: 1,
        week: 'Second',
        weekDay: 'Friday',
        weekEvery: 2,
      });
      expect(component.yearly()).toEqual({
        type: 'weekday',
        month: 'March',
        day: 1,
        week: 'Last',
        weekDay: 'Sunday',
        weekMonth: 'June',
      });
      expect(component.recurrenceEnd()).toEqual({ type: 'after', afterCount: 7 });
      expect(component.endByDateCtrl.value).toBe('01/01/2027');
    });

    it('should default recurrence signals to their initial values when not provided', () => {
      component.setupRecurrence.set(true);
      component.relativeToSelectedDateMap.set({ '1': true });
      component.recurrenceTab.set('yearly');
      component.restoreState({});
      expect(component.setupRecurrence()).toBeFalse();
      expect(component.relativeToSelectedDateMap()).toEqual({});
      expect(component.recurrenceTab()).toBe('daily');
    });
  });

  // ─── resetState clears recurrence + last-days state ───────────────────────

  describe('resetState (recurrence + date-settings fields)', () => {
    it('resets recurrence panel signals, lastDaysMap, and endByDateCtrl to defaults', () => {
      component.recurrenceTab.set('yearly');
      component.daily.set({ type: 'weekend', every: 5 });
      component.weekly.set({ every: 3, days: ['Sunday'] });
      component.monthly.set({ type: 'weekday', day: 9, every: 4, week: 'Third', weekDay: 'Tuesday', weekEvery: 2 });
      component.yearly.set({
        type: 'weekday',
        month: 'May',
        day: 2,
        week: 'Fourth',
        weekDay: 'Wednesday',
        weekMonth: 'April',
      });
      component.recurrenceEnd.set({ type: 'by', afterCount: 9 });
      component.endByDateCtrl.setValue('05/05/2027');
      component.setLastDaysValue('1', 99);

      component.resetState();

      expect(component.recurrenceTab()).toBe('weekly');
      expect(component.daily()).toEqual({ type: 'every', every: 1 });
      expect(component.weekly()).toEqual({ every: 1, days: [] });
      expect(component.monthly()).toEqual({
        type: 'day',
        day: 1,
        every: 1,
        week: 'First',
        weekDay: 'Monday',
        weekEvery: 1,
      });
      expect(component.yearly()).toEqual({
        type: 'month',
        month: 'January',
        day: 1,
        week: 'First',
        weekDay: 'Monday',
        weekMonth: 'January',
      });
      expect(component.recurrenceEnd()).toEqual({ type: 'after', afterCount: 10 });
      expect(component.endByDateCtrl.value).toBe('');
      expect(component.getLastDaysValue('1')).toBeNull();
    });
  });

  describe('recurrence pattern handlers', () => {
    it('onRecurrenceTabSelect maps tab names to the recurrenceTab signal and ignores unknown names', () => {
      component.onRecurrenceTabSelect({ detail: { name: 'Monthly' } });
      expect(component.recurrenceTab()).toBe('monthly');

      component.onRecurrenceTabSelect({ detail: { name: 'Yearly' } });
      expect(component.recurrenceTab()).toBe('yearly');

      component.onRecurrenceTabSelect({ detail: { name: 'Unknown' } });
      expect(component.recurrenceTab()).toBe('yearly');

      component.onRecurrenceTabSelect({});
      expect(component.recurrenceTab()).toBe('yearly');
    });

    it('onDailyEveryChange updates only for valid values >= 1', () => {
      component.onDailyEveryChange(5);
      expect(component.daily().every).toBe(5);

      component.onDailyEveryChange(0);
      expect(component.daily().every).toBe(5);

      component.onDailyEveryChange(NaN);
      expect(component.daily().every).toBe(5);
    });

    it('onWeeklyEveryChange updates only for valid values >= 1', () => {
      component.onWeeklyEveryChange(3);
      expect(component.weekly().every).toBe(3);

      component.onWeeklyEveryChange(0);
      expect(component.weekly().every).toBe(3);
    });

    it('toggleWeekDay adds then removes a day', () => {
      component.toggleWeekDay('Monday');
      expect(component.weekly().days).toEqual(['Monday']);

      component.toggleWeekDay('Monday');
      expect(component.weekly().days).toEqual([]);
    });

    it('onMonthlyDayChange, onMonthlyEveryChange, onMonthlyWeekEveryChange update only for valid values', () => {
      component.onMonthlyDayChange(15);
      expect(component.monthly().day).toBe(15);
      component.onMonthlyDayChange(0);
      expect(component.monthly().day).toBe(15);

      component.onMonthlyEveryChange(6);
      expect(component.monthly().every).toBe(6);
      component.onMonthlyEveryChange(NaN);
      expect(component.monthly().every).toBe(6);

      component.onMonthlyWeekEveryChange(4);
      expect(component.monthly().weekEvery).toBe(4);
      component.onMonthlyWeekEveryChange(0);
      expect(component.monthly().weekEvery).toBe(4);
    });

    it('onYearlyDayChange updates only for valid values >= 1', () => {
      component.onYearlyDayChange(20);
      expect(component.yearly().day).toBe(20);
      component.onYearlyDayChange(0);
      expect(component.yearly().day).toBe(20);
    });

    it('onEndAfterChange updates only for valid values >= 1', () => {
      component.onEndAfterChange(25);
      expect(component.recurrenceEnd().afterCount).toBe(25);
      component.onEndAfterChange(0);
      expect(component.recurrenceEnd().afterCount).toBe(25);
    });

    it('hasMissingRecurrenceFields blocks the Weekly tab when no day is selected', () => {
      const hasMissing = (): boolean => (component as any).hasMissingRecurrenceFields();
      component.onSetupRecurrenceChange(true);
      component.recurrenceTab.set('weekly');
      component.weekly.update((s) => ({ ...s, days: [] }));
      expect(hasMissing()).toBeTrue();

      component.weekly.update((s) => ({ ...s, days: ['Monday'] }));
      expect(hasMissing()).toBeFalse();
    });

    it('onRelativeToSelectedDateChange clears monthlyRelative when turned off, keyed per param', () => {
      component.setMonthlyRelative('1', true);
      component.onRelativeToSelectedDateChange('1', false);
      expect(component.getRelativeToSelectedDate('1')).toBeFalse();
      expect(component.getMonthlyRelative('1')).toBeFalse();

      component.onRelativeToSelectedDateChange('1', true);
      expect(component.getRelativeToSelectedDate('1')).toBeTrue();
      // A different key is unaffected — confirms the state is per-param, not shared.
      expect(component.getRelativeToSelectedDate('2')).toBeFalse();
    });

    it('onSetupRecurrenceChange returns early when toggled off', () => {
      component.onSetupRecurrenceChange(false);
      expect(component.setupRecurrence()).toBeFalse();
      expect(component.weekly().days).toEqual([]);
      expect(component.endByDateCtrl.value).toBe('');
    });

    it('onSetupRecurrenceChange seeds start-date weekday and End-by date when empty', () => {
      // 6/17/2026 is a Wednesday; +63 days = 8/19/2026
      component.startDateCtrl.setValue('6/17/2026');
      component.onSetupRecurrenceChange(true);

      expect(component.setupRecurrence()).toBeTrue();
      expect(component.weekly().days).toEqual(['Wednesday']);
      expect(component.endByDateCtrl.value).toBe('8/19/2026');
    });

    it('onSetupRecurrenceChange preserves already-populated weekday and End-by values', () => {
      component.startDateCtrl.setValue('6/17/2026');
      component.weekly.set({ every: 1, days: ['Friday'] });
      component.endByDateCtrl.setValue('12/31/2026');

      component.onSetupRecurrenceChange(true);

      expect(component.weekly().days).toEqual(['Friday']);
      expect(component.endByDateCtrl.value).toBe('12/31/2026');
    });

    it('onSetupRecurrenceChange falls back to current date when start date is empty', () => {
      component.startDateCtrl.setValue('');
      component.onSetupRecurrenceChange(true);

      expect(component.weekly().days.length).toBe(1);
      expect(component.endByDateCtrl.value).not.toBe('');
    });

    it('onSetupRecurrenceChange seeds Monthly/Yearly patterns from the start date on first open', () => {
      // 6/17/2026 is a Wednesday; the 17th is the 3rd week -> "Third".
      component.startDateCtrl.setValue('6/17/2026');
      component.onSetupRecurrenceChange(true);

      expect(component.monthly()).toEqual({
        type: 'day',
        day: 17,
        every: 1,
        week: 'Third',
        weekDay: 'Wednesday',
        weekEvery: 1,
      });
      expect(component.yearly()).toEqual({
        type: 'month',
        month: 'June',
        day: 17,
        week: 'Third',
        weekDay: 'Wednesday',
        weekMonth: 'June',
      });
    });

    it('onSetupRecurrenceChange maps a day in the last week of the month to "Last"', () => {
      // 6/29/2026 -> ceil(29/7) = 5 -> collapses to "Last".
      component.startDateCtrl.setValue('6/29/2026');
      component.onSetupRecurrenceChange(true);

      expect(component.monthly().week).toBe('Last');
      expect(component.yearly().week).toBe('Last');
    });

    it('onSetupRecurrenceChange does not reseed Monthly/Yearly when toggled off then on again', () => {
      component.startDateCtrl.setValue('6/17/2026');
      component.onSetupRecurrenceChange(true);

      // User edits the monthly pattern, toggles the panel off, then back on.
      component.monthly.update((s) => ({ ...s, day: 5, week: 'First' }));
      component.onSetupRecurrenceChange(false);
      component.startDateCtrl.setValue('8/22/2026'); // change start date too
      component.onSetupRecurrenceChange(true);

      expect(component.monthly().day).toBe(5);
      expect(component.monthly().week).toBe('First');
    });

    it('resetState re-arms the one-shot seed so a fresh open reseeds Monthly/Yearly', () => {
      component.startDateCtrl.setValue('6/17/2026');
      component.onSetupRecurrenceChange(true);
      component.resetState();

      component.startDateCtrl.setValue('8/22/2026'); // 8/22/2026 is a Saturday, 4th week
      component.onSetupRecurrenceChange(true);

      expect(component.monthly().day).toBe(22);
      expect(component.monthly().weekDay).toBe('Saturday');
      expect(component.yearly().month).toBe('August');
    });

    it('restoreState suppresses reseeding so restored Monthly/Yearly patterns survive', () => {
      component.restoreState({
        setupRecurrence: true,
        monthly: { type: 'weekday', day: 5, every: 2, week: 'Second', weekDay: 'Friday', weekEvery: 3 },
      });
      component.startDateCtrl.setValue('6/17/2026');
      component.onSetupRecurrenceChange(true);

      expect(component.monthly()).toEqual({
        type: 'weekday',
        day: 5,
        every: 2,
        week: 'Second',
        weekDay: 'Friday',
        weekEvery: 3,
      });
    });

    describe('auto-filling Start date/time on recurrence toggle', () => {
      afterEach(() => {
        jasmine.clock().uninstall();
      });

      it('fills blank Start date/time with the current date/time when toggled on', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2026, 5, 17, 14, 5)); // 6/17/2026 2:05 PM

        component.onSetupRecurrenceChange(true);

        expect(component.startDateCtrl.value).toBe('6/17/2026');
        expect(component.startTimeCtrl.value).toBe('2:05 PM');
      });

      it('does not overwrite an already-populated Start date/time when toggled on', () => {
        component.startDateCtrl.setValue('1/1/2027');
        component.startTimeCtrl.setValue('9:00 AM');

        component.onSetupRecurrenceChange(true);

        expect(component.startDateCtrl.value).toBe('1/1/2027');
        expect(component.startTimeCtrl.value).toBe('9:00 AM');
      });

      it('clears Start date/time when toggled off after being auto-filled', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2026, 5, 17, 14, 5));

        component.onSetupRecurrenceChange(true);
        component.onSetupRecurrenceChange(false);

        expect(component.startDateCtrl.value).toBe('');
        expect(component.startTimeCtrl.value).toBe('');
      });

      it('preserves a user-entered Start date/time when toggled off', () => {
        component.startDateCtrl.setValue('1/1/2027');
        component.startTimeCtrl.setValue('9:00 AM');

        component.onSetupRecurrenceChange(true);
        component.onSetupRecurrenceChange(false);

        expect(component.startDateCtrl.value).toBe('1/1/2027');
        expect(component.startTimeCtrl.value).toBe('9:00 AM');
      });

      it('stops treating an auto-filled value as auto-filled once the user edits it', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2026, 5, 17, 14, 5));

        component.onSetupRecurrenceChange(true);
        component.startDateCtrl.setValue('12/25/2026');
        component.startTimeCtrl.setValue('11:30 PM');
        component.onSetupRecurrenceChange(false);

        expect(component.startDateCtrl.value).toBe('12/25/2026');
        expect(component.startTimeCtrl.value).toBe('11:30 PM');
      });

      it('resetState clears the auto-filled tracking so a fresh open can auto-fill again', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date(2026, 5, 17, 14, 5));

        component.onSetupRecurrenceChange(true);
        component.resetState();

        jasmine.clock().mockDate(new Date(2027, 0, 1, 8, 0)); // 1/1/2027 8:00 AM
        component.onSetupRecurrenceChange(true);
        component.onSetupRecurrenceChange(false);

        expect(component.startDateCtrl.value).toBe('');
        expect(component.startTimeCtrl.value).toBe('');
      });
    });
  });

  describe('radio button isolation', () => {
    const getRadios = (f: ComponentFixture<ScheduleReportComponent>) =>
      f.debugElement.queryAll(By.css('input[type="radio"]')).map((de) => de.nativeElement as HTMLInputElement);

    const getLabels = (f: ComponentFixture<ScheduleReportComponent>) =>
      f.debugElement.queryAll(By.css('label.radio-text')).map((de) => de.nativeElement as HTMLLabelElement);

    it('should scope radio name to "dateSettings-graph" in graph mode', () => {
      // default scheduleType is graph
      fixture.detectChanges();
      const radios = getRadios(fixture);
      expect(radios.length).toBe(2);
      radios.forEach((r) => expect(r.name).toBe('dateSettings-graph'));
    });

    it('should scope radio name to "dateSettings-profile" in profile mode', () => {
      fixture.componentRef.setInput('scheduleType', 'profile');
      fixture.detectChanges();
      const radios = getRadios(fixture);
      radios.forEach((r) => expect(r.name).toBe('dateSettings-profile'));
    });

    it('should scope radio ids to include scheduleType so graph and profile do not collide', () => {
      fixture.detectChanges();
      const radios = getRadios(fixture);
      const ids = radios.map((r) => r.id);
      expect(ids).toContain('fixed-dates-graph');
      expect(ids).toContain('last-days-graph');
      expect(ids).not.toContain('fixed-dates-profile');
      expect(ids).not.toContain('last-days-profile');
    });

    it('should have label[for] matching scoped radio ids', () => {
      fixture.detectChanges();
      const labels = getLabels(fixture);
      const fors = labels.map((l) => l.htmlFor);
      expect(fors).toContain('fixed-dates-graph');
      expect(fors).toContain('last-days-graph');
    });

    it('should check the "keep" radio by default', () => {
      fixture.detectChanges();
      const radios = getRadios(fixture);
      const keep = radios.find((r) => r.value === 'keep')!;
      const auto = radios.find((r) => r.value === 'auto')!;
      expect(keep.checked).toBeTrue();
      expect(auto.checked).toBeFalse();
    });

    it('should check the "auto" radio after onDateSettingsChange("auto")', () => {
      fixture.detectChanges();
      component.onDateSettingsChange('auto');
      fixture.detectChanges();
      const radios = getRadios(fixture);
      const keep = radios.find((r) => r.value === 'keep')!;
      const auto = radios.find((r) => r.value === 'auto')!;
      expect(auto.checked).toBeTrue();
      expect(keep.checked).toBeFalse();
    });

    it('should restore "keep" as checked after resetState', () => {
      fixture.detectChanges();
      component.onDateSettingsChange('auto');
      fixture.detectChanges();
      component.resetState();
      fixture.detectChanges();
      const radios = getRadios(fixture);
      const keep = radios.find((r) => r.value === 'keep')!;
      expect(keep.checked).toBeTrue();
    });
  });

  // ─── restoredState input effect ───────────────────────────────────────────

  describe('restoredState input', () => {
    it('should call restoreState when restoredState input is set', () => {
      const restoreSpy = spyOn(component, 'restoreState').and.callThrough();
      fixture.componentRef.setInput('restoredState', { reportName: 'From Input', currentView: 'settings' as const });
      fixture.detectChanges();
      expect(restoreSpy).toHaveBeenCalledWith(jasmine.objectContaining({ reportName: 'From Input' }));
    });

    it('should not call restoreState when restoredState is null', () => {
      const restoreSpy = spyOn(component, 'restoreState').and.callThrough();
      fixture.componentRef.setInput('restoredState', null);
      fixture.detectChanges();
      expect(restoreSpy).not.toHaveBeenCalled();
    });
  });

  // ─── buildScheduleRequest ─────────────────────────────────────────────────

  describe('buildScheduleRequest', () => {
    const recipients = [
      { id: 1, name: 'Alice', sendEmail: true, hasEmail: true },
      { id: 2, name: 'Bob', sendEmail: false, hasEmail: false },
    ];

    beforeEach(() => {
      component.reportNameCtrl.setValue('TEST_REPORT');
      component.startDateCtrl.setValue('06/15/2026');
      component.startTimeCtrl.setValue('09:30 AM');
    });

    describe('graph mode', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'graph');
        fixture.detectChanges();
        component.recipients.set(recipients);
      });

      it('should build request with IndGraph reportType', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportType).toBe('IndGraph');
      });

      it('should set reportName and userReportName to the same value', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('TEST_REPORT');
        expect(req.userReportName).toBe('TEST_REPORT');
      });

      it('should map recipients correctly with id, name, and sendEmail', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.recipients).toEqual([
          { id: 1, name: 'Alice', sendEmail: true },
          { id: 2, name: 'Bob', sendEmail: false },
        ]);
      });

      it('should include a params array with one descriptor row', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params?.length).toBe(1);
        expect(req.params![0]).toEqual({
          OID: 0,
          ProductAccess: 'Credentialling',
          ReportName: 'TEST_REPORT',
          ReportType: 'IndGraph',
          SubOID: 1,
          SessionID: 99,
          UserOID: 1,
          PatientOID: 0,
        });
      });

      it('should use startDate and startTime from form controls when server date/time are empty', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.startDate).toBe('06/15/2026');
        expect(req.startTime).toBe('09:30 AM');
      });

      it('should prefer form values when server date/time are empty', () => {
        // serverDate() and serverTime() return empty strings by default
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        // Should use form control values
        expect(req.startDate).toBe('06/15/2026');
        expect(req.startTime).toBe('09:30 AM');
      });

      it('should not include reportGroup or groupReportNames', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportGroup).toBeUndefined();
        expect(req.groupReportNames).toBeUndefined();
      });
    });

    describe('profile mode', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'profile');
        fixture.detectChanges();
      });

      it('should build request with IndProfile reportType', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportType).toBe('IndProfile');
      });

      it('should include params with IndProfile ReportType', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params![0].ReportType).toBe('IndProfile');
      });

      it('should use ProductAccess "Credentialling" in params', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params![0].ProductAccess).toBe('Credentialling');
      });

      it('should include SessionID and UserOID from auth service', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params![0].SessionID).toBe(99);
        expect(req.params![0].UserOID).toBe(1);
      });
    });

    describe('user-report mode - single report', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'user-report');
        fixture.componentRef.setInput('reportType', 'ReporTrack Document');
        fixture.componentRef.setInput('initialReportName', 'USER_RPT_NAME');
        fixture.componentRef.setInput('reportDefinition', { Name: 'UNDERLYING_REPORT' });
        fixture.detectChanges();
      });

      it('should normalize reportType to "ReporTrack"', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportType).toBe('ReporTrack');
      });

      it('should set reportName to underlying report name', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('UNDERLYING_REPORT');
      });

      it('should set userReportName to initialReportName', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.userReportName).toBe('USER_RPT_NAME');
      });

      it('should not include params array for user reports', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params).toBeUndefined();
      });

      it('should not set reportGroup flag for single reports', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportGroup).toBeFalsy();
      });

      it('should fallback to initialReportName when reportDefinition.Name is missing', () => {
        fixture.componentRef.setInput('reportDefinition', {});
        fixture.detectChanges();
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('USER_RPT_NAME');
      });

      it('should fallback to reportNameCtrl when both definition.Name and initialReportName are missing', () => {
        fixture.componentRef.setInput('reportDefinition', {});
        fixture.componentRef.setInput('initialReportName', '');
        fixture.detectChanges();
        component.reportNameCtrl.setValue('FALLBACK_NAME');
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('FALLBACK_NAME');
      });
    });

    describe('user-report mode - group report', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'user-report');
        fixture.componentRef.setInput('reportType', 'ReporTrack Group');
        fixture.componentRef.setInput('initialReportName', 'GROUP_USER_RPT');
        fixture.componentRef.setInput('groupName', 'MY_GROUP');
        fixture.componentRef.setInput('groupItemDefinitions', [
          { reportOID: 1, reportName: 'SUB_REPORT_A', parameters: [] },
          { reportOID: 2, reportName: 'SUB_REPORT_B', parameters: [] },
          { reportOID: 3, reportName: 'SUB_REPORT_C', parameters: [] },
        ]);
        fixture.detectChanges();
      });

      it('should set reportType to "ReporTrack"', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportType).toBe('ReporTrack');
      });

      it('should set reportName to groupName', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('MY_GROUP');
      });

      it('should fallback to initialReportName when groupName is empty', () => {
        fixture.componentRef.setInput('groupName', '');
        fixture.detectChanges();
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('GROUP_USER_RPT');
      });

      it('should set userReportName to initialReportName', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.userReportName).toBe('GROUP_USER_RPT');
      });

      it('should set reportGroup to true', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportGroup).toBeTrue();
      });

      it('should map groupReportNames from groupItemDefinitions', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.groupReportNames).toEqual(['SUB_REPORT_A', 'SUB_REPORT_B', 'SUB_REPORT_C']);
      });

      it('should handle empty groupItemDefinitions', () => {
        fixture.componentRef.setInput('groupItemDefinitions', []);
        fixture.detectChanges();
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.groupReportNames).toEqual([]);
      });

      it('should not include params array', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params).toBeUndefined();
      });
    });

    describe('recipient mapping', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'graph');
        fixture.detectChanges();
      });

      it('should map single recipient correctly', () => {
        component.recipients.set([{ id: 5, name: 'Charlie', sendEmail: true, hasEmail: true }]);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.recipients).toEqual([{ id: 5, name: 'Charlie', sendEmail: true }]);
      });

      it('should map multiple recipients preserving order', () => {
        component.recipients.set([
          { id: 10, name: 'David', sendEmail: false, hasEmail: false },
          { id: 20, name: 'Eve', sendEmail: true, hasEmail: true },
          { id: 30, name: 'Frank', sendEmail: false, hasEmail: true },
        ]);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.recipients).toEqual([
          { id: 10, name: 'David', sendEmail: false },
          { id: 20, name: 'Eve', sendEmail: true },
          { id: 30, name: 'Frank', sendEmail: false },
        ]);
      });

      it('should exclude hasEmail property from mapped recipients', () => {
        component.recipients.set([{ id: 7, name: 'Grace', sendEmail: true, hasEmail: true }]);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect('hasEmail' in req.recipients[0]).toBeFalse();
        expect(Object.keys(req.recipients[0])).toEqual(['id', 'name', 'sendEmail']);
      });
    });

    describe('standard-report mode', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'standard-report');
        fixture.componentRef.setInput('initialReportName', 'ACCESS LOG - CM');
        fixture.componentRef.setInput('stdReportDefinition', { Name: 'ACCESS LOG - CM', OID: 508, Fields: [] });
        fixture.detectChanges();
        component.recipients.set(recipients);
      });

      it('should set reportType to M', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportType).toBe('M');
      });

      it('should use stdReportDefinition Name as reportName', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('ACCESS LOG - CM');
      });

      it('should use initialReportName as userReportName', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.userReportName).toBe('ACCESS LOG - CM');
      });

      it('should fall back to initialReportName when stdReportDefinition Name is absent', () => {
        fixture.componentRef.setInput('stdReportDefinition', { OID: 508, Fields: [] });
        fixture.detectChanges();
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('ACCESS LOG - CM');
      });

      it('should fall back to reportNameCtrl value when both stdReportDefinition Name and initialReportName are absent', () => {
        fixture.componentRef.setInput('stdReportDefinition', { OID: 508, Fields: [] });
        fixture.componentRef.setInput('initialReportName', '');
        fixture.detectChanges();
        component.reportNameCtrl.setValue('CTRL_NAME');
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportName).toBe('CTRL_NAME');
      });

      it('should not include params array (no descriptor row)', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.params).toBeUndefined();
      });

      it('should not set reportGroup flag', () => {
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.reportGroup).toBeUndefined();
      });

      it('should report isUserReport as true for standard-report scheduleType', () => {
        expect(component.isUserReport()).toBeTrue();
      });
    });

    describe('date/time handling', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scheduleType', 'graph');
        fixture.detectChanges();
      });

      it('should use client startDate when server date is empty', () => {
        component.recipients.set(recipients);
        component.startDateCtrl.setValue('07/01/2026');
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.startDate).toBe('07/01/2026');
      });

      it('should use client startTime when server time is empty', () => {
        component.recipients.set(recipients);
        component.startTimeCtrl.setValue('02:45 PM');
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.startTime).toBe('02:45 PM');
      });

      it('should contain date and time in the request', () => {
        component.recipients.set(recipients);
        component.startDateCtrl.setValue('08/20/2026');
        component.startTimeCtrl.setValue('11:15 AM');
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.startDate).toBeTruthy();
        expect(req.startTime).toBeTruthy();
        // Verify format is preserved (updated regex to match lowercase am/pm from server)
        expect(req.startDate).toMatch(/\d{2}\/\d{2}\/\d{4}/);
        expect(req.startTime).toMatch(/\d{1,2}:\d{2}\s*(AM|PM|a\.m\.|p\.m\.)/i);
      });

      it('should build valid request with all required date/time fields', () => {
        component.recipients.set(recipients);
        component.onScheduleGraph();
        const req = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
        expect(req.startDate).toBe('06/15/2026');
        expect(req.startTime).toBe('09:30 AM');
      });
    });
  });

  // ── payloadLoading guard on onScheduleSettings ─────────────────────────────

  describe('payloadLoading guard', () => {
    it('should not advance to settings view when payloadLoading is true', () => {
      fixture.componentRef.setInput('payloadLoading', true);
      fixture.detectChanges();

      component.onScheduleSettings();

      expect(component.currentView()).toBe('general');
    });

    it('should not set generalSubmitted when payloadLoading is true', () => {
      fixture.componentRef.setInput('payloadLoading', true);
      fixture.detectChanges();

      component.onScheduleSettings();

      expect(component.generalSubmitted()).toBeFalse();
    });

    it('should advance to settings view when payloadLoading is false and form is valid', (done) => {
      fixture.componentRef.setInput('scheduleType', 'graph');
      fixture.componentRef.setInput('payloadLoading', false);
      fixture.detectChanges();

      component.reportNameCtrl.setValue('Valid Report Name');

      // Wait for async validator (reporTrackReportIsNameUnique mock returns of(true))
      component.reportNameCtrl.statusChanges.subscribe((status) => {
        if (status === 'VALID') {
          component.onScheduleSettings();
          expect(component.currentView()).toBe('settings');
          done();
        }
      });
    });

    it('should set generalSubmitted to true when payloadLoading is false', (done) => {
      fixture.componentRef.setInput('payloadLoading', false);
      fixture.detectChanges();

      component.reportNameCtrl.setValue('Another Report');

      component.reportNameCtrl.statusChanges.subscribe((status) => {
        if (status !== 'PENDING') {
          component.onScheduleSettings();
          expect(component.generalSubmitted()).toBeTrue();
          done();
        }
      });
    });
  });

  // Helpers below: a Date/Between parameter and a report definition wrapping it,
  // reused by the date-parameter and non-mutation tests.
  const makeDateParam = (overrides: Record<string, unknown> = {}): any => ({
    OID: 1,
    DisplayName: 'Admit Date',
    DataType: 'Date',
    Operator: 'Between',
    DatesRelative: false,
    Monthly: false,
    PredicateValues: [
      { OID: 0, Name: '1/2025' },
      { OID: 0, Name: '6/2025' },
    ],
    ...overrides,
  });

  const makeReportDef = (params: any[]): any => ({
    Name: 'Test Report',
    OID: 100,
    DataSources: [],
    LinkInfo: [],
    ReportItems: [],
    Parameters: params,
  });

  // ─── parseMonthYear (exercised via monthRangeLabel in user-report mode) ────

  describe('parseMonthYear (via monthRangeLabel)', () => {
    it("parses '1/2025' and '12/2025' to January and December", () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput(
        'reportDefinition',
        makeReportDef([
          makeDateParam({
            PredicateValues: [
              { OID: 0, Name: '1/2025' },
              { OID: 0, Name: '12/2025' },
            ],
          }),
        ])
      );
      fixture.detectChanges();
      expect(component.monthRangeLabel()).toBe('January 2025 - December 2025');
    });

    it("parses '12/2024' correctly", () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput(
        'reportDefinition',
        makeReportDef([
          makeDateParam({
            PredicateValues: [
              { OID: 0, Name: '12/2024' },
              { OID: 0, Name: '1/2025' },
            ],
          }),
        ])
      );
      fixture.detectChanges();
      expect(component.monthRangeLabel()).toBe('December 2024 - January 2025');
    });

    it('yields an empty label for an invalid month/year string (parse returns null)', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput(
        'reportDefinition',
        makeReportDef([
          makeDateParam({
            PredicateValues: [
              { OID: 0, Name: 'not-a-date' },
              { OID: 0, Name: 'also-bad' },
            ],
          }),
        ])
      );
      fixture.detectChanges();
      expect(component.monthRangeLabel()).toBe('');
    });
  });

  // ─── Last N days (getLastDaysValue / setLastDaysValue / isLastDaysMissing) ─

  describe('getLastDaysValue / setLastDaysValue', () => {
    it('returns null for a key with no entered value', () => {
      expect(component.getLastDaysValue('1')).toBeNull();
    });

    it('returns the value set via setLastDaysValue', () => {
      component.setLastDaysValue('1', 30);
      expect(component.getLastDaysValue('1')).toBe(30);
    });
  });

  describe('isLastDaysMissing', () => {
    it('is false when the radio is not active, regardless of value', () => {
      expect(component.isLastDaysMissing('1', false)).toBeFalse();
    });

    it('is true when active and no value has been entered', () => {
      expect(component.isLastDaysMissing('1', true)).toBeTrue();
    });

    it('is false when active and a value has been entered', () => {
      component.setLastDaysValue('1', 15);
      expect(component.isLastDaysMissing('1', true)).toBeFalse();
    });
  });

  // ─── getMaxLastDays ────────────────────────────────────────────────────────

  describe('getMaxLastDays', () => {
    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('returns the day count between 1/2/1800 and today', () => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 6, 2)); // July 2, 2026

      expect(component.getMaxLastDays()).toBe(82726);
    });

    it('tracks a different "today" consistently (one year later = +365)', () => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2027, 6, 2)); // July 2, 2027

      expect(component.getMaxLastDays()).toBe(82726 + 365);
    });
  });

  // ─── formatDateForCache (private) ─────────────────────────────────────────

  describe('formatDateForCache', () => {
    const format = (str: string | undefined): string | undefined => (component as any).formatDateForCache(str);

    it("converts '6/18/2026,7:08 AM' -> '6/18/2026 0708'", () => {
      expect(format('6/18/2026,7:08 AM')).toBe('6/18/2026 0708');
    });

    it("converts '6/18/2026,12:00 PM' -> '6/18/2026 1200'", () => {
      expect(format('6/18/2026,12:00 PM')).toBe('6/18/2026 1200');
    });

    it("converts '6/18/2026,12:00 AM' -> '6/18/2026 0000'", () => {
      expect(format('6/18/2026,12:00 AM')).toBe('6/18/2026 0000');
    });

    it('returns an already-formatted string as-is', () => {
      expect(format('6/18/2026 0708')).toBe('6/18/2026 0708');
    });

    it('returns undefined for undefined input', () => {
      expect(format(undefined)).toBeUndefined();
    });

    it('returns undefined for an empty string', () => {
      expect(format('')).toBeUndefined();
    });
  });

  // ─── isSettingsFormValid computed ─────────────────────────────────────────

  describe('isSettingsFormValid', () => {
    it('is true with valid start date and time', () => {
      component.startDateCtrl.setValue('6/15/2025');
      component.startTimeCtrl.setValue('7:08 AM');
      expect(component.isSettingsFormValid()).toBeTrue();
    });

    it('is false with a blank start date', () => {
      component.startDateCtrl.setValue('');
      component.startTimeCtrl.setValue('7:08 AM');
      expect(component.isSettingsFormValid()).toBeFalse();
    });
  });

  // ─── validRecipients computed ─────────────────────────────────────────────

  describe('validRecipients', () => {
    it('filters out recipients with id <= 0', () => {
      component.recipients.set([
        { id: 1, name: 'A', sendEmail: false, hasEmail: true },
        { id: 0, name: 'B', sendEmail: false, hasEmail: true },
      ]);
      expect(component.validRecipients().length).toBe(1);
      expect(component.validRecipients()[0].name).toBe('A');
    });

    it('returns an empty array for an empty recipient list', () => {
      component.recipients.set([]);
      expect(component.validRecipients().length).toBe(0);
    });
  });

  // ─── validateScheduleFields (private) ─────────────────────────────────────

  describe('validateScheduleFields', () => {
    const validate = (): { valid: boolean; message?: string } => (component as any).validateScheduleFields();

    it('is invalid with no start date', () => {
      component.startDateCtrl.setValue('');
      component.startTimeCtrl.setValue('7:08 AM');
      component.recipients.set([{ id: 5, name: 'A', sendEmail: false, hasEmail: true }]);
      const result = validate();
      expect(result.valid).toBeFalse();
      expect(result.message).toBeTruthy();
    });

    it('is invalid with a valid date/time but no recipients', () => {
      component.startDateCtrl.setValue('6/15/2025');
      component.startTimeCtrl.setValue('7:08 AM');
      component.recipients.set([]);
      const result = validate();
      expect(result.valid).toBeFalse();
      expect(result.message).toBeTruthy();
    });

    it('is valid with a valid date/time and a valid recipient', () => {
      component.startDateCtrl.setValue('6/15/2025');
      component.startTimeCtrl.setValue('7:08 AM');
      component.recipients.set([{ id: 5, name: 'A', sendEmail: false, hasEmail: true }]);
      const result = validate();
      expect(result.valid).toBeTrue();
    });
  });

  // ─── hasDateParameters computed ───────────────────────────────────────────

  describe('hasDateParameters', () => {
    it('is true for a Date/Between parameter', () => {
      fixture.componentRef.setInput('reportDefinition', makeReportDef([makeDateParam()]));
      fixture.detectChanges();
      expect(component.hasDateParameters()).toBeTrue();
    });

    it('is false for a report with no parameters', () => {
      fixture.componentRef.setInput('reportDefinition', makeReportDef([]));
      fixture.detectChanges();
      expect(component.hasDateParameters()).toBeFalse();
    });
  });

  // ─── applyDateSettingsToParameters ────────────────────────────────────────

  describe('applyDateSettingsToParameters', () => {
    const apply = (): void => (component as any).applyDateSettingsToParameters();
    // The method never mutates the originals — it stores the resolved date-setting result as a
    // clone in dateSettingOverrides, keyed by paramKey/groupParamKey. Assertions read from there.
    const override = (key: string): any => (component as any).dateSettingOverrides().get(key);

    it('does nothing outside user-report mode', () => {
      const param = makeDateParam({ DatesRelative: false, Monthly: true });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'graph');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      apply();

      expect(reportDef.Parameters[0].DatesRelative).toBeFalse();
      expect(reportDef.Parameters[0].Monthly).toBeTrue();
    });

    it('does not mutate the original report definition parameters when applying date settings', () => {
      const param = makeDateParam({ OID: 1, DatesRelative: false, Monthly: true, Operator: 'Between' });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 10);
      apply();

      expect(reportDef.Parameters[0].DatesRelative).toBeFalse();
      expect(reportDef.Parameters[0].Monthly).toBeTrue();
      expect(reportDef.Parameters[0].Operator).toBe('Between');
      expect(reportDef.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: '1/2025' },
        { OID: 0, Name: '6/2025' },
      ]);
    });

    it('sets DatesRelative=false and Monthly=false for a param left on "keep" (fixed dates)', () => {
      const param = makeDateParam({ DatesRelative: true, Monthly: true });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      apply();

      const result = override(component.paramKey(param));
      expect(result.DatesRelative).toBeFalse();
      expect(result.Monthly).toBeFalse();
    });

    it('leaves PredicateValues untouched for a "keep" param', () => {
      const param = makeDateParam();
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      apply();

      expect(override(component.paramKey(param)).PredicateValues).toEqual([
        { OID: 0, Name: '1/2025' },
        { OID: 0, Name: '6/2025' },
      ]);
    });

    it('sets DatesRelative=true, Monthly=false, and recomputes PredicateValues to [today-N, today] for an "auto" param', () => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 6, 13)); // July 13, 2026

      const param = makeDateParam({ OID: 1, DatesRelative: false, Monthly: true });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 50);
      apply();

      const result = override(component.paramKey(param));
      expect(result.DatesRelative).toBeTrue();
      expect(result.Monthly).toBeFalse();
      expect(result.PredicateValues[0].Name).toBe('5/24/2026');
      expect(result.PredicateValues[1].Name).toBe('7/13/2026');

      jasmine.clock().uninstall();
    });

    it('does not recompute PredicateValues for "auto" when no Last-N-days value has been entered yet', () => {
      const param = makeDateParam({ OID: 1 });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      component.setDateSetting(param, 'auto');
      apply();

      const result = override(component.paramKey(param));
      expect(result.DatesRelative).toBeTrue();
      expect(result.PredicateValues).toEqual([
        { OID: 0, Name: '1/2025' },
        { OID: 0, Name: '6/2025' },
      ]);
    });

    it('applies independent settings to each group item date parameter for ReporTrack Group', () => {
      const autoParam = makeDateParam({ OID: 1 });
      const keepParam = makeDateParam({
        OID: 2,
        PredicateValues: [
          { OID: 0, Name: '3/2025' },
          { OID: 0, Name: '4/2025' },
        ],
      });
      const groupItems = [
        { reportOID: 10, reportName: 'ITEM_A', parameters: [autoParam] },
        { reportOID: 20, reportName: 'ITEM_B', parameters: [keepParam] },
      ];
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportType', 'ReporTrack Group');
      fixture.componentRef.setInput('groupItemDefinitions', groupItems);
      fixture.detectChanges();

      component.setGroupDateSetting(10, autoParam, 'auto');
      component.setLastDaysValue(component.groupParamKey(10, autoParam), 10);
      apply();

      const autoResult = override(component.groupParamKey(10, autoParam));
      const keepResult = override(component.groupParamKey(20, keepParam));
      expect(autoResult.DatesRelative).toBeTrue();
      expect(keepResult.DatesRelative).toBeFalse();
      expect(keepResult.Monthly).toBeFalse();
    });
  });

  // ─── sameParam (private) ──────────────────────────────────────────────────

  describe('sameParam', () => {
    const same = (a: any, b: any): boolean => (component as any).sameParam(a, b);

    it('matches when OIDs are equal, regardless of DisplayName', () => {
      expect(same({ OID: 1, DisplayName: 'A' }, { OID: 1, DisplayName: 'B' })).toBeTrue();
    });

    it('does not match when OIDs differ', () => {
      expect(same({ OID: 1, DisplayName: 'A' }, { OID: 2, DisplayName: 'A' })).toBeFalse();
    });

    it('falls back to DisplayName when OID is absent on both sides', () => {
      expect(same({ DisplayName: 'Admit Date' }, { DisplayName: 'Admit Date' })).toBeTrue();
      expect(same({ DisplayName: 'Admit Date' }, { DisplayName: 'Discharge Date' })).toBeFalse();
    });
  });

  // ─── syncDateSettingsIntoCachedPayload (private) ──────────────────────────
  // Guards against the final scheduling payload (built from cachedSelectionCriteriaPayload)
  // going stale relative to the Last-N-days/Fixed-dates choice applied onto the report
  // definition's date params.

  describe('syncDateSettingsIntoCachedPayload', () => {
    const sync = (): void => (component as any).syncDateSettingsIntoCachedPayload();
    const setCachedPayload = (payload: any): void => (component as any).cachedSelectionCriteriaPayload.set(payload);

    it('does nothing when no payload has been cached yet', () => {
      const param = makeDateParam({ OID: 1 });
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', makeReportDef([param]));
      fixture.detectChanges();

      expect(() => sync()).not.toThrow();
    });

    it('copies DatesRelative/Monthly and the recomputed PredicateValues for an "auto" param into the cached payload', () => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 6, 13)); // July 13, 2026

      const param = makeDateParam({ OID: 1, DatesRelative: false, Monthly: true });
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', makeReportDef([param]));
      fixture.detectChanges();

      const cachedParam = makeDateParam({ OID: 1, DatesRelative: false, Monthly: false });
      setCachedPayload({ parameters: [cachedParam], predefined: [] });

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 50);
      (component as any).applyDateSettingsToParameters();
      sync();

      expect(cachedParam.DatesRelative).toBeTrue();
      expect(cachedParam.Monthly).toBeFalse();
      expect(cachedParam.PredicateValues[0].Name).toBe('5/24/2026');
      expect(cachedParam.PredicateValues[1].Name).toBe('7/13/2026');

      jasmine.clock().uninstall();
    });

    it('copies DatesRelative/Monthly but leaves the cached PredicateValues untouched for a "keep" param', () => {
      const param = makeDateParam({ OID: 1, DatesRelative: true, Monthly: true });
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', makeReportDef([param]));
      fixture.detectChanges();

      // Cached payload holds the real user-entered dates from the criteria step — this must
      // survive "Fixed dates", since the definition param's own PredicateValues are never
      // populated for a prompt-for-values param.
      const cachedParam = makeDateParam({
        OID: 1,
        DatesRelative: true,
        Monthly: true,
        PredicateValues: [
          { OID: 0, Name: '7/1/2026' },
          { OID: 0, Name: '7/7/2026' },
        ],
      });
      setCachedPayload({ parameters: [cachedParam], predefined: [] });

      (component as any).applyDateSettingsToParameters(); // dateSettingsMap defaults to 'keep'
      sync();

      expect(cachedParam.DatesRelative).toBeFalse();
      expect(cachedParam.Monthly).toBeFalse();
      expect(cachedParam.PredicateValues).toEqual([
        { OID: 0, Name: '7/1/2026' },
        { OID: 0, Name: '7/7/2026' },
      ]);
    });

    it('clears transient date-setting overrides when the sidebar resets', () => {
      const param = makeDateParam({ OID: 1, DatesRelative: false, Monthly: false });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      fixture.detectChanges();

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 5);
      (component as any).applyDateSettingsToParameters();

      component.resetState();

      const overrides = (component as any).dateSettingOverrides();
      expect(overrides.size).toBe(0);
    });

    it('falls back to matching against the predefined array when the param is not in parameters', () => {
      const param = makeDateParam({ OID: 1 });
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', makeReportDef([param]));
      fixture.detectChanges();

      const predefinedParam = makeDateParam({ OID: 1 });
      setCachedPayload({ parameters: [], predefined: [predefinedParam] });

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 5);
      (component as any).applyDateSettingsToParameters();
      sync();

      expect(predefinedParam.DatesRelative).toBeTrue();
    });

    it('leaves an unrelated cached param untouched when no matching OID/DisplayName is found', () => {
      const param = makeDateParam({ OID: 1 });
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', makeReportDef([param]));
      fixture.detectChanges();

      const unrelatedCachedParam = makeDateParam({ OID: 99, DatesRelative: false, Monthly: false });
      setCachedPayload({ parameters: [unrelatedCachedParam], predefined: [] });

      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 5);
      (component as any).applyDateSettingsToParameters();
      sync();

      expect(unrelatedCachedParam.DatesRelative).toBeFalse();
      expect(unrelatedCachedParam.Monthly).toBeFalse();
    });

    it('patches matching group-item params by reportOID for ReporTrack Group', () => {
      const autoParam = makeDateParam({ OID: 1 });
      const groupItems = [{ reportOID: 10, reportName: 'ITEM_A', parameters: [autoParam] }];
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportType', 'ReporTrack Group');
      fixture.componentRef.setInput('groupItemDefinitions', groupItems);
      fixture.detectChanges();

      const cachedGroupParam = makeDateParam({ OID: 1, DatesRelative: false, Monthly: false });
      setCachedPayload({
        parameters: [],
        predefined: [],
        groupItems: [{ reportOID: 10, reportName: 'ITEM_A', parameters: [cachedGroupParam], predefined: [] }],
      });

      component.setGroupDateSetting(10, autoParam, 'auto');
      component.setLastDaysValue(component.groupParamKey(10, autoParam), 5);
      (component as any).applyDateSettingsToParameters();
      sync();

      expect(cachedGroupParam.DatesRelative).toBeTrue();
    });

    it('skips group items with no matching reportOID in the cached payload without throwing', () => {
      const autoParam = makeDateParam({ OID: 1 });
      const groupItems = [{ reportOID: 10, reportName: 'ITEM_A', parameters: [autoParam] }];
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportType', 'ReporTrack Group');
      fixture.componentRef.setInput('groupItemDefinitions', groupItems);
      fixture.detectChanges();

      setCachedPayload({
        parameters: [],
        predefined: [],
        groupItems: [{ reportOID: 999, reportName: 'OTHER', parameters: [], predefined: [] }],
      });

      component.setGroupDateSetting(10, autoParam, 'auto');
      (component as any).applyDateSettingsToParameters();
      expect(() => sync()).not.toThrow();
    });
  });

  // ─── recurrenceFieldValue (cleared recurrence number fields stay empty) ────
  // A cleared sympl-number-field emits null; the numeric signal keeps its last valid value,
  // so this helper returns null (empty) while the field is flagged missing to stop a cleared
  // field from repopulating on state restore.

  describe('recurrenceFieldValue', () => {
    it('returns the signal value when the field is not flagged missing', () => {
      expect(component.recurrenceFieldValue('daily-every', 5)).toBe(5);
    });

    it('returns null when the field is flagged missing so a cleared field renders empty', () => {
      component.onDailyEveryChange(null as any); // clearing emits null -> flags missing
      expect(component.recurrenceFieldValue('daily-every', component.daily().every)).toBeNull();
    });

    it('returns null when the field is flagged missing regardless of the passed value', () => {
      (component as any).setRecurrenceFieldMissing('end-after', true);
      expect(component.recurrenceFieldValue('end-after', 3)).toBeNull();
    });

    it('returns the value again once a valid value is re-entered', () => {
      component.onDailyEveryChange(null as any);
      expect(component.recurrenceFieldValue('daily-every', component.daily().every)).toBeNull();

      component.onDailyEveryChange(4); // re-enter a valid value clears the missing flag
      expect(component.daily().every).toBe(4);
      expect(component.recurrenceFieldValue('daily-every', component.daily().every)).toBe(4);
    });

    it('keeps a cleared field empty across a save/restore round-trip', () => {
      component.onEndAfterChange(null as any); // user clears "End after"
      const state = component.getStateForStorage();

      const fresh = TestBed.createComponent(ScheduleReportComponent).componentInstance;
      fresh.restoreState(state);

      // recurrenceEnd.afterCount stays at its last valid value, but the field renders empty
      // because the missing flag was persisted and restored.
      expect(fresh.recurrenceFieldValue('end-after', fresh.recurrenceEnd().afterCount)).toBeNull();
    });
  });

  // ─── onScheduleSettings end-to-end sync into the cached payload ───────────

  describe('onScheduleGraph syncs date settings into the cached payload', () => {
    it('reflects "Last N days" in the cached payload used to build the final schedule request', () => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2026, 6, 13)); // July 13, 2026

      const param = makeDateParam({ OID: 1, DatesRelative: false, Monthly: false });
      const reportDef = makeReportDef([param]);
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.componentRef.setInput('reportDefinition', reportDef);
      // checkParamsForDates now reads date params from documentResponses().
      fixture.componentRef.setInput('reportType', 'ReporTrack Report');
      fixture.componentRef.setInput('documentResponses', [{ Report: reportDef }]);
      fixture.detectChanges();

      // Simulate having already passed through the criteria step (onCriteriaContinue), which is
      // where cachedSelectionCriteriaPayload first gets populated in the real flow.
      const cachedParam = makeDateParam({ OID: 1, DatesRelative: false, Monthly: false });
      (component as any).cachedSelectionCriteriaPayload.set({ parameters: [cachedParam], predefined: [] });

      component.reportNameCtrl.setValue('USER_RPT');
      component.startDateCtrl.setValue('06/09/2026');
      component.startTimeCtrl.setValue('08:00 AM');
      component.recipients.set([{ id: 5, name: 'Jane', sendEmail: true, hasEmail: true }]);
      component.setDateSetting(param, 'auto');
      component.setLastDaysValue(component.paramKey(param), 30);

      component.onScheduleGraph();

      expect(cachedParam.DatesRelative).toBeTrue();
      expect(cachedParam.PredicateValues[0].Name).toBe('6/13/2026');
      expect(cachedParam.PredicateValues[1].Name).toBe('7/13/2026');

      jasmine.clock().uninstall();
    });
  });

  // ─── patchFromEditData / recurrenceToggleDisabled ──────────────────────────

  describe('patchFromEditData (maintenance edit mode)', () => {
    const makeSidebarReport = (overrides: object = {}) => ({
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
      ...overrides,
    });

    const makeRecurrence = (overrides: object = {}) => ({
      EndAfterOccurences: 1,
      EndDate: null,
      StartDate: '7/25/2026',
      StartTime: '5:01 AM',
      RecurrencePattern: 'Daily',
      ...overrides,
    });

    beforeEach(() => {
      fixture.componentRef.setInput('scheduleType', 'maintenance');
    });

    it('should disable recurrence toggle when EndAfterOccurences === 1', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 1 }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(true);
    });

    it('should disable recurrence toggle when EndAfterOccurences === 0 and no EndDate', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 0, EndDate: null }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(true);
    });

    it('should NOT disable recurrence toggle when EndAfterOccurences > 1', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5 }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(false);
    });

    it('should set setupRecurrence to false when EndAfterOccurences === 1', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 1 }));
      fixture.detectChanges();
      expect(component.setupRecurrence()).toBe(false);
    });

    it('should set setupRecurrence to true when EndAfterOccurences > 1', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5 }));
      fixture.detectChanges();
      expect(component.setupRecurrence()).toBe(true);
    });

    it('should patch startDate from recurrenceData.StartDate', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ StartDate: '7/25/2026' }));
      fixture.detectChanges();
      expect(component.startDateCtrl.value).toBe('7/25/2026');
    });

    it('should patch startTime from recurrenceData.StartTime', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ StartTime: '5:01 AM' }));
      fixture.detectChanges();
      expect(component.startTimeCtrl.value).toBe('5:01 AM');
    });

    it('should patch reportName from userReportName', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport({ userReportName: 'My Test Report' }));
      fixture.componentRef.setInput('recurrenceData', makeRecurrence());
      fixture.detectChanges();
      expect(component.reportNameCtrl.value).toBe('My Test Report');
    });

    it('should NOT call patchRecurrenceFromData when EndAfterOccurences === 1', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 1 }));
      fixture.detectChanges();
      // recurrenceTab should remain at default (not patched to 'daily')
      expect(component.recurrenceTab()).not.toBe('daily');
    });

    it('should patch recurrenceTab to daily when EndAfterOccurences > 1 and pattern is Daily', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5, RecurrencePattern: 'Daily' }));
      fixture.detectChanges();
      expect(component.recurrenceTab()).toBe('daily');
    });

    it('should patch recurrenceEnd type to by when EndDate is set', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5, EndDate: '9/25/2026' }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().type).toBe('by');
    });

    it('should patch recurrenceEnd type to after when no EndDate', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5, EndDate: null }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().type).toBe('after');
    });
  });

  // ─── stdReportStart API call ──────────────────────────────────────────────

  describe('stdReportStart (standard-report scheduling)', () => {
    const stdReport = { Name: 'ACCESS LOG - CM', OID: 508, Fields: [], OutputDevice: 'Standard Window' };

    beforeEach(() => {
      fixture.componentRef.setInput('scheduleType', 'standard-report');
      fixture.componentRef.setInput('initialReportName', 'ACCESS LOG - CM');
      fixture.componentRef.setInput('stdReportDefinition', stdReport);
      fixture.detectChanges();
      component.reportNameCtrl.setValue('ACCESS LOG - CM');
      component.startDateCtrl.setValue('07/21/2026');
      component.startTimeCtrl.setValue('08:00 AM');
      component.recipients.set([{ id: 1, name: 'Alice', sendEmail: true, hasEmail: true }]);
    });

    it('should call stdReportStart after scheduleReport succeeds', () => {
      component.onScheduleGraph();
      expect(mockScheduleReportingService.stdReportStart).toHaveBeenCalled();
    });

    it('should pass Scheduled as "1" in the stdReportStart payload', () => {
      component.onScheduleGraph();
      const payload = mockScheduleReportingService.stdReportStart.calls.mostRecent().args[0];
      expect(payload.Scheduled).toBe('1');
    });

    it('should pass OutputDevice as undefined in the stdReportStart payload', () => {
      component.onScheduleGraph();
      const payload = mockScheduleReportingService.stdReportStart.calls.mostRecent().args[0];
      expect(payload.OutputDevice).toBeUndefined();
    });

    it('should pass the recurrenceOID as second argument to stdReportStart', () => {
      component.onScheduleGraph();
      const args = mockScheduleReportingService.stdReportStart.calls.mostRecent().args;
      expect(args[1]).toBe(123); // recurrenceOID returned by scheduleReport mock
    });

    it('should preserve all other StdReport fields in the payload', () => {
      component.onScheduleGraph();
      const payload = mockScheduleReportingService.stdReportStart.calls.mostRecent().args[0];
      expect(payload.Name).toBe('ACCESS LOG - CM');
      expect(payload.OID).toBe(508);
    });

    it('should show error toast when stdReportStart returns a MessageError (immediate run)', () => {
      mockScheduleReportingService.stdReportStart.and.returnValue(of({ MessageError: 'SQL failure' }));
      component.onScheduleGraph();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(jasmine.stringContaining('SQL failure'));
    });

    it('should show scheduling-canceled toast when stdReportStart returns a MessageError with recurrence enabled', () => {
      component.setupRecurrence.set(true);
      mockScheduleReportingService.stdReportStart.and.returnValue(of({ MessageError: 'Recurrence error' }));
      component.onScheduleGraph();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(jasmine.stringContaining('Scheduling of this report has been canceled'));
    });

    it('should not show error toast when stdReportStart returns empty MessageError', () => {
      mockScheduleReportingService.stdReportStart.and.returnValue(of({ MessageError: '' }));
      component.onScheduleGraph();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should not show error toast when stdReportStart returns no MessageError', () => {
      mockScheduleReportingService.stdReportStart.and.returnValue(of({}));
      component.onScheduleGraph();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should not call stdReportStart when stdReportDefinition is null', () => {
      fixture.componentRef.setInput('stdReportDefinition', null);
      fixture.detectChanges();
      component.onScheduleGraph();
      expect(mockScheduleReportingService.stdReportStart).not.toHaveBeenCalled();
    });
  });

  // ─── patchRecurrenceFromData ──────────────────────────────────────────────

  describe('patchRecurrenceFromData (maintenance recurrence restore)', () => {
    const makeSidebarReport = (overrides: object = {}) => ({
      oid: '1001',
      reportName: 'TEST_REPORT',
      userReportName: 'Test Report',
      recurrencePatternOID: '6837',
      scheduledStart: new Date('2026-07-25T05:01:00'),
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      recipientName: 'Alice',
      recipientOID: '1603',
      reportType: 'IndGraph',
      reportStyle: 9,
      compress: false,
      lockID: 42,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      resultDataFile: '',
      items: [{ oid: '1001', recipientName: 'Alice' }],
      ...overrides,
    });

    const makeRecurrence = (overrides: object = {}) => ({
      OID: 6907,
      EndAfterOccurences: 5,
      EndDate: null,
      StartDate: '7/25/2026',
      StartTime: '05:01:00',
      RecurrencePattern: 'Daily',
      RecurrenceEndMode: 'O',
      IntervalTime: 1,
      DailyWeekDay: false,
      DailyWeekend: false,
      SelectedWeekDays: 0,
      DayOfWeek: 0,
      DayOfMonth: 0,
      Occurence: 0,
      MonthOfYear: 0,
      ...overrides,
    });

    beforeEach(() => {
      fixture.componentRef.setInput('scheduleType', 'maintenance');
      fixture.componentRef.setInput('editMode', 'all-future');
    });

    // ── Daily ────────────────────────────────────────────────────────────────

    it('should patch daily type=every with IntervalTime', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', IntervalTime: 3,
        DailyWeekDay: false, DailyWeekend: false,
      }));
      fixture.detectChanges();
      expect(component.recurrenceTab()).toBe('daily');
      expect(component.daily().type).toBe('every');
      expect(component.daily().every).toBe(3);
    });

    it('should patch daily type=weekday when DailyWeekDay is true', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', DailyWeekDay: true, DailyWeekend: false,
      }));
      fixture.detectChanges();
      expect(component.daily().type).toBe('weekday');
    });

    it('should patch daily type=weekend when DailyWeekend is true', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', DailyWeekDay: false, DailyWeekend: true,
      }));
      fixture.detectChanges();
      expect(component.daily().type).toBe('weekend');
    });

    // ── Weekly ───────────────────────────────────────────────────────────────

    it('should restore multiple selected weekdays from SelectedWeekDays bitmask', () => {
      // Sun=1, Wed=8, Sat=64 → 73
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Weekly', IntervalTime: 5, SelectedWeekDays: 73,
      }));
      fixture.detectChanges();
      expect(component.recurrenceTab()).toBe('weekly');
      expect(component.weekly().every).toBe(5);
      expect(component.weekly().days).toEqual(jasmine.arrayContaining(['Sunday', 'Wednesday', 'Saturday']));
      expect(component.weekly().days.length).toBe(3);
    });

    it('should restore single selected weekday from SelectedWeekDays bitmask (Monday=2)', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Weekly', IntervalTime: 1, SelectedWeekDays: 2,
      }));
      fixture.detectChanges();
      expect(component.weekly().days).toEqual(['Monday']);
    });

    it('should default to Monday when SelectedWeekDays is 0', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Weekly', SelectedWeekDays: 0,
      }));
      fixture.detectChanges();
      expect(component.weekly().days).toEqual(['Monday']);
    });

    // ── Monthly ──────────────────────────────────────────────────────────────

    it('should patch monthly type=day with DayOfMonth and IntervalTime', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Monthly', DayOfMonth: 15, IntervalTime: 2,
      }));
      fixture.detectChanges();
      expect(component.recurrenceTab()).toBe('monthly');
      expect(component.monthly().type).toBe('day');
      expect(component.monthly().day).toBe(15);
      expect(component.monthly().every).toBe(2);
    });

    it('should patch monthly type=weekday (MontNth) with Occurence and DayOfWeek bitmask', () => {
      // Occurence=1 → 'First', DayOfWeek=2 (Monday bitmask) → index 1 → 'Monday'
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'MontNth', Occurence: 1, DayOfWeek: 2, IntervalTime: 3,
      }));
      fixture.detectChanges();
      expect(component.monthly().type).toBe('weekday');
      expect(component.monthly().week).toBe('First');
      expect(component.monthly().weekDay).toBe('Monday');
      expect(component.monthly().weekEvery).toBe(3);
    });

    it('should patch MontNth with Occurence=3 → Third', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'MontNth', Occurence: 3, DayOfWeek: 4, IntervalTime: 1,
      }));
      fixture.detectChanges();
      expect(component.monthly().week).toBe('Third');
      expect(component.monthly().weekDay).toBe('Tuesday');
    });

    // ── Yearly ───────────────────────────────────────────────────────────────

    it('should patch yearly type=month with MonthOfYear and DayOfMonth', () => {
      // MonthOfYear=3 → March (index 2)
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Yearly', MonthOfYear: 3, DayOfMonth: 10,
      }));
      fixture.detectChanges();
      expect(component.recurrenceTab()).toBe('yearly');
      expect(component.yearly().type).toBe('month');
      expect(component.yearly().month).toBe('March');
      expect(component.yearly().day).toBe(10);
    });

    it('should patch yearly type=weekday (YearNth) with Occurence, DayOfWeek, MonthOfYear', () => {
      // Occurence=2 → Second, DayOfWeek=4 → Tuesday, MonthOfYear=6 → June
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'YearNth', Occurence: 2, DayOfWeek: 4, MonthOfYear: 6,
      }));
      fixture.detectChanges();
      expect(component.yearly().type).toBe('weekday');
      expect(component.yearly().week).toBe('Second');
      expect(component.yearly().weekDay).toBe('Tuesday');
      expect(component.yearly().weekMonth).toBe('June');
    });

    // ── Recurrence range ─────────────────────────────────────────────────────

    it('should set recurrenceEnd type=after with afterCount from EndAfterOccurences', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', EndAfterOccurences: 7, RecurrenceEndMode: 'O', EndDate: null,
      }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().type).toBe('after');
      expect(component.recurrenceEnd().afterCount).toBe(7);
    });

    it('should set recurrenceEnd type=by and populate endByDateCtrl when RecurrenceEndMode=E', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', RecurrenceEndMode: 'E', EndDate: '9/5/2026',
      }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().type).toBe('by');
      expect(component.endByDateCtrl.value).toBe('9/5/2026');
    });

    it('should NOT set recurrenceEnd type=by when EndDate exists but RecurrenceEndMode=O', () => {
      // EndDate is always written by save (last run date), so mode must drive the branch
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', RecurrenceEndMode: 'O',
        EndDate: '9/5/2026', EndAfterOccurences: 5,
      }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().type).toBe('after');
      expect(component.recurrenceEnd().afterCount).toBe(5);
    });

    it('should default afterCount to 1 when EndAfterOccurences is 0 and mode=O', () => {
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        RecurrencePattern: 'Daily', RecurrenceEndMode: 'O', EndAfterOccurences: 0,
      }));
      fixture.detectChanges();
      expect(component.recurrenceEnd().afterCount).toBe(1);
    });
  });

  // ─── onMaintenanceSave flows ──────────────────────────────────────────────

  describe('onMaintenanceSave', () => {
    const makeSidebarReport = (overrides: object = {}) => ({
      oid: '1001',
      reportName: 'TEST_REPORT',
      userReportName: 'Test Report',
      recurrencePatternOID: '6837',
      scheduledStart: new Date('2026-07-25T05:01:00'),
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      recipientName: 'Alice',
      recipientOID: '1603',
      reportType: 'IndGraph',
      reportStyle: 9,
      compress: false,
      lockID: 42,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      resultDataFile: '',
      items: [{ oid: '1001', recipientName: 'Alice' }],
      ...overrides,
    });

    beforeEach(() => {
      fixture.componentRef.setInput('scheduleType', 'maintenance');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('editSelectedOids', ['1001']);
      fixture.detectChanges();
      component.startDateCtrl.setValue('07/29/2026');
      component.startTimeCtrl.setValue('10:00 AM');
      component.recipients.set([{ id: 1854, name: 'Alice', sendEmail: false, hasEmail: false }]);
    });

    // ── validation ───────────────────────────────────────────────────────────

    it('should not call any API when startDate is missing', () => {
      component.startDateCtrl.setValue('');
      component.onScheduleGraph();
      expect(mockScheduleReportingService.schedReportMaint).toBeUndefined();
      expect(mockScheduledReportService.scheduleReport).not.toHaveBeenCalled();
    });

    it('should show toast and not save when recipients are empty', () => {
      component.recipients.set([]);
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Validation Error', jasmine.any(String), 'error');
      expect(mockScheduledReportService.scheduleReport).not.toHaveBeenCalled();
    });

    // ── Flow 1: toggle OFF → SchedReportMaint ────────────────────────────────

    it('Flow 1: should call schedReportMaint with MOption=1 when recurrence toggle is off', () => {
      mockScheduleReportingService.schedReportMaint =
        jasmine.createSpy('schedReportMaint').and.returnValue(of({ Items: [] }));
      component.setupRecurrence.set(false);
      component.onScheduleGraph();
      expect(mockScheduleReportingService.schedReportMaint).toHaveBeenCalledWith(
        jasmine.objectContaining({ MOption: 1 })
      );
    });

    it('Flow 1: should show success toast and close sidebar on success', () => {
      mockScheduleReportingService.schedReportMaint =
        jasmine.createSpy('schedReportMaint').and.returnValue(of({ Items: [] }));
      const closeSpy = spyOn(component.closeSidebarEvent, 'emit');
      component.setupRecurrence.set(false);
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Scheduled report has been successfully updated.', '', 'success'
      );
      expect(closeSpy).toHaveBeenCalled();
    });

    it('Flow 1: should show error toast when response contains MessageError', () => {
      mockScheduleReportingService.schedReportMaint =
        jasmine.createSpy('schedReportMaint').and.returnValue(
          of({ Items: [{ Result: { MessageError: 'Something went wrong' } }] })
        );
      component.setupRecurrence.set(false);
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Save failed', jasmine.any(String), 'error');
    });

    it('Flow 1: should show error toast on API error', () => {
      mockScheduleReportingService.schedReportMaint =
        jasmine.createSpy('schedReportMaint').and.returnValue(throwError(() => new Error('network')));
      component.setupRecurrence.set(false);
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Save failed', jasmine.any(String), 'error');
    });

    it('Flow 1: should include the selectedOid in the SchobjList', () => {
      mockScheduleReportingService.schedReportMaint =
        jasmine.createSpy('schedReportMaint').and.returnValue(of({ Items: [] }));
      fixture.componentRef.setInput('editSelectedOids', ['9999']);
      fixture.detectChanges();
      component.setupRecurrence.set(false);
      component.onScheduleGraph();
      const payload = mockScheduleReportingService.schedReportMaint.calls.mostRecent().args[0];
      expect(payload.SchobjList[0].SchedReport[0].OID).toBe('9999');
    });

    // ── Flow 2: toggle ON → schedReportParamGet → ReportRecurrenceSet ────────

    it('Flow 2: should call getSchedReportParams then scheduleReport when recurrence toggle is on', () => {
      (mockScheduledReportService as any).getSchedReportParams =
        jasmine.createSpy('getSchedReportParams').and.returnValue(of([]));
      mockScheduledReportService.scheduleReport.and.returnValue(of(0));
      component.setupRecurrence.set(true);
      component.recurrenceTab.set('daily');
      component.daily.set({ type: 'every', every: 1 });
      component.recurrenceEnd.set({ type: 'after', afterCount: 5 });
      component.onScheduleGraph();
      expect((mockScheduledReportService as any).getSchedReportParams).toHaveBeenCalledWith('1001');
      expect(mockScheduledReportService.scheduleReport).toHaveBeenCalled();
    });

    it('Flow 2: should pass params from getSchedReportParams into scheduleReport', () => {
      const fakeParams = [{ OID: 1, ReportName: 'TEST_REPORT', ReportType: 'IndGraph' }];
      (mockScheduledReportService as any).getSchedReportParams =
        jasmine.createSpy('getSchedReportParams').and.returnValue(of(fakeParams));
      mockScheduledReportService.scheduleReport.and.returnValue(of(0));
      component.setupRecurrence.set(true);
      component.recurrenceTab.set('daily');
      component.daily.set({ type: 'every', every: 1 });
      component.recurrenceEnd.set({ type: 'after', afterCount: 5 });
      component.onScheduleGraph();
      const request = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(request.params).toEqual(fakeParams);
    });

    it('Flow 2: should set existing RecurrencePatternOID on the recurrence object', () => {
      (mockScheduledReportService as any).getSchedReportParams =
        jasmine.createSpy('getSchedReportParams').and.returnValue(of([]));
      mockScheduledReportService.scheduleReport.and.returnValue(of(0));
      fixture.componentRef.setInput('recurrenceData', { OID: 6907 });
      fixture.detectChanges();
      component.setupRecurrence.set(true);
      component.recurrenceTab.set('daily');
      component.daily.set({ type: 'every', every: 1 });
      component.recurrenceEnd.set({ type: 'after', afterCount: 5 });
      component.onScheduleGraph();
      const request = mockScheduledReportService.scheduleReport.calls.mostRecent().args[0];
      expect(request.recurrence.OID).toBe(6907);
    });

    it('Flow 2: should show success toast and close sidebar on success', () => {
      (mockScheduledReportService as any).getSchedReportParams =
        jasmine.createSpy('getSchedReportParams').and.returnValue(of([]));
      mockScheduledReportService.scheduleReport.and.returnValue(of(0));
      const closeSpy = spyOn(component.closeSidebarEvent, 'emit');
      component.setupRecurrence.set(true);
      component.recurrenceTab.set('daily');
      component.daily.set({ type: 'every', every: 1 });
      component.recurrenceEnd.set({ type: 'after', afterCount: 5 });
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Scheduled report has been successfully updated.', '', 'success'
      );
      expect(closeSpy).toHaveBeenCalled();
    });

    it('Flow 2: should show error toast when scheduleReport fails', () => {
      (mockScheduledReportService as any).getSchedReportParams =
        jasmine.createSpy('getSchedReportParams').and.returnValue(of([]));
      mockScheduledReportService.scheduleReport.and.returnValue(throwError(() => new Error('fail')));
      component.setupRecurrence.set(true);
      component.recurrenceTab.set('daily');
      component.daily.set({ type: 'every', every: 1 });
      component.recurrenceEnd.set({ type: 'after', afterCount: 5 });
      component.onScheduleGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Save failed', jasmine.any(String), 'error');
    });
  });

  // ─── toggle disabled/enabled based on editMode + isOneTime ──────────────

  describe('recurrenceToggleDisabled based on editMode', () => {
    const makeSidebarReport = () => ({
      oid: '1001', reportName: 'R', userReportName: 'R', recurrencePatternOID: '6837',
      scheduledStart: new Date(), processingStarted: null, compiledServerDate: null,
      compiledLocalDate: null, recipientName: 'A', recipientOID: '1', reportType: 'IndGraph',
      reportStyle: 0, compress: false, lockID: 1, reportGroupComplete: false,
      reportGroupIdentifier: '', isSchedReportInFuture: false, resultDataFile: '',
      items: [],
    });

    const makeRecurrence = (overrides: object = {}) => ({
      OID: 1, EndAfterOccurences: 5, EndDate: null, StartDate: '7/29/2026',
      StartTime: '08:00:00', RecurrencePattern: 'Daily', RecurrenceEndMode: 'O',
      ...overrides,
    });

    beforeEach(() => {
      fixture.componentRef.setInput('scheduleType', 'maintenance');
    });

    it('isOneTime=true → toggle disabled regardless of editMode', () => {
      fixture.componentRef.setInput('editMode', 'this-occurrence');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 1 }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(true);
    });

    it('isOneTime=false + this-occurrence → toggle enabled, setupRecurrence starts false', () => {
      fixture.componentRef.setInput('editMode', 'this-occurrence');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5 }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(false);
      expect(component.setupRecurrence()).toBe(false);
    });

    it('isOneTime=false + all-future → toggle enabled, setupRecurrence starts true', () => {
      fixture.componentRef.setInput('editMode', 'all-future');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({ EndAfterOccurences: 5 }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(false);
      expect(component.setupRecurrence()).toBe(true);
    });

    it('EndAfterOccurences=0 with EndDate → NOT one-time → toggle enabled', () => {
      fixture.componentRef.setInput('editMode', 'all-future');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        EndAfterOccurences: 0, EndDate: '9/5/2026', RecurrenceEndMode: 'E',
      }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(false);
      expect(component.setupRecurrence()).toBe(true);
    });

    it('EndAfterOccurences=0 with no EndDate → one-time → toggle disabled', () => {
      fixture.componentRef.setInput('editMode', 'all-future');
      fixture.componentRef.setInput('editData', makeSidebarReport());
      fixture.componentRef.setInput('recurrenceData', makeRecurrence({
        EndAfterOccurences: 0, EndDate: null, RecurrenceEndMode: 'O',
      }));
      fixture.detectChanges();
      expect(component.recurrenceToggleDisabled()).toBe(true);
    });
  });
});
