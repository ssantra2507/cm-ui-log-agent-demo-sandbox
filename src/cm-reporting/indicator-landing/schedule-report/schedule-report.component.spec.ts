import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { ScheduleReportComponent } from './schedule-report.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

const mockScheduledReportService = {
  scheduleReport: jasmine.createSpy('scheduleReport').and.returnValue(of(123)),
};

const mockToastService = {
  genericToast: jasmine.createSpy('genericToast'),
};

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 1 }),
  getSessionId: jasmine.createSpy('getSessionId').and.returnValue(99),
};

describe('ScheduleReportComponent', () => {
  let component: ScheduleReportComponent;
  let fixture: ComponentFixture<ScheduleReportComponent>;

  beforeEach(async () => {
    mockScheduledReportService.scheduleReport.calls.reset();
    mockScheduledReportService.scheduleReport.and.returnValue(of(123));
    mockToastService.genericToast.calls.reset();

    await TestBed.configureTestingModule({
      imports: [ScheduleReportComponent, HttpClientTestingModule],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: AuthenticationService, useValue: mockAuthService },
      ],
    })
      .overrideComponent(ScheduleReportComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [ReactiveFormsModule] },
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
      fixture.componentRef.setInput('scheduleType', 'user-report');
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
    it('onCriteriaContinue should advance to settings view', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
      fixture.detectChanges();
      component.onCriteriaContinue();
      expect(component.currentView()).toBe('settings');
    });

    it('onBack should return to criteria view in user-report mode', () => {
      fixture.componentRef.setInput('scheduleType', 'user-report');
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
      expect(mockToastService.genericToast).toHaveBeenCalledWith(jasmine.any(String), jasmine.any(String), 'warning');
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

    it('should always default dateSettings to "keep" regardless of state', () => {
      component.restoreState({ dateSettings: 'auto' });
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

    it('should skip setting reportName when not provided in state', () => {
      component.reportNameCtrl.setValue('Existing');
      component.restoreState({ startDate: '01/2026' });
      expect(component.reportNameCtrl.value).toBe('Existing');
    });
  });

  // ─── radio button DOM isolation (Bug: duplicate name/id across instances) ──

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
      expect(ids).toContain('keep-months-graph');
      expect(ids).toContain('auto-update-graph');
      expect(ids).not.toContain('keep-months-profile');
      expect(ids).not.toContain('auto-update-profile');
    });

    it('should have label[for] matching scoped radio ids', () => {
      fixture.detectChanges();
      const labels = getLabels(fixture);
      const fors = labels.map((l) => l.htmlFor);
      expect(fors).toContain('keep-months-graph');
      expect(fors).toContain('auto-update-graph');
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
});
