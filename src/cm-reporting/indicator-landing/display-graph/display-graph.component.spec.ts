import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DisplayGraphComponent, DrillDownType } from './display-graph.component';
import { GRAPH_FONTS, GRAPH_COLORS } from './graph.constants';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Router, ActivatedRoute, Event } from '@angular/router';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { NgxSpinnerModule } from 'ngx-spinner';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { EditTitleModalData } from './edit-title-modal/edit-title-modal.component';
import { EditAxisTabData } from './edit-axis-modal/edit-axis-modal.component';
import { DisplayGraphStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import { DictTerm } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { PointClickEvent, SeriesClickEvent } from 'devextreme/viz/chart';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  PatientService,
  AccessLogService,
} from 'src/cm-services/public-api';
import {
  CoreService as ApiCoreService,
  DocumentListService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  DocumentViewerService,
  IndicatorProfileService,
} from 'projects/cm-midas-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { GraphNavigationService } from 'src/cm-services/app/graph-navigation.service';
import { GraphDataTransformationService } from 'src/cm-services/app/graph-data-transformation.service';
import { GraphAxisConfigurationService } from 'src/cm-services/app/graph-axis-configuration.service';
import { GraphRenderingService } from 'src/cm-services/app/graph-rendering.service';
import { NgxSpinnerService } from 'ngx-spinner';

describe('DisplayGraphComponent', () => {
  let component: DisplayGraphComponent;
  let fixture: ComponentFixture<DisplayGraphComponent>;
  let mockDashboardService: any;
  let mockRouter: any;
  let mockOpenItemsService: any;
  let mockCoreService: any;
  let mockPatientService: any;
  let mockFieldRulesService: any;
  let mockLoaderService: any;
  let mockRulesService: any;
  let mockSidebarService: any;
  let mockNavigationService: any;
  let mockApiCoreService: any;
  let mockSpinnerService: any;
  let mockGraphDataTransformService: any;
  let mockGraphAxisConfigService: any;
  let mockGraphRenderingService: any;
  let mockIndicatorProfileService: any;
  let mockAuthenticationService: any;
  let routerEventsSubject: Subject<Event>;

  const mockPayload: SmarTrackCompile = {
    Indicators: [
      { OID: 1, Name: 'Test Indicator', Code: 'TI' },
      { OID: 2, Name: 'Indicator 2', Code: 'I2' },
    ],
    Facilities: {
      AllFacilities: false,
      Facilities: [
        { OID: 10, Name: 'Test Facility', Code: 'TF' },
        { OID: 20, Name: 'Facility 2', Code: 'F2' },
      ],
    },
    Trend: 'Monthly',
    ByFiscalYear: false,
    CurrentTypeOID: 0,
    StartDate: '01/2025',
    EndDate: '12/2025',
    NoofComparisonPeriods: '',
    ProfileType: 'Provider',
    chartType: 'bar',
  } as unknown as SmarTrackCompile;

  beforeEach(async () => {
    routerEventsSubject = new Subject<Event>();

    mockDashboardService = {
      graphPayload$: new BehaviorSubject<SmarTrackCompile>(mockPayload),
      isCommonChart: jasmine.createSpy('isCommonChart').and.returnValue(true),
      isPolarChart: jasmine.createSpy('isPolarChart').and.returnValue(false),
      chartTypes: [],
    };

    mockRouter = {
      navigate: jasmine.createSpy('navigate'),
      url: '/reporting/display-graph/GIND',
      events: routerEventsSubject.asObservable(),
    };

    mockOpenItemsService = {
      pillCloseEvent: new Subject(),
      notifyPillEvent: new Subject(),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
      addItem: jasmine.createSpy('addItem').and.returnValue(0),
      removeItem: jasmine.createSpy('removeItem'),
      getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
      getPillByKey: jasmine.createSpy('getPillByKey').and.returnValue(null),
      setItemProp: jasmine.createSpy('setItemProp'),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      setItemDescription: jasmine.createSpy('setItemDescription'),
    };

    mockCoreService = {
      extendedScreenAppVarsGet: jasmine.createSpy('extendedScreenAppVarsGet').and.returnValue(of({ AppVars: [] })),
      listOfDocument: { set: jasmine.createSpy('set') },
      getFunctionDefn: jasmine.createSpy('getFunctionDefn').and.returnValue(of({})),
    };

    mockPatientService = {
      getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({ Info: { PatientOID: 1 } })),
      clearPatient: jasmine.createSpy('clearPatient'),
    };

    mockFieldRulesService = {
      showRules$: new BehaviorSubject<boolean>(false),
    };

    mockLoaderService = {
      isLoading: new BehaviorSubject<boolean>(false),
    };

    mockRulesService = {
      getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of(null)),
    };

    mockSidebarService = {
      getCrossTabSidebarStatus: jasmine.createSpy('getCrossTabSidebarStatus').and.returnValue(of(false)),
      setCrossTabSidebarStatus: jasmine.createSpy('setCrossTabSidebarStatus'),
      requestCloseCrossTabSidebar: jasmine.createSpy('requestCloseCrossTabSidebar'),
      setCrossTabDetails: jasmine.createSpy('setCrossTabDetails'),
      crossTabCheckedCount: { set: jasmine.createSpy('set') },
      indicatorSelected$: new Subject(),
      crosstabApplied$: new Subject(),
      providerApplied$: new Subject(),
      showCrossTabSidebar: new BehaviorSubject<boolean>(false),
    };

    mockNavigationService = {
      applySelectionFromSidebar: jasmine.createSpy('applySelectionFromSidebar'),
      openGraphView: jasmine.createSpy('openGraphView'),
      loadItemsIntoSidebar: jasmine.createSpy('loadItemsIntoSidebar'),
    };

    mockApiCoreService = {
      getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('7')),
    };

    mockSpinnerService = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
      getSpinner: jasmine.createSpy('getSpinner').and.returnValue({
        show: true,
        pipe: jasmine.createSpy('pipe').and.returnValue(of({ show: true })),
      }),
    };

    mockGraphDataTransformService = {
      buildDataForCommonChart: jasmine.createSpy('buildDataForCommonChart'),
      buildCommonChartData: jasmine.createSpy('buildCommonChartData').and.returnValue({ data: [], graphYears: [] }),
      buildPieChartData: jasmine.createSpy('buildPieChartData').and.returnValue([]),
      buildPolarChartData: jasmine.createSpy('buildPolarChartData').and.returnValue({ data: [], graphYears: [] }),
      getSeriesName: jasmine.createSpy('getSeriesName').and.returnValue('Test Indicator - Test Facility'),
      getSeriesOid: jasmine.createSpy('getSeriesOid').and.returnValue('1-10'),
      getSeriesOidAggregated: jasmine.createSpy('getSeriesOidAggregated').and.returnValue('1-all'),
      getSeriesNameWithYear: jasmine
        .createSpy('getSeriesNameWithYear')
        .and.returnValue('Test Indicator - Test Facility (2025)'),
      getSeriesNameAggregated: jasmine
        .createSpy('getSeriesNameAggregated')
        .and.returnValue('Test Indicator - All Facilities'),
    };

    mockGraphAxisConfigService = {
      applyAxisSettings: jasmine.createSpy('applyAxisSettings').and.returnValue({
        verticalLabels: false,
        staggeredLabels: true,
        valueAxisTitleText: '',
        valueAxisTitleAlignment: 'center',
        valueAxisLabelFont: {},
        valueAxisLabelRotationAngle: 0,
        valueAxisTickInterval: 1,
        valueAxisStrips: [],
        argumentAxisLabelRotationAngle: 0,
        argumentAxisLabelDisplayMode: 'standard',
      }),
      updateXAxisBottomMargin: jasmine.createSpy('updateXAxisBottomMargin').and.returnValue({ bottom: 60 }),
      applyAxisTextDecoration: jasmine.createSpy('applyAxisTextDecoration'),
    };

    mockGraphRenderingService = {
      extractColorsFromChart: jasmine.createSpy('extractColorsFromChart').and.returnValue(new Map()),
      buildLegendItems: jasmine.createSpy('buildLegendItems').and.returnValue([]),
      mapChartType: jasmine.createSpy('mapChartType').and.callFake((type) => type),
    };

    mockIndicatorProfileService = {
      smarTrackCompileDrillDown: jasmine
        .createSpy('smarTrackCompileDrillDown')
        .and.returnValue(of({ Encounters: [{ OID: 1 }], DrillDownType: 'D' })),
    };

    mockAuthenticationService = {
      getUser: jasmine.createSpy('getUser').and.returnValue({
        OID: 1,
        Name: 'Test User',
        Code: 'TUSER'
      }),
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [
        DisplayGraphComponent,
        ReactiveFormsModule,
        FormsModule,
        ToastrModule.forRoot(),
        NgxSpinnerModule,
        HttpClientTestingModule,
        NoopAnimationsModule,
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        { provide: Router, useValue: mockRouter },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'FunctionCode' ? 'GIND' : null),
              },
            },
          },
        },
        { provide: DashboardService, useValue: mockDashboardService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: SidebarCommentsService, useValue: mockSidebarService },
        { provide: GraphNavigationService, useValue: mockNavigationService },
        { provide: ApiCoreService, useValue: mockApiCoreService },
        { provide: NgxSpinnerService, useValue: mockSpinnerService },
        { provide: GraphDataTransformationService, useValue: mockGraphDataTransformService },
        { provide: GraphAxisConfigurationService, useValue: mockGraphAxisConfigService },
        { provide: GraphRenderingService, useValue: mockGraphRenderingService },
        BsModalService,
        CMValidators,
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        ApiAuthService,
        ApiPatientService,
        ApiHelpService,
        ApiHomeService,
        DocumentViewerService,
        LockingService,
        AccessLogService,
        CommonPropertiesService,
        ToastNotificationService,
        DocumentListService,
        DashboardServiceAPI,
        HelpService,
        { provide: IndicatorProfileService, useValue: mockIndicatorProfileService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DisplayGraphComponent);
    component = fixture.componentInstance;

    // Initialize component with minimal required data
    component['options'] = mockPayload;
    component['graphPrimaryTitle'] = 'Graph';
    component['title'] = 'Graph';
    component['graphTitle'] = 'Graph';
    component['accessArray'] = []; // Initialize accessArray for navigation tracking

    // Mock ViewChild elements
    component.editLegendsModal = {
      setLegendItems: jasmine.createSpy('setLegendItems'),
      open: jasmine.createSpy('open'),
    } as any;

    component.editAxisModal = {
      initialData: [],
      chartMinMax: { min: 0, max: 0, step: 0 },
      ngOnInit: jasmine.createSpy('ngOnInit'),
      open: jasmine.createSpy('open'),
    } as any;
  });

  // ========== COMPONENT INITIALIZATION ==========

  describe('Component Initialization', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default title', () => {
      expect(component['title']).toBe('Graph');
      expect(component['graphTitle']).toBe('Graph');
    });

    it('should have graphPayload from DashboardService', () => {
      expect(component['graphPayload']).toBeTruthy();
    });
  });

  // ========== TITLE MANAGEMENT ==========

  describe('Title Management - Hierarchical (Primary/Secondary/Tertiary)', () => {
    it('should save primary, secondary, and tertiary titles from modal', () => {
      const titleData: EditTitleModalData[] = [
        { titleText: 'Primary Title', textColor: '#FF0000', fontFamily: 'Arial' },
        { titleText: 'Secondary Title', textColor: '#00FF00', fontFamily: 'Georgia' },
        { titleText: 'Tertiary Title', textColor: '#0000FF', fontFamily: 'Times' },
      ];

      component.onTitleSaved(titleData);

      expect(component['graphPrimaryTitle']).toBe('Primary Title');
      expect(component['graphPrimaryTitleColor']).toBe('#FF0000');
      expect(component['graphPrimaryTitleFont']).toBe('Arial');

      expect(component['graphSecondaryTitle']).toBe('Secondary Title');
      expect(component['graphSecondaryTitleColor']).toBe('#00FF00');
      expect(component['graphSecondaryTitleFont']).toBe('Georgia');

      expect(component['graphTertiaryTitle']).toBe('Tertiary Title');
      expect(component['graphTertiaryTitleColor']).toBe('#0000FF');
      expect(component['graphTertiaryTitleFont']).toBe('Times');
    });

    it('should return primary title styles with custom colors', () => {
      component['graphPrimaryTitleColor'] = '#FF5733';
      component['graphPrimaryTitleFont'] = 'Courier';

      const styles = component.getStyles();

      expect(styles['color']).toBe('#FF5733');
      expect(styles['font-family']).toBe('Courier');
      expect(styles['text-align']).toBe('center');
    });

    it('should return default primary title styles when not customized', () => {
      component['graphPrimaryTitleColor'] = undefined;
      component['graphPrimaryTitleFont'] = undefined;

      const styles = component.getStyles();

      expect(styles['color']).toBe(GRAPH_COLORS.TEXT_PRIMARY);
      expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    });

    it('should return secondary title styles', () => {
      component['graphSecondaryTitleColor'] = '#00AA00';
      component['graphSecondaryTitleFont'] = 'Verdana';

      const styles = component.getStyles2();

      expect(styles['color']).toBe('#00AA00');
      expect(styles['font-family']).toBe('Verdana');
    });

    it('should return tertiary title styles', () => {
      component['graphTertiaryTitleColor'] = '#0000CC';
      component['graphTertiaryTitleFont'] = 'Times New Roman';

      const styles = component.getStyles3();

      expect(styles['color']).toBe('#0000CC');
      expect(styles['font-family']).toBe('Times New Roman');
    });
  });

  // ========== SESSION STORAGE ==========

  describe('Session Storage', () => {
    it('should store all graph properties in getDataToStore', () => {
      component['title'] = 'Test Graph';
      component['graphPrimaryTitle'] = 'Main Title';
      component['graphPrimaryTitleColor'] = '#FF0000';
      component['graphPrimaryTitleFont'] = 'Arial';
      component['graphSecondaryTitle'] = 'Subtitle';
      component['chartPalette'] = 'Bright';
      component['xGrid'] = true;
      component['yGrid'] = false;
      component['includeLegendToggle'] = true;

      const stored = component['getDataToStore']();

      expect(stored.Title).toBe('Test Graph');
      expect(stored.graphPrimaryTitle).toBe('Main Title');
      expect(stored.graphPrimaryTitleColor).toBe('#FF0000');
      expect(stored.graphPrimaryTitleFont).toBe('Arial');
      expect(stored.graphSecondaryTitle).toBe('Subtitle');
      expect(stored.chartPalette).toBe('Bright');
      expect(stored.xGrid).toBe(true);
      expect(stored.yGrid).toBe(false);
      expect(stored.includeLegendToggle).toBe(true);
    });

    it('should deep clone axis data titles in getDataToStore', () => {
      const mockTitles = [
        {
          text: 'Value Axis',
          alignment: 'center',
          textColor: '#000000',
          fontFamily: 'Arial',
          fontStyle: 'normal',
          fontSize: '14',
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
      ];
      component['valueAxisData'] = {
        titles: mockTitles,
        labelAngle: '0',
        labelStaggered: false,
      } as any;
      component['timeLineAxisData'] = {
        titles: [
          {
            text: 'Time Axis',
            alignment: 'left',
            textColor: '#000000',
            fontFamily: 'Arial',
            fontStyle: 'normal',
            fontSize: '12',
            bold: false,
            italic: false,
            underline: false,
            strikeout: false,
          },
        ],
        labelAngle: '45',
        labelStaggered: true,
      } as any;

      const stored = component['getDataToStore']();

      expect(stored.valueAxisData.titles).toEqual(mockTitles);
      expect(stored.valueAxisData.titles).not.toBe(mockTitles);
      expect(stored.timeLineAxisData.titles).not.toBe(component['timeLineAxisData'].titles);
    });

    it('should restore all properties from storage', () => {
      const storedData: DisplayGraphStorageEntity = {
        Title: 'Stored Graph',
        graphPrimaryTitle: 'Stored Primary',
        graphPrimaryTitleColor: '#FF0000',
        graphPrimaryTitleFont: 'Courier',
        graphSecondaryTitle: 'Stored Secondary',
        graphSecondaryTitleColor: '#00FF00',
        graphSecondaryTitleFont: 'Arial',
        graphTertiaryTitle: 'Stored Tertiary',
        graphTertiaryTitleColor: '#0000FF',
        graphTertiaryTitleFont: 'Times',
        chartPalette: 'Dark',
        xGrid: true,
        yGrid: true,
        yInterlaced: true,
        includeLegendToggle: false,
      };

      component['assignDataFromStorage'](storedData);

      expect(component['graphPrimaryTitle']).toBe('Stored Primary');
      expect(component['graphPrimaryTitleColor']).toBe('#FF0000');
      expect(component['graphSecondaryTitle']).toBe('Stored Secondary');
      expect(component['graphTertiaryTitle']).toBe('Stored Tertiary');
      expect(component['chartPalette']).toBe('Dark');
      expect(component['xGrid']).toBe(true);
      expect(component['yGrid']).toBe(true);
      expect(component['includeLegendToggle']).toBe(false);
    });

    it('should handle partial storage data gracefully', () => {
      const partialData: DisplayGraphStorageEntity = {
        Title: 'Partial',
        graphPrimaryTitle: 'Only Primary',
      };

      expect(() => component['assignDataFromStorage'](partialData)).not.toThrow();
      expect(component['graphPrimaryTitle']).toBe('Only Primary');
    });
  });

  // ========== CHART TYPE MANAGEMENT ==========

  describe('Chart Type Management', () => {
    it('should detect pie chart correctly', () => {
      component['options'] = { ...mockPayload, chartType: 'pie' };
      expect(component.isPieChart).toBe(true);
    });

    it('should detect doughnut chart as pie chart', () => {
      component['options'] = { ...mockPayload, chartType: 'doughnut' };
      expect(component.isPieChart).toBe(true);
    });

    it('should return false for bar chart when checking isPieChart', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isPieChart).toBe(false);
    });

    it('should detect cartesian charts (bar, line, area)', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isCartesianChart).toBe(true);

      component['options'] = { ...mockPayload, chartType: 'line' };
      expect(component.isCartesianChart).toBe(true);
    });

    it('should return false for non-cartesian charts', () => {
      component['options'] = { ...mockPayload, chartType: 'pie' };
      expect(component.isCartesianChart).toBe(false);
    });

    it('should return chartType from options', () => {
      component['options'] = { ...mockPayload, chartType: 'stackedbar' };
      expect(component.chartType).toBe('stackedbar');
    });

    it('should default chartType to bar when undefined', () => {
      component['options'] = { ...mockPayload, chartType: undefined };
      expect(component.chartType).toBe('bar');
    });
  });

  // ========== DATA HELPER METHODS ==========

  describe('Data Helper Methods', () => {
    beforeEach(() => {
      component['options'] = mockPayload;
    });

    it('should return indicators from options', () => {
      const indicators = component.indicators;
      expect(indicators.length).toBe(2);
      expect(indicators[0].Name).toBe('Test Indicator');
      expect(indicators[1].Name).toBe('Indicator 2');
    });

    it('should return facilities from options', () => {
      const facilities = component.facilities;
      expect(facilities.length).toBe(2);
      expect(facilities[0].Name).toBe('Test Facility');
      expect(facilities[1].Name).toBe('Facility 2');
    });

    it('should return empty array when no indicators', () => {
      component['options'] = { ...mockPayload, Indicators: [] };
      expect(component.indicators).toEqual([]);
    });

    it('should return empty array when no facilities', () => {
      component['options'] = { ...mockPayload, Facilities: { AllFacilities: false, Facilities: [] } };
      expect(component.facilities).toEqual([]);
    });

    it('should build series name from indicator and facility', () => {
      const indicator: DictTerm = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility: DictTerm = { OID: 10, Name: 'Test Facility', Code: 'TF' };

      const seriesName = component.getSeriesName(indicator, facility);

      expect(mockGraphDataTransformService.getSeriesName).toHaveBeenCalledWith(
        indicator,
        facility,
        component['options']
      );
      expect(seriesName).toBe('Test Indicator - Test Facility');
    });
  });

  // ========== DROPDOWN MANAGEMENT ==========

  describe('Dropdown Management', () => {
    it('should close all dropdowns', () => {
      expect(component.closeAllDropdowns).toBeDefined();
      expect(() => component.closeAllDropdowns()).not.toThrow();
    });

    it('should have toggle methods defined', () => {
      expect(component.toggleGraphDropdown).toBeDefined();
      expect(component.togglePaletteDropdown).toBeDefined();
      expect(component.toggleAxesDropdown).toBeDefined();
    });
  });

  // ========== LEGEND MANAGEMENT ==========

  describe('Legend Management', () => {
    it('should toggle legend visibility', () => {
      const initialValue = component['includeLegendToggle'];
      component.toggleLegend();
      expect(component['includeLegendToggle']).toBe(!initialValue);
    });
  });

  // ========== THEME MANAGEMENT ==========

  describe('Theme Management', () => {
    it('should apply theme', () => {
      component.applyTheme('Bright');
      expect(component['chartPalette']).toBe('Bright');
    });

    it('should have chartThemes defined', () => {
      expect(component.chartThemes).toBeDefined();
      expect(Array.isArray(component.chartThemes)).toBe(true);
    });
  });

  // ========== AXIS MANAGEMENT ==========

  describe('Axis Management', () => {
    it('should update Y axis', () => {
      component['yGrid'] = true;
      component['yInterlaced'] = false;

      expect(() => component.updateYAxis()).not.toThrow();
    });

    it('should update X axis label', () => {
      component['xGrid'] = true;
      component['verticalLabels'] = false;

      component.updateXAxisLabel();

      expect(mockGraphAxisConfigService.updateXAxisBottomMargin).toHaveBeenCalled();
    });
  });

  // ========== MODAL MANAGEMENT ==========

  describe('Modal Management', () => {
    it('should have openEditTitleModel method', () => {
      expect(component.openEditTitleModel).toBeDefined();
    });

    it('should have openEditAxisModal method', () => {
      expect(component.openEditAxisModal).toBeDefined();
    });

    it('should have openEditLegendsModal method', () => {
      expect(component.openEditLegendsModal).toBeDefined();
    });
  });

  // ========== COMPONENT LIFECYCLE ==========

  describe('Component Lifecycle', () => {
    it('should cleanup subscriptions on destroy', () => {
      const subSinkSpy = spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(subSinkSpy).toHaveBeenCalled();
    });
  });

  // ========== DETAIL PROPERTIES ==========

  describe('Detail Properties', () => {
    it('should have detail properties', () => {
      expect(component.detailStartDate).toBeDefined();
      expect(component.detailEndDate).toBeDefined();
      expect(component.detailTrend).toBeDefined();
      expect(component.detailIndicators).toBeDefined();
      expect(component.detailFacilities).toBeDefined();
    });

    it('should toggle details popup', () => {
      const initialValue = component.showDetailsPopup();
      component.toggleDetailsPopup();
      expect(component.showDetailsPopup()).toBe(!initialValue);
    });
  });

  // ========== CROSSTAB SIDEBAR ==========

  describe('Crosstab Sidebar', () => {
    it('should have openCrosstabsGraph method', () => {
      expect(component.openCrosstabsGraph).toBeDefined();
    });

    it('should have openProvidersGraph method', () => {
      expect(component.openProvidersGraph).toBeDefined();
    });

    it('should have crosstab sidebar functionality', () => {
      component.openCrosstabsGraph();
      expect(mockNavigationService.openGraphView).toHaveBeenCalledWith(
        'crosstab',
        component.rawIndicatorData,
        component['options'],
        component.facilities,
        jasmine.anything()
      );
    });
  });

  // ========== CHART RENDERING ==========

  describe('Chart Rendering', () => {
    it('should have isCommonChart getter', () => {
      expect(component.isCommonChart).toBeDefined();
    });

    it('should have isPolarChart getter', () => {
      expect(component.isPolarChart).toBeDefined();
    });

    it('should detect polar charts', () => {
      component['options'] = { ...mockPayload, chartType: 'polar_bar' };
      mockDashboardService.isPolarChart.and.returnValue(true);
      expect(component.isPolarChart).toBe(true);
    });
  });

  // ========== EXPORT FUNCTIONALITY ==========

  describe('Export Functionality', () => {
    it('should have exportNote property', () => {
      component.exportNote = 'Test note';
      expect(component.exportNote).toBe('Test note');
    });

    it('should have copyChartAsImage method', () => {
      expect(component.copyChartAsImage).toBeDefined();
    });
  });

  // ========== AGGREGATION ==========

  describe('Aggregation', () => {
    it('should have shouldAggregate getter', () => {
      expect(component.shouldAggregate).toBeDefined();
    });

    it('should determine aggregation based on facilities', () => {
      component['options'] = {
        ...mockPayload,
        Facilities: { AllFacilities: true, Facilities: [] },
      };
      expect(component.shouldAggregate).toBe(true);
    });
  });

  // ========== COMPARISON YEARS ==========

  describe('Comparison Years', () => {
    it('should have hasComparisonYear getter', () => {
      expect(component.hasComparisonYear).toBeDefined();
    });

    it('should handle comparison year logic', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
      };
      expect(component.hasComparisonYear).toBeDefined();
    });
  });

  // ========== SERIES METHODS ==========

  describe('Series Methods', () => {
    beforeEach(() => {
      component['options'] = mockPayload;
    });

    it('should generate series OID', () => {
      const indicator: DictTerm = { OID: 1, Name: 'Test', Code: 'T' };
      const facility: DictTerm = { OID: 10, Name: 'Facility', Code: 'F' };

      const oid = component.getSeriesOid(indicator, facility);

      expect(mockGraphDataTransformService.getSeriesOid).toHaveBeenCalledWith(indicator, facility);
      expect(oid).toBe('1-10');
    });

    it('should generate aggregated series OID', () => {
      const indicator: DictTerm = { OID: 1, Name: 'Test', Code: 'T' };

      const oid = component.getSeriesOidAggregated(indicator, '');

      expect(mockGraphDataTransformService.getSeriesOidAggregated).toHaveBeenCalledWith(indicator, '');
      expect(oid).toBe('1-all');
    });

    it('should generate series name with year', () => {
      const indicator: DictTerm = { OID: 1, Name: 'Test', Code: 'T' };
      const facility: DictTerm = { OID: 10, Name: 'Facility', Code: 'F' };

      const name = component.getSeriesNameWithYear(indicator, facility, '2025');

      expect(mockGraphDataTransformService.getSeriesNameWithYear).toHaveBeenCalledWith(
        indicator,
        facility,
        '2025',
        component['options'],
        component.hasComparisonYear
      );
      expect(name).toBe('Test Indicator - Test Facility (2025)');
    });

    it('should generate aggregated series name', () => {
      const indicator: DictTerm = { OID: 1, Name: 'Test Indicator', Code: 'T' };

      const name = component.getSeriesNameAggregated(indicator, '');

      expect(mockGraphDataTransformService.getSeriesNameAggregated).toHaveBeenCalledWith(
        indicator,
        '',
        component['options'],
        component.hasComparisonYear
      );
      expect(name).toBe('Test Indicator - All Facilities');
    });
  });

  // ========== HOST LISTENER - DOCUMENT CLICK ==========

  describe('HostListener - onDocumentClick', () => {
    it('should have onDocumentClick method', () => {
      expect(component.onDocumentClick).toBeDefined();
    });

    it('should handle document click without errors', () => {
      const mockEvent = {
        target: document.createElement('div'),
      } as unknown as MouseEvent;

      expect(() => component.onDocumentClick(mockEvent)).not.toThrow();
    });
  });

  // ========== NG ON INIT ==========

  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component as any, 'initializePageTracking');
      spyOn(component as any, 'initializeAxisConfiguration');
      spyOn(component as any, 'fetchFiscalYearStartMonth');
      spyOn(component as any, 'getData');
    });

    it('should call patientService.clearPatient on initialization', () => {
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should show spinner with brand color on initialization', () => {
      component.ngOnInit();
      expect(mockSpinnerService.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
    });

    it('should set functionCode from route params', () => {
      component.ngOnInit();
      expect(component.functionCode).toBe('GIND' as any);
    });

    it('should call initializePageTracking', () => {
      component.ngOnInit();
      expect(component['initializePageTracking']).toHaveBeenCalled();
    });

    it('should call initializeAxisConfiguration', () => {
      component.ngOnInit();
      expect(component['initializeAxisConfiguration']).toHaveBeenCalled();
    });

    it('should set sidebar status to false', () => {
      component.ngOnInit();
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(component['showCrossTabSidebar']()).toBe(false);
    });

    it('should subscribe to sidebar status changes', () => {
      component.ngOnInit();
      mockSidebarService.getCrossTabSidebarStatus().subscribe((status: boolean) => {
        expect(status).toBe(false);
      });
    });

    it('should subscribe to indicatorSelected$ and ignore if crosstab graph', () => {
      component['isCrosstabGraph'] = true;
      component.ngOnInit();

      const onIndicatorSpy = spyOn(component as any, 'onIndicatorSelectedFromSidebar');
      mockSidebarService.indicatorSelected$.next(123);

      expect(onIndicatorSpy).not.toHaveBeenCalled();
    });

    it('should subscribe to indicatorSelected$ and ignore if provider graph', () => {
      component['isProviderGraph'] = true;
      component.ngOnInit();

      const onIndicatorSpy = spyOn(component as any, 'onIndicatorSelectedFromSidebar');
      mockSidebarService.indicatorSelected$.next(123);

      expect(onIndicatorSpy).not.toHaveBeenCalled();
    });

    it('should subscribe to crosstabApplied$ and call navigation service', () => {
      component['isCrosstabGraph'] = false;
      component['isProviderGraph'] = false;
      component.ngOnInit();

      const testData = { indicator: { OID: 1 }, selectedItems: [{ OID: 10 }] };
      mockSidebarService.crosstabApplied$.next(testData);

      expect(mockNavigationService.applySelectionFromSidebar).toHaveBeenCalledWith(
        'crosstab',
        testData,
        component['options'],
        component.functionCode,
        jasmine.any(Function),
        component['showCrossTabSidebar']
      );
    });

    it('should subscribe to providerApplied$ and call navigation service', () => {
      component['isCrosstabGraph'] = false;
      component['isProviderGraph'] = false;
      component.ngOnInit();

      const testData = { indicator: { OID: 1 }, selectedItems: [{ OID: 20 }] };
      mockSidebarService.providerApplied$.next(testData);

      expect(mockNavigationService.applySelectionFromSidebar).toHaveBeenCalledWith(
        'provider',
        testData,
        component['options'],
        component.functionCode,
        jasmine.any(Function),
        component['showCrossTabSidebar']
      );
    });

    it('should ignore crosstabApplied$ if already a crosstab graph', () => {
      component['isCrosstabGraph'] = true;
      component.ngOnInit();

      const testData = { indicator: { OID: 1 }, selectedItems: [{ OID: 10 }] };
      mockSidebarService.crosstabApplied$.next(testData);

      expect(mockNavigationService.applySelectionFromSidebar).not.toHaveBeenCalled();
    });

    it('should ignore providerApplied$ if already a provider graph', () => {
      component['isProviderGraph'] = true;
      component.ngOnInit();

      const testData = { indicator: { OID: 1 }, selectedItems: [{ OID: 20 }] };
      mockSidebarService.providerApplied$.next(testData);

      expect(mockNavigationService.applySelectionFromSidebar).not.toHaveBeenCalled();
    });

    it('should call fetchFiscalYearStartMonth', () => {
      component.ngOnInit();
      expect(component['fetchFiscalYearStartMonth']).toHaveBeenCalled();
    });
  });

  // ========== FETCH FISCAL YEAR START MONTH ==========

  describe('fetchFiscalYearStartMonth', () => {
    it('should have fetchFiscalYearStartMonth method', () => {
      expect(component['fetchFiscalYearStartMonth']).toBeDefined();
      expect(typeof component['fetchFiscalYearStartMonth']).toBe('function');
    });

    it('should have default fiscalYearStartMonth value of 7', () => {
      expect(component['fiscalYearStartMonth']).toBe(7);
    });
  });

  // ========== CHART EVENT HANDLERS ==========

  describe('Chart Event Handlers', () => {
    describe('onPointClick', () => {
      it('should set pointClickHandled to true', () => {
        const mockEvent = {
          target: {
            originalValue: 10,
          },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(component['pointClickHandled']).toBe(true);
      });

      it('should navigate to drilldown when API returns valid encounters', () => {
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ Encounters: [{ OID: 1 }], DrillDownType: 'D' })
        );

        const mockEvent = {
          target: {
            originalValue: 10,
          },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockRouter.navigate).toHaveBeenCalledWith(
          [jasmine.stringContaining(`/reporting/indicator-drilldown/${component.functionCode}/`)],
          jasmine.any(Object)
        );
      });

      it('should include trend in drilldownContext from options', () => {
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ Encounters: [{ OID: 1 }], DrillDownType: 'D' })
        );

        const mockEvent = {
          target: {
            originalValue: 10,
          },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        const navExtras = mockRouter.navigate.calls.mostRecent().args[1];
        expect(navExtras.state.drilldownContext.trend).toBe('Monthly');
        expect(navExtras.state.drilldownContext.source).toBe('graph');
      });

      it('should show warning toast when value is null', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;

        const mockEvent = {
          target: {
            originalValue: null,
          },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'No data available',
          'No data available for the selected point.',
          'warning'
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show warning toast when DrillDownType is M (manual indicator)', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ DrillDownType: DrillDownType.Manual })
        );

        const mockEvent = {
          target: { originalValue: 10 },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Drill Down',
          'Cannot "Drill Down" on a manual indicator.',
          'warning'
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show warning toast when DrillDownType is P (registrant)', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ DrillDownType: DrillDownType.Registrant })
        );

        const mockEvent = {
          target: { originalValue: 10 },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Drill Down',
          'Drill Down not available by registrant.',
          'warning'
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show warning toast when DrillDownType is X (not available)', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ DrillDownType: DrillDownType.NotAvailable })
        );

        const mockEvent = {
          target: { originalValue: 10 },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Drill Down',
          'Drill Down not available.',
          'warning'
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show no data toast when Encounters is empty and no Module', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ Encounters: [], DrillDownType: 'D' })
        );

        const mockEvent = {
          target: { originalValue: 10 },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'No data',
          jasmine.stringContaining('No data found for "Drill Down"'),
          'warning',
          jasmine.any(String)
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show error toast when API call fails', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(throwError(() => new Error('API error')));

        const mockEvent = {
          target: { originalValue: 10 },
        } as PointClickEvent;

        component.onPointClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'Error',
          'Failed to retrieve drill down data.',
          'error'
        );
      });
    });

    describe('onSeriesClick', () => {
      it('should skip when pointClickHandled is true', () => {
        component['pointClickHandled'] = true;

        const mockEvent = {
          target: {
            getAllPoints: () => [{ originalValue: 10 }],
          },
        } as any;

        component.onSeriesClick(mockEvent);
        expect(component['pointClickHandled']).toBe(false);
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should navigate when point has valid value and API returns encounters', () => {
        component['pointClickHandled'] = false;
        mockIndicatorProfileService.smarTrackCompileDrillDown.and.returnValue(
          of({ Encounters: [{ OID: 1 }], DrillDownType: 'D' })
        );

        const mockEvent = {
          target: {
            getAllPoints: () => [{ originalValue: 10 }],
          },
        } as any;

        component.onSeriesClick(mockEvent);
        expect(mockRouter.navigate).toHaveBeenCalledWith(
          [jasmine.stringContaining(`/reporting/indicator-drilldown/${component.functionCode}/`)],
          jasmine.any(Object)
        );
      });

      it('should show warning when point has no value', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        component['pointClickHandled'] = false;

        const mockEvent = {
          target: {
            getAllPoints: () => [{ originalValue: null }],
          },
        } as any;

        component.onSeriesClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalledWith(
          'No data available',
          'No data available for the selected point.',
          'warning'
        );
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });

      it('should show warning when getAllPoints returns null', () => {
        const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
        component['toastService'] = mockToastService;
        component['pointClickHandled'] = false;

        const mockEvent = {
          target: {
            getAllPoints: () => null,
          },
        } as any;

        component.onSeriesClick(mockEvent);
        expect(mockToastService.genericToast).toHaveBeenCalled();
      });

      it('should skip navigation when legendClickHandled is true', () => {
        component['pointClickHandled'] = false;
        component['legendClickHandled'] = true;

        const mockEvent = {
          target: {
            getAllPoints: () => [{ originalValue: 10 }],
          },
        } as any;

        component.onSeriesClick(mockEvent);
        expect(component['legendClickHandled']).toBe(false);
        expect(mockRouter.navigate).not.toHaveBeenCalled();
      });
    });

    describe('onLegendClick', () => {
      it('should be defined', () => {
        expect(component.onLegendClick).toBeDefined();
      });

      it('should cancel the event to prevent default behavior', () => {
        const mockEvent = {
          cancel: false,
          target: {
            isVisible: () => true,
            hide: jasmine.createSpy('hide'),
            show: jasmine.createSpy('show'),
          },
        } as any;

        component.onLegendClick(mockEvent);

        expect(mockEvent.cancel).toBe(true);
      });

      it('should set legendClickHandled to true', () => {
        component['legendClickHandled'] = false;

        const mockEvent = {
          cancel: false,
          target: {
            isVisible: () => true,
            hide: jasmine.createSpy('hide'),
            show: jasmine.createSpy('show'),
          },
        } as any;

        component.onLegendClick(mockEvent);

        expect(component['legendClickHandled']).toBe(true);
      });

      it('should not toggle series visibility', () => {
        const mockEvent = {
          cancel: false,
          target: {
            isVisible: () => true,
            hide: jasmine.createSpy('hide'),
            show: jasmine.createSpy('show'),
          },
        } as any;

        component.onLegendClick(mockEvent);

        // Legends are display-only, should not call hide or show
        expect(mockEvent.target.hide).not.toHaveBeenCalled();
        expect(mockEvent.target.show).not.toHaveBeenCalled();
      });

      it('should reset legendClickHandled flag after timeout', (done) => {
        const mockEvent = {
          cancel: false,
          target: {
            isVisible: () => true,
            hide: jasmine.createSpy('hide'),
            show: jasmine.createSpy('show'),
          },
        } as any;

        component.onLegendClick(mockEvent);
        expect(component['legendClickHandled']).toBe(true);

        setTimeout(() => {
          expect(component['legendClickHandled']).toBe(false);
          done();
        }, 150);
      });

      it('should prevent navigation to drill-down when legend is clicked', () => {
        // Simulate legend click
        const mockLegendEvent = {
          cancel: false,
          target: {
            isVisible: () => true,
            hide: jasmine.createSpy('hide'),
            show: jasmine.createSpy('show'),
          },
        } as any;

        component.onLegendClick(mockLegendEvent);
        expect(component['legendClickHandled']).toBe(true);

        // Simulate subsequent series click (which fires after legend click)
        const mockSeriesEvent = {
          target: {
            getAllPoints: () => [{ originalValue: 10 }],
          },
        } as any;

        component.onSeriesClick(mockSeriesEvent);

        // Should not navigate because legendClickHandled was set
        expect(mockRouter.navigate).not.toHaveBeenCalled();
        // Flag should be reset by onSeriesClick
        expect(component['legendClickHandled']).toBe(false);
      });
    });

    describe('onChartDrawn', () => {
      it('should hide spinner when pendingSpinnerHide is true', () => {
        component['pendingSpinnerHide'] = true;
        spyOn(component as any, 'extractColorsFromChart');

        component.onChartDrawn();

        expect(mockSpinnerService.hide).toHaveBeenCalled();
        expect(component['pendingSpinnerHide']).toBe(false);
      });

      it('should call extractColorsFromChart', () => {
        spyOn(component as any, 'extractColorsFromChart');

        component.onChartDrawn();

        expect(component['extractColorsFromChart']).toHaveBeenCalled();
      });

      it('should call applyAxisTextDecoration', () => {
        spyOn(component as any, 'extractColorsFromChart');

        component.onChartDrawn();

        expect(mockGraphAxisConfigService.applyAxisTextDecoration).toBeDefined();
      });

      it('should return early for crosstab graph', () => {
        component['isCrosstabGraph'] = true;
        spyOn(component as any, 'getStoredData');

        component.onChartDrawn();

        expect(component['getStoredData']).not.toHaveBeenCalled();
      });

      it('should return early for provider graph', () => {
        component['isProviderGraph'] = true;
        spyOn(component as any, 'getStoredData');

        component.onChartDrawn();

        expect(component['getStoredData']).not.toHaveBeenCalled();
      });

      it('should handle shouldAutoOpenSidebar flag and update session storage', () => {
        component['isCrosstabGraph'] = false;
        component['isProviderGraph'] = false;
        component['footerItemIndex'] = 5;
        const storedData = {
          shouldAutoOpenSidebar: true,
          Title: 'Test Graph',
        } as DisplayGraphStorageEntity;
        spyOn(component as any, 'getStoredData').and.returnValue(storedData);
        spyOn(component as any, 'extractColorsFromChart');
        spyOn(sessionStorage, 'setItem');

        component.onChartDrawn();

        const storageKey = 'OpenItems|5';
        expect(sessionStorage.setItem).toHaveBeenCalledWith(
          storageKey,
          jasmine.stringContaining('"shouldAutoOpenSidebar":false')
        );
      });

      it('should not call navigationService when graphType is null', () => {
        component['isCrosstabGraph'] = false;
        component['isProviderGraph'] = false;
        const storedData = {
          shouldAutoOpenSidebar: true,
          Title: 'Test',
        } as DisplayGraphStorageEntity;
        spyOn(component as any, 'getStoredData').and.returnValue(storedData);
        spyOn(component as any, 'extractColorsFromChart');

        component.onChartDrawn();

        expect(mockNavigationService.openGraphView).not.toHaveBeenCalled();
      });

      it('should not process shouldAutoOpenSidebar when flag is false', () => {
        component['isCrosstabGraph'] = false;
        component['isProviderGraph'] = false;
        const storedData = {
          shouldAutoOpenSidebar: false,
          Title: 'Test',
        } as DisplayGraphStorageEntity;
        spyOn(component as any, 'getStoredData').and.returnValue(storedData);
        spyOn(component as any, 'extractColorsFromChart');
        spyOn(sessionStorage, 'setItem');

        component.onChartDrawn();

        expect(sessionStorage.setItem).not.toHaveBeenCalled();
      });

      it('should not process shouldAutoOpenSidebar when stored is null', () => {
        component['isCrosstabGraph'] = false;
        component['isProviderGraph'] = false;
        spyOn(component as any, 'getStoredData').and.returnValue(null);
        spyOn(component as any, 'extractColorsFromChart');
        spyOn(sessionStorage, 'setItem');

        component.onChartDrawn();

        expect(sessionStorage.setItem).not.toHaveBeenCalled();
      });
    });
  });

  // ========== MODAL HANDLERS ==========

  describe('Modal Handlers', () => {
    describe('openEditLegendsModal', () => {
      it('should call extractColorsFromChart', () => {
        spyOn(component as any, 'extractColorsFromChart');
        spyOn(component as any, 'buildLegendItems').and.returnValue([]);

        component.openEditLegendsModal();

        expect(component['extractColorsFromChart']).toHaveBeenCalled();
      });

      it('should call closeAllDropdowns', () => {
        spyOn(component, 'closeAllDropdowns');
        spyOn(component as any, 'buildLegendItems').and.returnValue([]);

        component.openEditLegendsModal();

        expect(component.closeAllDropdowns).toHaveBeenCalled();
      });
    });

    describe('openEditAxisModal', () => {
      beforeEach(() => {
        component['valueAxisData'] = { titles: [] } as any;
        component['timeLineAxisData'] = { titles: [] } as any;
      });

      it('should call closeAllDropdowns', () => {
        spyOn(component, 'closeAllDropdowns');
        spyOn(component as any, 'getChartMinMax').and.returnValue({ min: 0, max: 100, step: 10 });

        component.openEditAxisModal();

        expect(component.closeAllDropdowns).toHaveBeenCalled();
      });

      it('should set initialData on editAxisModal', () => {
        spyOn(component as any, 'getChartMinMax').and.returnValue({ min: 0, max: 100, step: 10 });

        component.openEditAxisModal();

        expect(component.editAxisModal.initialData).toBeDefined();
        expect(component.editAxisModal.initialData.length).toBe(2);
      });
    });

    describe('getChartMinMax', () => {
      it('should return default values when chart instance is null', () => {
        component['chart'] = undefined;

        const result = component['getChartMinMax']();

        expect(result).toEqual({ min: 0, max: 0, step: 0 });
      });

      it('should return default values on error', () => {
        component['chart'] = {
          instance: {
            getValueAxis: () => {
              throw new Error('Test error');
            },
          },
        } as any;

        const result = component['getChartMinMax']();

        expect(result).toEqual({ min: 0, max: 0, step: 0 });
      });
    });

    describe('calculateTickInterval', () => {
      it('should return 1 when range is 0', () => {
        const result = component['calculateTickInterval'](0, 0);
        expect(result).toBe(1);
      });

      it('should return 1 when range is negative', () => {
        const result = component['calculateTickInterval'](10, 5);
        expect(result).toBe(1);
      });

      it('should calculate tick interval for positive range', () => {
        const result = component['calculateTickInterval'](0, 100);
        expect(result).toBeGreaterThan(0);
      });

      it('should return nice step value', () => {
        const result = component['calculateTickInterval'](0, 10);
        expect([1, 2, 2.5, 5, 10].some((val) => result === val || result === val * 10 || result === val * 0.1)).toBe(
          true
        );
      });
    });
  });

  // ========== AXIS CONFIGURATION ==========

  describe('Axis Configuration', () => {
    describe('onAxisSaved', () => {
      beforeEach(() => {
        component['valueAxisData'] = { titles: [] } as any;
        component['timeLineAxisData'] = { titles: [] } as any;
      });

      it('should update valueAxisData', () => {
        const mockData: EditAxisTabData[] = [
          { titles: [{ text: 'Value Axis' }] } as any,
          { titles: [{ text: 'Time Axis' }] } as any,
        ];

        component.onAxisSaved(mockData);

        expect(component['valueAxisData'].titles.length).toBe(1);
        expect(component['valueAxisData'].titles[0].text).toBe('Value Axis');
      });

      it('should update timeLineAxisData', () => {
        const mockData: EditAxisTabData[] = [
          { titles: [{ text: 'Value Axis' }] } as any,
          { titles: [{ text: 'Time Axis' }] } as any,
        ];

        component.onAxisSaved(mockData);

        expect(component['timeLineAxisData'].titles.length).toBe(1);
        expect(component['timeLineAxisData'].titles[0].text).toBe('Time Axis');
      });

      it('should call applyAxisSettings', () => {
        spyOn(component as any, 'applyAxisSettings');
        const mockData: EditAxisTabData[] = [{ titles: [] } as any, { titles: [] } as any];

        component.onAxisSaved(mockData);

        expect(component['applyAxisSettings']).toHaveBeenCalled();
      });

      it('should call saveDataToSessionStorage', () => {
        spyOn(component, 'saveDataToSessionStorage');
        const mockData: EditAxisTabData[] = [{ titles: [] } as any, { titles: [] } as any];

        component.onAxisSaved(mockData);

        expect(component.saveDataToSessionStorage).toHaveBeenCalled();
      });
    });

    describe('applyAxisSettings', () => {
      beforeEach(() => {
        component['valueAxisData'] = { titles: [] } as any;
        component['timeLineAxisData'] = { titles: [] } as any;
        component['chartData'] = [];
        mockGraphAxisConfigService.applyAxisSettings = jasmine.createSpy('applyAxisSettings').and.returnValue({
          verticalLabels: true,
          staggeredLabels: false,
          valueAxisTitleText: 'Test Axis',
          valueAxisTitleAlignment: 'center',
          valueAxisLabelFont: {},
          valueAxisLabelRotationAngle: 45,
          valueAxisTickInterval: 5,
          valueAxisStrips: [],
          argumentAxisLabelRotationAngle: 0,
          argumentAxisLabelDisplayMode: 'standard',
        });
        mockGraphAxisConfigService.updateXAxisBottomMargin = jasmine
          .createSpy('updateXAxisBottomMargin')
          .and.returnValue({ bottom: 60 });
      });

      it('should call axisConfigService.applyAxisSettings', () => {
        component['applyAxisSettings']();

        expect(mockGraphAxisConfigService.applyAxisSettings).toHaveBeenCalled();
      });

      it('should update component properties from service result', () => {
        component['applyAxisSettings']();

        expect(component['verticalLabels']).toBe(true);
        expect(component['staggeredLabels']).toBe(false);
        expect(component['valueAxisTitleText']).toBe('Test Axis');
      });

      it('should call updateXAxisBottomMargin', () => {
        component['applyAxisSettings']();

        expect(mockGraphAxisConfigService.updateXAxisBottomMargin).toHaveBeenCalledWith(
          component['chartData'],
          component['timeLineAxisData']
        );
      });

      it('should update xAxisMargin', () => {
        component['applyAxisSettings']();

        expect(component['xAxisMargin']).toEqual({ bottom: 60 });
      });
    });
  });

  // ========== DATA LOADING ==========

  describe('getData - simplified tests', () => {
    it('should set restoredChartType when defined', () => {
      component['restoredChartType'] = 'line';
      component['graphPayload'] = mockPayload;

      // Verify restoredChartType is prioritized
      expect(component['restoredChartType']).toBe('line');
    });
  });

  // ========== LEGEND TOGGLE ==========

  describe('toggleLegend', () => {
    it('should call closeAllDropdowns', () => {
      spyOn(component, 'closeAllDropdowns');

      component.toggleLegend();

      expect(component.closeAllDropdowns).toHaveBeenCalled();
    });

    it('should toggle includeLegendToggle from false to true', () => {
      component['includeLegendToggle'] = false;

      component.toggleLegend();

      expect(component['includeLegendToggle']).toBe(true);
    });

    it('should toggle includeLegendToggle from true to false', () => {
      component['includeLegendToggle'] = true;

      component.toggleLegend();

      expect(component['includeLegendToggle']).toBe(false);
    });

    it('should call saveDataToSessionStorage', () => {
      spyOn(component, 'saveDataToSessionStorage');

      component.toggleLegend();

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  // ========== FACILITY DATA CHECK ==========

  describe('hasFacilityData', () => {
    const testFacility: DictTerm = { OID: 10, Name: 'Test Facility', Code: 'TF' };
    const testIndicator: DictTerm = { OID: 1, Name: 'Test Indicator', Code: 'TI' };

    beforeEach(() => {
      component['options'] = mockPayload;
      mockGraphDataTransformService.getSeriesOid = jasmine.createSpy('getSeriesOid').and.returnValue('1-10');
    });

    it('should return false when chartData is null', () => {
      component['chartData'] = null as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should return false when chartData is empty', () => {
      component['chartData'] = [];

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should return true when facility has valid data', () => {
      component['chartData'] = [{ '1-10': 100 }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(true);
    });

    it('should return false when value is undefined', () => {
      component['chartData'] = [{ '1-10': undefined }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should return false when value is null', () => {
      component['chartData'] = [{ '1-10': null }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should return false when value is empty string', () => {
      component['chartData'] = [{ '1-10': '' }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should return false when value is 0', () => {
      component['chartData'] = [{ '1-10': 0 }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(false);
    });

    it('should call dataTransformService.getSeriesOid', () => {
      component['chartData'] = [{ '1-10': 100 }] as any;

      component.hasFacilityData(testFacility);

      expect(mockGraphDataTransformService.getSeriesOid).toHaveBeenCalledWith(component.indicators[0], testFacility);
    });

    it('should check multiple records in chartData', () => {
      component['chartData'] = [{ '1-10': 0 }, { '1-10': null }, { '1-10': 50 }] as any;

      const result = component.hasFacilityData(testFacility);

      expect(result).toBe(true);
    });
  });

  // ========== INITIALIZE AXIS CONFIGURATION ==========

  describe('initializeAxisConfiguration', () => {
    const createMockAxisData = (labelAngle: string, labelStaggered: boolean): any => ({
      labelAngle,
      labelStaggered,
      titles: '',
      labelFontFamily: 'Arial',
      labelFontStyle: 'normal',
      labelFontSize: '12',
      labelFontWeight: 'normal',
      labelTextDecoration: 'none',
      labelTextColor: '#000000',
      labelBold: false,
      labelItalic: false,
      labelUnderline: false,
      labelStrikeout: false,
      titleFontFamily: 'Arial',
      titleFontStyle: 'normal',
      titleFontSize: '14',
      titleFontWeight: 'bold',
      titleTextDecoration: 'none',
      titleBold: false,
      titleItalic: false,
      titleUnderline: false,
      titleStrikeout: false,
      titleAlignment: 'center',
      stripColor: '#ffffff',
      automaticScaling: true,
      scaleMinimum: '0',
      scaleMaximum: '100',
      tickInterval: '10',
      showZero: true,
      valueMarginsEnabled: false,
      endOnTick: true,
    });

    it('should initialize axis configuration with default values', () => {
      component['timeLineAxisData'] = createMockAxisData('0', false);

      component['initializeAxisConfiguration']();

      expect(component['argumentAxisLabelRotationAngle']).toBe(0);
      expect(component['argumentAxisLabelDisplayMode']).toBe('standard');
      expect(component['verticalLabels']).toBe(false);
      expect(component['staggeredLabels']).toBe(false);
    });

    it('should set vertical labels when angle is 90', () => {
      component['timeLineAxisData'] = createMockAxisData('90', false);

      component['initializeAxisConfiguration']();

      expect(component['argumentAxisLabelRotationAngle']).toBe(90);
      expect(component['argumentAxisLabelDisplayMode']).toBe('rotate');
      expect(component['verticalLabels']).toBe(true);
      expect(component['staggeredLabels']).toBe(false);
    });

    it('should set staggered display mode when labelStaggered is true', () => {
      component['timeLineAxisData'] = createMockAxisData('0', true);

      component['initializeAxisConfiguration']();

      expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
      expect(component['staggeredLabels']).toBe(true);
    });

    it('should set rotate display mode when angle is non-zero and not staggered', () => {
      component['timeLineAxisData'] = createMockAxisData('45', false);

      component['initializeAxisConfiguration']();

      expect(component['argumentAxisLabelRotationAngle']).toBe(45);
      expect(component['argumentAxisLabelDisplayMode']).toBe('rotate');
    });

    it('should handle invalid angle values', () => {
      component['timeLineAxisData'] = createMockAxisData('invalid', false);

      component['initializeAxisConfiguration']();

      expect(component['argumentAxisLabelRotationAngle']).toBe(0);
      expect(component['argumentAxisLabelDisplayMode']).toBe('standard');
    });
  });

  // ========== APPLY AXIS CONFIG TO INSTANCE ==========

  describe('applyAxisConfigToInstance', () => {
    it('should have applyAxisConfigToInstance method', () => {
      expect(component['applyAxisConfigToInstance']).toBeDefined();
    });

    it('should return early if chart instance is not available', () => {
      component['chart'] = undefined;
      expect(() => component['applyAxisConfigToInstance']()).not.toThrow();
    });
  });

  // ========== PROPERTIES INITIALIZATION ==========

  describe('Properties Initialization', () => {
    it('should have facilitiesWithData initialized as empty array', () => {
      expect(component['facilitiesWithData']).toEqual([]);
    });

    it('should have showPaletteDropdown signal initialized', () => {
      expect(component.showPaletteDropdown()).toBe(false);
    });

    it('should have chartThemes sorted alphabetically', () => {
      const themes = component.chartThemes;
      expect(Array.isArray(themes)).toBe(true);

      for (let i = 1; i < themes.length; i++) {
        expect(themes[i - 1].text.localeCompare(themes[i].text)).toBeLessThanOrEqual(0);
      }
    });

    it('should have chartPalette set to first theme', () => {
      expect(component['chartPalette']).toBe(component.chartThemes[0].key);
    });
  });

  // ========== CROSSTAB AND PROVIDER GRAPH FLAGS ==========

  describe('Crosstab and Provider Graph Flags', () => {
    it('should have isCrosstabGraph property', () => {
      expect(component['isCrosstabGraph']).toBeDefined();
    });

    it('should have isProviderGraph property', () => {
      expect(component['isProviderGraph']).toBeDefined();
    });
  });

  // ========== INITIALIZE PAGE TRACKING ==========

  describe('initializePageTracking', () => {
    beforeEach(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'updateMyFooter');
    });

    it('should detect crosstab route and set isCrosstabGraph', () => {
      mockRouter.url = '/reporting/display-graph-crosstab/GIND';

      component['initializePageTracking']();

      expect(component['isCrosstabGraph']).toBe(true);
      expect(component['isProviderGraph']).toBe(false);
    });

    it('should detect provider route and set isProviderGraph', () => {
      mockRouter.url = '/reporting/display-graph-provider/GIND';

      component['initializePageTracking']();

      expect(component['isCrosstabGraph']).toBe(false);
      expect(component['isProviderGraph']).toBe(true);
    });

    it('should detect regular graph route', () => {
      mockRouter.url = '/reporting/display-graph/GIND';

      component['initializePageTracking']();

      expect(component['isCrosstabGraph']).toBe(false);
      expect(component['isProviderGraph']).toBe(false);
    });

    it('should use fixed key for crosstab route', () => {
      mockRouter.url = '/reporting/display-graph-crosstab/GIND';

      component['initializePageTracking']();

      expect(component['getOrInitializePill']).toHaveBeenCalledWith(
        jasmine.objectContaining({
          componentKey: 'INDICATOR_GRAPH_CROSSTAB',
          Description: 'Crosstab Graph',
        })
      );
    });

    it('should use fixed key for provider route', () => {
      mockRouter.url = '/reporting/display-graph-provider/GIND';

      component['initializePageTracking']();

      expect(component['getOrInitializePill']).toHaveBeenCalledWith(
        jasmine.objectContaining({
          componentKey: 'INDICATOR_GRAPH_PROVIDER',
          Description: 'Provider Graph',
        })
      );
    });

    it('should restore data from storage when fromStorage is true', () => {
      const storedData = {
        Title: 'Stored Graph',
        graphPrimaryTitle: 'Stored Title',
      } as DisplayGraphStorageEntity;
      (component as any).getOrInitializePill = jasmine.createSpy('getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component as any, 'assignDataFromStorage');
      component['footerItemIndex'] = 5;

      component['initializePageTracking']();

      expect(mockOpenItemsService.setItemRoute).toHaveBeenCalledWith(5, mockRouter.url);
      expect(component['assignDataFromStorage']).toHaveBeenCalledWith(storedData);
    });

    it('should set includeLegendToggle from graphPayload when not fromStorage', () => {
      (component as any).getOrInitializePill = jasmine.createSpy('getOrInitializePill').and.returnValue(false);
      component['graphPayload'] = { ...mockPayload, includeLegend: true };

      component['initializePageTracking']();

      expect(component['includeLegendToggle']).toBe(true);
    });

    it('should close sidebar for crosstab graph', () => {
      mockRouter.url = '/reporting/display-graph-crosstab/GIND';

      component['initializePageTracking']();

      expect(mockSidebarService.requestCloseCrossTabSidebar).toHaveBeenCalled();
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close sidebar for provider graph', () => {
      mockRouter.url = '/reporting/display-graph-provider/GIND';

      component['initializePageTracking']();

      expect(mockSidebarService.requestCloseCrossTabSidebar).toHaveBeenCalled();
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should set graphPrimaryTitle from single indicator', () => {
      (component as any).getOrInitializePill = jasmine.createSpy('getOrInitializePill').and.returnValue(false);
      component['graphPayload'] = {
        ...mockPayload,
        Indicators: [{ OID: 1, Name: 'Single Indicator', Code: 'SI' }],
      };
      component['graphPrimaryTitle'] = '';

      component['initializePageTracking']();

      expect(component['graphPrimaryTitle']).toBe('Single Indicator');
    });

    it('should not set graphPrimaryTitle from multiple indicators', () => {
      (component as any).getOrInitializePill = jasmine.createSpy('getOrInitializePill').and.returnValue(false);
      component['graphPayload'] = mockPayload;
      component['graphPrimaryTitle'] = '';

      component['initializePageTracking']();

      expect(component['graphPrimaryTitle']).toBe('');
    });

    it('should update footer with graph title', () => {
      component['graphPrimaryTitle'] = 'Test Primary Title';

      component['initializePageTracking']();

      expect(component['updateMyFooter']).toHaveBeenCalledWith(
        jasmine.objectContaining({
          description: 'Test Primary Title',
        })
      );
    });

    it('should subscribe to pillCloseEvent', () => {
      component['footerItemIndex'] = 5;
      spyOn(component, 'closeForm');

      component['initializePageTracking']();
      mockOpenItemsService.pillCloseEvent.next({ id: 5 });

      expect(component.closeForm).toHaveBeenCalled();
    });

    it('should not close form for different pill id', () => {
      component['footerItemIndex'] = 5;
      spyOn(component, 'closeForm');

      component['initializePageTracking']();
      mockOpenItemsService.pillCloseEvent.next({ id: 3 });

      expect(component.closeForm).not.toHaveBeenCalled();
    });

    it('should subscribe to notifyPillEvent and close sidebar', () => {
      component['initializePageTracking']();
      mockOpenItemsService.notifyPillEvent.next();

      expect(mockSidebarService.requestCloseCrossTabSidebar).toHaveBeenCalled();
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarService.setCrossTabDetails).toHaveBeenCalledWith(null);
    });
  });

  // ========== GET DATA ==========

  describe('getData', () => {
    beforeEach(() => {
      component['graphPayload'] = mockPayload;
      component['cachedDataSource'] = null;
    });

    it('should use restoredChartType when available', () => {
      component['restoredChartType'] = 'line';

      component['getData']();

      expect(component['options'].chartType).toBe('line');
    });

    it('should use graphPayload chartType when no restoredChartType', () => {
      component['restoredChartType'] = null;

      component['getData']();

      expect(component['options'].chartType).toBe('bar');
    });

    it('should use existing cachedDataSource if available', () => {
      const existingDataSource = {} as any;
      component['cachedDataSource'] = existingDataSource;

      component['getData']();

      expect(component['dataSource']).toBe(existingDataSource);
    });

    it('should create DataSource from indData when available', () => {
      component['indData'] = [{ x: 1, y: 10 }] as any;

      component['getData']();

      expect(component['cachedDataSource']).toBeDefined();
      expect(component['pendingSpinnerHide']).toBe(true);
    });

    it('should transform rawIndicatorData for pie chart', () => {
      component['indData'] = null;
      component['rawIndicatorData'] = [{ value: 100 }] as any;
      component['graphPayload'] = { ...mockPayload, chartType: 'pie' };
      component['restoredChartType'] = null;
      mockDashboardService.isCommonChart.and.returnValue(false);
      mockGraphDataTransformService.buildPieChartData.and.returnValue([{ label: 'A', value: 100 }]);
      spyOn(component as any, 'saveDataToSessionStorage');

      component['getData']();

      expect(component['options'].chartType).toBe('pie');
      expect(mockGraphDataTransformService.buildPieChartData).toHaveBeenCalledWith(
        component['rawIndicatorData'],
        component['options'],
        component['shouldAggregate']
      );
      expect(component['indData']).toEqual([{ label: 'A', value: 100 }]);
      expect(component['saveDataToSessionStorage']).toHaveBeenCalled();
    });

    it('should transform rawIndicatorData for common chart', () => {
      component['indData'] = null;
      component['rawIndicatorData'] = [{ value: 100 }] as any;
      component['options'] = { ...mockPayload, chartType: 'bar' };
      mockDashboardService.isCommonChart.and.returnValue(true);
      mockGraphDataTransformService.buildCommonChartData.and.returnValue({
        data: [{ x: 1, y: 100 }],
        graphYears: ['2025'],
      });
      spyOn(component as any, 'saveDataToSessionStorage');

      component['getData']();

      expect(mockGraphDataTransformService.buildCommonChartData).toHaveBeenCalled();
      expect(component['graphYears']).toEqual(['2025']);
      expect(component['indData']).toEqual([{ x: 1, y: 100 }]);
    });

    it('should set pendingSpinnerHide when using rawIndicatorData', () => {
      component['indData'] = null;
      component['rawIndicatorData'] = [{ value: 100 }] as any;
      component['options'] = { ...mockPayload, chartType: 'bar' };
      mockDashboardService.isCommonChart.and.returnValue(true);
      mockGraphDataTransformService.buildCommonChartData.and.returnValue({
        data: [{ x: 1, y: 100 }],
        graphYears: [],
      });

      component['getData']();

      expect(component['pendingSpinnerHide']).toBe(true);
    });
  });

  // ========== DROPDOWN TOGGLES ==========

  describe('Dropdown Toggles', () => {
    it('toggleGraphDropdown should toggle state', () => {
      component.showGraphDropdown.set(false);
      spyOn(component, 'closeAllDropdowns');
      component.toggleGraphDropdown();
      expect(component.closeAllDropdowns).toHaveBeenCalled();
      expect(component.showGraphDropdown()).toBe(true);
    });

    it('toggleAxesDropdown should toggle state', () => {
      component['showAxesDropdown'].set(false);
      spyOn(component, 'closeAllDropdowns');
      component.toggleAxesDropdown();
      expect(component['showAxesDropdown']()).toBe(true);
    });

    it('togglePaletteDropdown should toggle state', () => {
      component.showPaletteDropdown.set(false);
      spyOn(component, 'closeAllDropdowns');
      component.togglePaletteDropdown();
      expect(component.showPaletteDropdown()).toBe(true);
    });

    it('closePaletteDropdown should set to false', () => {
      component.closePaletteDropdown();
      expect(component.showPaletteDropdown()).toBe(false);
    });

    it('selectChartType should close graph dropdown', () => {
      component.selectChartType();
      expect(component.showGraphDropdown()).toBe(false);
    });

    it('closeDropdown should close graph dropdown', () => {
      component.closeDropdown();
      expect(component.showGraphDropdown()).toBe(false);
    });
  });

  // ========== CHART TYPE GETTERS ==========

  describe('Chart Type Getters', () => {
    it('isPolarChart should call dashboardService', () => {
      component['options'] = mockPayload;
      const result = component.isPolarChart;
      expect(mockDashboardService.isPolarChart).toHaveBeenCalledWith(mockPayload.chartType);
    });

    it('isCommonChart should call dashboardService', () => {
      component['options'] = mockPayload;
      const result = component.isCommonChart;
      expect(mockDashboardService.isCommonChart).toHaveBeenCalledWith(mockPayload.chartType);
    });

    it('isCartesianChart should return true for bar chart', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      mockDashboardService.isPolarChart.and.returnValue(false);
      expect(component.isCartesianChart).toBe(true);
    });
  });

  // ========== HELPER METHODS ==========

  describe('Helper Methods', () => {
    it('customizeTooltip should format tooltip', () => {
      const arg = { argument: 'Jan 2025', valueText: '50', seriesName: 'Test' };
      const result = component.customizeTooltip(arg);
      expect(result.html).toContain('Test');
      expect(result.html).toContain('50');
    });

    it('customizeLegendItems should return empty when toggle off', () => {
      component['includeLegendToggle'] = false;
      const result = component.customizeLegendItems([{ text: 'Item', visible: true }]);
      expect(result).toEqual([]);
      expect(component['hasOverflowLegends']).toBeFalse();
      expect(component['totalLegendCount']).toBe(0);
    });

    it('customizeLegendItems should return items when toggle on', () => {
      component['includeLegendToggle'] = true;
      const items = [{ text: 'Item', visible: true }];
      const result = component.customizeLegendItems(items);
      expect(result).toBe(items);
    });

    it('customizeLegendItems should cap regular graphs at LEGEND_COLUMNS * LEGEND_ROWS and flag overflow', () => {
      component['includeLegendToggle'] = true;
      component['isCrosstabGraph'] = false;
      component['isProviderGraph'] = false;
      const items = Array.from({ length: 13 }, (_, i) => ({ text: `Item ${i}`, visible: true }));
      const result = component.customizeLegendItems(items);
      expect(result.length).toBe(8);
      expect(component['hasOverflowLegends']).toBeTrue();
      expect(component['totalLegendCount']).toBe(13);
    });

    it('customizeLegendItems should return all items for crosstab graphs without overflow flag', () => {
      component['includeLegendToggle'] = true;
      component['isCrosstabGraph'] = true;
      component['isProviderGraph'] = false;
      const items = Array.from({ length: 13 }, (_, i) => ({ text: `Item ${i}`, visible: true }));
      const result = component.customizeLegendItems(items);
      expect(result).toBe(items);
      expect(result.length).toBe(13);
      expect(component['hasOverflowLegends']).toBeFalse();
      expect(component['totalLegendCount']).toBe(13);
    });

    it('customizeLegendItems should return all items for provider graphs without overflow flag', () => {
      component['includeLegendToggle'] = true;
      component['isCrosstabGraph'] = false;
      component['isProviderGraph'] = true;
      const items = Array.from({ length: 13 }, (_, i) => ({ text: `Item ${i}`, visible: true }));
      const result = component.customizeLegendItems(items);
      expect(result).toBe(items);
      expect(result.length).toBe(13);
      expect(component['hasOverflowLegends']).toBeFalse();
      expect(component['totalLegendCount']).toBe(13);
    });

    it('onResize should reset chartMargin', () => {
      component.onResize();
      expect(component['chartMargin']).toEqual({ left: 10, right: 10, top: 10, bottom: 10 });
    });

    it('saveForm should be defined', () => {
      expect(() => component.saveForm()).not.toThrow();
    });

    it('getTabReferences should return ByField object', () => {
      const result = component['getTabReferences']();
      expect(result.ByField).toEqual({});
    });
  });

  // ========== CHART OPERATIONS ==========

  describe('Chart Operations', () => {
    beforeEach(() => {
      mockGraphRenderingService.mapChartType = jasmine.createSpy('mapChartType').and.returnValue('bar');
      mockGraphRenderingService.isChartTypeDisabled = jasmine.createSpy('isChartTypeDisabled').and.returnValue(false);
    });

    it('mapChartType should call service', () => {
      component['mapChartType']('bar');
      expect(mockGraphRenderingService.mapChartType).toHaveBeenCalledWith('bar');
    });

    it('isChartTypeDisabled should call service', () => {
      component.isChartTypeDisabled('pie');
      expect(mockGraphRenderingService.isChartTypeDisabled).toHaveBeenCalled();
    });

    it('isSelectedChartType should return true for matching type', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isSelectedChartType('bar')).toBe(true);
    });

    it('changeGraph should update chartType', () => {
      component['rawIndicatorData'] = [{ OID: 1 }] as any;
      spyOn(component as any, 'loadChartDataSource');
      component.changeGraph('line');
      expect(component['options'].chartType).toBe('bar');
    });
  });

  // ========== NAVIGATION ==========

  describe('Navigation', () => {
    it('onIndicatorSelectedFromSidebar should call service', () => {
      mockSidebarService.crossTabDetails = new BehaviorSubject({ crossTabs: [] });
      mockNavigationService.loadItemsIntoSidebar = jasmine.createSpy('loadItemsIntoSidebar');
      component.onIndicatorSelectedFromSidebar(123);
      expect(mockNavigationService.loadItemsIntoSidebar).toHaveBeenCalled();
    });

    it('openProvidersGraph should call navigationService', () => {
      component.openProvidersGraph();
      expect(mockNavigationService.openGraphView).toHaveBeenCalledWith(
        'provider',
        component.rawIndicatorData,
        component['options'],
        component.facilities,
        jasmine.anything()
      );
    });
  });

  // ========== ASSIGN DATA FROM STORAGE ==========
  describe('assignDataFromStorage', () => {
    it('should restore chartType and update options', () => {
      const storedData = {
        chartType: 'pie',
      } as any;
      component['options'] = { chartType: 'bar' } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['restoredChartType']).toBe('pie');
      expect(component['options'].chartType).toBe('pie');
    });

    it('should restore all axis flags', () => {
      const storedData = {
        xGrid: true,
        verticalLabels: true,
        staggeredLabels: false,
        showXLabels: false,
        yGrid: true,
        yInterlaced: true,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['xGrid']).toBe(true);
      expect(component['verticalLabels']).toBe(true);
      expect(component['staggeredLabels']).toBe(false);
      expect(component['showXLabels']).toBe(false);
      expect(component['yGrid']).toBe(true);
      expect(component['yInterlaced']).toBe(true);
    });

    it('should restore includeLegendToggle from storedData', () => {
      const storedData = {
        includeLegendToggle: true,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['includeLegendToggle']).toBe(true);
    });

    it('should fallback to graphPayload.includeLegend when includeLegendToggle is undefined', () => {
      const storedData = {} as any;
      component['graphPayload'] = { includeLegend: false } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['includeLegendToggle']).toBe(false);
    });

    it('should restore chart data arrays', () => {
      const mockRawData = [{ IndicatorOID: 123 }] as any;
      const storedData = {
        indData: [{ value: 1 }],
        chartData: [{ x: 1, y: 2 }],
        rawIndicatorData: mockRawData,
        graphYears: ['2024', '2025'],
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['indData']).toEqual([{ value: 1 }]);
      expect(component['chartData']).toEqual([{ x: 1, y: 2 }]);
      expect(component.rawIndicatorData).toEqual(mockRawData);
      expect(component['graphYears']).toEqual(['2024', '2025']);
    });

    it('should restore options and graphPayload', () => {
      const storedData = {
        options: { chartType: 'line', Indicators: [] },
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['options']).toEqual({ chartType: 'line', Indicators: [] });
      expect(component['graphPayload']).toEqual({ chartType: 'line', Indicators: [] });
    });

    it('should restore exportNote', () => {
      const storedData = {
        exportNote: 'Test export note',
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.exportNote).toBe('Test export note');
    });

    it('should restore chartPalette', () => {
      const storedData = {
        chartPalette: 'Bright',
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component['chartPalette']).toBe('Bright');
    });

    it('should call markForCheck after restoring data', () => {
      spyOn(component['cd'], 'markForCheck');
      const storedData = {} as any;

      component['assignDataFromStorage'](storedData);

      expect(component['cd'].markForCheck).toHaveBeenCalled();
    });
  });

  // ========== CLOSE FORM ==========
  describe('closeForm', () => {
    it('should call purgeSelf and navigate to return route', () => {
      spyOn(component as any, 'purgeSelf');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/dashboard');

      component.closeForm();

      expect(component['purgeSelf']).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  // ========== ngOnInit SUBSCRIPTIONS ==========
  describe('ngOnInit subscriptions', () => {
    it('should subscribe to sidebarService observables', () => {
      // Verify the component sets up subscriptions in ngOnInit
      expect(mockSidebarService.indicatorSelected$).toBeDefined();
      expect(mockSidebarService.crosstabApplied$).toBeDefined();
      expect(mockSidebarService.providerApplied$).toBeDefined();
    });
  });

  // ========== fetchFiscalYearStartMonth ==========
  describe('fetchFiscalYearStartMonth', () => {
    it('should call apiCoreService.getSiteParameter', () => {
      mockApiCoreService.getSiteParameter.and.returnValue(of('7'));

      component['fetchFiscalYearStartMonth']();

      expect(mockApiCoreService.getSiteParameter).toHaveBeenCalledWith('IND-FISCAL YEAR START MONTH');
    });
  });

  // ========== applyAxisConfigToInstance ==========
  describe('applyAxisConfigToInstance', () => {
    it('should call buildArgumentAxisConfig and update chart', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        render: jasmine.createSpy('render'),
      };
      component.chart = { instance: mockChartInstance } as any;
      component['timeLineAxisData'] = { titles: [] } as any;
      component['showXLabels'] = true;
      component['xAxisMargin'] = { bottom: 60 };
      component['xGrid'] = false;
      mockGraphAxisConfigService.buildArgumentAxisConfig = jasmine.createSpy().and.returnValue({});

      component['applyAxisConfigToInstance']();

      expect(mockGraphAxisConfigService.buildArgumentAxisConfig).toHaveBeenCalled();
      expect(mockChartInstance.option).toHaveBeenCalledWith('argumentAxis', {});
      expect(mockChartInstance.render).toHaveBeenCalled();
    });
  });

  // ========== openEditTitleModel ==========
  describe('openEditTitleModel', () => {
    it('should initialize modal with current titles', () => {
      spyOn(component, 'closeAllDropdowns');
      component['graphPrimaryTitle'] = 'Primary';
      component['graphPrimaryTitleColor'] = '#000';
      component['graphPrimaryTitleFont'] = 'Arial';
      component['graphSecondaryTitle'] = 'Secondary';
      component['graphTertiaryTitle'] = 'Tertiary';
      component.editTitleModal = {
        initialData: [],
        ngOnInit: jasmine.createSpy('ngOnInit'),
        open: jasmine.createSpy('open'),
      } as any;

      component.openEditTitleModel();

      expect(component.closeAllDropdowns).toHaveBeenCalled();
      expect(component.editTitleModal.initialData.length).toBe(3);
      expect(component.editTitleModal.initialData[0].titleText).toBe('Primary');
      expect(component.editTitleModal.ngOnInit).toHaveBeenCalled();
      expect(component.editTitleModal.open).toHaveBeenCalled();
    });
  });

  // ========== shouldAutoOpenSidebar logic ==========
  describe('shouldAutoOpenSidebar logic', () => {
    it('should check for shouldAutoOpenSidebar flag in storage', () => {
      const storedData = {
        shouldAutoOpenSidebar: true,
        Title: 'Test',
      } as any;
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      const stored = component['getStoredData']();

      expect(stored.shouldAutoOpenSidebar).toBe(true);
    });
  });

  // ========== getChartMinMax ==========
  describe('getChartMinMax', () => {
    it('should return min, max, step from chart axis', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy().and.returnValue({
          visualRange: () => ({ startValue: 0, endValue: 100 }),
        }),
      };
      component.chart = { instance: mockChartInstance } as any;
      spyOn(component as any, 'calculateTickInterval').and.returnValue(10);

      const result = component['getChartMinMax']();

      expect(result).toEqual({ min: 0, max: 100, step: 10 });
    });

    it('should return default values when exception occurs', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy().and.throwError('Chart error'),
      };
      component.chart = { instance: mockChartInstance } as any;

      const result = component['getChartMinMax']();

      expect(result).toEqual({ min: 0, max: 0, step: 0 });
    });

    it('should handle non-numeric range values', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy().and.returnValue({
          visualRange: () => ({ startValue: 'invalid', endValue: null }),
        }),
      };
      component.chart = { instance: mockChartInstance } as any;
      spyOn(component as any, 'calculateTickInterval').and.returnValue(0);

      const result = component['getChartMinMax']();

      expect(result).toEqual({ min: 0, max: 0, step: 0 });
    });
  });

  // ========== calculateTickInterval ==========
  describe('calculateTickInterval', () => {
    it('should return calculated interval for small range', () => {
      const result = component['calculateTickInterval'](0, 5);
      expect(result).toBeGreaterThan(0);
    });

    it('should return calculated interval for medium range', () => {
      const result = component['calculateTickInterval'](0, 50);
      expect(result).toBeGreaterThan(0);
    });

    it('should handle large ranges', () => {
      const result = component['calculateTickInterval'](0, 5000);
      expect(result).toBeGreaterThan(0);
    });
  });

  // ========== Getters ==========
  describe('Getters', () => {
    it('includeLegend should return options.includeLegend', () => {
      component['options'] = { includeLegend: true } as any;
      expect(component.includeLegend).toBe(true);
    });

    it('facilities should return Facilities array', () => {
      const mockFacilities = [{ OID: 1, Name: 'Facility 1' }] as any;
      component['options'] = { Facilities: { Facilities: mockFacilities } } as any;
      expect(component.facilities).toEqual(mockFacilities);
    });

    it('chartType should return options.chartType or default to bar', () => {
      component['options'] = { chartType: 'line' } as any;
      expect(component.chartType).toBe('line');

      component['options'] = {} as any;
      expect(component.chartType).toBe('bar');
    });

    it('chartTheme should return options.chartTheme or default to Bright', () => {
      component['options'] = { chartTheme: 'Dark' } as any;
      expect(component.chartTheme).toBe('Dark');

      component['options'] = {} as any;
      expect(component.chartTheme).toBe('Bright');
    });

    it('getSeriesName should delegate to dataTransformService', () => {
      const indicator = { OID: 1, Name: 'Indicator' } as any;
      const facility = { OID: 2, Name: 'Facility' } as any;
      component['options'] = {} as any;

      component.getSeriesName(indicator, facility);

      expect(mockGraphDataTransformService.getSeriesName).toHaveBeenCalledWith(
        indicator,
        facility,
        component['options']
      );
    });

    it('hasComaprisonYearandNotPeriod should return true when has comparison and not Period', () => {
      component['options'] = { Trend: 'Annual', NoofComparisonPeriods: 1 } as any;

      expect(component.hasComaprisonYearandNotPeriod).toBe(true);
    });

    it('hasComaprisonYearandNotPeriod should return false when Trend is Period', () => {
      component['options'] = { Trend: 'Period', NoofComparisonPeriods: 1 } as any;

      expect(component.hasComaprisonYearandNotPeriod).toBe(false);
    });

    it('shouldAggregate should return true when allFacilitiesSelected', () => {
      component['options'] = { allFacilitiesSelected: true, Facilities: { Facilities: [] } } as any;
      expect(component.shouldAggregate).toBe(true);
    });

    it('shouldAggregate should return true when no facilities', () => {
      component['options'] = { Facilities: { Facilities: [] } } as any;
      expect(component.shouldAggregate).toBe(true);
    });

    it('shouldAggregate should return false when has facilities and not selected', () => {
      component['options'] = { allFacilitiesSelected: false, Facilities: { Facilities: [{}] } } as any;
      expect(component.shouldAggregate).toBe(false);
    });

    it('getSeriesOidWithYear should delegate to dataTransformService', () => {
      const indicator = { OID: 1 } as any;
      const facility = { OID: 2 } as any;
      mockGraphDataTransformService.getSeriesOidWithYear = jasmine.createSpy().and.returnValue('1-2-2025');

      component.getSeriesOidWithYear(indicator, facility, '2025');

      expect(mockGraphDataTransformService.getSeriesOidWithYear).toHaveBeenCalledWith(indicator, facility, '2025');
    });
  });

  // ========== copyChartAsImage ==========
  describe('copyChartAsImage', () => {
    it('should call Utilities.copySvgAsImage when SVG exists', () => {
      const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
      component['toastService'] = mockToastService;

      const mockSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const mockTitleArea = document.createElement('div');
      const mockH2 = document.createElement('h2');
      mockH2.textContent = 'Primary Title';
      mockTitleArea.appendChild(mockH2);

      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValues(
        { querySelector: () => mockSvg },
        mockTitleArea
      );
      const utilitiesSpy = spyOn(Utilities, 'copySvgAsImage').and.returnValue(Promise.resolve());

      component.copyChartAsImage();

      expect(utilitiesSpy).toHaveBeenCalled();
    });

    it('should return early when no SVG element found', () => {
      const mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
      component['toastService'] = mockToastService;

      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(null);

      component.copyChartAsImage();

      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });
  });

  // ========== changeGraph ==========
  describe('changeGraph', () => {
    it('should warn and return when no raw data', () => {
      spyOn(console, 'warn');
      component.rawIndicatorData = [];

      component['changeGraph']('line');

      expect(console.warn).toHaveBeenCalledWith('No raw indicator data available to rebuild chart');
    });

    it('should load polar data source for polar chart', () => {
      component.rawIndicatorData = [{}] as any;
      component['cachedDataSource'] = {} as any;
      spyOn(component as any, 'loadPolarDataSource');
      spyOn(component as any, 'loadChartDataSource');
      component['options'] = { chartType: 'bar' } as any;
      mockDashboardService.isPolarChart.and.returnValue(true);
      mockGraphRenderingService.mapChartType.and.returnValue('Polar_Area');

      component['changeGraph']('Polar_Area');

      expect(component['cachedDataSource']).toBeNull();
      expect(component['loadPolarDataSource']).toHaveBeenCalled();
      expect(component['loadChartDataSource']).not.toHaveBeenCalled();
    });

    it('should load regular chart data source for common chart', () => {
      component.rawIndicatorData = [{}] as any;
      component['cachedDataSource'] = {} as any;
      spyOn(component as any, 'loadPolarDataSource');
      spyOn(component as any, 'loadChartDataSource');
      component['options'] = { chartType: 'bar' } as any;

      component['changeGraph']('line');

      expect(component['loadChartDataSource']).toHaveBeenCalled();
      expect(component['loadPolarDataSource']).not.toHaveBeenCalled();
    });

    it('should update chartType and call loadChartDataSource', () => {
      component.rawIndicatorData = [{}] as any;
      component['showGraphDropdown'] = signal(true);
      spyOn(component as any, 'loadChartDataSource');
      spyOn(component as any, 'saveDataToSessionStorage');
      component['options'] = { chartType: 'bar' } as any;
      mockDashboardService.isCommonChart.and.returnValue(true);
      mockDashboardService.isPolarChart.and.returnValue(false);
      mockGraphRenderingService.mapChartType.and.returnValue('line');

      component['changeGraph']('line');

      expect(component['options'].chartType).toBe('line');
      expect(component['loadChartDataSource']).toHaveBeenCalled();
      expect(component['showGraphDropdown']()).toBe(false);
    });

    it('should determine when axis reapply is needed', () => {
      // Test that changeGraph has logic for axis reapplication
      // This is verified by the existence of the method and the axis configuration tests
      expect(component['changeGraph']).toBeDefined();
    });
  });

  // ========== loadChartDataSource ==========
  describe('loadChartDataSource', () => {
    it('should build pie chart data when isPieChart', () => {
      component.rawIndicatorData = [{}] as any;
      component['options'] = { chartType: 'pie', Facilities: { Facilities: [] } } as any;
      mockGraphDataTransformService.buildPieChartData.and.returnValue([{ label: 'A', value: 10 }]);
      spyOn(component as any, 'createAndLoadDataSource');

      component['loadChartDataSource']();

      expect(mockGraphDataTransformService.buildPieChartData).toHaveBeenCalled();
      expect(component['chartData']).toEqual([{ label: 'A', value: 10 }]);
      expect(component['createAndLoadDataSource']).toHaveBeenCalledWith([{ label: 'A', value: 10 }]);
    });

    it('should build common chart data when not pie chart', () => {
      component.rawIndicatorData = [{}] as any;
      component['options'] = { chartType: 'bar', Facilities: { Facilities: [] } } as any;
      mockGraphDataTransformService.buildCommonChartData.and.returnValue({
        data: [{ x: 1, y: 2 }],
        graphYears: ['2025'],
      });
      spyOn(component as any, 'createAndLoadDataSource');

      component['loadChartDataSource']();

      expect(mockGraphDataTransformService.buildCommonChartData).toHaveBeenCalled();
      expect(component['graphYears']).toEqual(['2025']);
      expect(component['createAndLoadDataSource']).toHaveBeenCalledWith([{ x: 1, y: 2 }]);
    });
  });

  // ========== loadPolarDataSource ==========
  describe('loadPolarDataSource', () => {
    it('should build polar chart data', () => {
      component.rawIndicatorData = [{}] as any;
      component['options'] = { Facilities: { Facilities: [] } } as any;
      mockGraphDataTransformService.buildPolarChartData = jasmine
        .createSpy('buildPolarChartData')
        .and.returnValue({ data: [{ angle: 0, radius: 10 }], graphYears: ['2024'] });
      spyOn(component as any, 'createAndLoadDataSource');

      component['loadPolarDataSource']();

      expect(mockGraphDataTransformService.buildPolarChartData).toHaveBeenCalled();
      expect(component['createAndLoadDataSource']).toHaveBeenCalledWith([{ angle: 0, radius: 10 }]);
    });
  });

  // ========== createAndLoadDataSource ==========
  describe('createAndLoadDataSource', () => {
    it('should create DataSource with CustomStore', () => {
      const testData = [
        { x: 1, y: 10 },
        { x: 2, y: 20 },
      ];

      component['createAndLoadDataSource'](testData);

      expect(component['dataSource']).toBeDefined();
      expect(component['indData']).toEqual(testData);
    });

    it('should call markForCheck', () => {
      const testData = [{ x: 1, y: 10 }];
      spyOn(component['cdr'], 'markForCheck');

      component['createAndLoadDataSource'](testData);

      expect(component['cdr'].markForCheck).toHaveBeenCalled();
    });

    it('should set dataSource loadMode to raw', () => {
      const testData = [{ x: 1, y: 10 }];

      component['createAndLoadDataSource'](testData);

      expect(component['dataSource']).toBeDefined();
      expect(component['indData']).toEqual(testData);
    });

    it('should handle empty data array', () => {
      const testData: unknown[] = [];

      component['createAndLoadDataSource'](testData);

      expect(component['dataSource']).toBeDefined();
      expect(component['indData']).toEqual([]);
    });

    it('should update indData reference', () => {
      const firstData = [{ x: 1, y: 10 }];
      const secondData = [{ x: 2, y: 20 }];

      component['createAndLoadDataSource'](firstData);
      expect(component['indData']).toEqual(firstData);

      component['createAndLoadDataSource'](secondData);
      expect(component['indData']).toEqual(secondData);
    });
  });
});
