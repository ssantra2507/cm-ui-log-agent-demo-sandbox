import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ReportQuickMenuComponent, DELIMITER_OPTIONS } from './report-quick-menu.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { IndicatorProfileService } from 'projects/cm-midas-api';

describe('ReportQuickMenuComponent', () => {
  let component: ReportQuickMenuComponent;
  let fixture: ComponentFixture<ReportQuickMenuComponent>;

  const mockScheduledReportService = {
    getSchedIndicatorProfile: jasmine.createSpy('getSchedIndicatorProfile').and.returnValue(of({})),
    getSchedIndicatorGraph: jasmine.createSpy('getSchedIndicatorGraph').and.returnValue(of({})),
  };

  const mockIndicatorProfileService = {
    smarTrackCompileProfileXTabsGet: jasmine.createSpy('smarTrackCompileProfileXTabsGet').and.returnValue(of({ CrossTabs: [] })),
  };

  const mockToastService = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
    getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue(null),
  };

  const mockOpenItemsService = {
    getItemByProp: jasmine.createSpy('getItemByProp').and.returnValue(null),
    registerItem: jasmine.createSpy('registerItem'),
    removeItem: jasmine.createSpy('removeItem'),
  };

  const mockDashboardService = {
    graphPayload$: { next: jasmine.createSpy('next') },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportQuickMenuComponent],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: IndicatorProfileService, useValue: mockIndicatorProfileService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: Router, useValue: mockRouter },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: DashboardService, useValue: mockDashboardService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportQuickMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ── DELIMITER_OPTIONS Export ─────────────────────────────────────────────

  describe('DELIMITER_OPTIONS export', () => {
    it('should export DELIMITER_OPTIONS constant', () => {
      expect(DELIMITER_OPTIONS).toBeDefined();
      expect(Array.isArray(DELIMITER_OPTIONS)).toBe(true);
    });

    it('should have 4 delimiter options', () => {
      expect(DELIMITER_OPTIONS.length).toBe(4);
    });

    it('should have correct delimiter keys', () => {
      const keys = DELIMITER_OPTIONS.map((o) => o.key);
      expect(keys).toEqual(['comma', 'tab', 'space', 'other']);
    });

    it('should have correct delimiter labels', () => {
      const texts = DELIMITER_OPTIONS.map((o) => o.text);
      expect(texts).toEqual(['Comma', 'Tab', 'Space', 'Other']);
    });

    it('should be the same instance used by component', () => {
      expect(component.delimiterOptions).toBe(DELIMITER_OPTIONS);
    });
  });

  // ── Initial State ────────────────────────────────────────────────────────

  describe('Initial state', () => {
    it('should have showDelimiter as false', () => {
      expect(component.showDelimiter).toBe(false);
    });

    it('should have selectedDelimiter as tab', () => {
      expect(component.selectedDelimiter()).toBe('tab');
    });

    it('should have empty customDelimiter', () => {
      expect(component.customDelimiter()).toBe('');
    });

    it('should have delimiter options with comma, tab, space, other', () => {
      expect(component.delimiterOptions.length).toBe(4);
      expect(component.delimiterOptions.map((o) => o.key)).toEqual(['comma', 'tab', 'space', 'other']);
    });
  });

  // ── isOtherDelimiter ─────────────────────────────────────────────────────

  describe('isOtherDelimiter', () => {
    it('should return true when selectedDelimiter is "other"', () => {
      component.selectedDelimiter.set('other');
      expect(component.isOtherDelimiter()).toBe(true);
    });

    it('should return false for non-other delimiters', () => {
      for (const d of ['comma', 'tab', 'space'] as const) {
        component.selectedDelimiter.set(d);
        expect(component.isOtherDelimiter()).toBe(false);
      }
    });
  });

  // ── isDelimiterValid ─────────────────────────────────────────────────────

  describe('isDelimiterValid', () => {
    it('should return true for non-other delimiter regardless of customDelimiter', () => {
      component.selectedDelimiter.set('tab');
      component.customDelimiter.set('');
      expect(component.isDelimiterValid()).toBe(true);
    });

    it('should return false when "other" and customDelimiter is empty', () => {
      component.selectedDelimiter.set('other');
      component.customDelimiter.set('  ');
      expect(component.isDelimiterValid()).toBe(false);
    });

    it('should return true when "other" and customDelimiter has content', () => {
      component.selectedDelimiter.set('other');
      component.customDelimiter.set('|');
      expect(component.isDelimiterValid()).toBe(true);
    });
  });

  // ── ngOnChanges ──────────────────────────────────────────────────────────

  describe('ngOnChanges', () => {
    it('should reset delimiter state when showDelimiter changes to true', () => {
      component.selectedDelimiter.set('comma');
      component.customDelimiter.set('|');
      component.ngOnChanges({
        showDelimiter: { currentValue: true, previousValue: false, firstChange: false, isFirstChange: () => false },
      });
      expect(component.selectedDelimiter()).toBe('tab');
      expect(component.customDelimiter()).toBe('');
    });

    it('should not reset delimiter state when showDelimiter changes to false', () => {
      component.selectedDelimiter.set('comma');
      component.customDelimiter.set('|');
      component.ngOnChanges({
        showDelimiter: { currentValue: false, previousValue: true, firstChange: false, isFirstChange: () => false },
      });
      expect(component.selectedDelimiter()).toBe('comma');
      expect(component.customDelimiter()).toBe('|');
    });

    it('should not affect state when showDelimiter is unchanged', () => {
      component.selectedDelimiter.set('comma');
      component.customDelimiter.set('|');
      component.ngOnChanges({});
      expect(component.selectedDelimiter()).toBe('comma');
      expect(component.customDelimiter()).toBe('|');
    });
  });

  // ── onDelimiterChange ────────────────────────────────────────────────────

  describe('onDelimiterChange', () => {
    it('should update selectedDelimiter from event detail', () => {
      component.onDelimiterChange(new CustomEvent('symplvalue', { detail: 'comma' }));
      expect(component.selectedDelimiter()).toBe('comma');
    });

    it('should clear customDelimiter when switching away from "other"', () => {
      component.selectedDelimiter.set('other');
      component.customDelimiter.set('|');
      component.onDelimiterChange(new CustomEvent('symplvalue', { detail: 'tab' }));
      expect(component.customDelimiter()).toBe('');
    });

    it('should NOT clear customDelimiter when switching to "other"', () => {
      component.customDelimiter.set('|');
      component.onDelimiterChange(new CustomEvent('symplvalue', { detail: 'other' }));
      expect(component.customDelimiter()).toBe('|');
    });

    it('should handle null event gracefully', () => {
      component.onDelimiterChange(null as any);
      expect(component.selectedDelimiter()).toBe('tab');
    });

    it('should handle event with undefined detail gracefully', () => {
      component.onDelimiterChange({ detail: undefined } as any);
      expect(component.selectedDelimiter()).toBe('tab');
    });
  });

  // ── cancelDelimiter ──────────────────────────────────────────────────────

  describe('cancelDelimiter', () => {
    it('should clear customDelimiter', () => {
      component.customDelimiter.set('|');
      component.cancelDelimiter();
      expect(component.customDelimiter()).toBe('');
    });

    it('should emit delimiterCancelled event', () => {
      spyOn(component.delimiterCancelled, 'emit');
      component.cancelDelimiter();
      expect(component.delimiterCancelled.emit).toHaveBeenCalled();
    });
  });

  // ── downloadText ─────────────────────────────────────────────────────────

  describe('downloadText', () => {
    it('should not emit when delimiter is invalid', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('other');
      component.customDelimiter.set('');
      component.downloadText();
      expect(component.textDownload.emit).not.toHaveBeenCalled();
    });

    it('should emit resolved delimiter when valid', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('tab');
      component.downloadText();
      expect(component.textDownload.emit).toHaveBeenCalledWith('\t');
    });

    it('should emit comma delimiter', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('comma');
      component.downloadText();
      expect(component.textDownload.emit).toHaveBeenCalledWith(',');
    });

    it('should emit space delimiter', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('space');
      component.downloadText();
      expect(component.textDownload.emit).toHaveBeenCalledWith(' ');
    });

    it('should emit custom delimiter when "other" selected', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('other');
      component.customDelimiter.set('|');
      component.downloadText();
      expect(component.textDownload.emit).toHaveBeenCalledWith('|');
    });

    it('should default to tab when selectedDelimiter is unexpected value', () => {
      spyOn(component.textDownload, 'emit');
      component.selectedDelimiter.set('unknown' as any);
      component.downloadText();
      expect(component.textDownload.emit).toHaveBeenCalledWith('\t');
    });
  });

  // ── Event Emitters ───────────────────────────────────────────────────────

  describe('Event emitters', () => {
    it('should emit menuSelected when onMenuSelected called with non-indicator report', () => {
      spyOn(component.menuSelected, 'emit');
      component.report = { reportType: 'ReporTrack', oid: '123' };
      const event = new CustomEvent('selected', { detail: 'Open' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).toHaveBeenCalledWith({ detail: 'Open' });
    });

    it('should emit menuSelected when report is not set', () => {
      spyOn(component.menuSelected, 'emit');
      component.report = undefined;
      const event = new CustomEvent('selected', { detail: 'Open' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).toHaveBeenCalledWith({ detail: 'Open' });
    });

    it('should NOT emit menuSelected for Open action on IndProfile report', () => {
      spyOn(component.menuSelected, 'emit');
      component.report = { reportType: 'IndProfile', oid: '6708||35941', reportName: 'Test Profile' };
      const event = new CustomEvent('selected', { detail: 'Open' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).not.toHaveBeenCalled();
    });

    it('should NOT emit menuSelected for Open action on IndGraph report', () => {
      spyOn(component.menuSelected, 'emit');
      component.report = { reportType: 'IndGraph', oid: '6711||35966', reportName: 'Test Graph' };
      const event = new CustomEvent('selected', { detail: 'Open' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).not.toHaveBeenCalled();
    });

    it('should emit menuSelected with extracted detail from CustomEvent', () => {
      spyOn(component.menuSelected, 'emit');
      const event = new CustomEvent('selected', { detail: 'ExportExcel' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).toHaveBeenCalledWith({ detail: 'ExportExcel' });
    });

    it('should emit menuOpened when onMenuOpen called', () => {
      spyOn(component.menuOpened, 'emit');
      const event = new Event('menuOpen');
      component.onMenuOpen(event);
      expect(component.menuOpened.emit).toHaveBeenCalledWith(event);
    });

    it('should emit menuClosed when onMenuClose called', () => {
      spyOn(component.menuClosed, 'emit');
      const event = new Event('menuClose');
      component.onMenuClose(event);
      expect(component.menuClosed.emit).toHaveBeenCalledWith(event);
    });
  });
});
