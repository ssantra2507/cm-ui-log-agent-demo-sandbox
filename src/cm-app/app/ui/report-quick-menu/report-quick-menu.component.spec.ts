import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ReportQuickMenuComponent, DELIMITER_OPTIONS } from './report-quick-menu.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';

describe('ReportQuickMenuComponent', () => {
  let component: ReportQuickMenuComponent;
  let fixture: ComponentFixture<ReportQuickMenuComponent>;

  const mockScheduledReportService = {
    getSchedIndicatorProfile: jasmine.createSpy('getSchedIndicatorProfile').and.returnValue(of({})),
    getSchedIndicatorGraph: jasmine.createSpy('getSchedIndicatorGraph').and.returnValue(of({})),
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

  // ── openIndicatorGraphReport (private, via onMenuSelected 'Open'/IndGraph) ─
  // Note: the private method's switchMap uses an async callback, so the subscribe
  // body resolves on a microtask — every assertion after openGraph()/openProfile()
  // runs inside fakeAsync with an explicit tick() to flush it.

  describe('openIndicatorGraphReport', () => {
    function openGraph(report: Record<string, unknown> = { reportType: 'IndGraph', oid: '6711||35966', reportName: 'Test Graph' }): void {
      component.report = report;
      component.onMenuSelected(new CustomEvent('selected', { detail: 'Open' }));
      tick();
    }

    beforeEach(() => {
      mockScheduledReportService.getSchedIndicatorGraph.calls.reset();
      mockToastService.genericToast.calls.reset();
      mockOpenItemsService.getItemByProp.calls.reset();
      mockOpenItemsService.getItemByProp.and.returnValue(null);
      mockOpenItemsService.removeItem.calls.reset();
      mockOpenItemsService.registerItem.calls.reset();
      mockRouter.navigate.calls.reset();
      mockDashboardService.graphPayload$.next.calls.reset();
    });

    it('should not call the service when oid is missing', fakeAsync(() => {
      openGraph({ reportType: 'IndGraph', oid: '' });
      expect(mockScheduledReportService.getSchedIndicatorGraph).not.toHaveBeenCalled();
    }));

    it('should not call the service when reportType is missing', fakeAsync(() => {
      openGraph({ reportType: '', oid: '123' });
      expect(mockScheduledReportService.getSchedIndicatorGraph).not.toHaveBeenCalled();
    }));

    it('should toast the error message when the result carries ErrMessage', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of({ ErrMessage: 'bad graph' }));
      openGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Open Failed', 'bad graph', 'error');
    }));

    it('should toast a warning when there is no IndicatorGraphResult', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of({ IndicatorGraphResult: [] }));
      openGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('No Data', 'There is no data to graph.', 'warning');
    }));

    it('should parse a Blob response into JSON before processing', async () => {
      const blob = new Blob([JSON.stringify({ IndicatorGraphResult: [{ Indicators: [{ Name: 'Ind1' }] }] })]);
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(of(blob));
      component.report = { reportType: 'IndGraph', oid: '6711||35966', reportName: 'Test Graph' };
      component.onMenuSelected(new CustomEvent('selected', { detail: 'Open' }));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mockOpenItemsService.registerItem).toHaveBeenCalled();
    });

    it('should close only the visible open graph pills and keep hidden ones', fakeAsync(() => {
      const visiblePill = { id: 'v1', isHidden: false };
      const hiddenPill = { id: 'h1', isHidden: true };
      mockOpenItemsService.getItemByProp.and.callFake((_prop: string, key: string) =>
        key === 'INDICATOR_GRAPH' ? visiblePill : key === 'INDICATOR_GRAPH_CROSSTAB' ? hiddenPill : null
      );
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
        of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'Ind1' }] }] })
      );
      openGraph();
      expect(mockOpenItemsService.removeItem).toHaveBeenCalledWith('v1');
      expect(mockOpenItemsService.removeItem).not.toHaveBeenCalledWith('h1');
    }));

    it('should use the single indicator name as the description when exactly one indicator', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
        of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'SoloIndicator' }] }] })
      );
      openGraph();
      const pillArgs = mockOpenItemsService.registerItem.calls.mostRecent().args;
      expect(pillArgs[1]).toBe('SoloIndicator');
    }));

    it('should use the report name as the description when multiple indicators', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
        of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'A' }, { Name: 'B' }] }] })
      );
      openGraph({ reportType: 'IndGraph', oid: '1', userReportName: 'UserName' });
      const pillArgs = mockOpenItemsService.registerItem.calls.mostRecent().args;
      expect(pillArgs[1]).toBe('UserName');
    }));

    it('should default ProfileType to Provider and push the built payload, then navigate', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(
        of({ IndicatorGraphResult: [{ Indicators: [{ Name: 'A' }], Facilities: { AllFacilities: true } }] })
      );
      openGraph();
      const payload = mockDashboardService.graphPayload$.next.calls.mostRecent().args[0];
      expect(payload.ProfileType).toBe('Provider');
      expect(payload.allFacilitiesSelected).toBeTrue();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/reporting/display-graph/RSPRE']);
    }));

    it('should toast a generic error when the graph read fails', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorGraph.and.returnValue(throwError(() => new Error('network down')));
      openGraph();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Open Failed',
        'Failed to load scheduled indicator graph.',
        'error'
      );
    }));
  });

  // ── openIndicatorProfileReport (private, via onMenuSelected 'Open'/IndProfile) ─

  describe('openIndicatorProfileReport', () => {
    function openProfile(report: Record<string, unknown> = { reportType: 'IndProfile', oid: '6708||35941', reportName: 'Test Profile' }): void {
      component.report = report;
      component.onMenuSelected(new CustomEvent('selected', { detail: 'Open' }));
      tick();
    }

    beforeEach(() => {
      mockScheduledReportService.getSchedIndicatorProfile.calls.reset();
      mockToastService.genericToast.calls.reset();
      mockOpenItemsService.getItemByProp.calls.reset();
      mockOpenItemsService.getItemByProp.and.returnValue(null);
      mockOpenItemsService.registerItem.calls.reset();
      mockRouter.navigate.calls.reset();
    });

    it('should not call the service when oid is missing', fakeAsync(() => {
      openProfile({ reportType: 'IndProfile', oid: '' });
      expect(mockScheduledReportService.getSchedIndicatorProfile).not.toHaveBeenCalled();
    }));

    it('should not call the service when reportType is missing', fakeAsync(() => {
      openProfile({ reportType: '', oid: '1' });
      expect(mockScheduledReportService.getSchedIndicatorProfile).not.toHaveBeenCalled();
    }));

    it('should toast the error message when the result carries ErrMessage', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of({ ErrMessage: 'bad profile' }));
      openProfile();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Open Failed', 'bad profile', 'error');
    }));

    it('should toast a warning when there is no IndicatorProfileResult', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of({ IndicatorProfileResult: [] }));
      openProfile();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No Data',
        'There is no profile data to display.',
        'warning'
      );
    }));

    it('should parse a Blob response into JSON before processing', async () => {
      const blob = new Blob([JSON.stringify({ IndicatorProfileResult: [{ ProfileType: 'Service', Profile: { OID: 1, Name: 'P1' } }] })]);
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(of(blob));
      component.report = { reportType: 'IndProfile', oid: '6708||35941', reportName: 'Test Profile' };
      component.onMenuSelected(new CustomEvent('selected', { detail: 'Open' }));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mockOpenItemsService.registerItem).toHaveBeenCalled();
    });

    it('should register the pill and navigate when no pill exists yet', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({ IndicatorProfileResult: [{ ProfileType: 'Service', Profile: { OID: 1, Name: 'P1' } }] })
      );
      openProfile();
      expect(mockOpenItemsService.registerItem).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
      const navArgs = mockRouter.navigate.calls.mostRecent().args;
      expect(navArgs[0][0]).toBe('/reporting/display-profile/RSPRE/1/6708_35941');
      expect(navArgs[1].state.navParams.payload.CurrentTypeOID).toBeDefined();
    }));

    it('should skip registerItem when the pill already exists, but still navigate', fakeAsync(() => {
      mockOpenItemsService.getItemByProp.and.returnValue({ id: 'existing' });
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({ IndicatorProfileResult: [{ ProfileType: 'Service', Profile: { OID: 1, Name: 'P1' } }] })
      );
      openProfile();
      expect(mockOpenItemsService.registerItem).not.toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    }));

    it('should build viewContext dropdown items for a Specialty profile', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({
          IndicatorProfileResult: [
            {
              ProfileType: 'Specialty',
              Profile: { OID: 2, Name: 'P2' },
              SpecialityParam: { Specialties: [{ Specialty: { OID: 10, Name: 'Cardiology' }, SpecialtyCode: 'CARD' }] },
            },
          ],
        })
      );
      openProfile();
      const navArgs = mockRouter.navigate.calls.mostRecent().args;
      const viewContext = navArgs[1].state.navParams.viewContext;
      expect(viewContext.dropdownLabel).toBe('Specialty');
      expect(viewContext.dropdownItems).toEqual([{ OID: 10, Name: 'Cardiology', Code: 'CARD' }]);
    }));

    it('should build viewContext dropdown items and provider defaults for a Provider profile', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({
          IndicatorProfileResult: [
            {
              ProfileType: 'Provider',
              Profile: { OID: 3, Name: 'P3' },
              ProviderParam: {
                Providers: [
                  {
                    Provider: { OID: 20, Name: 'Dr. Smith' },
                    ProviderCode: 'SMITH',
                    ProviderService: { Name: 'Cardiology Service' },
                    ProviderSpecialty: { Name: 'Cardiology' },
                  },
                ],
              },
            },
          ],
        })
      );
      openProfile();
      const navArgs = mockRouter.navigate.calls.mostRecent().args;
      const viewContext = navArgs[1].state.navParams.viewContext;
      expect(viewContext.dropdownLabel).toBe('Provider');
      expect(viewContext.dropdownItems).toEqual([{ OID: 20, Name: 'Dr. Smith', Code: 'SMITH' }]);
      expect(viewContext.providerDefaults[20]).toEqual({
        defaultService: 'Cardiology Service',
        defaultSpecialty: 'Cardiology',
      });
      expect(viewContext.defaultService).toBe('Cardiology Service');
      expect(viewContext.defaultSpecialty).toBe('Cardiology');
    }));

    it('should build viewContext dropdown items for a ProviderGroup profile', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({
          IndicatorProfileResult: [
            {
              ProfileType: 'ProviderGroup',
              Profile: { OID: 4, Name: 'P4' },
              ProviderGrpParam: {
                ProviderGroups: [{ ProviderGroup: { OID: 30, Name: 'Group A' }, ProviderGroupCode: 'GA' }],
              },
            },
          ],
        })
      );
      openProfile();
      const navArgs = mockRouter.navigate.calls.mostRecent().args;
      const viewContext = navArgs[1].state.navParams.viewContext;
      expect(viewContext.dropdownLabel).toBe('Provider group');
      expect(viewContext.dropdownItems).toEqual([{ OID: 30, Name: 'Group A', Code: 'GA' }]);
    }));

    it('should fall back to an empty dropdown and the payload CurrentTypeOID for an unknown/Total profile type', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({
          IndicatorProfileResult: [
            { ProfileType: 'Total', Profile: { OID: 5, Name: 'P5' }, CurrentTypeOID: 99 },
          ],
        })
      );
      openProfile();
      const navArgs = mockRouter.navigate.calls.mostRecent().args;
      const payload = navArgs[1].state.navParams.payload;
      const viewContext = navArgs[1].state.navParams.viewContext;
      expect(viewContext.dropdownItems).toEqual([]);
      expect(viewContext.dropdownLabel).toBe('');
      expect(payload.CurrentTypeOID).toBe(99);
    }));

    it('should default profileOID to 0 and build componentKey/route when Profile.OID is missing', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(
        of({ IndicatorProfileResult: [{ ProfileType: 'Service', Profile: {} }] })
      );
      openProfile({ reportType: 'IndProfile', oid: '42' });
      const pillArgs = mockOpenItemsService.registerItem.calls.mostRecent().args;
      expect(pillArgs[2]).toBe('/reporting/display-profile/RSPRE/0/42');
    }));

    it('should toast a generic error when the profile read fails', fakeAsync(() => {
      mockScheduledReportService.getSchedIndicatorProfile.and.returnValue(throwError(() => new Error('network down')));
      openProfile();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Open Failed',
        'Failed to load scheduled indicator profile.',
        'error'
      );
    }));
  });
});
