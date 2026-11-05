import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BehaviorSubject, of, Subject } from 'rxjs';

import { DashboardService, MidasGridsterItem } from './dashboard.service';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { LockingService } from 'src/cm-services/public-api';
import { DashboardService as ApiDashboardService } from 'projects/cm-midas-api/api/dashboard.service';
import { Dashboard, LockFunction, UserDashboardReferenceItem, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';

describe('DashboardService', () => {
  let service: DashboardService;

  const mockAuthenticationService = {
    logoutEvent: new Subject<void>(),
  };

  const mockOpenItemsService = {
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
  };

  const mockLockingService = {
    removeLock: jasmine.createSpy('removeLock'),
    setLock: jasmine.createSpy('setLock').and.returnValue(of({ LockID: 1 })),
  };

  const mockApiDashboardService = {
    dashboardlistGet: jasmine.createSpy('dashboardlistGet').and.returnValue(of([])),
    dashboardsGet: jasmine.createSpy('dashboardsGet').and.returnValue(of([])),
    dashboardGet: jasmine.createSpy('dashboardGet').and.returnValue(of({})),
    dashboardSet: jasmine.createSpy('dashboardSet').and.returnValue(of(1)),
    dashboardDelete: jasmine.createSpy('dashboardDelete').and.returnValue(of(true)),
    dashboardReferencesGet: jasmine.createSpy('dashboardReferencesGet').and.returnValue(of([])),
    getIndicatorData: jasmine.createSpy('getIndicatorData').and.returnValue(of([])),
  };

  const mockApiCoreService = {
    getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('N')),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
  };

  const mockActivatedRoute = {};

  beforeEach(() => {
    // Fresh subject per test so logout emissions don't reach service instances from previous tests
    mockAuthenticationService.logoutEvent = new Subject<void>();
    TestBed.configureTestingModule({
      providers: [
        DashboardService,
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: ApiDashboardService, useValue: mockApiDashboardService },
        { provide: ApiCoreService, useValue: mockApiCoreService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
    });
    service = TestBed.inject(DashboardService);

    // Reset spies
    mockOpenItemsService.setItemIsDirty.calls.reset();
    mockLockingService.removeLock.calls.reset();
    mockLockingService.setLock.calls.reset();
    Object.values(mockApiDashboardService).forEach((spy) => (spy as jasmine.Spy).calls.reset());
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isReadOnly as true', () => {
      expect(service.isReadOnly).toBeTrue();
    });

    it('should have isDashboardDirty as false', () => {
      expect(service.isDashboardDirty).toBeFalse();
    });

    it('should have footerItemIndex as 0', () => {
      expect(service.footerItemIndex).toBe(0);
    });

    it('should have isLoaded as false', () => {
      expect(service.isLoaded).toBeFalse();
    });

    it('should have totalDashboards as 0', () => {
      expect(service.totalDashboards).toBe(0);
    });

    it('should have selectedDashboardOID as 0', () => {
      expect(service.selectedDashboardOID).toBe(0);
    });

    it('should have empty selectedDashboard', () => {
      expect(service.selectedDashboard).toEqual({});
    });

    it('should have empty selectedDashboardUserReferenceList', () => {
      expect(service.selectedDashboardUserReferenceList).toEqual([]);
    });

    it('should have empty userDashboards', () => {
      expect(service.userDashboards).toEqual([]);
    });

    it('should have empty userDashboardList', () => {
      expect(service.userDashboardList).toEqual([]);
    });

    it('should have sortBy as name', () => {
      expect(service.sortBy).toBe('name');
    });

    it('should have sortOrder as asc', () => {
      expect(service.sortOrder).toBe('asc');
    });

    it('should have lock as empty object', () => {
      expect(service.lock).toEqual({});
    });

    it('should have showDashboardSidebar initialized to false', () => {
      expect(service.showDashboardSidebar.getValue()).toBeFalse();
    });

    it('should have graphPayload$ initialized to null', () => {
      expect(service.graphPayload$.getValue()).toBeNull();
    });

    it('should have changeDashboardOid initialized to null', () => {
      expect(service.changeDashboardOid.getValue()).toBeNull();
    });

    it('should have chartTypes sorted alphabetically', () => {
      for (let i = 1; i < service.chartTypes.length; i++) {
        expect(service.chartTypes[i].text.localeCompare(service.chartTypes[i - 1].text)).toBeGreaterThanOrEqual(0);
      }
    });

    it('should have chartThemes sorted alphabetically', () => {
      for (let i = 1; i < service.chartThemes.length; i++) {
        expect(service.chartThemes[i].text.localeCompare(service.chartThemes[i - 1].text)).toBeGreaterThanOrEqual(0);
      }
    });

    it('should have chartTrends defined', () => {
      expect(service.chartTrends).toBeDefined();
      expect(service.chartTrends.length).toBeGreaterThan(0);
    });

    it('should have chartTimePeriods defined', () => {
      expect(service.chartTimePeriods).toBeDefined();
      expect(service.chartTimePeriods.length).toBeGreaterThan(0);
    });
  });

  describe('GETTERS', () => {
    describe('isLocked', () => {
      it('should return true when not read-only and LockID is 0', () => {
        service.isReadOnly = false;
        service.lock = { LockID: 0 };
        expect(service.isLocked).toBeTrue();
      });

      it('should return false when isReadOnly is true', () => {
        service.isReadOnly = true;
        service.lock = { LockID: 0 };
        expect(service.isLocked).toBeFalse();
      });

      it('should return false when LockID is not 0', () => {
        service.isReadOnly = false;
        service.lock = { LockID: 1 };
        expect(service.isLocked).toBeFalse();
      });

      it('should return false when lock is empty object', () => {
        service.isReadOnly = false;
        service.lock = {};
        expect(service.isLocked).toBeFalse();
      });

      it('should handle null lock with optional chaining', () => {
        service.isReadOnly = false;
        service.lock = null;
        expect(service.isLocked).toBeFalse();
      });
    });
  });

  describe('setIsDirty', () => {
    it('should set isDashboardDirty to true', () => {
      service.setIsDirty(true);
      expect(service.isDashboardDirty).toBeTrue();
    });

    it('should set isDashboardDirty to false', () => {
      service.isDashboardDirty = true;
      service.setIsDirty(false);
      expect(service.isDashboardDirty).toBeFalse();
    });

    it('should call openItemsService.setItemIsDirty with footerItemIndex and value', () => {
      service.footerItemIndex = 5;
      service.setIsDirty(true);
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(5, true);
    });
  });

  describe('setLock', () => {
    it('should emit lock function via lockObject subject', (done) => {
      const lockFunc: LockFunction = { LockID: 42 };
      service.lockObject$.subscribe((value) => {
        expect(value).toEqual(lockFunc);
        done();
      });
      service.setLock(lockFunc);
    });
  });

  describe('openWidgetDefinition', () => {
    it('should emit widget via selectedWidget subject', (done) => {
      const widget: SmarTrackCompile = { chartType: 'bar', chartTitle: 'Test' };
      service.selectedWidget$.subscribe((value) => {
        expect(value).toEqual(widget);
        done();
      });
      service.openWidgetDefinition(widget);
    });
  });

  describe('changeDashboard', () => {
    it('should emit dashboardOid via changeDashboardOid subject', (done) => {
      service.changeDashboard(123);
      service.changeDashboardOid$.subscribe((value) => {
        expect(value).toBe(123);
        done();
      });
    });

    it('should emit null when called without arguments', (done) => {
      service.changeDashboard();
      service.changeDashboardOid$.subscribe((value) => {
        expect(value).toBeNull();
        done();
      });
    });
  });

  describe('resetSidebarDashboardList', () => {
    it('should emit true via resetSidebarList subject', (done) => {
      service.resetSidebarList$.subscribe((value) => {
        expect(value).toBeTrue();
        done();
      });
      service.resetSidebarDashboardList();
    });
  });

  describe('CHART TYPE HELPERS', () => {
    describe('isCommonChart', () => {
      it('should return true for bar chart', () => {
        expect(service.isCommonChart('bar')).toBeTrue();
      });

      it('should return true for line chart', () => {
        expect(service.isCommonChart('line')).toBeTrue();
      });

      it('should return false for pie chart', () => {
        expect(service.isCommonChart('pie')).toBeFalse();
      });

      it('should return false for doughnut chart', () => {
        expect(service.isCommonChart('doughnut')).toBeFalse();
      });

      it('should return false for Polar_ chart', () => {
        expect(service.isCommonChart('Polar_Area')).toBeFalse();
      });

      it('should return true when called with empty string (default)', () => {
        expect(service.isCommonChart()).toBeTrue();
      });
    });

    describe('isPieChart', () => {
      it('should return true for pie', () => {
        expect(service.isPieChart('pie')).toBeTrue();
      });

      it('should return true for doughnut', () => {
        expect(service.isPieChart('doughnut')).toBeTrue();
      });

      it('should return false for bar', () => {
        expect(service.isPieChart('bar')).toBeFalse();
      });

      it('should return false for empty string (default)', () => {
        expect(service.isPieChart()).toBeFalse();
      });
    });

    describe('isPolarChart', () => {
      it('should return true for Polar_Area', () => {
        expect(service.isPolarChart('Polar_Area')).toBeTrue();
      });

      it('should return true for Polar_Scatter', () => {
        expect(service.isPolarChart('Polar_Scatter')).toBeTrue();
      });

      it('should return false for bar', () => {
        expect(service.isPolarChart('bar')).toBeFalse();
      });

      it('should return false for empty string (default)', () => {
        expect(service.isPolarChart()).toBeFalse();
      });
    });
  });

  describe('DASHBOARD SIDEBAR', () => {
    describe('getDashboardSidebarStatus', () => {
      it('should return observable with initial false value', (done) => {
        service.getDashboardSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });

    describe('setDashboardSidebarStatus', () => {
      it('should set sidebar status to true', (done) => {
        service.setDashboardSidebarStatus(true);
        service.getDashboardSidebarStatus().subscribe((status) => {
          expect(status).toBeTrue();
          done();
        });
      });

      it('should set sidebar status to false', (done) => {
        service.setDashboardSidebarStatus(true);
        service.setDashboardSidebarStatus(false);
        service.getDashboardSidebarStatus().subscribe((status) => {
          expect(status).toBeFalse();
          done();
        });
      });
    });
  });

  describe('removeWidget', () => {
    it('should remove widget from selectedDashboard Widgets array', () => {
      const widget1: MidasGridsterItem = { type: 'test1', x: 0, y: 0, rows: 1, cols: 1 };
      const widget2: MidasGridsterItem = { type: 'test2', x: 1, y: 0, rows: 1, cols: 1 };
      service.selectedDashboard = { Widgets: [widget1, widget2] };

      service.removeWidget(widget1);

      expect(service.selectedDashboard.Widgets.length).toBe(1);
      expect(service.selectedDashboard.Widgets[0]).toBe(widget2);
    });

    it('should set isDirty to true after removing widget', () => {
      const widget: MidasGridsterItem = { type: 'test', x: 0, y: 0, rows: 1, cols: 1 };
      service.selectedDashboard = { Widgets: [widget] };

      service.removeWidget(widget);

      expect(service.isDashboardDirty).toBeTrue();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(0, true);
    });
  });

  describe('getDashboardOptions', () => {
    it('should return GridsterConfig with draggable disabled when readonly is true', () => {
      const config = service.getDashboardOptions(true);
      expect(config.draggable.enabled).toBeFalse();
      expect(config.resizable.enabled).toBeFalse();
    });

    it('should return GridsterConfig with draggable enabled when readonly is false', () => {
      const config = service.getDashboardOptions(false);
      expect(config.draggable.enabled).toBeTrue();
      expect(config.resizable.enabled).toBeTrue();
    });

    it('should default to readonly true when no argument passed', () => {
      const config = service.getDashboardOptions();
      expect(config.draggable.enabled).toBeFalse();
      expect(config.resizable.enabled).toBeFalse();
    });

    it('should set margin to 5', () => {
      const config = service.getDashboardOptions();
      expect(config.margin).toBe(5);
    });

    it('should set gridType to verticalFixed', () => {
      const config = service.getDashboardOptions();
      expect(config.gridType).toBe('verticalFixed');
    });

    it('should set fixedRowHeight to at least 120', () => {
      const config = service.getDashboardOptions();
      expect(config.fixedRowHeight).toBeGreaterThanOrEqual(120);
    });

    it('should set mobileBreakpoint to 700', () => {
      const config = service.getDashboardOptions();
      expect(config.mobileBreakpoint).toBe(700);
    });

    it('should set ignoreContentClass to btn for draggable', () => {
      const config = service.getDashboardOptions();
      expect(config.draggable.ignoreContentClass).toBe('btn');
    });
  });

  describe('getWidgetsList', () => {
    it('should return array with one IndicatorWidgetComponent option', () => {
      const result = service.getWidgetsList();
      expect(result.length).toBe(1);
      expect(result[0]).toEqual({ title: 'Indicator Chart', type: 'IndicatorWidgetComponent' });
    });
  });

  describe('setDashboardData', () => {
    it('should clear stale userDashboards when API returns no dashboards for user', () => {
      service.userDashboards = [{ ID: 1, Name: 'Previous user dashboard' }];
      service.userDashboardList = [{ key: 1, text: 'Previous user dashboard' }];
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(null));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      service.setDashboardData();

      expect(service.userDashboards).toEqual([]);
      expect(service.userDashboardList).toEqual([]);
      expect(service.isLoaded).toBeTrue();
    });

    it('should filter dashboards with widgets and set userDashboards', () => {
      const dashboards: Dashboard[] = [
        { ID: 1, Name: 'Dash1', Widgets: [{ ID: 'w1', type: 'ind', x: 0, y: 0, rows: 1, cols: 1 }] },
        { ID: 2, Name: 'Dash2', Widgets: [] },
        { ID: 3, Name: 'Dash3', Widgets: [{ ID: 'w2', type: 'ind', x: 0, y: 0, rows: 1, cols: 1 }] },
      ];
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(dashboards));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));
      mockApiDashboardService.dashboardGet.and.returnValue(of({}));
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));

      service.setDashboardData();

      expect(service.userDashboards.length).toBe(2);
      expect(service.isLoaded).toBeTrue();
    });

    it('should map dashboards to userDashboardList dropdown options', () => {
      const dashboards: Dashboard[] = [
        { ID: 10, Name: 'Dashboard A', Widgets: [{ ID: 'w1', type: 'ind', x: 0, y: 0, rows: 1, cols: 1 }] },
      ];
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(dashboards));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));
      mockApiDashboardService.dashboardGet.and.returnValue(of({}));
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));

      service.setDashboardData();

      expect(service.userDashboardList.length).toBe(1);
      expect(service.userDashboardList[0].key).toBe(10);
      expect(service.userDashboardList[0].text).toBe('Dashboard A');
    });

    it('should call loadDashboard with first dashboard key', () => {
      const dashboards: Dashboard[] = [
        { ID: 5, Name: 'First', Widgets: [{ ID: 'w1', type: 'ind', x: 0, y: 0, rows: 1, cols: 1 }] },
      ];
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(dashboards));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));
      mockApiDashboardService.dashboardGet.and.returnValue(of({}));
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));

      spyOn(service, 'loadDashboard');
      service.setDashboardData();

      expect(service.loadDashboard).toHaveBeenCalledWith(5);
    });

    it('should set isLoaded to true even when response is null/falsy', () => {
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(null));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      service.setDashboardData();

      expect(service.isLoaded).toBeTrue();
    });

    it('should call updateDashboardList', () => {
      mockApiDashboardService.dashboardlistGet.and.returnValue(of([]));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      spyOn(service, 'updateDashboardList');
      service.setDashboardData();

      expect(service.updateDashboardList).toHaveBeenCalled();
    });

    it('should handle dashboards with null Widgets gracefully', () => {
      const dashboards: Dashboard[] = [
        { ID: 1, Name: 'NoWidgets', Widgets: null },
      ];
      mockApiDashboardService.dashboardlistGet.and.returnValue(of(dashboards));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      service.setDashboardData();

      expect(service.userDashboards.length).toBe(0);
      expect(service.isLoaded).toBeTrue();
    });
  });

  describe('saveDashboard', () => {
    it('should call setDashboard with selectedDashboard by default', () => {
      const dashboard: Dashboard = { ID: 1, Name: 'Test' };
      service.selectedDashboard = dashboard;
      mockApiDashboardService.dashboardSet.and.returnValue(of(1));

      service.saveDashboard();

      expect(mockApiDashboardService.dashboardSet).toHaveBeenCalledWith(dashboard);
    });

    it('should call setDashboard with provided dashboard', () => {
      const dashboard: Dashboard = { ID: 2, Name: 'Custom' };
      mockApiDashboardService.dashboardSet.and.returnValue(of(2));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      service.saveDashboard(dashboard);

      expect(mockApiDashboardService.dashboardSet).toHaveBeenCalledWith(dashboard);
    });

    it('should call updateDashboardList on success', () => {
      mockApiDashboardService.dashboardSet.and.returnValue(of(1));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      spyOn(service, 'updateDashboardList');
      service.saveDashboard();

      expect(service.updateDashboardList).toHaveBeenCalled();
    });

    it('should call loadDashboard when saving a different dashboard than selected', () => {
      const differentDashboard: Dashboard = { ID: 99, Name: 'Other' };
      service.selectedDashboard = { ID: 1, Name: 'Current' };
      mockApiDashboardService.dashboardSet.and.returnValue(of(99));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      spyOn(service, 'loadDashboard');
      service.saveDashboard(differentDashboard);

      expect(service.loadDashboard).toHaveBeenCalledWith(99);
    });

    it('should NOT call loadDashboard from save path when saving the selected dashboard (default param)', () => {
      service.selectedDashboard = { ID: 1, Name: 'Current' };
      service.selectedDashboardOID = 1; // prevent updateDashboardList from calling loadDashboard
      mockApiDashboardService.dashboardSet.and.returnValue(of(1));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      spyOn(service, 'loadDashboard');
      service.saveDashboard(); // uses default = this.selectedDashboard

      expect(service.loadDashboard).not.toHaveBeenCalled();
    });

    it('should reset isDirty to false on success', () => {
      service.isDashboardDirty = true;
      mockApiDashboardService.dashboardSet.and.returnValue(of(1));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      service.saveDashboard();

      expect(service.isDashboardDirty).toBeFalse();
    });

    it('should call changeDashboard(null) on success', () => {
      mockApiDashboardService.dashboardSet.and.returnValue(of(1));
      mockApiDashboardService.dashboardsGet.and.returnValue(of([]));

      spyOn(service, 'changeDashboard');
      service.saveDashboard();

      expect(service.changeDashboard).toHaveBeenCalledWith(null);
    });

    it('should not update dashboard list when response is falsy', () => {
      mockApiDashboardService.dashboardSet.and.returnValue(of(0));

      spyOn(service, 'updateDashboardList');
      service.saveDashboard();

      expect(service.updateDashboardList).not.toHaveBeenCalled();
    });
  });

  describe('updateDashboardList', () => {
    const dashboardResponse: Dashboard[] = [
      { ID: 2, Name: 'Beta', Title: 'Beta Title' },
      { ID: 1, Name: 'Alpha', Title: 'Alpha Title' },
    ];

    it('should set dashboards from API response', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList();

      expect(service.dashboards).toEqual(dashboardResponse);
    });

    it('should set totalDashboards to response length', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList();

      expect(service.totalDashboards).toBe(2);
    });

    it('should map dashboards to ISymplListOption array', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList();

      expect(service.dashboardList.length).toBe(2);
      expect(service.dashboardList[0].secondaryText).toBeDefined();
    });

    it('should sort by name ascending by default', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList();

      expect(service.dashboardList[0].text).toBe('Alpha');
      expect(service.dashboardList[1].text).toBe('Beta');
    });

    it('should sort by oid (key) when sortBy is oid', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList('oid', 'asc');

      expect(service.sortBy).toBe('oid');
      expect(service.dashboardList[0].key).toBe(1);
      expect(service.dashboardList[1].key).toBe(2);
    });

    it('should sort descending when sortOrder is desc', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList('name', 'desc');

      expect(service.sortOrder).toBe('desc');
      expect(service.dashboardList[0].text).toBe('Beta');
      expect(service.dashboardList[1].text).toBe('Alpha');
    });

    it('should keep existing sortBy when empty string passed', () => {
      service.sortBy = 'oid';
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList('', '');

      expect(service.sortBy).toBe('oid');
    });

    it('should keep existing sortOrder when empty string passed', () => {
      service.sortOrder = 'desc';
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      service.updateDashboardList('', '');

      expect(service.sortOrder).toBe('desc');
    });

    it('should call loadDashboard with first dashboard when selectedDashboardOID is 0', () => {
      service.selectedDashboardOID = 0;
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));
      mockApiDashboardService.dashboardGet.and.returnValue(of({}));
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));

      spyOn(service, 'loadDashboard');
      service.updateDashboardList();

      expect(service.loadDashboard).toHaveBeenCalled();
    });

    it('should NOT call loadDashboard when selectedDashboardOID is already set', () => {
      service.selectedDashboardOID = 5;
      mockApiDashboardService.dashboardsGet.and.returnValue(of(dashboardResponse));

      spyOn(service, 'loadDashboard');
      service.updateDashboardList();

      expect(service.loadDashboard).not.toHaveBeenCalled();
    });

    it('should reset all memory items when response is falsy', () => {
      mockApiDashboardService.dashboardsGet.and.returnValue(of(null));

      service.updateDashboardList();

      expect(service.totalDashboards).toBe(0);
      expect(service.dashboards).toEqual([]);
      expect(service.dashboardList).toEqual([]);
    });
  });

  describe('selectDashboard', () => {
    it('should call changeDashboard when selecting different dashboard', () => {
      service.selectedDashboardOID = 1;
      spyOn(service, 'changeDashboard');

      service.selectDashboard(2);

      expect(service.changeDashboard).toHaveBeenCalledWith(2);
    });

    it('should NOT call changeDashboard when selecting same dashboard', () => {
      service.selectedDashboardOID = 5;
      spyOn(service, 'changeDashboard');

      service.selectDashboard(5);

      expect(service.changeDashboard).not.toHaveBeenCalled();
    });

    it('should default dashboardOid to 0 when no argument', () => {
      service.selectedDashboardOID = 1;
      spyOn(service, 'changeDashboard');

      service.selectDashboard();

      expect(service.changeDashboard).toHaveBeenCalledWith(0);
    });
  });

  describe('loadDashboard', () => {
    const dashboardResponse: Dashboard = { ID: 10, Name: 'Test Dashboard', Widgets: [] };

    beforeEach(() => {
      mockApiDashboardService.dashboardGet.and.returnValue(of(dashboardResponse));
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));
    });

    it('should set selectedDashboardOID before API call', () => {
      service.loadDashboard(42);
      expect(service.selectedDashboardOID).toBe(42);
    });

    it('should call getDashboard API with dashboardOid', () => {
      service.loadDashboard(10);
      expect(mockApiDashboardService.dashboardGet).toHaveBeenCalledWith(10);
    });

    it('should set selectedDashboard from response', () => {
      service.loadDashboard(10);
      expect(service.selectedDashboard).toEqual(dashboardResponse);
    });

    it('should call setDashboardUserReferences with selectedDashboardOID', () => {
      spyOn(service, 'setDashboardUserReferences');
      service.loadDashboard(10);
      expect(service.setDashboardUserReferences).toHaveBeenCalledWith(10);
    });

    it('should reset isDirty to false', () => {
      service.isDashboardDirty = true;
      service.loadDashboard(10);
      expect(service.isDashboardDirty).toBeFalse();
    });

    it('should call changeDashboard(null)', () => {
      spyOn(service, 'changeDashboard');
      service.loadDashboard(10);
      expect(service.changeDashboard).toHaveBeenCalledWith(null);
    });

    it('should NOT call getDashboard when dashboardOid is 0', () => {
      service.loadDashboard(0);
      expect(mockApiDashboardService.dashboardGet).not.toHaveBeenCalled();
    });

    it('should NOT call getDashboard when dashboardOid is default (0)', () => {
      service.loadDashboard();
      expect(mockApiDashboardService.dashboardGet).not.toHaveBeenCalled();
    });

    it('should call manageLocks when not readOnly', () => {
      service.isReadOnly = false;
      service.selectedDashboardOID = 5;
      spyOn(service, 'manageLocks');

      service.loadDashboard(10);

      expect(service.manageLocks).toHaveBeenCalledWith(5, 10);
    });

    it('should NOT call manageLocks when readOnly', () => {
      service.isReadOnly = true;
      spyOn(service, 'manageLocks');

      service.loadDashboard(10);

      expect(service.manageLocks).not.toHaveBeenCalled();
    });

    it('should not update selectedDashboard when response is falsy', () => {
      mockApiDashboardService.dashboardGet.and.returnValue(of(null));
      service.selectedDashboard = { ID: 99, Name: 'Old' };

      service.loadDashboard(10);

      expect(service.selectedDashboard).toEqual({ ID: 99, Name: 'Old' });
    });
  });

  describe('manageLocks', () => {
    it('should call removeLock when old and new dashboard OIDs differ', () => {
      service.lock = { LockID: 100 };
      mockLockingService.setLock.and.returnValue(of({ LockID: 200 }));

      service.manageLocks(1, 2);

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(100);
    });

    it('should NOT call removeLock when old and new dashboard OIDs are the same', () => {
      mockLockingService.setLock.and.returnValue(of({ LockID: 100 }));

      service.manageLocks(5, 5);

      expect(mockLockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should call setLock with new dashboard OID', () => {
      mockLockingService.setLock.and.returnValue(of({ LockID: 200 }));

      service.manageLocks(1, 2);

      expect(mockLockingService.setLock).toHaveBeenCalledWith('MidasPlus.Dashboard', 2);
    });

    it('should update service lock from setLock response', () => {
      const lockResponse: LockFunction = { LockID: 200 };
      mockLockingService.setLock.and.returnValue(of(lockResponse));

      service.manageLocks(1, 2);

      expect(service.lock).toEqual(lockResponse);
    });

    it('should emit lock via setLock subscription', (done) => {
      const lockResponse: LockFunction = { LockID: 300 };
      mockLockingService.setLock.and.returnValue(of(lockResponse));

      service.lockObject$.subscribe((value) => {
        expect(value).toEqual(lockResponse);
        done();
      });

      service.manageLocks(1, 2);
    });

    it('should NOT call lockingService.setLock when newDashboardOid is 0 (falsy)', () => {
      service.manageLocks(1, 0);

      expect(mockLockingService.setLock).not.toHaveBeenCalled();
    });
  });

  describe('setDashboardUserReferences', () => {
    it('should reset selectedDashboardUserReferenceList before API call', () => {
      service.selectedDashboardUserReferenceList = [{ key: 1, text: 'Old' }];
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of([]));

      service.setDashboardUserReferences(10);

      expect(service.selectedDashboardUserReferenceList).toEqual([]);
    });

    it('should map API response to ISymplListOption array', () => {
      const refs: UserDashboardReferenceItem[] = [
        { UserId: '1', UserName: 'John', UserOrRole: 'User' },
        { UserId: '2', UserName: 'Admin Role', UserOrRole: 'Role' },
      ];
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of(refs));

      service.setDashboardUserReferences(10);

      expect(service.selectedDashboardUserReferenceList.length).toBe(2);
      expect(service.selectedDashboardUserReferenceList[0]).toEqual({
        key: '1',
        text: 'John',
        secondaryText: 'User',
      });
      expect(service.selectedDashboardUserReferenceList[1]).toEqual({
        key: '2',
        text: 'Admin Role',
        secondaryText: 'Role',
      });
    });

    it('should NOT call API when dashboardOid is 0', () => {
      service.setDashboardUserReferences(0);
      expect(mockApiDashboardService.dashboardReferencesGet).not.toHaveBeenCalled();
    });

    it('should NOT call API when dashboardOid is default (0)', () => {
      service.setDashboardUserReferences();
      expect(mockApiDashboardService.dashboardReferencesGet).not.toHaveBeenCalled();
    });

    it('should not update list when response is falsy', () => {
      mockApiDashboardService.dashboardReferencesGet.and.returnValue(of(null));

      service.setDashboardUserReferences(10);

      expect(service.selectedDashboardUserReferenceList).toEqual([]);
    });
  });

  describe('getDashboardUserReferenceList', () => {
    beforeEach(() => {
      service.selectedDashboardUserReferenceList = [
        { key: 1, text: 'John', secondaryText: 'User' },
        { key: 2, text: 'Admin Role', secondaryText: 'Role' },
        { key: 3, text: 'Jane', secondaryText: 'User' },
      ];
    });

    it('should return full list when UserOrRole is empty string (default)', () => {
      const result = service.getDashboardUserReferenceList();
      expect(result.length).toBe(3);
    });

    it('should filter by User when UserOrRole is User', () => {
      const result = service.getDashboardUserReferenceList('User');
      expect(result.length).toBe(2);
      expect(result.every((item) => item.secondaryText === 'User')).toBeTrue();
    });

    it('should filter by Role when UserOrRole is Role', () => {
      const result = service.getDashboardUserReferenceList('Role');
      expect(result.length).toBe(1);
      expect(result[0].text).toBe('Admin Role');
    });

    it('should return empty array when no matches for filter', () => {
      const result = service.getDashboardUserReferenceList('NonExistent');
      expect(result.length).toBe(0);
    });
  });

  describe('getTrendsByTimePeriod', () => {
    it('should return all trends when key is null (default)', () => {
      const result = service.getTrendsByTimePeriod();
      expect(result.length).toBe(7);
    });

    it('should return all trends when key does not match any case', () => {
      const result = service.getTrendsByTimePeriod('UnknownPeriod');
      expect(result.length).toBe(7);
    });

    it('should return only Daily for Last7Days', () => {
      const result = service.getTrendsByTimePeriod('Last7Days');
      expect(result.length).toBe(1);
    });

    it('should return Daily, Weekly, Biweekly for Last14Days', () => {
      const result = service.getTrendsByTimePeriod('Last14Days');
      expect(result.length).toBe(3);
    });

    it('should return Daily, Weekly, Biweekly, Monthly for Last30Days', () => {
      const result = service.getTrendsByTimePeriod('Last30Days');
      expect(result.length).toBe(4);
    });

    it('should return Weekly through Quarterly for Last3Months', () => {
      const result = service.getTrendsByTimePeriod('Last3Months');
      expect(result.length).toBe(4);
    });

    it('should return Weekly through Semiannually for Last6Months', () => {
      const result = service.getTrendsByTimePeriod('Last6Months');
      expect(result.length).toBe(5);
    });

    it('should return Monthly through Annually for Last12Months', () => {
      const result = service.getTrendsByTimePeriod('Last12Months');
      expect(result.length).toBe(4);
    });

    it('should return Monthly through Annually for Last24Months', () => {
      const result = service.getTrendsByTimePeriod('Last24Months');
      expect(result.length).toBe(4);
    });

    it('should return Monthly through Annually for Last36Months', () => {
      const result = service.getTrendsByTimePeriod('Last36Months');
      expect(result.length).toBe(4);
    });
  });

  describe('API WRAPPER METHODS', () => {
    describe('getUserDashboards', () => {
      it('should call apiDashboardService.dashboardlistGet', () => {
        service.getUserDashboards();
        expect(mockApiDashboardService.dashboardlistGet).toHaveBeenCalled();
      });
    });

    describe('getDashboards', () => {
      it('should call apiDashboardService.dashboardsGet', () => {
        service.getDashboards();
        expect(mockApiDashboardService.dashboardsGet).toHaveBeenCalled();
      });
    });

    describe('getDashboard', () => {
      it('should call apiDashboardService.dashboardGet with dashboardId', () => {
        service.getDashboard(42);
        expect(mockApiDashboardService.dashboardGet).toHaveBeenCalledWith(42);
      });
    });

    describe('getUserDashboardReferences', () => {
      it('should call apiDashboardService.dashboardReferencesGet with dashboardId', () => {
        service.getUserDashboardReferences(10);
        expect(mockApiDashboardService.dashboardReferencesGet).toHaveBeenCalledWith(10);
      });
    });

    describe('setDashboard', () => {
      it('should call apiDashboardService.dashboardSet with dashboard', () => {
        const dashboard: Dashboard = { ID: 1, Name: 'Test' };
        service.setDashboard(dashboard);
        expect(mockApiDashboardService.dashboardSet).toHaveBeenCalledWith(dashboard);
      });
    });

    describe('deleteDashboard', () => {
      it('should call apiDashboardService.dashboardDelete with dashboardId', () => {
        service.deleteDashboard(5);
        expect(mockApiDashboardService.dashboardDelete).toHaveBeenCalledWith(5);
      });
    });

    describe('getIndicatorData', () => {
      it('should call apiDashboardService.getIndicatorData with input and predefinedPeriod', () => {
        const input: SmarTrackCompile = { chartType: 'bar' };
        service.getIndicatorData(input, 1 as any);
        expect(mockApiDashboardService.getIndicatorData).toHaveBeenCalledWith(input, 1);
      });
    });
  });

  describe('selectedDashboardChanged', () => {
    it('should be an EventEmitter', () => {
      expect(service.selectedDashboardChanged).toBeDefined();
      expect(service.selectedDashboardChanged.emit).toBeDefined();
    });

    it('should emit dashboard when triggered', (done) => {
      const dashboard: Dashboard = { ID: 1, Name: 'Test' };
      service.selectedDashboardChanged.subscribe((value) => {
        expect(value).toEqual(dashboard);
        done();
      });
      service.selectedDashboardChanged.emit(dashboard);
    });
  });

  describe('resetDashboardState (on logout)', () => {
    it('should clear previous user dashboard state when logoutEvent emits', () => {
      service.isLoaded = true;
      service.isReadOnly = false;
      service.isDashboardDirty = true;
      service.selectedDashboardOID = 7;
      service.selectedDashboard = { ID: 7, Name: 'Dash' };
      service.userDashboards = [{ ID: 7, Name: 'Dash' }];
      service.userDashboardList = [{ key: 7, text: 'Dash' }];
      service.dashboards = [{ ID: 7, Name: 'Dash' }];
      service.dashboardList = [{ key: 7, text: 'Dash' }];
      service.totalDashboards = 1;

      mockAuthenticationService.logoutEvent.next();

      expect(service.isLoaded).toBeFalse();
      expect(service.isReadOnly).toBeTrue();
      expect(service.isDashboardDirty).toBeFalse();
      expect(service.selectedDashboardOID).toBe(0);
      expect(service.selectedDashboard).toEqual({});
      expect(service.userDashboards).toEqual([]);
      expect(service.userDashboardList).toEqual([]);
      expect(service.dashboards).toEqual([]);
      expect(service.dashboardList).toEqual([]);
      expect(service.totalDashboards).toBe(0);
    });
  });
});
