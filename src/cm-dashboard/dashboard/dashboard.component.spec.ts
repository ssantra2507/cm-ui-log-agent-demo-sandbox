import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of } from 'rxjs';

import { DashboardComponent } from './dashboard.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { HelpService } from 'src/cm-help/service/help.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { AuthenticationService, DictionaryService, LockingService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

class MockCoreService {}

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let dashboardService: jasmine.SpyObj<DashboardService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  let changeDashboardOidSubject: BehaviorSubject<number>;

  beforeEach(async () => {
    changeDashboardOidSubject = new BehaviorSubject<number>(null);

    const dashboardSpy = jasmine.createSpyObj(
      'DashboardService',
      [
        'setDashboardSidebarStatus',
        'getDashboardOptions',
        'saveDashboard',
        'loadDashboard',
        'updateDashboardList',
        'getDashboardSidebarStatus',
        'getTrendsByTimePeriod',
        'isCommonChart',
        'deleteDashboard',
        'manageLocks',
        'setIsDirty',
        'changeDashboard',
        'resetSidebarDashboardList',
        'getDashboardUserReferenceList',
      ],
      {
        isDashboardDirty: false,
        selectedDashboard: {
          ID: 1,
          Name: 'Test Dashboard',
          Title: 'Test Description',
          Widgets: [],
        },
        selectedDashboardOID: 1,
        isReadOnly: false,
        lock: { LockID: 1, LockMessage: 'Test Lock Message' },
        isLocked: false,
        footerItemIndex: 0,
        chartTrends: [],
        changeDashboardOid: changeDashboardOidSubject,
        selectedWidget$: { subscribe: () => ({ unsubscribe: () => {} }) },
        changeDashboardOid$: changeDashboardOidSubject.asObservable(),
        lockObject$: { subscribe: () => ({ unsubscribe: () => {} }) },
        selectedDashboardChanged: { subscribe: () => ({ unsubscribe: () => {} }) },
      }
    );
    const authSpy = jasmine.createSpyObj('AuthenticationService', ['setSideBarState', 'getUser'], {
      sideBarVisibilityChanged: { subscribe: () => ({ unsubscribe: () => {} }) },
    });
    const lockingSpy = jasmine.createSpyObj('LockingService', ['removeLock']);
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getDictionary']);

    // Mock getDashboardOptions to return a proper GridsterConfig object
    dashboardSpy.getDashboardOptions.and.returnValue({
      itemResizeCallback: null,
      itemRemovedCallback: null,
      api: {
        resize: jasmine.createSpy('resize'),
        optionsChanged: jasmine.createSpy('optionsChanged'),
      },
    });

    // Mock getUser to return a user object
    authSpy.getUser.and.returnValue({ SessionID: 'test-session' });

    // Mock getDashboardSidebarStatus to return an observable
    dashboardSpy.getDashboardSidebarStatus.and.returnValue({
      pipe: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }),
    });

    // Mock deleteDashboard to return an observable
    dashboardSpy.deleteDashboard.and.returnValue({
      subscribe: (callback: any) => {
        callback(true);
        return { unsubscribe: () => {} };
      },
    });

    // Mock getDashboardUserReferenceList to return empty array
    dashboardSpy.getDashboardUserReferenceList.and.returnValue([]);

    // Mock CMValidators with stubbed methods
    const mockValidators = {
      noDuplicateDashboardName: () => () => null,
      noInvalidCacheCharacters: () => () => null,
    };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent], // standalone component
      providers: [
        { provide: DashboardService, useValue: dashboardSpy },
        { provide: AuthenticationService, useValue: authSpy },
        { provide: BsModalService, useValue: {} },
        { provide: Router, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
        {
          provide: OpenitemsService,
          useValue: {
            pillCloseEvent: { subscribe: () => ({ unsubscribe: () => {} }) },
            setItemRoute: jasmine.createSpy('setItemRoute'),
            getItemList: jasmine.createSpy('getItemList').and.returnValue([{ Name: 'Home', Route: '/home' }]),
            setItemName: jasmine.createSpy('setItemName'),
            closeItem: jasmine.createSpy('closeItem'),
            registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
            removeItem: jasmine.createSpy('removeItem'),
            getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
            selectItem: jasmine.createSpy('selectItem'),
            accessArray: [],
          },
        },
        {
          provide: PatientService,
          useValue: {
            clearPatient: jasmine.createSpy('clearPatient'),
          },
        },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: LockingService, useValue: lockingSpy },
        { provide: 'CoreService', useClass: MockCoreService },
        { provide: FormBuilder, useClass: FormBuilder },
        { provide: CMValidators, useValue: mockValidators },
        { provide: ToastNotificationService, useValue: { genericToast: jasmine.createSpy('genericToast') } },
        {
          provide: ChangeDetectorRef,
          useValue: { detectChanges: jasmine.createSpy('detectChanges') },
        },
        {
          provide: HelpService,
          useValue: {},
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    dashboardService = TestBed.inject(DashboardService) as jasmine.SpyObj<DashboardService>;
    authService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    dictionaryService = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;

    // Mock getDictionary to return an observable with empty results by default
    // This prevents errors during ngOnInit when setFacilityList is called
    dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));

    fixture.detectChanges();
  });

  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  describe('setFacilityList', () => {
    it('should populate facilityList with mapped facility data', () => {
      const mockResponse = {
        Results: {
          Dict: [
            { OID: 1, DisplayValue: 'Facility A' },
            { OID: 2, DisplayValue: 'Facility B' },
            { OID: 3, DisplayValue: 'Facility C' },
          ],
        },
      };

      dictionaryService.getDictionary.and.returnValue(of(mockResponse));

      component.setFacilityList();

      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(DictionaryEnum.Facilities, {}, false);
      expect(component.facilityList).toEqual([
        { key: 1, text: 'Facility A' },
        { key: 2, text: 'Facility B' },
        { key: 3, text: 'Facility C' },
      ]);
    });

    it('should not populate facilityList when response is null', () => {
      dictionaryService.getDictionary.and.returnValue(of(null));

      component.facilityList = [];
      component.setFacilityList();

      expect(component.facilityList).toEqual([]);
    });

    it('should not populate facilityList when response is undefined', () => {
      dictionaryService.getDictionary.and.returnValue(of(undefined));

      component.facilityList = [];
      component.setFacilityList();

      expect(component.facilityList).toEqual([]);
    });
  });

  describe('toggleDashboardSidebar', () => {
    it('should toggle sidebar state from false to true', () => {
      component.sidebarEnabled = false;
      component.toggleDashboardSidebar();
      expect(dashboardService.setDashboardSidebarStatus).toHaveBeenCalledWith(true);
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, true);
    });

    it('should toggle sidebar state from true to false', () => {
      component.sidebarEnabled = true;
      dashboardService.setDashboardSidebarStatus.calls.reset();
      authService.setSideBarState.calls.reset();

      component.toggleDashboardSidebar();

      expect(dashboardService.setDashboardSidebarStatus).toHaveBeenCalledWith(false);
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, true);
    });
  });

  describe('toggleOverlayPanelViewers', () => {
    beforeEach(() => {
      // Mock the overlay panel and message bar references
      component.overlayPanelViewers = {
        nativeElement: {
          visible: false,
          show: jasmine.createSpy('show'),
          hide: jasmine.createSpy('hide'),
        },
      } as any;
      component.overlayPanelMessageBar = {
        nativeElement: {
          show: jasmine.createSpy('show'),
          hide: jasmine.createSpy('hide'),
        },
      } as any;
    });

    it('should show panels when they are hidden', () => {
      component.overlayPanelViewers.nativeElement.visible = false;

      component.toggleOverlayPanelViewers();

      expect(component.overlayPanelViewers.nativeElement.show).toHaveBeenCalled();
      expect(component.overlayPanelMessageBar.nativeElement.show).toHaveBeenCalled();
    });

    it('should hide panels when they are visible', () => {
      component.overlayPanelViewers.nativeElement.visible = true;

      component.toggleOverlayPanelViewers();

      expect(component.overlayPanelViewers.nativeElement.hide).toHaveBeenCalled();
      expect(component.overlayPanelMessageBar.nativeElement.hide).toHaveBeenCalled();
    });
  });

  describe('addDashboard', () => {
    it('should open dashboard definition modal in new mode', () => {
      spyOn(component, 'modalOpenDashboardDefinition');
      component.addDashboard();
      expect(component.modalOpenDashboardDefinition).toHaveBeenCalledWith(true);
    });
  });

  describe('cancelForm', () => {
    it('should navigate to return route when dashboard is not dirty', () => {
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      spyOn(component, 'purgeSelf');
      const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
      (component as any).router = routerSpy;
      dashboardService.isDashboardDirty = false;

      component.cancelForm(false);

      expect(component.purgeSelf).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should force close when closeForm is true even if dirty', () => {
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      spyOn(component, 'purgeSelf');
      const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
      (component as any).router = routerSpy;
      dashboardService.isDashboardDirty = true;

      component.cancelForm(true);

      expect(component.purgeSelf).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  describe('saveForm', () => {
    it('should call saveDashboard on dashboardService', () => {
      component.saveForm(false);
      expect(dashboardService.saveDashboard).toHaveBeenCalled();
    });

    it('should call cancelForm with true when closeForm is true', () => {
      spyOn(component, 'cancelForm');
      component.saveForm(true);
      expect(dashboardService.saveDashboard).toHaveBeenCalled();
      expect(component.cancelForm).toHaveBeenCalledWith(true);
    });
  });

  describe('modalOpenDashboardDefinition', () => {
    it('should reset form when creating new dashboard', () => {
      component.modalOpenDashboardDefinition(true);
      expect(component.newDashboard).toBe(true);
      expect(component.formDashboardDefinition.value.name).toBeNull();
      expect(component.formDashboardDefinition.value.description).toBeNull();
    });

    it('should populate form when editing existing dashboard', () => {
      dashboardService.selectedDashboard = {
        Name: 'Test Dashboard',
        Title: 'Test Description',
      } as any;
      component.modalOpenDashboardDefinition(false);
      expect(component.newDashboard).toBe(false);
      expect(component.formDashboardDefinition.value.name).toBe('Test Dashboard');
      expect(component.formDashboardDefinition.value.description).toBe('Test Description');
    });
  });

  describe('modalConfirmDashboardDefinition', () => {
    it('should create new dashboard when newDashboard is true', () => {
      component.newDashboard = true;
      component.formDashboardDefinition.setValue({
        name: 'New Dashboard',
        description: 'New Description',
      });

      component.modalConfirmDashboardDefinition();

      expect(dashboardService.saveDashboard).toHaveBeenCalledWith(
        jasmine.objectContaining({
          ID: 0,
          Name: 'New Dashboard',
          Title: 'New Description',
          Widgets: [],
        })
      );
    });

    it('should update existing dashboard when newDashboard is false', () => {
      component.newDashboard = false;
      dashboardService.selectedDashboard = {
        ID: 123,
        Name: 'Old Name',
        Title: 'Old Title',
        Widgets: [],
      } as any;
      component.formDashboardDefinition.setValue({
        name: 'Updated Name',
        description: 'Updated Description',
      });

      component.modalConfirmDashboardDefinition();

      expect(dashboardService.selectedDashboard.Name).toBe('Updated Name');
      expect(dashboardService.selectedDashboard.Title).toBe('Updated Description');
      expect(dashboardService.saveDashboard).toHaveBeenCalled();
    });
  });

  describe('changeTimePeriod', () => {
    it('should update trends based on selected period', () => {
      const mockTrends = [{ key: 'trend1', text: 'Trend 1' }];
      dashboardService.getTrendsByTimePeriod.and.returnValue(mockTrends);

      component.changeTimePeriod('monthly');

      expect(dashboardService.getTrendsByTimePeriod).toHaveBeenCalledWith('monthly');
    });

    it('should reset trend if current selection is invalid', () => {
      const mockTrends = [{ key: 'trend1', text: 'Trend 1' }];
      dashboardService.getTrendsByTimePeriod.and.returnValue(mockTrends);
      dashboardService.chartTrends = mockTrends;
      component.formWidgetDefinition.controls.trend.setValue('invalidTrend');

      component.changeTimePeriod('monthly');

      expect(component.formWidgetDefinition.value.trend).toBeNull();
    });
  });

  describe('changeChartType', () => {
    it('should enable includeLegend control for common charts', () => {
      dashboardService.isCommonChart.and.returnValue(true);
      component.formWidgetDefinition.controls.includeLegend.disable();

      component.changeChartType('bar');

      expect(dashboardService.isCommonChart).toHaveBeenCalledWith('bar');
      expect(component.formWidgetDefinition.controls.includeLegend.disabled).toBe(false);
    });

    it('should disable includeLegend control for non-common charts', () => {
      dashboardService.isCommonChart.and.returnValue(false);
      component.formWidgetDefinition.controls.includeLegend.enable();

      component.changeChartType('pie');

      expect(dashboardService.isCommonChart).toHaveBeenCalledWith('pie');
      expect(component.formWidgetDefinition.controls.includeLegend.disabled).toBe(true);
      expect(component.formWidgetDefinition.controls.includeLegend.value).toBe(false);
    });
  });

  describe('getDropdownValues', () => {
    it('should convert DictTerm array to string array of OIDs', () => {
      const items = [
        { OID: 1, Name: 'Item 1' },
        { OID: 2, Name: 'Item 2' },
        { OID: 3, Name: 'Item 3' },
      ] as any[];

      const result = component.getDropdownValues(items);

      expect(result).toEqual(['1', '2', '3']);
    });

    it('should return empty array for empty input', () => {
      const result = component.getDropdownValues([]);
      expect(result).toEqual([]);
    });
  });

  describe('getPaletteColors', () => {
    it('should return color palette for given theme', () => {
      const result = component.getPaletteColors('Material');
      expect(result).toBeDefined();
    });
  });

  describe('getBackgroundColor', () => {
    it('should return CSS background-color style string', () => {
      const result = component.getBackgroundColor('#FF0000');
      expect(result).toBe('background-color: #FF0000;');
    });

    it('should handle empty color string', () => {
      const result = component.getBackgroundColor('');
      expect(result).toBe('background-color: ;');
    });
  });

  describe('form validation', () => {
    it('should invalidate dashboard form when name is empty', () => {
      component.formDashboardDefinition.controls.name.setValue('');
      expect(component.formDashboardDefinition.controls.name.valid).toBe(false);
    });

    it('should invalidate dashboard form when description is empty', () => {
      component.formDashboardDefinition.controls.description.setValue('');
      expect(component.formDashboardDefinition.controls.description.valid).toBe(false);
    });

    it('should validate dashboard form with valid data', () => {
      component.formDashboardDefinition.controls.name.setValue('Valid Name');
      component.formDashboardDefinition.controls.description.setValue('Valid Description');
      expect(component.formDashboardDefinition.valid).toBe(true);
    });

    it('should invalidate widget form when title is empty', () => {
      component.formWidgetDefinition.controls.title.setValue('');
      expect(component.formWidgetDefinition.controls.title.valid).toBe(false);
    });

    it('should invalidate widget form when indicators are empty', () => {
      component.formWidgetDefinition.controls.indicators.setValue('');
      expect(component.formWidgetDefinition.controls.indicators.valid).toBe(false);
    });

    it('should invalidate widget form when both facilities and allFacilitiesSelected are empty', () => {
      component.formWidgetDefinition.controls.facilities.setValue('');
      component.formWidgetDefinition.controls.allFacilitiesSelected.setValue(false);
      expect(component.formWidgetDefinition.hasError('atLeastOneFacilityRequired')).toBe(true);
      expect(component.formWidgetDefinition.valid).toBe(false);
    });

    it('should validate widget form when facilities are provided but allFacilitiesSelected is false', () => {
      component.formWidgetDefinition.controls.title.setValue('Test');
      component.formWidgetDefinition.controls.indicators.setValue(['1']);
      component.formWidgetDefinition.controls.facilities.setValue(['10']);
      component.formWidgetDefinition.controls.allFacilitiesSelected.setValue(false);
      component.formWidgetDefinition.controls.chartType.setValue('bar');
      component.formWidgetDefinition.controls.chartTheme.setValue('Material');
      component.formWidgetDefinition.controls.trend.setValue('Monthly');
      component.formWidgetDefinition.controls.period.setValue('ThisMonth');
      expect(component.formWidgetDefinition.hasError('atLeastOneFacilityRequired')).toBe(false);
    });

    it('should validate widget form when allFacilitiesSelected is true but facilities are empty', () => {
      component.formWidgetDefinition.controls.title.setValue('Test');
      component.formWidgetDefinition.controls.indicators.setValue(['1']);
      component.formWidgetDefinition.controls.facilities.setValue('');
      component.formWidgetDefinition.controls.allFacilitiesSelected.setValue(true);
      component.formWidgetDefinition.controls.chartType.setValue('bar');
      component.formWidgetDefinition.controls.chartTheme.setValue('Material');
      component.formWidgetDefinition.controls.trend.setValue('Monthly');
      component.formWidgetDefinition.controls.period.setValue('ThisMonth');
      expect(component.formWidgetDefinition.hasError('atLeastOneFacilityRequired')).toBe(false);
    });
  });

  describe('DELETE DASHBOARD MODAL Methods', () => {
    beforeEach(() => {
      // Mock modal references
      component.modalRefDeleteDashboard = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
    });

    describe('modalOpenDeleteDashboard', () => {
      it('should open delete dashboard modal', () => {
        component.modalOpenDeleteDashboard();
        expect(component.modalRefDeleteDashboard.nativeElement.open).toHaveBeenCalled();
      });
    });

    describe('modalCancelDeleteDashboard', () => {
      it('should close delete dashboard modal', () => {
        component.modalCancelDeleteDashboard();
        expect(component.modalRefDeleteDashboard.nativeElement.close).toHaveBeenCalled();
      });
    });

    describe('modalConfirmDeleteDashboard', () => {
      it('should delete dashboard and show success toast', () => {
        const mockDashboard = { ID: 123, Name: 'Test Dashboard for Delete' };
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: mockDashboard,
          writable: true,
          configurable: true,
        });
        // Make selectedDashboardOID writable with getter/setter so the component can set it to 0
        let selectedDashboardOIDValue = 1;
        Object.defineProperty(dashboardService, 'selectedDashboardOID', {
          get: () => selectedDashboardOIDValue,
          set: (value) => {
            selectedDashboardOIDValue = value;
          },
          configurable: true,
        });
        dashboardService.deleteDashboard.and.returnValue(of(true));
        const toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;

        component.modalConfirmDeleteDashboard();

        expect(dashboardService.deleteDashboard).toHaveBeenCalledWith(123);
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Dashboard deleted',
          '"Test Dashboard for Delete" was successfully deleted.',
          'success'
        );
        expect(dashboardService.selectedDashboardOID).toBe(0);
        expect(dashboardService.updateDashboardList).toHaveBeenCalled();
        expect(component.modalRefDeleteDashboard.nativeElement.close).toHaveBeenCalled();
      });

      it('should not show toast or close modal when deletion fails', () => {
        const mockDashboard = { ID: 123, Name: 'Test Dashboard for Delete' };
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: mockDashboard,
          writable: true,
          configurable: true,
        });
        dashboardService.deleteDashboard.and.returnValue(of(false));
        const toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;

        component.modalConfirmDeleteDashboard();

        expect(dashboardService.deleteDashboard).toHaveBeenCalledWith(123);
        expect(toastService.genericToast).not.toHaveBeenCalled();
        expect(component.modalRefDeleteDashboard.nativeElement.close).not.toHaveBeenCalled();
      });
    });
  });

  describe('WIDGET DEFINITION MODAL Methods', () => {
    beforeEach(() => {
      // Mock modal references
      component.modalRefWidgetDefinition = {
        nativeElement: {
          show: jasmine.createSpy('show'),
          close: jasmine.createSpy('close'),
        },
      } as any;

      // Setup lists for widget definition
      component.indicatorList = [
        { key: '1', text: 'Indicator 1' },
        { key: '2', text: 'Indicator 2' },
      ];
      component.facilityList = [
        { key: '10', text: 'Facility A' },
        { key: '20', text: 'Facility B' },
      ];
    });

    describe('modalOpenWidgetDefinition', () => {
      it('should open modal and populate form when editing existing widget', () => {
        const mockWidget = {
          chartTitle: 'Test Widget',
          Indicators: [{ OID: 1, Name: 'Indicator 1' }],
          Facilities: {
            Facilities: [{ OID: 10, Name: 'Facility A' }],
          },
          chartType: 'bar',
          chartTheme: 'Material',
          Trend: 'Monthly',
          predefinedPeriod: 'ThisMonth',
          includeLegend: true,
        } as any;

        // Use Object.defineProperty to properly override the read-only property
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: { Widgets: [{ options: JSON.stringify(mockWidget) }] },
          writable: true,
          configurable: true,
        });

        component.modalOpenWidgetDefinition(mockWidget);

        expect(component.activeWidget).toBe(mockWidget);
        expect(component.activeWidgetIndex).toBe(0);
        expect(component.formWidgetDefinition.value.title).toBe('Test Widget');
        expect(component.formWidgetDefinition.value.chartType).toBe('bar');
        // Use getRawValue() to access disabled form control values
        expect(component.formWidgetDefinition.getRawValue().includeLegend).toBe(true);
        expect(component.modalRefWidgetDefinition.nativeElement.show).toHaveBeenCalled();
      });

      it('should open modal and reset form when creating new widget', () => {
        spyOn(component.formWidgetDefinition, 'reset');

        component.modalOpenWidgetDefinition(null);

        expect(component.activeWidget).toBeNull();
        expect(component.activeWidgetIndex).toBeNull();
        expect(component.formWidgetDefinition.reset).toHaveBeenCalled();
        expect(component.formWidgetDefinition.controls.includeLegend.disabled).toBe(true);
        expect(component.modalRefWidgetDefinition.nativeElement.show).toHaveBeenCalled();
      });

      it('should disable form when dashboard is locked', () => {
        Object.defineProperty(dashboardService, 'isLocked', { value: true, writable: true, configurable: true });
        spyOn(component.formWidgetDefinition, 'disable');

        component.modalOpenWidgetDefinition(null);

        expect(component.formWidgetDefinition.disable).toHaveBeenCalled();

        // Reset to false for other tests
        Object.defineProperty(dashboardService, 'isLocked', { value: false, writable: true, configurable: true });
      });
    });

    describe('modalCancelWidgetDefinition', () => {
      it('should reset form and close modal', () => {
        spyOn(component.formWidgetDefinition, 'reset');

        component.modalCancelWidgetDefinition();

        expect(component.formWidgetDefinition.reset).toHaveBeenCalled();
        expect(component.modalRefWidgetDefinition.nativeElement.close).toHaveBeenCalled();
      });
    });

    describe('modalConfirmWidgetDefinition', () => {
      beforeEach(() => {
        component.formWidgetDefinition.patchValue({
          title: 'New Widget',
          indicators: ['1', '2'],
          facilities: ['10', '20'],
          allFacilitiesSelected: false,
          chartType: 'line',
          chartTheme: 'Material',
          trend: 'Monthly',
          period: 'ThisMonth',
          includeLegend: true,
        });

        // Use Object.defineProperty to properly override the read-only property
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: { Widgets: [] },
          writable: true,
          configurable: true,
        });
      });

      it('should add new widget to dashboard', () => {
        component.activeWidgetIndex = null;
        const toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;

        component.modalConfirmWidgetDefinition();

        expect(dashboardService.selectedDashboard.Widgets.length).toBe(1);
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Widget added',
          '"New Widget" was successfully added to the dashboard.',
          'success'
        );
        expect(dashboardService.setIsDirty).toHaveBeenCalledWith(true);
        expect(component.modalRefWidgetDefinition.nativeElement.close).toHaveBeenCalled();
      });

      it('should update existing widget in dashboard', () => {
        const existingWidget = {
          x: 5,
          y: 10,
          cols: 2,
          rows: 3,
          type: 'IndicatorWidgetComponent',
          options: '{}',
        };
        // Override with widget array for this test
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: { Widgets: [existingWidget] },
          writable: true,
          configurable: true,
        });
        component.activeWidgetIndex = 0;

        component.modalConfirmWidgetDefinition();

        expect(dashboardService.selectedDashboard.Widgets.length).toBe(1);
        expect(dashboardService.selectedDashboard.Widgets[0].x).toBe(5);
        expect(dashboardService.selectedDashboard.Widgets[0].y).toBe(10);
        expect(dashboardService.selectedDashboard.Widgets[0].cols).toBe(2);
        expect(dashboardService.selectedDashboard.Widgets[0].rows).toBe(3);
        expect(dashboardService.setIsDirty).toHaveBeenCalledWith(true);
      });

      it('should initialize Widgets array if it does not exist', () => {
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: {},
          writable: true,
          configurable: true,
        });
        component.activeWidgetIndex = null;

        component.modalConfirmWidgetDefinition();

        expect(dashboardService.selectedDashboard.Widgets).toBeDefined();
        expect(Array.isArray(dashboardService.selectedDashboard.Widgets)).toBe(true);
      });
    });
  });

  describe('LOCKED DASHBOARD MODAL Methods', () => {
    beforeEach(() => {
      // Mock modal references
      component.modalRefLockedDashboard = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
    });

    describe('modalOpenLockedDashboard', () => {
      it('should open locked dashboard modal', () => {
        component.modalOpenLockedDashboard();
        expect(component.modalRefLockedDashboard.nativeElement.open).toHaveBeenCalled();
      });
    });

    describe('modalConfirmLockedDashboard', () => {
      it('should close locked dashboard modal', () => {
        component.modalConfirmLockedDashboard();
        expect(component.modalRefLockedDashboard.nativeElement.close).toHaveBeenCalled();
      });
    });
  });

  describe('UNSAVED CHANGES MODAL Methods', () => {
    beforeEach(() => {
      // Mock modal references
      component.modalRefUnsavedChanges = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
      component.modalRefDashboardDefinition = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
    });

    describe('modalCancelUnsavedChanges', () => {
      it('should reset sidebar list and close modal when newDashboardOid exists', () => {
        changeDashboardOidSubject.next(123);

        component.modalCancelUnsavedChanges();

        expect(dashboardService.resetSidebarDashboardList).toHaveBeenCalled();
        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(null);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });

      it('should not reset sidebar list when newDashboardOid is null', () => {
        changeDashboardOidSubject.next(null);

        component.modalCancelUnsavedChanges();

        expect(dashboardService.resetSidebarDashboardList).not.toHaveBeenCalled();
        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(null);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });
    });

    describe('modalDiscardUnsavedChanges', () => {
      it('should call cancelForm when newDashboardOid is null', () => {
        changeDashboardOidSubject.next(null);
        spyOn(component, 'cancelForm');

        component.modalDiscardUnsavedChanges();

        expect(component.cancelForm).toHaveBeenCalledWith(true);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });

      it('should open dashboard definition modal when newDashboardOid is 0', () => {
        changeDashboardOidSubject.next(0);

        component.modalDiscardUnsavedChanges();

        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(null);
        expect(component.modalRefDashboardDefinition.nativeElement.open).toHaveBeenCalled();
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });

      it('should load new dashboard when newDashboardOid is a valid ID', () => {
        changeDashboardOidSubject.next(456);

        component.modalDiscardUnsavedChanges();

        expect(dashboardService.loadDashboard).toHaveBeenCalledWith(456);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });
    });

    describe('modalConfirmUnsavedChanges', () => {
      beforeEach(() => {
        spyOn(component, 'saveForm');
      });

      it('should save and close form when newDashboardOid is null', () => {
        changeDashboardOidSubject.next(null);

        component.modalConfirmUnsavedChanges();

        expect(component.saveForm).toHaveBeenCalledWith(true);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });

      it('should save and open dashboard definition modal when newDashboardOid is 0', () => {
        changeDashboardOidSubject.next(0);

        component.modalConfirmUnsavedChanges();

        expect(component.saveForm).toHaveBeenCalledWith(false);
        expect(component.modalRefDashboardDefinition.nativeElement.open).toHaveBeenCalled();
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });

      it('should save and load new dashboard when newDashboardOid is a valid ID', () => {
        changeDashboardOidSubject.next(789);

        component.modalConfirmUnsavedChanges();

        expect(component.saveForm).toHaveBeenCalledWith(false);
        expect(dashboardService.loadDashboard).toHaveBeenCalledWith(789);
        expect(component.modalRefUnsavedChanges.nativeElement.close).toHaveBeenCalled();
      });
    });
  });

  describe('DASHBOARD DEFINITION MODAL Methods (Extended)', () => {
    beforeEach(() => {
      // Mock modal references
      component.modalRefDashboardDefinition = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
      component.modalRefUnsavedChanges = {
        nativeElement: {
          open: jasmine.createSpy('open'),
          close: jasmine.createSpy('close'),
        },
      } as any;
    });

    describe('modalOpenDashboardDefinition', () => {
      it('should reset form and open dashboard definition modal when adding new dashboard and not dirty', () => {
        Object.defineProperty(dashboardService, 'isDashboardDirty', {
          value: false,
          writable: true,
          configurable: true,
        });
        spyOn(component.formDashboardDefinition, 'reset');

        component.modalOpenDashboardDefinition(true);

        expect(component.newDashboard).toBe(true);
        expect(component.formDashboardDefinition.reset).toHaveBeenCalled();
        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(0);
        expect(component.modalRefDashboardDefinition.nativeElement.open).toHaveBeenCalled();
        expect(component.modalRefUnsavedChanges.nativeElement.open).not.toHaveBeenCalled();
      });

      it('should open unsaved changes modal when adding new dashboard and dirty', () => {
        Object.defineProperty(dashboardService, 'isDashboardDirty', {
          value: true,
          writable: true,
          configurable: true,
        });
        spyOn(component.formDashboardDefinition, 'reset');

        component.modalOpenDashboardDefinition(true);

        expect(component.newDashboard).toBe(true);
        expect(component.formDashboardDefinition.reset).toHaveBeenCalled();
        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(0);
        expect(component.modalRefUnsavedChanges.nativeElement.open).toHaveBeenCalled();
        expect(component.modalRefDashboardDefinition.nativeElement.open).not.toHaveBeenCalled();

        // Reset for other tests
        Object.defineProperty(dashboardService, 'isDashboardDirty', {
          value: false,
          writable: true,
          configurable: true,
        });
      });

      it('should populate form with existing dashboard when editing', () => {
        Object.defineProperty(dashboardService, 'selectedDashboard', {
          value: {
            Name: 'Existing Dashboard',
            Title: 'Existing Description',
          },
          writable: true,
          configurable: true,
        });

        component.modalOpenDashboardDefinition(false);

        expect(component.newDashboard).toBe(false);
        expect(component.formDashboardDefinition.value.name).toBe('Existing Dashboard');
        expect(component.formDashboardDefinition.value.description).toBe('Existing Description');
        expect(component.modalRefDashboardDefinition.nativeElement.open).toHaveBeenCalled();
      });
    });

    describe('modalCancelDashboardDefinition', () => {
      it('should reset changeDashboard and close modal', () => {
        component.modalCancelDashboardDefinition();

        expect(dashboardService.changeDashboard).toHaveBeenCalledWith(null);
        expect(component.modalRefDashboardDefinition.nativeElement.close).toHaveBeenCalled();
      });
    });
  });
});
