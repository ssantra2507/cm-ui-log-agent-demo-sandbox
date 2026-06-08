import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScheduleReportComponent } from './schedule-report.component';

describe('ScheduleReportComponent', () => {
  let component: ScheduleReportComponent;
  let fixture: ComponentFixture<ScheduleReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScheduleReportComponent],
    }).compileComponents();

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
});
