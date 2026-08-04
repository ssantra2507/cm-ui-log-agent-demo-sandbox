import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ReportQuickMenuComponent, DELIMITER_OPTIONS } from './report-quick-menu.component';
import { ReportItem } from 'src/cm-model/scheduled-reports';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { IndicatorProfileService, SmarTrackCompileProfileType } from 'projects/cm-midas-api';

const mockReport = (overrides: Partial<ReportItem> = {}): ReportItem => ({
  oid: 'report-oid-1',
  recipientId: 1,
  recipientName: 'Test User',
  recipientOID: 'rec-1',
  reportName: 'Test Report',
  userReportName: 'Test Report Custom',
  date: new Date('2026-01-15'),
  scheduledStart: new Date('2026-01-15T10:00:00'),
  processingStarted: null,
  compiledServerDate: null,
  compiledLocalDate: null,
  reportType: 'ReporTrack',
  recurrencePatternOID: '1',
  reportStyle: 0,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  reportGroupIdentifier: '',
  isSchedReportInFuture: false,
  resultDataFile: '',
  recipientList: [],
  message: '',
  ...overrides,
});

describe('ReportQuickMenuComponent', () => {
  let component: ReportQuickMenuComponent;
  let fixture: ComponentFixture<ReportQuickMenuComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;
  let mockIndicatorProfileService: jasmine.SpyObj<IndicatorProfileService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockDashboardService: jasmine.SpyObj<DashboardService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', [
      'getSchedIndicatorGraph',
      'getSchedIndicatorProfile',
    ]);
    mockIndicatorProfileService = jasmine.createSpyObj('IndicatorProfileService', [
      'smarTrackCompileProfileXTabsGet',
    ]);
    mockIndicatorProfileService.smarTrackCompileProfileXTabsGet.and.returnValue(of({ CrossTabs: [] } as any));
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', ['getItemByProp', 'removeItem', 'registerItem']);
    mockDashboardService = jasmine.createSpyObj('DashboardService', [], {
      graphPayload$: { next: jasmine.createSpy('next') },
    });
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    await TestBed.configureTestingModule({
      imports: [ReportQuickMenuComponent],
      providers: [
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        { provide: IndicatorProfileService, useValue: mockIndicatorProfileService },
        { provide: Router, useValue: mockRouter },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: ToastNotificationService, useValue: mockToastService },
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
      const event = { detail: 'Open' };
      component.report = mockReport({ reportType: 'ReporTrack' });
      component.onMenuSelected(event);
      expect(component.menuSelected.emit).toHaveBeenCalledWith(event);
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

  // ── Indicator Report Handling ────────────────────────────────────────────

  describe('Indicator Report Handling', () => {
    describe('onMenuSelected - IndGraph', () => {
      it('should handle IndGraph Open action directly', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        component.report = report;
        spyOn(component.menuSelected, 'emit');
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
          of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'Test' }] }] })
        );

        component.onMenuSelected({ detail: 'Open' });

        expect(mockScheduledReportService.getSchedIndicatorGraph).toHaveBeenCalled();
        expect(component.menuSelected.emit).not.toHaveBeenCalled();
      });

      it('should not handle non-Open actions for IndGraph', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        component.report = report;
        spyOn(component.menuSelected, 'emit');

        component.onMenuSelected({ detail: 'Delete' });

        expect(component.menuSelected.emit).toHaveBeenCalledWith({ detail: 'Delete' });
      });
    });

    describe('onMenuSelected - IndProfile', () => {
      it('should handle IndProfile Open action directly', () => {
        const report = mockReport({ reportType: 'IndProfile' });
        component.report = report;
        spyOn(component.menuSelected, 'emit');
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
          of({ IndicatorProfileResult: [{ Profile: { OID: 1, Name: 'Profile' } }] })
        );

        component.onMenuSelected({ detail: 'Open' });

        expect(mockScheduledReportService.getSchedIndicatorProfile).toHaveBeenCalled();
        expect(component.menuSelected.emit).not.toHaveBeenCalled();
      });

      it('should not handle non-Open actions for IndProfile', () => {
        const report = mockReport({ reportType: 'IndProfile' });
        component.report = report;
        spyOn(component.menuSelected, 'emit');

        component.onMenuSelected({ detail: 'Delete' });

        expect(component.menuSelected.emit).toHaveBeenCalledWith({ detail: 'Delete' });
      });
    });

    describe('openIndicatorGraph', () => {
      beforeEach(() => {
        mockOpenItemsService.getItemByProp.and.returnValue(null);
      });

      it('should fetch indicator graph data and navigate', () => {
        const report = mockReport({ reportType: 'IndGraph', oid: 'graph-oid-1' });
        const mockGraphData = {
          IndicatorGraphResult: [
            {
              Indicators: [{ Name: 'Test Indicator' }],
              ProfileType: SmarTrackCompileProfileType.Provider,
              Facilities: { AllFacilities: true },
            },
          ],
        };
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of(mockGraphData as any));

        (component as any).openIndicatorGraph(report);

        expect(mockScheduledReportService.getSchedIndicatorGraph).toHaveBeenCalledWith(
          'graph-oid-1',
          'Test Report',
          'IndGraph'
        );
        expect(mockOpenItemsService.registerItem).toHaveBeenCalled();
        expect(mockRouter.navigate).toHaveBeenCalled();
      });

      it('should show error toast when ErrMessage is present', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of({ ErrMessage: 'Test error' }));

        (component as any).openIndicatorGraph(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith('Open Failed', 'Test error', 'error');
      });

      it('should show warning toast when no data to graph', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of({ IndicatorGraphResult: [] }));

        (component as any).openIndicatorGraph(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'No Data',
          'There is no data to graph.',
          'warning'
        );
      });

      it('should close existing graph pills before opening new one', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        const mockPill = { id: 'pill-1', isHidden: false };
        mockOpenItemsService.getItemByProp.and.returnValue(mockPill as any);
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
          of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'Test' }] }] } as any)
        );

        (component as any).openIndicatorGraph(report);

        expect(mockOpenItemsService.removeItem).toHaveBeenCalled();
      });

      it('should handle API error', () => {
        const report = mockReport({ reportType: 'IndGraph' });
        mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(throwError(() => new Error('API Error')));

        (component as any).openIndicatorGraph(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Open Failed',
          'Failed to load scheduled indicator graph.',
          'error'
        );
      });
    });

    describe('openIndicatorProfile', () => {
      it('should fetch indicator profile data and navigate', () => {
        const report = mockReport({ reportType: 'IndProfile', oid: 'profile-oid-1' });
        const mockProfileData = {
          IndicatorProfileResult: [
            {
              Profile: { OID: 123, Name: 'Test Profile' },
              ProfileType: SmarTrackCompileProfileType.Service,
              CurrentTypeOID: 10,
              ServiceParam: {
                Services: [{ Service: { OID: 1, Name: 'Service 1' }, ServiceCode: 'S1' }],
              },
            },
          ],
        };
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of(mockProfileData as any));

        (component as any).openIndicatorProfile(report);

        expect(mockScheduledReportService.getSchedIndicatorProfile).toHaveBeenCalledWith(
          'profile-oid-1',
          'Test Report',
          'IndProfile'
        );
        expect(mockOpenItemsService.registerItem).toHaveBeenCalled();
        expect(mockRouter.navigate).toHaveBeenCalled();
      });

      it('should show error toast when ErrMessage is present', () => {
        const report = mockReport({ reportType: 'IndProfile' });
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of({ ErrMessage: 'Profile error' }));

        (component as any).openIndicatorProfile(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith('Open Failed', 'Profile error', 'error');
      });

      it('should show warning toast when no profile data', () => {
        const report = mockReport({ reportType: 'IndProfile' });
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of({ IndicatorProfileResult: [] }));

        (component as any).openIndicatorProfile(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'No Data',
          'There is no profile data to display.',
          'warning'
        );
      });

      it('should handle API error', () => {
        const report = mockReport({ reportType: 'IndProfile' });
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(throwError(() => new Error('API Error')));

        (component as any).openIndicatorProfile(report);

        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Open Failed',
          'Failed to load scheduled indicator profile.',
          'error'
        );
      });

      it('should not register duplicate pill if it already exists', () => {
        const report = mockReport({ reportType: 'IndProfile', oid: 'prof||123' });
        const mockProfileData = {
          IndicatorProfileResult: [
            {
              Profile: { OID: 123, Name: 'Test Profile' },
              ProfileType: SmarTrackCompileProfileType.Provider,
            },
          ],
        };
        mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of(mockProfileData as any));
        mockOpenItemsService.getItemByProp.and.returnValue({ id: 'existing-pill' } as any);

        (component as any).openIndicatorProfile(report);

        expect(mockOpenItemsService.registerItem).not.toHaveBeenCalled();
      });
    });

    describe('buildProfileViewContext', () => {
      it('should build context for Service profile type', () => {
        const payload = {
          ProfileType: SmarTrackCompileProfileType.Service,
          ServiceParam: {
            Services: [{ Service: { OID: 1, Name: 'Service 1' }, ServiceCode: 'S1' }],
          },
        };

        const result = (component as any).buildProfileViewContext(payload);

        expect(result.viewContext.profileType).toBe(SmarTrackCompileProfileType.Service);
        expect(result.viewContext.dropdownLabel).toBe('Service');
        expect(result.viewContext.dropdownItems.length).toBe(1);
        expect(result.viewContext.dropdownItems[0].Name).toBe('Service 1');
      });

      it('should build context for Provider profile type with defaults', () => {
        const payload = {
          ProfileType: SmarTrackCompileProfileType.Provider,
          ProviderParam: {
            Providers: [
              {
                Provider: { OID: 1, Name: 'Dr. Smith' },
                ProviderCode: 'P1',
                ProviderService: { Name: 'Cardiology' },
                ProviderSpecialty: { Name: 'Heart Surgery' },
              },
            ],
          },
        };

        const result = (component as any).buildProfileViewContext(payload);

        expect(result.viewContext.profileType).toBe(SmarTrackCompileProfileType.Provider);
        expect(result.viewContext.dropdownLabel).toBe('Provider');
        expect(result.viewContext.defaultService).toBe('Cardiology');
        expect(result.viewContext.defaultSpecialty).toBe('Heart Surgery');
        expect(result.viewContext.providerDefaults).toBeDefined();
      });

      it('should return first item OID as currentTypeOID', () => {
        const payload = {
          ProfileType: SmarTrackCompileProfileType.Specialty,
          SpecialityParam: {
            Specialties: [{ Specialty: { OID: 42, Name: 'Spec 1' }, SpecialtyCode: 'SP1' }],
          },
        };

        const result = (component as any).buildProfileViewContext(payload);

        expect(result.currentTypeOID).toBe(42);
      });

      it('should return empty dropdownItems for unknown profile type', () => {
        const payload = {
          ProfileType: 'Unknown' as any,
        };

        const result = (component as any).buildProfileViewContext(payload);

        expect(result.viewContext.dropdownItems.length).toBe(0);
      });
    });
  });
});
