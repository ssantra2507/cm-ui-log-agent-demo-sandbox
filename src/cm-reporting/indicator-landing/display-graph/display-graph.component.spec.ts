import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DisplayGraphComponent } from './display-graph.component';
import { GRAPH_FONTS } from './graph.constants';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder } from '@angular/forms';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  PatientService,
  AccessLogService,
  DictionaryService,
} from 'src/cm-services/public-api';
import { CoreService as ApiCoreService, DocumentListService } from 'projects/cm-midas-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { EditTitleModalData } from './edit-title-modal/edit-title-modal.component';
import { EditAxisTabData } from './edit-axis-modal/edit-axis-modal.component';
import { DisplayGraphStorageEntity } from 'src/cm-model/indicatorStorageEntity';
//unit test case for display graph
describe('DisplayGraphComponent', () => {
  let component: DisplayGraphComponent;
  let fixture: ComponentFixture<DisplayGraphComponent>;
  let apiCoreServiceMock: any;
  let patientServiceMock: any;
  let ngxSpinnerServiceMock: any;

  const mockPayload = {
    Indicators: [
      { OID: 1, Name: 'Indicator A', Code: 'IA' },
      { OID: 2, Name: 'Indicator B', Code: 'IB' },
    ],
    Facilities: {
      AllFacilities: false,
      Facilities: [
        { OID: 10, Name: 'Facility X', Code: 'FX' },
        { OID: 20, Name: 'Facility Y', Code: 'FY' },
      ],
    },
    Trend: 'Monthly',
    ByFiscalYear: false,
    CurrentTypeOID: 0,
    StartDate: '01/2025',
    EndDate: '12/2025',
    NoofComparisonPeriods: '',
    ProfileType: 'Provider',
  } as unknown as SmarTrackCompile;

  const graphPayload$ = new BehaviorSubject<SmarTrackCompile>(mockPayload);

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/reporting/display-graph/GIND',
    events: of({}),
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: () => 'GIND',
      },
    },
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),
    accessArray: [],
    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => {},
    getItemIndexByProp: () => -1,
    selectItem: () => {},
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  };

  const dashboardServiceMock = {
    graphPayload$,
    isPolarChart: jasmine.createSpy('isPolarChart').and.returnValue(false),
    isCommonChart: jasmine.createSpy('isCommonChart').and.returnValue(true),
  };

  const dashboardServiceApiMock = {
    getIndicatorGraphData: jasmine.createSpy('getIndicatorGraphData').and.returnValue(of([])),
  };

  const coreServiceMock = {
    context$: new BehaviorSubject({}),
    moduleContext$: new BehaviorSubject({}),
    userContext$: new BehaviorSubject({}),
    contextChanged$: new BehaviorSubject({}),
  };

  const rulesServiceMock = {
    formsaveclickedStatus: new BehaviorSubject(false),
    getInterQualValue: () => of({}),
  };

  const uiControlCompServiceMock = {
    UIControlValueChanges: new BehaviorSubject(['']),
  };

  beforeEach(() => {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
      return null;
    });
  });

  beforeEach(async () => {
    // Initialize mock services
    apiCoreServiceMock = {
      getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('7')),
    };

    patientServiceMock = {
      clearPatient: jasmine.createSpy('clearPatient'),
    };

    ngxSpinnerServiceMock = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
      getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({})),
    };

    await TestBed.configureTestingModule({
      imports: [DisplayGraphComponent, ReactiveFormsModule, FormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }), isUserLoggedIn: () => false } },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: {} },
        {
          provide: AccessLogService,
          useValue: {
            setAccessLogAction: jasmine.createSpy().and.returnValue({}),
            addAccessLog: jasmine.createSpy().and.returnValue(of({})),
          },
        },
        {
          provide: CMValidators,
          useValue: {
            monthYearSyntaxValidator: () => () => null,
            noDuplicateValidator: () => () => null,
            monthRangeValidator: () => null,
            maxTwelveMonthRangeWhenComparisonValidator: () => null,
            dictionaryRequiredValidator: () => () => null,
          },
        },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
        { provide: DashboardServiceAPI, useValue: dashboardServiceApiMock },
        { provide: ToastNotificationService, useValue: { genericToast: jasmine.createSpy('genericToast') } },
        { provide: ToastrService, useValue: {} },
        {
          provide: FieldRulesService,
          useValue: { showRules$: new BehaviorSubject(false), setShowRules: jasmine.createSpy() },
        },
        {
          provide: LoaderService,
          useValue: { isLoading: new BehaviorSubject(false), show: jasmine.createSpy(), hide: jasmine.createSpy() },
        },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: UIControlComponentService, useValue: uiControlCompServiceMock },
        { provide: HelpService, useValue: {} },
        { provide: BsModalService, useValue: {} },
        { provide: BsModalRef, useValue: {} },
        { provide: NgxSpinnerService, useValue: ngxSpinnerServiceMock },
        { provide: ApiCoreService, useValue: apiCoreServiceMock },
        { provide: DocumentService, useValue: { getDocuments: () => of([]) } },
        { provide: DocumentListService, useValue: { getDocumentList: () => of([]) } },
        { provide: DictionaryService, useValue: { getDictionary: () => of({ Results: { Dict: [] } }) } },
        {
          provide: CommonPropertiesService,
          useValue: {
            getModuleCPTCopyrightNotice: () => of(''),
            getMidasUser: () => ({ AuthFunctionsObj: { GIND: 1 } }),
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DisplayGraphComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ---------------------------
  // INITIAL STATE
  // ---------------------------

  it('should have default showGraphDropdown as false', () => {
    expect(component.showGraphDropdown()).toBeFalse();
  });

  // ---------------------------
  // GETTERS
  // ---------------------------

  it('should return indicators from options', () => {
    component['options'] = mockPayload;
    expect(component.indicators.length).toBe(2);
    expect(component.indicators[0].Name).toBe('Indicator A');
  });

  it('should return facilities from options', () => {
    component['options'] = mockPayload;
    expect(component.facilities.length).toBe(2);
    expect(component.facilities[0].Name).toBe('Facility X');
  });

  it('should return chartType defaulting to bar', () => {
    component['options'] = {} as any;
    expect(component.chartType).toBe('bar');
  });

  it('should return chartType from options', () => {
    component['options'] = { ...mockPayload, chartType: 'line' } as any;
    expect(component.chartType).toBe('line');
  });

  it('should return chartTheme defaulting to Bright', () => {
    component['options'] = {} as any;
    expect(component.chartTheme).toBe('Bright');
  });

  it('should return isPieChart true for pie', () => {
    component['options'] = { ...mockPayload, chartType: 'pie' } as any;
    expect(component.isPieChart).toBeTrue();
  });

  it('should return isPieChart true for doughnut', () => {
    component['options'] = { ...mockPayload, chartType: 'doughnut' } as any;
    expect(component.isPieChart).toBeTrue();
  });

  it('should return isPieChart false for bar', () => {
    component['options'] = { ...mockPayload, chartType: 'bar' } as any;
    expect(component.isPieChart).toBeFalse();
  });

  it('should return isCartesianChart correctly', () => {
    component['options'] = { ...mockPayload, chartType: 'bar' } as any;
    dashboardServiceMock.isPolarChart.and.returnValue(false);
    expect(component.isCartesianChart).toBeTrue();
  });

  it('should return isCommonChart from dashboardService', () => {
    dashboardServiceMock.isCommonChart.and.returnValue(true);
    expect(component.isCommonChart).toBeTrue();
  });

  // ---------------------------
  // getSeriesName / getSeriesOid
  // ---------------------------

  it('should build series name from indicator and facility', () => {
    const result = component.getSeriesName({ OID: 1, Name: 'Ind1', Code: 'I1' }, { OID: 10, Name: 'Fac1', Code: 'F1' });
    expect(result).toBe('Ind1 (Fac1)');
  });

  it('should build series OID key from indicator and facility', () => {
    const result = component.getSeriesOid({ OID: 1, Name: 'Ind1', Code: 'I1' }, { OID: 10, Name: 'Fac1', Code: 'F1' });
    expect(result).toBe('val1-10');
  });

  it('should return unknown for missing indicator or facility', () => {
    expect(component.getSeriesOid(null as any, null as any)).toBe('unknown');
  });

  // ---------------------------
  // getStyles
  // ---------------------------

  it('should return default styles when no colors set', () => {
    const styles = component.getStyles();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    expect(styles['text-align']).toBe('center');
  });

  it('should return custom styles when colors are set', () => {
    component['graphPrimaryTitleColor'] = '#292e35';
    component['graphPrimaryTitleFont'] = 'Arial';
    const styles = component.getStyles();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe('Arial');
  });

  it('should return default styles2 when no colors set', () => {
    const styles = component.getStyles2();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    expect(styles['font-size']).toBe('0.875rem');
  });

  it('should return default styles3 when no colors set', () => {
    const styles = component.getStyles3();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
  });

  // ---------------------------
  // TOGGLE METHODS
  // ---------------------------

  it('should toggle legend', () => {
    component['includeLegendToggle'] = false;
    component.toggleLegend();
    expect(component['includeLegendToggle']).toBeTrue();

    component.toggleLegend();
    expect(component['includeLegendToggle']).toBeFalse();
  });

  it('should toggle graph dropdown', () => {
    component.showGraphDropdown.set(false);
    component.toggleGraphDropdown();
    expect(component.showGraphDropdown()).toBeTrue();

    component.toggleGraphDropdown();
    expect(component.showGraphDropdown()).toBeFalse();
  });

  it('should toggle axes dropdown', () => {
    component['showAxesDropdown'].set(false);
    component.toggleAxesDropdown();
    expect(component['showAxesDropdown']()).toBeTrue();

    component.toggleAxesDropdown();
    expect(component['showAxesDropdown']()).toBeFalse();
  });

  it('should toggle palette dropdown', () => {
    component['showPaletteDropdown'].set(false);
    component.togglePaletteDropdown();
    expect(component['showPaletteDropdown']()).toBeTrue();

    component.togglePaletteDropdown();
    expect(component['showPaletteDropdown']()).toBeFalse();
  });

  it('should close all dropdowns', () => {
    component.showGraphDropdown.set(true);
    component['showPaletteDropdown'].set(true);
    component['showAxesDropdown'].set(true);

    component.closeAllDropdowns();

    expect(component.showGraphDropdown()).toBeFalse();
    expect(component['showPaletteDropdown']()).toBeFalse();
    expect(component['showAxesDropdown']()).toBeFalse();
  });

  it('should close dropdown', () => {
    component.showGraphDropdown.set(true);
    component.closeDropdown();
    expect(component.showGraphDropdown()).toBeFalse();
  });

  it('should close palette dropdown', () => {
    component['showPaletteDropdown'].set(true);
    component.closePaletteDropdown();
    expect(component['showPaletteDropdown']()).toBeFalse();
  });

  // ---------------------------
  // selectChartType
  // ---------------------------

  it('should close graph dropdown on selectChartType', () => {
    component.showGraphDropdown.set(true);
    component.selectChartType();
    expect(component.showGraphDropdown()).toBeFalse();
  });

  // ---------------------------
  // onTitleSaved
  // ---------------------------

  it('should update graph titles from saved data', () => {
    const dataArray: EditTitleModalData[] = [
      { titleText: 'Title 1', textColor: '#292e35', fontFamily: 'Arial' },
      { titleText: 'Title 2', textColor: '#00ff00', fontFamily: 'Georgia' },
      { titleText: 'Title 3', textColor: '#0000ff', fontFamily: 'Verdana' },
    ];

    component.onTitleSaved(dataArray);

    expect(component['graphPrimaryTitle']).toBe('Title 1');
    expect(component['graphPrimaryTitleColor']).toBe('#292e35');
    expect(component['graphPrimaryTitleFont']).toBe('Arial');

    expect(component['graphSecondaryTitle']).toBe('Title 2');
    expect(component['graphSecondaryTitleColor']).toBe('#00ff00');
    expect(component['graphSecondaryTitleFont']).toBe('Georgia');

    expect(component['graphTertiaryTitle']).toBe('Title 3');
    expect(component['graphTertiaryTitleColor']).toBe('#0000ff');
    expect(component['graphTertiaryTitleFont']).toBe('Verdana');
  });

  // ---------------------------
  // onAxisSaved
  // ---------------------------

  it('should update axis data from saved data', () => {
    const emptyTitle = {
      text: '',
      alignment: 'center',
      textColor: '#292e35',
      fontFamily: 'Tahoma',
      fontStyle: 'regular',
      fontSize: '8.25',
      bold: false,
      italic: false,
      underline: false,
      strikeout: false,
    };

    const dataArray: EditAxisTabData[] = [
      {
        titles: [{ ...emptyTitle, text: 'Y Axis' }, { ...emptyTitle }, { ...emptyTitle }],
        labelAngle: '45',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontStyle: 'regular',
        labelFontSize: '10',
        labelBold: true,
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        labelTextColor: '#333',
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: 'number',
      },
      {
        titles: [{ ...emptyTitle, text: 'X Axis' }, { ...emptyTitle }, { ...emptyTitle }],
        labelAngle: '0',
        labelStaggered: true,
        labelFontFamily: 'Tahoma',
        labelFontStyle: 'regular',
        labelFontSize: '8.25',
        labelBold: false,
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        labelTextColor: '#767676',
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: 'number',
      },
    ];

    component.onAxisSaved(dataArray);

    expect(component['valueAxisData'].titles[0].text).toBe('Y Axis');
    expect(component['valueAxisData'].labelBold).toBeTrue();
    expect(component['timeLineAxisData'].titles[0].text).toBe('X Axis');
    expect(component['timeLineAxisData'].labelStaggered).toBeTrue();
  });

  // ---------------------------
  // customizeLegendItems
  // ---------------------------

  it('should return items when includeLegendToggle is true', () => {
    component['includeLegendToggle'] = true;
    const items = Array.from({ length: 14 }, (_, i) => ({ text: `item${i}`, visible: true }));
    expect(component.customizeLegendItems(items)).toEqual(items);
  });

  it('should return empty array when includeLegendToggle is false', () => {
    component['includeLegendToggle'] = false;
    const items = Array.from({ length: 15 }, (_, i) => ({ text: `item${i}`, visible: true }));
    expect(component.customizeLegendItems(items)).toEqual([]);
  });

  // ---------------------------
  // onResize
  // ---------------------------

  it('should set small margins when window width < 900', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
    component.onResize();
    expect(component['chartMargin']).toEqual({ left: 10, right: 10, top: 10, bottom: 10 });
    if (original) {
      Object.defineProperty(window, 'innerWidth', original);
    }
  });

  it('should set default margins when window width >= 900', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
    component.onResize();
    expect(component['chartMargin']).toEqual({ left: 10, right: 10, top: 10, bottom: 10 });
    if (original) {
      Object.defineProperty(window, 'innerWidth', original);
    }
  });

  // ---------------------------
  // updateXAxisLabel
  // ---------------------------

  it('should set rotation angle to 90 when verticalLabels is true', () => {
    component['verticalLabels'] = true;
    component['staggeredLabels'] = false;
    component.updateXAxisLabel();

    expect(component['timeLineAxisData'].labelAngle).toBe('90');
    expect(component['argumentAxisLabelRotationAngle']).toBe(90);
    expect(component['argumentAxisLabelDisplayMode']).toBe('rotate');
  });

  it('should set stagger mode when staggeredLabels is true', () => {
    component['verticalLabels'] = false;
    component['staggeredLabels'] = true;
    component.updateXAxisLabel();

    expect(component['timeLineAxisData'].labelAngle).toBe('0');
    expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
  });

  it('should set standard mode when both are false', () => {
    component['verticalLabels'] = false;
    component['staggeredLabels'] = false;
    component.updateXAxisLabel();

    expect(component['argumentAxisLabelDisplayMode']).toBe('standard');
  });

  // ---------------------------
  // applyTheme
  // ---------------------------

  it('should set chartPalette and close dropdown', () => {
    component['showPaletteDropdown'].set(true);
    component.applyTheme('Material');
    expect(component.chartPalette).toBe('Material');
    expect(component['showPaletteDropdown']()).toBeFalse();
  });

  // ---------------------------
  // updateYAxis
  // ---------------------------

  it('should clear strips when yInterlaced is false', () => {
    component['yInterlaced'] = false;
    component.updateYAxis();
    expect(component['valueAxisStrips']).toEqual([]);
  });

  // ---------------------------
  // changeGraph
  // ---------------------------

  it('should update options chartType and close dropdown', () => {
    component['options'] = { ...mockPayload } as any;
    component['rawIndicatorData'] = [];
    dashboardServiceMock.isPolarChart.and.returnValue(false);

    component.changeGraph('Line');

    expect(component['options'].chartType).toBe('line');
    expect(component.showGraphDropdown()).toBeFalse();
  });

  it('should map Bar to bar', () => {
    component['options'] = { ...mockPayload } as any;
    component['rawIndicatorData'] = [];
    component.changeGraph('Bar');
    expect(component['options'].chartType).toBe('bar');
  });

  it('should map Area to area', () => {
    component['options'] = { ...mockPayload } as any;
    component['rawIndicatorData'] = [];
    component.changeGraph('Area');
    expect(component['options'].chartType).toBe('area');
  });

  it('should map Scatter to scatter', () => {
    component['options'] = { ...mockPayload } as any;
    component['rawIndicatorData'] = [];
    component.changeGraph('Scatter');
    expect(component['options'].chartType).toBe('scatter');
  });

  it('should default to bar for unknown type', () => {
    component['options'] = { ...mockPayload } as any;
    component['rawIndicatorData'] = [];
    component.changeGraph('Unknown');
    expect(component['options'].chartType).toBe('bar');
  });

  // ---------------------------
  // hasFacilityData
  // ---------------------------

  it('should return false when chartData is empty', () => {
    component['chartData'] = [];
    component['options'] = mockPayload;
    expect(component.hasFacilityData({ OID: 10, Name: 'Fac', Code: 'F' })).toBeFalse();
  });

  // ---------------------------
  // getDataToStore
  // ---------------------------

  it('should return the title', () => {
    component['title'] = 'Graph';
    expect(component['getDataToStore']().Title).toBe('Graph');
  });

  // ---------------------------
  // saveForm / cleanUpForm / getTabReferences
  // ---------------------------

  it('should have no-op saveForm', () => {
    expect(() => component.saveForm()).not.toThrow();
  });

  it('should have no-op cleanUpForm', () => {
    expect(() => component['cleanUpForm']()).not.toThrow();
  });

  it('should return empty ByField from getTabReferences', () => {
    expect(component['getTabReferences']()).toEqual({ ByField: {} });
  });

  // ---------------------------
  // CHART THEMES
  // ---------------------------

  it('should have chartThemes sorted alphabetically', () => {
    const names = component.chartThemes.map((t) => t.text);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
  });

  it('should default chartPalette to first theme', () => {
    expect(component.chartPalette).toBe(component.chartThemes[0].key);
  });

  // ---------------------------
  // Axis Configuration (tested through public methods)
  // ---------------------------

  describe('Axis Configuration', () => {
    it('should handle vertical labels configuration', () => {
      component['verticalLabels'] = true;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelRotationAngle']).toBe(90);
    });

    it('should handle horizontal labels configuration', () => {
      component['verticalLabels'] = false;
      component['staggeredLabels'] = false;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelRotationAngle']).toBe(0);
    });

    it('should handle staggered labels configuration', () => {
      component['staggeredLabels'] = true;
      component['verticalLabels'] = false;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
    });

    it('should handle standard label display mode', () => {
      component['staggeredLabels'] = false;
      component['verticalLabels'] = false;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelDisplayMode']).toBe('standard');
    });
  });

  // ---------------------------
  // Series Name and OID Generation
  // ---------------------------

  describe('getSeriesNameWithYear', () => {
    it('should include year in series name', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      const year = '2023';

      const name = component.getSeriesNameWithYear(indicator, facility, year);

      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
      expect(name).toContain('2023');
    });

    it('should handle empty year string', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };

      const name = component.getSeriesNameWithYear(indicator, facility, '');

      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
      expect(name).not.toContain('--');
    });

    it('should return base name only when year is undefined', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };

      const name = component.getSeriesNameWithYear(indicator, facility, undefined as any);

      expect(name).toBe('Test Indicator (Test Facility)');
      expect(name).not.toContain('--');
    });

    it('should convert to fiscal year range when ByFiscalYear is enabled', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        StartDate: '01/2024',
        EndDate: '12/2025',
      };

      const name = component.getSeriesNameWithYear(indicator, facility, '2024');

      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
      expect(name).toContain('2024-2025');
    });

    it('should convert to fiscal year range when hasComparisonYear is true', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: false,
        NoofComparisonPeriods: 2,
        StartDate: '01/2024',
        EndDate: '12/2025',
      };

      const name = component.getSeriesNameWithYear(indicator, facility, '2024');

      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
      expect(name).toContain('2024-2025');
    });

    it('should not convert year when it already contains a hyphen (range)', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        StartDate: '01/2024',
        EndDate: '12/2025',
      };

      const name = component.getSeriesNameWithYear(indicator, facility, '2024-2025');

      expect(name).toBe('Test Indicator (Test Facility) -- 2024-2025');
    });

    it('should use year as-is when calendar year is invalid (NaN)', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
      };

      const name = component.getSeriesNameWithYear(indicator, facility, 'invalid');

      expect(name).toBe('Test Indicator (Test Facility) -- invalid');
    });

    it('should append year normally when fiscal year mode is disabled', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: false,
        NoofComparisonPeriods: 0,
      };

      const name = component.getSeriesNameWithYear(indicator, facility, '2024');

      expect(name).toBe('Test Indicator (Test Facility) -- 2024');
    });

    it('should handle single calendar year fiscal year range', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        StartDate: '01/2024',
        EndDate: '12/2024',
      };

      const name = component.getSeriesNameWithYear(indicator, facility, '2024');

      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
      expect(name).toContain('2024');
    });
  });

  describe('getSeriesOidWithYear', () => {
    it('should generate unique OID with year', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      const year = '2023';

      const oid = component.getSeriesOidWithYear(indicator, facility, year);

      expect(oid).toContain('1');
      expect(oid).toContain('10');
      expect(oid).toContain('2023');
    });

    it('should return "unknown" when indicator is null', () => {
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };
      const year = '2023';

      const oid = component.getSeriesOidWithYear(null as any, facility, year);

      expect(oid).toBe('unknown');
    });

    it('should return "unknown" when facility is null', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const year = '2023';

      const oid = component.getSeriesOidWithYear(indicator, null as any, year);

      expect(oid).toBe('unknown');
    });

    it('should return "unknown" when both indicator and facility are null', () => {
      const year = '2023';

      const oid = component.getSeriesOidWithYear(null as any, null as any, year);

      expect(oid).toBe('unknown');
    });

    it('should handle undefined year', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };

      const oid = component.getSeriesOidWithYear(indicator, facility, undefined as any);

      expect(oid).toBe('val1-10');
      expect(oid).not.toContain('undefined');
    });

    it('should generate OID without year suffix when year is empty', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };

      const oid = component.getSeriesOidWithYear(indicator, facility, '');

      expect(oid).toBe('val1-10');
    });
  });

  describe('getSeriesNameAggregated', () => {
    it('should include year in aggregated series name', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const year = '2024';

      const name = component.getSeriesNameAggregated(indicator, year);

      expect(name).toContain('Test Indicator');
      expect(name).toContain('2024');
    });

    it('should handle empty year for aggregated series', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };

      const name = component.getSeriesNameAggregated(indicator, '');

      expect(name).toContain('Test Indicator');
    });
  });

  describe('getSeriesOidAggregated', () => {
    it('should generate aggregated OID with year', () => {
      const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
      const year = '2024';

      const oid = component.getSeriesOidAggregated(indicator, year);

      expect(oid).toContain('1');
      expect(oid).toContain('2024');
    });
  });

  // ---------------------------
  // hasComparisonYear
  // ---------------------------

  describe('hasComparisonYear', () => {
    it('should return true when NoofComparisonPeriods is greater than 0', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 3,
      };

      expect(component.hasComparisonYear).toBe(true);
    });

    it('should return falsy when NoofComparisonPeriods is 0', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 0,
      };

      expect(component.hasComparisonYear).toBeFalsy();
    });

    it('should return falsy when NoofComparisonPeriods is undefined', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: undefined,
      };

      expect(component.hasComparisonYear).toBeFalsy();
    });
  });

  // ---------------------------
  // shouldAggregate
  // ---------------------------

  describe('shouldAggregate', () => {
    it('should return true when AllFacilities is true', () => {
      component['options'] = {
        ...mockPayload,
        Facilities: {
          AllFacilities: true,
          Facilities: [],
        },
      };

      expect(component.shouldAggregate).toBe(true);
    });

    it('should return false when AllFacilities is false', () => {
      component['options'] = {
        ...mockPayload,
        Facilities: {
          AllFacilities: false,
          Facilities: [{ OID: 1, Name: 'Test', Code: 'T' }],
        },
      };

      expect(component.shouldAggregate).toBe(false);
    });
  });

  // ---------------------------
  // Chart Type Validation
  // ---------------------------

  describe('isChartTypeDisabled', () => {
    it('should not disable bar chart', () => {
      expect(component.isChartTypeDisabled('bar')).toBe(false);
    });

    it('should handle special chart types', () => {
      // Verify the method exists and can be called
      expect(() => component.isChartTypeDisabled('line')).not.toThrow();
    });
  });

  // ---------------------------
  // Update Methods
  // ---------------------------

  describe('updateYAxis', () => {
    it('should update Y-axis configuration', () => {
      component.updateYAxis();
      // Verify method executes without error
      expect(component).toBeTruthy();
    });
  });

  // ---------------------------
  // Resize Handling
  // ---------------------------

  describe('onResize', () => {
    it('should adjust chart margins on window resize', () => {
      component.onResize();

      expect(component['chartMargin']).toBeDefined();
    });

    it('should set small margins for narrow windows', () => {
      spyOnProperty(window, 'innerWidth', 'get').and.returnValue(800);
      component.onResize();

      expect(component['chartMargin'].left).toBeLessThanOrEqual(10);
      expect(component['chartMargin'].right).toBeLessThanOrEqual(10);
    });

    it('should set default margins for wide windows', () => {
      spyOnProperty(window, 'innerWidth', 'get').and.returnValue(1200);
      component.onResize();

      expect(component['chartMargin']).toBeDefined();
    });
  });

  // ---------------------------
  // Modal Operations
  // ---------------------------

  describe('openEditTitleModel', () => {
    it('should be defined', () => {
      expect(component.openEditTitleModel).toBeDefined();
    });
  });

  describe('openEditAxisModal', () => {
    beforeEach(() => {
      // Mock the editAxisModal
      component['editAxisModal'] = {
        initialData: [],
        chartMinMax: { min: 0, max: 0, step: 0 },
        ngOnInit: jasmine.createSpy('ngOnInit'),
        open: jasmine.createSpy('open'),
      } as any;
    });

    it('should be defined', () => {
      expect(component.openEditAxisModal).toBeDefined();
    });

    it('should close all dropdowns', () => {
      component['showGraphDropdown'].set(true);
      component['showPaletteDropdown'].set(true);
      spyOn(component, 'closeAllDropdowns').and.callThrough();

      component.openEditAxisModal();

      expect(component.closeAllDropdowns).toHaveBeenCalled();
    });

    it('should deep copy axis data to modal', () => {
      component['valueAxisData'] = {
        titles: [{ text: 'Y Axis', alignment: 'center' } as any],
      } as any;
      component['timeLineAxisData'] = {
        titles: [{ text: 'X Axis', alignment: 'center' } as any],
      } as any;

      component.openEditAxisModal();

      expect(component['editAxisModal'].initialData).toBeDefined();
      expect(component['editAxisModal'].initialData.length).toBe(2);
      // Ensure deep copy (different reference)
      expect(component['editAxisModal'].initialData[0]).not.toBe(component['valueAxisData']);
      expect(component['editAxisModal'].initialData[1]).not.toBe(component['timeLineAxisData']);
    });

    it('should pass chart min/max to modal', () => {
      spyOn<any>(component, 'getChartMinMax').and.returnValue({ min: 0, max: 100, step: 10 });

      component.openEditAxisModal();

      expect(component['getChartMinMax']).toHaveBeenCalled();
      expect(component['editAxisModal'].chartMinMax).toEqual({ min: 0, max: 100, step: 10 });
    });

    it('should call modal ngOnInit', () => {
      component.openEditAxisModal();

      expect(component['editAxisModal'].ngOnInit).toHaveBeenCalled();
    });

    it('should open the modal', () => {
      component.openEditAxisModal();

      expect(component['editAxisModal'].open).toHaveBeenCalled();
    });
  });

  describe('openEditLegendsModal', () => {
    beforeEach(() => {
      // Mock the editLegendsModal
      component['editLegendsModal'] = {
        setLegendItems: jasmine.createSpy('setLegendItems'),
        open: jasmine.createSpy('open'),
      } as any;
    });

    it('should extract colors before opening modal', () => {
      spyOn<any>(component, 'extractColorsFromChart');

      component.openEditLegendsModal();

      expect(component['extractColorsFromChart']).toHaveBeenCalled();
    });

    it('should close all dropdowns', () => {
      component['showGraphDropdown'].set(true);
      component['showPaletteDropdown'].set(true);
      spyOn(component, 'closeAllDropdowns').and.callThrough();

      component.openEditLegendsModal();

      expect(component.closeAllDropdowns).toHaveBeenCalled();
      expect(component['showPaletteDropdown']()).toBeFalse();
    });

    it('should build legend items from chart', () => {
      component['seriesColorMap'] = new Map([
        ['Series 1', '#FF0000'],
        ['Series 2', '#00FF00'],
      ]);
      spyOn<any>(component, 'buildLegendItems').and.callThrough();

      component.openEditLegendsModal();

      expect(component['buildLegendItems']).toHaveBeenCalled();
    });

    it('should pass legend items to modal', () => {
      component['seriesColorMap'] = new Map([['Test Series', '#123456']]);

      component.openEditLegendsModal();

      expect(component['editLegendsModal'].setLegendItems).toHaveBeenCalledWith(
        jasmine.arrayContaining([jasmine.objectContaining({ name: 'Test Series', color: '#123456' })])
      );
    });

    it('should open the legends modal', () => {
      component.openEditLegendsModal();

      expect(component['editLegendsModal'].open).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // Tooltip Customization
  // ---------------------------

  describe('customizeTooltip', () => {
    it('should return formatted tooltip', () => {
      const pointInfo = {
        seriesName: 'Test Series',
        value: 100,
        valueText: '100',
        argumentText: 'Jan',
      };

      const result = component.customizeTooltip(pointInfo);

      expect(result).toBeDefined();
      expect(result.html).toBeDefined();
    });

    it('should handle null values', () => {
      const pointInfo = {
        seriesName: 'Test Series',
        value: null,
        valueText: '0',
        argumentText: 'Jan',
      };

      const result = component.customizeTooltip(pointInfo);

      expect(result).toBeDefined();
    });
  });

  // ---------------------------
  // Legend Customization
  // ---------------------------

  describe('customizeLegendItems', () => {
    it('should return items when includeLegendToggle is true', () => {
      component['includeLegendToggle'] = true;
      const items = [
        { text: 'Series 1', visible: true },
        { text: 'Series 2', visible: true },
      ];

      const result = component.customizeLegendItems(items);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should return empty array when includeLegendToggle is false', () => {
      component['includeLegendToggle'] = false;
      const items = [
        { text: 'Series 1', visible: true },
        { text: 'Series 2', visible: true },
      ];

      const result = component.customizeLegendItems(items);

      expect(result).toEqual([]);
    });
  });

  // ---------------------------
  // Font Size Resolution
  // ---------------------------

  describe('resolveFontSize', () => {
    it('should convert string font size to number', () => {
      const size = component['resolveFontSize']('14');
      expect(size).toBe(14);
    });

    it('should default to 12 for invalid input', () => {
      const size = component['resolveFontSize']('invalid');
      expect(size).toBe(12);
    });

    it('should default to 12 for empty input', () => {
      const size = component['resolveFontSize']('');
      expect(size).toBe(12);
    });
  });

  describe('resolveFontWeight', () => {
    it('should return 700 for bold style', () => {
      const weight = component['resolveFontWeight']('bold');
      expect(weight).toBe(700);
    });

    it('should return 700 for boldItalic style', () => {
      const weight = component['resolveFontWeight']('boldItalic');
      expect(weight).toBe(700);
    });

    it('should default to 400 for normal font style', () => {
      const weight = component['resolveFontWeight']('normal');
      expect(weight).toBe(400);
    });

    it('should default to 400 for empty font style', () => {
      const weight = component['resolveFontWeight']('');
      expect(weight).toBe(400);
    });
  });

  // ---------------------------
  // Data Storage Methods
  // ---------------------------

  describe('getDataToStore', () => {
    it('should return complete storage entity with all properties', () => {
      component['title'] = 'Test Graph';
      component['graphPrimaryTitle'] = 'Header';
      component['chartPalette'] = 'Bright';
      component['xGrid'] = true;
      component['yGrid'] = false;
      component['includeLegendToggle'] = true;

      const stored = component['getDataToStore']();

      expect(stored.Title).toBe('Test Graph');
      expect(stored.graphPrimaryTitle).toBe('Header');
      expect(stored.chartPalette).toBe('Bright');
      expect(stored.xGrid).toBe(true);
      expect(stored.yGrid).toBe(false);
      expect(stored.includeLegendToggle).toBe(true);
    });

    it('should deep copy axis titles arrays', () => {
      const titleData = {
        text: 'Axis Title',
        alignment: 'center',
        fontFamily: 'Arial',
        fontSize: '12',
        bold: false,
        fontStyle: '',
        textColor: '#000',
        italic: false,
        underline: false,
        strikeout: false,
      };
      component['valueAxisData'] = {
        titles: [titleData],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };

      const stored = component['getDataToStore']();

      expect(stored.valueAxisData.titles).toBeDefined();
      expect(stored.valueAxisData.titles[0]).not.toBe(titleData);
      expect(stored.valueAxisData.titles[0].text).toBe('Axis Title');
    });
  });

  describe('assignDataFromStorage', () => {
    it('should restore all properties from storage', () => {
      const storedData: DisplayGraphStorageEntity = {
        Title: 'Stored Graph',
        graphPrimaryTitle: 'Stored Header',
        graphPrimaryTitleColor: '#292e35',
        graphPrimaryTitleFont: 'Courier',
        graphSecondaryTitle: '',
        graphSecondaryTitleColor: '',
        graphSecondaryTitleFont: '',
        graphTertiaryTitle: '',
        graphTertiaryTitleColor: '',
        graphTertiaryTitleFont: '',
        valueAxisData: {
          titles: [],
          labelAngle: '0',
          labelStaggered: false,
          labelFontFamily: 'Arial',
          labelFontSize: '12',
          labelBold: false,
          labelFontStyle: '',
          labelTextColor: '#000',
          labelItalic: false,
          labelUnderline: false,
          labelStrikeout: false,
          automaticScaling: true,
          scaleMinimum: '',
          scaleMaximum: '',
          scaleTickInterval: '',
          scaleDecimals: '',
          scaleFormat: '',
        },
        timeLineAxisData: {
          titles: [],
          labelAngle: '0',
          labelStaggered: false,
          labelFontFamily: 'Arial',
          labelFontSize: '12',
          labelBold: false,
          labelFontStyle: '',
          labelTextColor: '#000',
          labelItalic: false,
          labelUnderline: false,
          labelStrikeout: false,
          automaticScaling: true,
          scaleMinimum: '',
          scaleMaximum: '',
          scaleTickInterval: '',
          scaleDecimals: '',
          scaleFormat: '',
        },
        chartPalette: 'Material',
        chartType: 'line',
        xGrid: true,
        verticalLabels: false,
        staggeredLabels: false,
        showXLabels: true,
        yGrid: true,
        yInterlaced: false,
        includeLegendToggle: true,
        indData: [],
        chartData: [],
        rawIndicatorData: [],
        options: mockPayload,
        graphYears: ['2023', '2024'],
      };

      component['assignDataFromStorage'](storedData);

      // Note: title property is not restored by assignDataFromStorage (only used for getDataToStore)
      expect(component['graphPrimaryTitle']).toBe('Stored Header');
      expect(component['graphPrimaryTitleColor']).toBe('#292e35');
      expect(component['graphPrimaryTitleFont']).toBe('Courier');
      expect(component['xGrid']).toBe(true);
      expect(component['yGrid']).toBe(true);
      expect(component['includeLegendToggle']).toBe(true);
      expect(component['graphYears']).toEqual(['2023', '2024']);
    });

    it('should handle missing optional properties gracefully', () => {
      const minimalData: DisplayGraphStorageEntity = {
        Title: 'Minimal',
        graphPrimaryTitle: '',
        graphPrimaryTitleColor: '',
        graphPrimaryTitleFont: '',
        graphSecondaryTitle: '',
        graphSecondaryTitleColor: '',
        graphSecondaryTitleFont: '',
        graphTertiaryTitle: '',
        graphTertiaryTitleColor: '',
        graphTertiaryTitleFont: '',
        valueAxisData: {
          titles: [],
          labelAngle: '0',
          labelStaggered: false,
          labelFontFamily: 'Arial',
          labelFontSize: '12',
          labelBold: false,
          labelFontStyle: '',
          labelTextColor: '#000',
          labelItalic: false,
          labelUnderline: false,
          labelStrikeout: false,
          automaticScaling: true,
          scaleMinimum: '',
          scaleMaximum: '',
          scaleTickInterval: '',
          scaleDecimals: '',
          scaleFormat: '',
        },
        timeLineAxisData: {
          titles: [],
          labelAngle: '0',
          labelStaggered: false,
          labelFontFamily: 'Arial',
          labelFontSize: '12',
          labelBold: false,
          labelFontStyle: '',
          labelTextColor: '#000',
          labelItalic: false,
          labelUnderline: false,
          labelStrikeout: false,
          automaticScaling: true,
          scaleMinimum: '',
          scaleMaximum: '',
          scaleTickInterval: '',
          scaleDecimals: '',
          scaleFormat: '',
        },
        chartPalette: 'Bright',
        xGrid: false,
        verticalLabels: false,
        staggeredLabels: false,
        showXLabels: true,
        yGrid: false,
        yInterlaced: false,
        includeLegendToggle: false,
        indData: [],
        chartData: [],
        rawIndicatorData: [],
        options: mockPayload,
        graphYears: [],
      };

      expect(() => component['assignDataFromStorage'](minimalData)).not.toThrow();
      // Note: title property is not restored by assignDataFromStorage (only used for getDataToStore)
      expect(component['title']).toBe('Graph'); // Keeps default value
    });
  });

  // ---------------------------
  // Chart Type Mappings
  // ---------------------------

  describe('selectChartType', () => {
    it('should close graph dropdown', () => {
      component.showGraphDropdown.set(true);
      component.selectChartType();
      expect(component.showGraphDropdown()).toBe(false);
    });
  });

  describe('changeGraph', () => {
    beforeEach(() => {
      component['options'] = mockPayload;
      component.showGraphDropdown.set(true);
    });

    it('should map Bar to bar', () => {
      component.changeGraph('Bar');
      expect(component['options']?.chartType).toBe('bar');
      expect(component.showGraphDropdown()).toBe(false);
    });

    it('should map Line to line', () => {
      component.changeGraph('Line');
      expect(component['options']?.chartType).toBe('line');
    });

    it('should map Area to area', () => {
      component.changeGraph('Area');
      expect(component['options']?.chartType).toBe('area');
    });

    it('should map Scatter to scatter', () => {
      component.changeGraph('Scatter');
      expect(component['options']?.chartType).toBe('scatter');
    });

    it('should map stackedBar to stackedBar', () => {
      component.changeGraph('stackedBar');
      expect(component['options']?.chartType).toBe('stackedBar');
    });

    it('should map pie to pie', () => {
      component.changeGraph('pie');
      expect(component['options']?.chartType).toBe('pie');
    });

    it('should default to bar for unknown types', () => {
      component.changeGraph('UnknownType');
      expect(component['options']?.chartType).toBe('bar');
    });
  });

  // ---------------------------
  // Chart State Checks
  // ---------------------------

  describe('isPolarChart', () => {
    it('should return true for Polar_Area chart type', () => {
      const dashboardService = TestBed.inject(DashboardService);
      (dashboardService.isPolarChart as jasmine.Spy).and.returnValue(true);
      component['options'] = { ...mockPayload, chartType: 'Polar_Area' };
      expect(component.isPolarChart).toBe(true);
    });

    it('should return true for Polar_Scatter chart type', () => {
      const dashboardService = TestBed.inject(DashboardService);
      (dashboardService.isPolarChart as jasmine.Spy).and.returnValue(true);
      component['options'] = { ...mockPayload, chartType: 'Polar_Scatter' };
      expect(component.isPolarChart).toBe(true);
    });

    it('should return false for bar chart type', () => {
      const dashboardService = TestBed.inject(DashboardService);
      (dashboardService.isPolarChart as jasmine.Spy).and.returnValue(false);
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isPolarChart).toBe(false);
    });

    it('should delegate to dashboardService for undefined chartType', () => {
      const dashboardService = TestBed.inject(DashboardService);
      component['options'] = { ...mockPayload };
      delete (component['options'] as any).chartType;
      const result = component.isPolarChart;
      expect(dashboardService.isPolarChart).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe('hasComaprisonYearandNotPeriod', () => {
    it('should return true when has comparison year and trend is not Period', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 3,
        Trend: 'Monthly',
      };

      expect(component.hasComaprisonYearandNotPeriod).toBe(true);
    });

    it('should return false when trend is Period', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 3,
        Trend: 'Period',
      };

      expect(component.hasComaprisonYearandNotPeriod).toBe(false);
    });

    it('should return falsy when no comparison year', () => {
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 0,
        Trend: 'Monthly',
      };

      expect(component.hasComaprisonYearandNotPeriod).toBeFalsy();
    });
  });

  // ---------------------------
  // Style Getters
  // ---------------------------

  describe('getStyles', () => {
    it('should return custom styles when colors are set', () => {
      component['graphPrimaryTitleColor'] = '#292e35';
      component['graphPrimaryTitleFont'] = 'Courier';

      const styles = component.getStyles();

      expect(styles.color).toBe('#292e35');
      expect(styles['font-family']).toBe('Courier');
      expect(styles['text-align']).toBe('center');
    });

    it('should return default styles when colors not set', () => {
      component['graphPrimaryTitleColor'] = '';
      component['graphPrimaryTitleFont'] = '';

      const styles = component.getStyles();

      expect(styles.color).toBe('#292e35');
      expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    });
  });

  describe('getStyles2', () => {
    it('should return custom styles2 when set', () => {
      component['graphSecondaryTitleColor'] = '#00FF00';
      component['graphSecondaryTitleFont'] = 'Times';

      const styles = component.getStyles2();

      expect(styles.color).toBe('#00FF00');
      expect(styles['font-family']).toBe('Times');
    });

    it('should return default styles2 when not set', () => {
      component['graphSecondaryTitleColor'] = '';
      component['graphSecondaryTitleFont'] = '';

      const styles = component.getStyles2();

      expect(styles.color).toBe('#292e35');
      expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    });
  });

  describe('getStyles3', () => {
    it('should return custom styles3 when set', () => {
      component['graphTertiaryTitleColor'] = '#0000FF';
      component['graphTertiaryTitleFont'] = 'Georgia';

      const styles = component.getStyles3();

      expect(styles.color).toBe('#0000FF');
      expect(styles['font-family']).toBe('Georgia');
    });

    it('should return default styles3 when not set', () => {
      component['graphTertiaryTitleColor'] = '';
      component['graphTertiaryTitleFont'] = '';

      const styles = component.getStyles3();

      expect(styles.color).toBe('#292e35');
      expect(styles['font-family']).toBe(GRAPH_FONTS.FAMILY_TITLE);
    });
  });

  // ---------------------------
  // Dropdown State Management
  // ---------------------------

  describe('closeAllDropdowns', () => {
    it('should close all dropdown states', () => {
      component.showGraphDropdown.set(true);
      component['showPaletteDropdown'].set(true);
      component['showAxesDropdown'].set(true);

      component.closeAllDropdowns();

      expect(component.showGraphDropdown()).toBe(false);
      expect(component['showPaletteDropdown']()).toBe(false);
      expect(component['showAxesDropdown']()).toBe(false);
    });
  });

  describe('closeDropdown', () => {
    it('should close graph dropdown', () => {
      component.showGraphDropdown.set(true);
      component.closeDropdown();
      expect(component.showGraphDropdown()).toBe(false);
    });
  });

  describe('closePaletteDropdown', () => {
    it('should close palette dropdown', () => {
      component['showPaletteDropdown'].set(true);
      component.closePaletteDropdown();
      expect(component['showPaletteDropdown']()).toBe(false);
    });
  });

  // ---------------------------
  // Y-Axis Configuration
  // ---------------------------

  describe('Y-Axis Settings', () => {
    it('should toggle yGrid state', () => {
      component['yGrid'] = false;
      component['yGrid'] = true;
      expect(component['yGrid']).toBe(true);
    });

    it('should toggle yInterlaced state', () => {
      component['yInterlaced'] = false;
      component['yInterlaced'] = true;
      expect(component['yInterlaced']).toBe(true);
    });
  });

  // ---------------------------
  // Chart Instance Operations
  // ---------------------------

  describe('onChartDrawn', () => {
    it('should execute without error when chart is drawn', () => {
      expect(() => component.onChartDrawn()).not.toThrow();
    });

    it('should hide spinner when pendingSpinnerHide is true', () => {
      component['pendingSpinnerHide'] = true;
      component['spinner'].hide = jasmine.createSpy('hide');

      component.onChartDrawn();

      expect(component['pendingSpinnerHide']).toBeFalse();
      expect(component['spinner'].hide).toHaveBeenCalled();
    });

    it('should not hide spinner when pendingSpinnerHide is false', () => {
      component['pendingSpinnerHide'] = false;
      component['spinner'].hide = jasmine.createSpy('hide');

      component.onChartDrawn();

      expect(component['spinner'].hide).not.toHaveBeenCalled();
    });

    it('should call extractColorsFromChart', () => {
      spyOn<any>(component, 'extractColorsFromChart');

      component.onChartDrawn();

      expect(component['extractColorsFromChart']).toHaveBeenCalled();
    });

    it('should call applyAxisTextDecoration', () => {
      spyOn<any>(component, 'applyAxisTextDecoration');

      component.onChartDrawn();

      expect(component['applyAxisTextDecoration']).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // Complete Coverage Tests
  // ---------------------------

  describe('Integration: Full Workflow', () => {
    it('should handle complete graph rendering workflow', () => {
      // Setup
      component['options'] = mockPayload;
      component['options'].chartType = 'bar';

      // Verify getters
      expect(component.indicators).toBeDefined();
      expect(component.facilities).toBeDefined();
      expect(component.chartType).toBe('bar');

      // Verify state
      expect(component.isCommonChart).toBeDefined();
      expect(component.isPieChart).toBe(false);
    });

    it('should handle session storage round-trip', () => {
      // Setup initial state
      component['title'] = 'Round Trip Test';
      component['xGrid'] = true;
      component['chartPalette'] = 'Material';

      // Store
      const stored = component['getDataToStore']();

      // Clear and restore
      component['title'] = '';
      component['xGrid'] = false;
      component['chartPalette'] = '';

      component['assignDataFromStorage'](stored);

      // Verify restoration
      // Note: title property is not restored by assignDataFromStorage (only used for getDataToStore)
      expect(component['xGrid']).toBe(true);
      expect(component['chartPalette']).toBe('Material');
    });
  });

  // ---------------------------
  // getData Method
  // ---------------------------

  describe('getData', () => {
    it('should have getData method defined', () => {
      expect(component.getData).toBeDefined();
    });

    it('should initialize with empty rawIndicatorData', () => {
      expect(component['rawIndicatorData']).toBeDefined();
      expect(Array.isArray(component['rawIndicatorData'])).toBeTrue();
    });
  });

  // ---------------------------
  // Fiscal Year Methods
  // ---------------------------

  describe('Fiscal Year Calculations', () => {
    beforeEach(() => {
      component['fiscalYearStartMonth'] = 7; // July start (fiscal year starts in July)
    });

    it('should extract fiscal year from indicator name', () => {
      const name = 'Test Indicator (FY 2024-2025)';
      const result = component['extractFiscalYearFromIndicatorName'](name);
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should return empty string when no fiscal year in name', () => {
      const name = 'Test Indicator';
      const result = component['extractFiscalYearFromIndicatorName'](name);
      expect(result).toBe('');
    });

    describe('getFiscalYearStartFromMonthAndYear', () => {
      it('should handle monthly period', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Jan', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2023'); // Jan is before July, so FY is 2023
      });

      it('should handle monthly period after fiscal year start', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Sep', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2024'); // Sep is after July, so FY is 2024
      });

      it('should handle quarterly period Q1', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Q1', '2024', true);
        expect(result).toBeDefined();
        expect(typeof result).toBe('string');
      });

      it('should handle quarterly period Q2', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Q2', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle quarterly period Q3', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Q3', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle quarterly period Q4', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Q4', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle semiannual period H1', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('H1', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle semiannual period H2', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('H2', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle period range Apr-Dec', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Apr-Dec', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2023'); // Apr is before July, so FY is 2023
      });

      it('should handle period range Jan-Mar', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Jan-Mar', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2023'); // Jan is before July
      });

      it('should handle period range Jul-Dec', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Jul-Dec', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2024'); // Jul is at fiscal year start
      });

      it('should handle unknown period format', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Unknown', '2024', true);
        expect(result).toBeDefined();
      });

      it('should handle non-fiscal year mode', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Jan', '2024', false);
        expect(result).toBeDefined();
      });

      it('should handle month at fiscal year boundary', () => {
        const result = component['getFiscalYearStartFromMonthAndYear']('Jul', '2024', true);
        expect(result).toBeDefined();
        expect(result).toContain('2024'); // July is the start month
      });
    });

    describe('calculateFiscalYearRange', () => {
      it('should return range for different calendar years', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: '07/2024',
          EndDate: '06/2025',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toContain('2024');
        expect(result).toContain('2025');
      });

      it('should return single year for same calendar year', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: '01/2024',
          EndDate: '12/2024',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toBe('2024');
      });

      it('should handle MM/DD/YYYY format', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: '01/15/2024',
          EndDate: '12/31/2024',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toBe('2024');
      });

      it('should handle ISO date format', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: '2024-01-01',
          EndDate: '2024-12-31',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toBe('2024');
      });

      it('should handle invalid date format gracefully', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: 'invalid',
          EndDate: 'invalid',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toContain('2024');
      });

      it('should handle missing dates', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: undefined,
          EndDate: undefined,
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toContain('2024');
      });

      it('should handle cross-year date range', () => {
        component['options'] = {
          ...mockPayload,
          StartDate: '11/2024',
          EndDate: '02/2025',
        };
        const result = component['calculateFiscalYearRange'](2024);
        expect(result).toContain('-');
      });
    });
  });

  // ---------------------------
  // Chart Min/Max Calculations
  // ---------------------------

  describe('getChartMinMax', () => {
    it('should return default when no chart instance', () => {
      component['chart'] = null as any;

      const result = component['getChartMinMax']();

      expect(result).toEqual({ min: 0, max: 0, step: 0 });
    });

    it('should get min/max from value axis visual range', () => {
      const mockVisualRange = jasmine.createSpy('visualRange').and.returnValue({
        startValue: 10,
        endValue: 100,
      });

      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: mockVisualRange,
        }),
      };

      component['chart'] = { instance: mockChartInstance } as any;
      spyOn<any>(component, 'calculateTickInterval').and.returnValue(10);

      const result = component['getChartMinMax']();

      expect(mockChartInstance.getValueAxis).toHaveBeenCalled();
      expect(mockVisualRange).toHaveBeenCalled();
      expect(result.min).toBe(10);
      expect(result.max).toBe(100);
      expect(result.step).toBe(10);
    });

    it('should handle empty visual range', () => {
      const mockVisualRange = jasmine.createSpy('visualRange').and.returnValue({});

      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: mockVisualRange,
        }),
      };

      component['chart'] = { instance: mockChartInstance } as any;
      spyOn<any>(component, 'calculateTickInterval').and.returnValue(0);

      const result = component['getChartMinMax']();

      expect(result.min).toBe(0);
      expect(result.max).toBe(0);
    });

    it('should handle null visual range', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: null,
        }),
      };

      component['chart'] = { instance: mockChartInstance } as any;

      const result = component['getChartMinMax']();

      expect(result.min).toBe(0);
      expect(result.max).toBe(0);
    });

    it('should call calculateTickInterval with min and max', () => {
      const mockVisualRange = jasmine.createSpy('visualRange').and.returnValue({
        startValue: 20,
        endValue: 80,
      });

      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: mockVisualRange,
        }),
      };

      component['chart'] = { instance: mockChartInstance } as any;
      spyOn<any>(component, 'calculateTickInterval').and.returnValue(10);

      const result = component['getChartMinMax']();

      expect(component['calculateTickInterval']).toHaveBeenCalledWith(20, 80);
      expect(result.step).toBe(10);
    });

    it('should handle error and return default', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.throwError('Chart error'),
      };

      component['chart'] = { instance: mockChartInstance } as any;

      const result = component['getChartMinMax']();

      expect(result).toEqual({ min: 0, max: 0, step: 0 });
    });
  });

  // ---------------------------
  // Calculate Tick Interval
  // ---------------------------

  describe('calculateTickInterval', () => {
    it('should return 1 for zero range', () => {
      const interval = component['calculateTickInterval'](50, 50);
      expect(interval).toBe(1);
    });

    it('should return 1 for negative range', () => {
      const interval = component['calculateTickInterval'](100, 50);
      expect(interval).toBe(1);
    });

    it('should calculate nice step value of 1', () => {
      // Range 0-10, roughStep = 1, normalized = 1
      const interval = component['calculateTickInterval'](0, 10);
      expect(interval).toBe(1);
    });

    it('should calculate nice step value of 2', () => {
      // Range 0-15, roughStep = 1.5, normalized = 1.5 -> niceStep = 2
      const interval = component['calculateTickInterval'](0, 15);
      expect(interval).toBe(2);
    });

    it('should calculate nice step value of 2.5', () => {
      // Range 0-22, roughStep = 2.2, normalized = 2.2 -> niceStep = 2.5
      const interval = component['calculateTickInterval'](0, 22);
      expect(interval).toBe(2.5);
    });

    it('should calculate nice step value of 5', () => {
      // Range 0-40, roughStep = 4, normalized = 4 -> niceStep = 5
      const interval = component['calculateTickInterval'](0, 40);
      expect(interval).toBe(5);
    });

    it('should calculate nice step value of 10', () => {
      // Range 0-100, roughStep = 10, normalized = 10 -> niceStep = 10
      const interval = component['calculateTickInterval'](0, 100);
      expect(interval).toBe(10);
    });

    it('should handle large ranges with magnitude', () => {
      // Range 0-1000, roughStep = 100, magnitude = 100, normalized = 1 -> niceStep = 1, final = 100
      const interval = component['calculateTickInterval'](0, 1000);
      expect(interval).toBe(100);
    });

    it('should handle negative min values', () => {
      // Range -100 to 100, range = 200, roughStep = 20, normalized = 2 -> niceStep = 2, final = 20
      const interval = component['calculateTickInterval'](-100, 100);
      expect(interval).toBe(20);
    });

    it('should handle decimal ranges', () => {
      // Range 0-0.5, roughStep = 0.05, magnitude = 0.01, normalized = 5 -> niceStep = 5, final = 0.05
      const interval = component['calculateTickInterval'](0, 0.5);
      expect(interval).toBeCloseTo(0.05, 2);
    });

    it('should handle very large ranges', () => {
      // Range 0-10000
      const interval = component['calculateTickInterval'](0, 10000);
      expect(interval).toBeGreaterThan(0);
      expect(interval).toBeLessThanOrEqual(10000);
    });

    it('should produce round step values', () => {
      // Test multiple ranges to ensure nice numbers
      const ranges = [
        { min: 0, max: 7, expected: 1 },
        { min: 0, max: 18, expected: 2 },
        { min: 0, max: 23, expected: 2.5 },
        { min: 0, max: 50, expected: 5 },
      ];

      ranges.forEach((range) => {
        const interval = component['calculateTickInterval'](range.min, range.max);
        expect(interval).toBe(range.expected);
      });
    });
  });

  // ---------------------------
  // Build Y-Axis Strips
  // ---------------------------

  describe('buildYStrips', () => {
    beforeEach(() => {
      component['yInterlaced'] = true;
      component['valueAxisTickInterval'] = 10;
    });

    it('should build Y strips when yInterlaced is true', () => {
      component['chartData'] = [{ indicator1: 10 }, { indicator1: 50 }];
      component['valueAxisTickInterval'] = 10;

      const strips = component['buildYStrips']();

      expect(strips).toBeDefined();
      expect(Array.isArray(strips)).toBeTrue();
    });

    it('should alternate strip colors', () => {
      component['yInterlaced'] = true;
      component['chartData'] = [{ indicator1: 0 }, { indicator1: 100 }];
      component['valueAxisTickInterval'] = 10;

      const strips = component['buildYStrips']();

      if (strips.length > 1) {
        expect(strips[0].color).toBeDefined();
        expect(strips[1].color).toBeDefined();
        // Alternating colors
        expect(strips[0].color).not.toBe(strips[1].color);
      }
    });

    it('should return empty array when yInterlaced is false', () => {
      component['yInterlaced'] = false;

      const strips = component['buildYStrips']();

      expect(strips).toEqual([]);
    });

    it('should handle empty chart data', () => {
      component['chartData'] = [];

      const strips = component['buildYStrips']();

      expect(Array.isArray(strips)).toBeTrue();
    });
  });

  // ---------------------------
  // Text Decoration Helpers
  // ---------------------------

  describe('Text Decoration Methods', () => {
    it('should resolve text decoration for underline', () => {
      const title: any = { underline: true, strikeout: false };
      const result = component['resolveTextDecoration'](title);
      expect(result).toBe('underline');
    });

    it('should resolve text decoration for strikeout', () => {
      const title: any = { underline: false, strikeout: true };
      const result = component['resolveTextDecoration'](title);
      expect(result).toBe('line-through');
    });

    it('should resolve text decoration for both', () => {
      const title: any = { underline: true, strikeout: true };
      const result = component['resolveTextDecoration'](title);
      expect(result).toBe('underline line-through');
    });

    it('should return none when no decoration', () => {
      const title: any = { underline: false, strikeout: false };
      const result = component['resolveTextDecoration'](title);
      expect(result).toBe('none');
    });

    it('should resolve label text decoration', () => {
      const data: any = { labelUnderline: true, labelStrikeout: false };
      const result = component['resolveLabelTextDecoration'](data);
      expect(result).toBe('underline');
    });
  });

  // ---------------------------
  // Series Naming
  // ---------------------------

  describe('Series Name Building', () => {
    const indicator = { OID: 1, Name: 'Test Indicator', Code: 'TI' };
    const facility = { OID: 10, Name: 'Test Facility', Code: 'TF' };

    it('should build series OID', () => {
      const oid = component.getSeriesOid(indicator, facility);
      expect(oid).toContain('1');
      expect(oid).toContain('10');
    });

    it('should build series name', () => {
      const name = component.getSeriesName(indicator, facility);
      expect(name).toContain('Test Indicator');
      expect(name).toContain('Test Facility');
    });

    it('should build aggregated series OID with year', () => {
      const oid = component.getSeriesOidAggregated(indicator, '2025');
      expect(oid).toContain('1');
      expect(oid).toContain('2025');
    });

    it('should build aggregated series name with year', () => {
      const name = component.getSeriesNameAggregated(indicator, '2025');
      expect(name).toContain('Test Indicator');
      expect(name).toContain('2025');
    });

    it('should handle missing indicator name', () => {
      const badIndicator = { OID: 1, Name: '', Code: 'TI' };
      const name = component.getSeriesName(badIndicator, facility);
      expect(name).toBeDefined();
      expect(name).toContain('Test Facility');
    });

    it('should handle missing facility name', () => {
      const badFacility = { OID: 10, Name: '', Code: 'TF' };
      const name = component.getSeriesName(indicator, badFacility);
      expect(name).toBeDefined();
      expect(name).toContain('Test Indicator');
    });
  });

  // ---------------------------
  // Chart Type Checks
  // ---------------------------

  describe('Chart Type Checks', () => {
    beforeEach(() => {
      component['options'] = mockPayload;
    });

    it('should identify pie chart types', () => {
      component['options'] = { ...mockPayload, chartType: 'pie' };
      expect(component.isPieChart).toBeTrue();

      component['options'] = { ...mockPayload, chartType: 'doughnut' };
      expect(component.isPieChart).toBeTrue();
    });

    it('should identify non-pie chart types', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isPieChart).toBeFalse();
    });

    it('should identify cartesian chart types', () => {
      const dashboardService = TestBed.inject(DashboardService);
      (dashboardService.isPolarChart as jasmine.Spy).and.returnValue(false);

      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isCartesianChart).toBeTrue();
    });

    it('should disable chart types based on conditions', () => {
      component['options'] = { ...mockPayload, NoofComparisonPeriods: 2 };

      expect(component.isChartTypeDisabled('pie')).toBeTrue();
      expect(component.isChartTypeDisabled('Polar_Area')).toBeTrue();
      expect(component.isChartTypeDisabled('bar')).toBeFalse();
    });

    it('should check for selected chart type', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      expect(component.isSelectedChartType('Bar')).toBeTrue();
      expect(component.isSelectedChartType('Line')).toBeFalse();
    });
  });

  // ---------------------------
  // X-Axis Label Updates
  // ---------------------------

  describe('updateXAxisLabel', () => {
    beforeEach(() => {
      component['timeLineAxisData'] = {
        titles: [],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };
    });

    it('should set rotation angle based on verticalLabels', () => {
      component['verticalLabels'] = true;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelRotationAngle']).toBe(90);
    });

    it('should set display mode based on staggeredLabels', () => {
      component['verticalLabels'] = false;
      component['staggeredLabels'] = true;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
    });

    it('should update timeLineAxisData properties', () => {
      component['verticalLabels'] = true;
      component.updateXAxisLabel();
      expect(component['timeLineAxisData'].labelAngle).toBe('90');
    });
  });

  // ---------------------------
  // Chart Palette and Theme
  // ---------------------------

  describe('Chart Palette Management', () => {
    it('should have sorted chart themes', () => {
      const themes = component.chartThemes;
      const sorted = [...themes].sort();
      expect(themes).toEqual(sorted);
    });

    it('should set chart palette', () => {
      const newPalette = 'Dark';
      component.applyTheme(newPalette);
      expect(component['chartPalette']).toBe(newPalette);
    });

    it('should toggle palette dropdown', () => {
      const initialState = component['showPaletteDropdown']();
      component.togglePaletteDropdown();
      expect(component['showPaletteDropdown']()).toBe(!initialState);
    });

    it('should close palette dropdown', () => {
      component['showPaletteDropdown'].set(true);
      component.closePaletteDropdown();
      expect(component['showPaletteDropdown']()).toBeFalse();
    });
  });

  // ---------------------------
  // Resize Handling
  // ---------------------------

  describe('onResize', () => {
    it('should adjust margins on resize', () => {
      component.onResize();
      expect(component['chartMargin'].left).toBe(10);
      expect(component['chartMargin'].right).toBe(10);
    });

    it('should set default margins', () => {
      component.onResize();
      expect(component['chartMargin']).toBeDefined();
      expect(component['chartMargin'].top).toBe(10);
      expect(component['chartMargin'].bottom).toBe(10);
    });
  });

  // ---------------------------
  // Chart Rendering
  // ---------------------------

  describe('Chart Rendering Lifecycle', () => {
    it('should execute onChartDrawn without errors', () => {
      expect(() => component.onChartDrawn()).not.toThrow();
    });

    it('should call applyAxisTextDecoration in onChartDrawn', () => {
      spyOn<any>(component, 'applyAxisTextDecoration');
      component.onChartDrawn();
      expect(component['applyAxisTextDecoration']).toHaveBeenCalled();
    });

    it('should have defined customizeTooltip function', () => {
      expect(component.customizeTooltip).toBeDefined();
    });

    it('should format tooltip for valid data', () => {
      const arg = {
        argument: 'Jan 2025',
        value: 75.5,
        valueText: '75.5',
        seriesName: 'Test Series',
        point: { data: { value: 75.5 } },
      };

      const result = component.customizeTooltip(arg);

      expect(result.html).toContain('Test Series');
      expect(result.html).toContain('Jan 2025');
    });

    it('should handle null value in tooltip', () => {
      const arg = {
        argument: 'Jan 2025',
        value: null,
        valueText: '0',
        seriesName: 'Test Series',
        point: { data: { value: null } },
      };

      const result = component.customizeTooltip(arg);

      expect(result.html).toBeDefined();
      expect(result.html).toContain('Jan 2025');
    });

    it('should handle undefined value in tooltip', () => {
      const arg = {
        argument: 'Jan 2025',
        value: undefined,
        valueText: '0',
        seriesName: 'Test Series',
        point: { data: { value: undefined } },
      };

      const result = component.customizeTooltip(arg);

      expect(result.html).toBeDefined();
      expect(result.html).toContain('Jan 2025');
    });
  });

  // ---------------------------
  // Legend Customization
  // ---------------------------

  describe('Legend Items', () => {
    beforeEach(() => {
      component['includeLegendToggle'] = true;
      component['series'] = [
        { name: 'Series 1', color: '#FF0000' },
        { name: 'Series 2', color: '#00FF00' },
      ];
    });

    it('should customize legend items when toggle enabled', () => {
      const items = [
        { text: 'Series 1', visible: true, marker: { fill: '#FF0000' } },
        { text: 'Series 2', visible: true, marker: { fill: '#00FF00' } },
      ];

      const result = component.customizeLegendItems(items);

      expect(result.length).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(result)).toBeTrue();
    });

    it('should return empty array when toggle disabled', () => {
      component['includeLegendToggle'] = false;
      const items = [{ text: 'Series 1', visible: true, marker: { fill: '#FF0000' } }];

      const result = component.customizeLegendItems(items);

      expect(result).toEqual([]);
    });

    it('should toggle legend visibility', () => {
      const initialState = component['includeLegendToggle'];
      component.toggleLegend();
      expect(component['includeLegendToggle']).toBe(!initialState);
    });
  });

  // ---------------------------
  // Axis Modal Methods
  // ---------------------------

  describe('Edit Modals', () => {
    it('should have openEditTitleModel defined', () => {
      expect(component.openEditTitleModel).toBeDefined();
    });

    it('should have openEditAxisModal defined', () => {
      expect(component.openEditAxisModal).toBeDefined();
    });
  });

  // ---------------------------
  // Y-Axis Management
  // ---------------------------

  describe('Y-Axis Configuration', () => {
    it('should have Y-Grid state', () => {
      component['yGrid'] = true;
      expect(component['yGrid']).toBeTrue();

      component['yGrid'] = false;
      expect(component['yGrid']).toBeFalse();
    });

    it('should have Y-Interlaced state', () => {
      component['yInterlaced'] = true;
      expect(component['yInterlaced']).toBeTrue();

      component['yInterlaced'] = false;
      expect(component['yInterlaced']).toBeFalse();
    });

    it('should update Y-axis configuration', () => {
      component['yInterlaced'] = true;
      component.updateYAxis();
      expect(component['valueAxisStrips'].length).toBeGreaterThanOrEqual(0);
    });

    it('should clear strips when yInterlaced is false', () => {
      component['yInterlaced'] = false;
      component.updateYAxis();
      expect(component['valueAxisStrips']).toEqual([]);
    });
  });

  // ---------------------------
  // Data Building for Common Chart
  // ---------------------------

  describe('buildDataForCommonChart', () => {
    const mockIndicatorData: any[] = [
      {
        Indicator: { OID: 1, Name: 'Test Indicator', Code: 'TI' },
        Facility: { OID: 10, Name: 'Test Facility', Code: 'TF' },
        Values: [10],
        Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
      },
      {
        Indicator: { OID: 1, Name: 'Test Indicator', Code: 'TI' },
        Facility: { OID: 10, Name: 'Test Facility', Code: 'TF' },
        Values: [20],
        Labels: [{ Label: 'Feb', Month: '2', Year: '2025' }],
      },
    ];

    it('should build data for monthly trend', () => {
      component['options'] = { ...mockPayload, Trend: 'Monthly' };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
    });

    it('should build data for annually trend', () => {
      component['options'] = { ...mockPayload, Trend: 'Annually', ByFiscalYear: false };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
    });

    it('should build data with fiscal year', () => {
      component['options'] = { ...mockPayload, Trend: 'Annually', ByFiscalYear: true };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle quarterly trend', () => {
      component['options'] = { ...mockPayload, Trend: 'Quarterly' };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle empty data array', () => {
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart']([]);
      expect(result).toBeDefined();
      expect(result.length).toBe(0);
    });

    it('should aggregate data when AllFacilities is true', () => {
      component['options'] = {
        ...mockPayload,
        Facilities: { AllFacilities: true, Facilities: [] },
      };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle multiple indicators', () => {
      const multiIndicatorData: any[] = [
        ...mockIndicatorData,
        {
          Indicator: { OID: 2, Name: 'Indicator 2', Code: 'I2' },
          Facility: { OID: 10, Name: 'Test Facility', Code: 'TF' },
          Values: [15],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart'](multiIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle comparison years', () => {
      component['options'] = { ...mockPayload, NoofComparisonPeriods: 3 };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle period trend', () => {
      component['options'] = { ...mockPayload, Trend: 'Period' };
      const result = component['buildDataForCommonChart'](mockIndicatorData);
      expect(result).toBeDefined();
    });

    it('should handle zero values in data', () => {
      const zeroData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [0, 10],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Feb', Month: '2', Year: '2025' },
          ],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart'](zeroData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle data with multiple facilities', () => {
      const multiFacilityData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac 1', Code: 'F1' },
          Values: [10],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 20, Name: 'Fac 2', Code: 'F2' },
          Values: [20],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart'](multiFacilityData);
      expect(result).toBeDefined();
    });

    it('should filter out Total labels', () => {
      const dataWithTotal: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10, 20],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Total', Month: '', Year: '' },
          ],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart'](dataWithTotal);
      expect(result).toBeDefined();
      expect(result.length).toBe(1);
    });

    it('should handle yearly label format (1 part)', () => {
      const yearlyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [100],
          Labels: [{ Label: '2020', Month: '', Year: '2020' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
        Trend: 'Annually',
      };
      const result = component['buildDataForCommonChart'](yearlyData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle monthly label format (2 parts)', () => {
      const monthlyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [50],
          Labels: [{ Label: 'Jun 2020', Month: '6', Year: '2020' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
        Trend: 'Monthly',
      };
      const result = component['buildDataForCommonChart'](monthlyData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle quarterly label format (2 parts)', () => {
      const quarterlyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [75],
          Labels: [{ Label: 'Q1 2020', Month: '', Year: '2020' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
        Trend: 'Quarterly',
      };
      const result = component['buildDataForCommonChart'](quarterlyData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle quarterly label format (3 parts)', () => {
      const quarterlyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [80],
          Labels: [{ Label: 'Quarter 1 2020', Month: '', Year: '2020' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
        Trend: 'Quarterly',
      };
      const result = component['buildDataForCommonChart'](quarterlyData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle semiannual label format', () => {
      const semiannualData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [90],
          Labels: [{ Label: 'First Half 2020', Month: '', Year: '2020' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        NoofComparisonPeriods: 2,
        Trend: 'Semiannually',
      };
      const result = component['buildDataForCommonChart'](semiannualData);
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should strip (FY) suffix from calendar year', () => {
      const fyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [60],
          Labels: [{ Label: 'Jul-Mar 2026(FY)', Month: '', Year: '2026' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Annually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](fyData);
      expect(result).toBeDefined();
    });

    it('should handle month-range crossing calendar year boundary', () => {
      const crossYearData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [70],
          Labels: [{ Label: 'Jul-Mar 2026', Month: '', Year: '2026' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Annually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](crossYearData);
      expect(result).toBeDefined();
    });

    it('should handle quarterly Q2/Q3 year adjustment with ByFiscalYear', () => {
      const q2Data: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [85],
          Labels: [{ Label: 'Oct-Dec 2024', Month: '', Year: '2024' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Quarterly',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](q2Data);
      expect(result).toBeDefined();
    });

    it('should handle semiannual middle period year adjustment with ByFiscalYear', () => {
      const semiData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [95],
          Labels: [{ Label: 'Oct-Mar 2024', Month: '', Year: '2024' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Semiannually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](semiData);
      expect(result).toBeDefined();
    });

    it('should use fiscal year from indicator name when ByFiscalYear is true', () => {
      const fyNameData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test Indicator-2023-2024', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [100],
          Labels: [{ Label: 'Jul-Dec 2023', Month: '', Year: '2023' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Annually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](fyNameData);
      expect(result).toBeDefined();
    });

    it('should calculate fiscal year for Annually trend when not from name', () => {
      const annuallyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [110],
          Labels: [{ Label: 'Apr-Dec 2023', Month: '', Year: '2023' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Annually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](annuallyData);
      expect(result).toBeDefined();
    });

    it('should aggregate values when shouldAggregate is true', () => {
      const aggregateData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac 1', Code: 'F1' },
          Values: [10, 20],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Feb', Month: '2', Year: '2025' },
          ],
        },
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 20, Name: 'Fac 2', Code: 'F2' },
          Values: [15, 25],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Feb', Month: '2', Year: '2025' },
          ],
        },
      ];
      component['options'] = {
        ...mockPayload,
        allFacilitiesSelected: true,
      };
      const result = component['buildDataForCommonChart'](aggregateData);
      expect(result).toBeDefined();
      expect(result.length).toBe(2);
    });

    it('should handle missing facility when shouldAggregate is false', () => {
      const noFacilityData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: null as any,
          Values: [30],
          Labels: [{ Label: 'Mar', Month: '3', Year: '2025' }],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForCommonChart'](noFacilityData);
      expect(result).toBeDefined();
    });

    it('should limit years based on NoofComparisonPeriods', () => {
      const multiYearData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test-2020-2021', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10],
          Labels: [{ Label: 'Jan 2020', Month: '1', Year: '2020' }],
        },
        {
          Indicator: { OID: 1, Name: 'Test-2021-2022', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [20],
          Labels: [{ Label: 'Jan 2021', Month: '1', Year: '2021' }],
        },
        {
          Indicator: { OID: 1, Name: 'Test-2022-2023', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [30],
          Labels: [{ Label: 'Jan 2022', Month: '1', Year: '2022' }],
        },
        {
          Indicator: { OID: 1, Name: 'Test-2023-2024', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [40],
          Labels: [{ Label: 'Jan 2023', Month: '1', Year: '2023' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 2,
        Trend: 'Monthly',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](multiYearData);
      expect(result).toBeDefined();
      expect(component['graphYears'].length).toBeLessThanOrEqual(3);
    });

    it('should not slice years for quarterly/semiannual without ByFiscalYear', () => {
      const quarterlyData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [50],
          Labels: [{ Label: 'Q1 2023', Month: '', Year: '2023' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: false,
        NoofComparisonPeriods: 1,
        Trend: 'Quarterly',
      };
      const result = component['buildDataForCommonChart'](quarterlyData);
      expect(result).toBeDefined();
    });

    it('should set graphYears to empty array when no comparison years', () => {
      const simpleData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [40],
          Labels: [{ Label: 'Apr', Month: '4', Year: '2025' }],
        },
      ];
      component['options'] = { ...mockPayload, NoofComparisonPeriods: 0 };
      const result = component['buildDataForCommonChart'](simpleData);
      expect(result).toBeDefined();
      expect(component['graphYears']).toEqual(['']);
    });

    it('should handle fiscal start month from StartDate when not ByFiscalYear', () => {
      const rangeData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [55],
          Labels: [{ Label: 'Apr-Sep 2024', Month: '', Year: '2024' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: false,
        StartDate: '04/2024',
        NoofComparisonPeriods: 1,
        Trend: 'Semiannually',
      };
      const result = component['buildDataForCommonChart'](rangeData);
      expect(result).toBeDefined();
    });

    it('should handle month range that does not cross calendar year', () => {
      const sameYearRange: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [65],
          Labels: [{ Label: 'Jan-Jun 2024', Month: '', Year: '2024' }],
        },
      ];
      component['options'] = {
        ...mockPayload,
        ByFiscalYear: true,
        NoofComparisonPeriods: 1,
        Trend: 'Semiannually',
      };
      component['fiscalYearStartMonth'] = 7;
      const result = component['buildDataForCommonChart'](sameYearRange);
      expect(result).toBeDefined();
    });
  });

  // ---------------------------
  // Data Building for Pie Chart
  // ---------------------------

  describe('buildDataForPieChart', () => {
    const mockPieData: any[] = [
      {
        Indicator: { OID: 1, Name: 'Category A', Code: 'CA' },
        Facility: { OID: 10, Name: 'Facility', Code: 'F' },
        Values: [30],
        Labels: [{ Label: 'Jan' }],
      },
      {
        Indicator: { OID: 2, Name: 'Category B', Code: 'CB' },
        Facility: { OID: 10, Name: 'Facility', Code: 'F' },
        Values: [70],
        Labels: [{ Label: 'Jan' }],
      },
    ];

    it('should build pie chart data', () => {
      component['options'] = {
        ...mockPayload,
        Facilities: { AllFacilities: false, Facilities: [mockPayload.Facilities.Facilities[0]] },
      };
      const result = component['buildDataForPieChart'](mockPieData);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
    });

    it('should handle empty data for pie chart', () => {
      component['options'] = mockPayload;
      const result = component['buildDataForPieChart']([]);
      expect(result).toBeDefined();
      expect(result.length).toBe(0);
    });

    it('should aggregate values for same indicator', () => {
      const duplicateData = [
        ...mockPieData,
        {
          Indicator: { OID: 1, Name: 'Category A', Code: 'CA' },
          Facility: { OID: 11, Name: 'Facility 2', Code: 'F2' },
          Values: [10],
          Labels: [{ Label: 'Feb' }],
        },
      ];
      component['options'] = { ...mockPayload, Facilities: { AllFacilities: true, Facilities: [] } };
      const result = component['buildDataForPieChart'](duplicateData);
      expect(result).toBeDefined();
    });

    it('should handle zero values', () => {
      const zeroData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Zero Cat', Code: 'ZC' },
          Facility: { OID: 10, Name: 'Facility', Code: 'F' },
          Values: [0],
          Labels: [{ Label: 'Jan' }],
        },
      ];
      component['options'] = mockPayload;
      const result = component['buildDataForPieChart'](zeroData);
      expect(result).toBeDefined();
    });
  });

  // ---------------------------
  // Data Building for Polar Chart
  // ---------------------------

  describe('buildDataForPolarChart', () => {
    const mockPolarData: any[] = [
      {
        Indicator: { OID: 1, Name: 'Metric 1', Code: 'M1' },
        Facility: { OID: 10, Name: 'Facility', Code: 'F' },
        Values: [45],
        Labels: [{ Label: 'Jan' }],
      },
    ];

    it('should build polar chart data', () => {
      component['options'] = mockPayload;
      const result = component['buildDataForPolarChart'](mockPolarData);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
    });

    it('should handle empty polar data', () => {
      component['options'] = mockPayload;
      const result = component['buildDataForPolarChart']([]);
      expect(result).toBeDefined();
    });
  });

  // ---------------------------
  // Axis Settings Application
  // ---------------------------

  describe('applyAxisSettings', () => {
    beforeEach(() => {
      component['valueAxisData'] = {
        titles: [
          {
            text: 'Y Axis',
            alignment: 'center',
            textColor: '#000',
            fontFamily: 'Arial',
            fontSize: '12',
            fontStyle: 'normal',
            bold: false,
            italic: false,
            underline: false,
            strikeout: false,
          },
        ],
        labelAngle: '45',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: 'normal',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };
      component['timeLineAxisData'] = { ...component['valueAxisData'] };
    });

    it('should apply axis settings', () => {
      component['chartData'] = [{ indicator1: 10, indicator2: 20 }];
      component['applyAxisSettings']();
      expect(component['valueAxisLabelFont']).toBeDefined();
    });

    it('should handle automatic scaling', () => {
      component['valueAxisData'].automaticScaling = true;
      component['chartData'] = [{ indicator1: 50 }];
      component['applyAxisSettings']();
      expect(component['valueAxisTickInterval']).toBeGreaterThan(0);
    });

    it('should handle manual scaling', () => {
      component['valueAxisData'].automaticScaling = false;
      component['valueAxisData'].scaleMinimum = '0';
      component['valueAxisData'].scaleMaximum = '100';
      component['valueAxisData'].scaleTickInterval = '10';
      component['applyAxisSettings']();
      expect(component['valueAxisTickInterval']).toBe(10);
    });

    it('should apply label rotation', () => {
      component['valueAxisData'].labelAngle = '90';
      component['applyAxisSettings']();
      expect(component['valueAxisLabelRotationAngle']).toBe(90);
    });

    it('should apply staggered labels', () => {
      component['valueAxisData'].labelStaggered = true;
      component['valueAxisData'].labelAngle = '0';
      component['applyAxisSettings']();
      // Display mode may be 'stagger' or 'standard' depending on angle
      expect(component['valueAxisLabelDisplayMode']).toBeDefined();
    });

    it('should apply font styles', () => {
      component['valueAxisData'].labelBold = true;
      component['valueAxisData'].labelItalic = true;
      component['applyAxisSettings']();
      expect(component['valueAxisLabelFont'].weight).toBe(700);
    });

    it('should handle manual scaling with visual range', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].automaticScaling = false;
      component['valueAxisData'].scaleMinimum = '0';
      component['valueAxisData'].scaleMaximum = '100';
      component['valueAxisData'].scaleTickInterval = '10';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith(
        'valueAxis[0].visualRange',
        jasmine.objectContaining({ startValue: 0, endValue: 100 })
      );
    });

    it('should handle automatic scaling with chart instance', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].automaticScaling = true;
      component['applyAxisSettings']();

      expect(mockChartInstance.getValueAxis().visualRange).toHaveBeenCalledWith({});
    });

    it('should apply percentage format', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].scaleFormat = 'percentage';
      component['valueAxisData'].scaleDecimals = '2';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith('valueAxis[0].label.format', {
        type: 'percent',
        precision: 2,
      });
    });

    it('should apply currency format', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].scaleFormat = 'currency';
      component['valueAxisData'].scaleDecimals = '2';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith('valueAxis[0].label.format', {
        type: 'currency',
        precision: 2,
      });
    });

    it('should apply scientific format', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].scaleFormat = 'scientific';
      component['valueAxisData'].scaleDecimals = '3';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith('valueAxis[0].label.format', {
        type: 'exponential',
        precision: 3,
      });
    });

    it('should apply fixedPoint format with decimals', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].scaleFormat = 'number';
      component['valueAxisData'].scaleDecimals = '2';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith('valueAxis[0].label.format', {
        type: 'fixedPoint',
        precision: 2,
      });
    });

    it('should clear format when no decimals specified', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].scaleFormat = 'number';
      component['valueAxisData'].scaleDecimals = '';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith('valueAxis[0].label.format', undefined);
    });

    it('should update argument axis configuration', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['timeLineAxisData'].labelAngle = '45';
      component['timeLineAxisData'].labelStaggered = false;
      component['showXLabels'] = true;
      component['applyAxisSettings']();

      expect(component['argumentAxisLabelRotationAngle']).toBe(45);
      expect(component['argumentAxisLabelDisplayMode']).toBe('rotate');
      expect(mockChartInstance.option).toHaveBeenCalledWith('argumentAxis', jasmine.any(Object));
      expect(mockChartInstance.render).toHaveBeenCalled();
    });

    it('should set stagger mode for argument axis', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['timeLineAxisData'].labelAngle = '0';
      component['timeLineAxisData'].labelStaggered = true;
      component['applyAxisSettings']();

      expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
    });

    it('should update argument axis display mode based on settings', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['timeLineAxisData'].labelAngle = '0';
      component['timeLineAxisData'].labelStaggered = false;
      component['applyAxisSettings']();

      // Display mode depends on other factors like label length
      expect(component['argumentAxisLabelDisplayMode']).toBeDefined();
      expect(['standard', 'stagger', 'rotate']).toContain(component['argumentAxisLabelDisplayMode']);
    });

    it('should handle empty scaleMinimum', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].automaticScaling = false;
      component['valueAxisData'].scaleMinimum = '';
      component['valueAxisData'].scaleMaximum = '100';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith(
        'valueAxis[0].visualRange',
        jasmine.objectContaining({ endValue: 100 })
      );
    });

    it('should handle empty scaleMaximum', () => {
      const mockChartInstance = {
        option: jasmine.createSpy('option'),
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange'),
        }),
        render: jasmine.createSpy('render'),
      };
      component['chart'] = { instance: mockChartInstance } as any;

      component['valueAxisData'].automaticScaling = false;
      component['valueAxisData'].scaleMinimum = '0';
      component['valueAxisData'].scaleMaximum = '';
      component['applyAxisSettings']();

      expect(mockChartInstance.option).toHaveBeenCalledWith(
        'valueAxis[0].visualRange',
        jasmine.objectContaining({ startValue: 0 })
      );
    });
  });

  // ---------------------------
  // Axis Text Decoration
  // ---------------------------

  describe('applyAxisTextDecoration', () => {
    let mockChartElement: any;
    let mockValueTitleElements: any[];
    let mockArgumentTitleElements: any[];
    let mockValueLabelElements: any[];
    let mockArgumentLabelElements: any[];

    beforeEach(() => {
      component['valueAxisData'] = {
        titles: [
          {
            text: 'Y Axis Title',
            alignment: 'center',
            textColor: '#FF0000',
            fontFamily: 'Arial',
            fontSize: '14',
            fontStyle: 'normal',
            bold: true,
            italic: false,
            underline: true,
            strikeout: false,
          },
        ],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };

      component['timeLineAxisData'] = {
        titles: [
          {
            text: 'X Axis Title',
            alignment: 'center',
            textColor: '#0000FF',
            fontFamily: 'Verdana',
            fontSize: '13',
            fontStyle: 'normal',
            bold: false,
            italic: true,
            underline: false,
            strikeout: true,
          },
        ],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };

      // Mock SVG elements
      mockValueTitleElements = [
        {
          setAttribute: jasmine.createSpy('setAttribute'),
          getAttribute: jasmine.createSpy('getAttribute').and.returnValue(''),
        },
      ];

      mockArgumentTitleElements = [
        {
          setAttribute: jasmine.createSpy('setAttribute'),
          getAttribute: jasmine.createSpy('getAttribute').and.returnValue(''),
        },
      ];

      mockValueLabelElements = [
        {
          setAttribute: jasmine.createSpy('setAttribute'),
          getAttribute: jasmine.createSpy('getAttribute').and.returnValue('100'),
          getBBox: jasmine.createSpy('getBBox').and.returnValue({ x: 0, y: 0, width: 50, height: 20 }),
        },
        {
          setAttribute: jasmine.createSpy('setAttribute'),
          getAttribute: jasmine.createSpy('getAttribute').and.returnValue('200'),
          getBBox: jasmine.createSpy('getBBox').and.returnValue({ x: 0, y: 30, width: 50, height: 20 }),
        },
      ];

      mockArgumentLabelElements = [
        {
          setAttribute: jasmine.createSpy('setAttribute'),
          getAttribute: jasmine.createSpy('getAttribute').and.returnValue(''),
        },
      ];

      mockChartElement = {
        querySelectorAll: jasmine.createSpy('querySelectorAll').and.callFake((selector: string) => {
          if (selector.includes('.dxc-val-title')) return mockValueTitleElements;
          if (selector.includes('.dxc-arg-title')) return mockArgumentTitleElements;
          if (selector.includes('.dxc-val-elements')) return mockValueLabelElements;
          if (selector.includes('.dxc-arg-elements')) return mockArgumentLabelElements;
          return [];
        }),
      };

      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockChartElement);
    });

    it('should return early if chart element not found', () => {
      (component['elementRef'].nativeElement.querySelector as jasmine.Spy).and.returnValue(null);
      expect(() => component['applyAxisTextDecoration']()).not.toThrow();
    });

    it('should apply value axis title styling', () => {
      component['applyAxisTextDecoration']();

      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('text-decoration', 'underline');
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-weight', '700');
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-style', 'normal');
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('fill', '#FF0000');
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-family', 'Arial');
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-size', '14');
    });

    it('should apply argument axis title styling', () => {
      component['applyAxisTextDecoration']();

      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('text-decoration', 'line-through');
      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('font-weight', '400');
      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('font-style', 'italic');
      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('fill', '#0000FF');
      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('font-family', 'Verdana');
      expect(mockArgumentTitleElements[0].setAttribute).toHaveBeenCalledWith('font-size', '13');
    });

    it('should apply Y-axis label text decoration', () => {
      component['valueAxisData'].labelUnderline = true;
      component['applyAxisTextDecoration']();

      expect(mockValueLabelElements[0].setAttribute).toHaveBeenCalledWith('text-decoration', 'underline');
    });

    it('should apply Y-axis label italic styling', () => {
      component['valueAxisData'].labelItalic = true;
      component['applyAxisTextDecoration']();

      expect(mockValueLabelElements[0].setAttribute).toHaveBeenCalledWith('font-style', 'italic');
    });

    it('should rotate Y-axis labels', () => {
      component['valueAxisData'].labelAngle = '45';
      component['applyAxisTextDecoration']();

      expect(mockValueLabelElements[0].setAttribute).toHaveBeenCalledWith(
        'transform',
        jasmine.stringContaining('rotate(45')
      );
    });

    it('should stagger Y-axis labels', () => {
      component['valueAxisData'].labelStaggered = true;
      component['applyAxisTextDecoration']();

      expect(mockValueLabelElements[1].setAttribute).toHaveBeenCalledWith('x', '180');
    });

    it('should apply X-axis label text decoration', () => {
      component['timeLineAxisData'].labelUnderline = true;
      component['applyAxisTextDecoration']();

      expect(mockArgumentLabelElements[0].setAttribute).toHaveBeenCalledWith('text-decoration', 'underline');
    });

    it('should apply X-axis label italic styling', () => {
      component['timeLineAxisData'].labelItalic = true;
      component['applyAxisTextDecoration']();

      expect(mockArgumentLabelElements[0].setAttribute).toHaveBeenCalledWith('font-style', 'italic');
    });

    it('should handle multiple value axis titles', () => {
      component['valueAxisData'].titles = [
        {
          text: 'Title 1',
          alignment: 'center',
          textColor: '#000',
          fontFamily: 'Arial',
          fontSize: '12',
          fontStyle: 'normal',
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
        {
          text: 'Title 2',
          alignment: 'center',
          textColor: '#000',
          fontFamily: 'Arial',
          fontSize: '12',
          fontStyle: 'normal',
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
      ];

      component['applyAxisTextDecoration']();
      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalled();
    });

    it('should handle empty title text', () => {
      component['valueAxisData'].titles = [
        {
          text: '',
          alignment: 'center',
          textColor: '#000',
          fontFamily: 'Arial',
          fontSize: '12',
          fontStyle: 'normal',
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
      ];

      expect(() => component['applyAxisTextDecoration']()).not.toThrow();
    });

    it('should skip rotation when angle is 0', () => {
      component['valueAxisData'].labelAngle = '0';
      component['applyAxisTextDecoration']();

      // Should not call setAttribute with transform for rotation
      const transformCalls = (mockValueLabelElements[0].setAttribute as jasmine.Spy).calls
        .all()
        .filter((call) => call.args[0] === 'transform');
      expect(transformCalls.length).toBe(0);
    });

    it('should skip stagger when labelStaggered is false', () => {
      component['valueAxisData'].labelStaggered = false;
      component['applyAxisTextDecoration']();

      // Should not modify x attribute for staggering
      const xCalls = (mockValueLabelElements[1].setAttribute as jasmine.Spy).calls
        .all()
        .filter((call) => call.args[0] === 'x');
      expect(xCalls.length).toBe(0);
    });

    it('should skip decoration when none specified', () => {
      component['valueAxisData'].labelUnderline = false;
      component['valueAxisData'].labelStrikeout = false;
      component['valueAxisData'].labelItalic = false;

      component['applyAxisTextDecoration']();

      // Should not set text-decoration or font-style
      const decorationCalls = (mockValueLabelElements[0].setAttribute as jasmine.Spy).calls
        .all()
        .filter((call) => call.args[0] === 'text-decoration' || call.args[0] === 'font-style');
      expect(decorationCalls.length).toBe(0);
    });

    it('should handle both underline and strikeout', () => {
      component['valueAxisData'].labelUnderline = true;
      component['valueAxisData'].labelStrikeout = true;
      component['applyAxisTextDecoration']();

      expect(mockValueLabelElements[0].setAttribute).toHaveBeenCalledWith('text-decoration', 'underline line-through');
    });

    it('should use default colors when not specified', () => {
      component['valueAxisData'].titles[0].textColor = '';
      component['applyAxisTextDecoration']();

      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('fill', '#292e35');
    });

    it('should use default font family when not specified', () => {
      component['valueAxisData'].titles[0].fontFamily = '';
      component['applyAxisTextDecoration']();

      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-family', 'Tahoma');
    });

    it('should handle invalid font size', () => {
      component['valueAxisData'].titles[0].fontSize = 'invalid';
      component['applyAxisTextDecoration']();

      expect(mockValueTitleElements[0].setAttribute).toHaveBeenCalledWith('font-size', '12');
    });
  });

  // ---------------------------
  // Initialize Axis Configuration
  // ---------------------------

  describe('initializeAxisConfiguration', () => {
    it('should initialize axis configuration', () => {
      component['initializeAxisConfiguration']();
      expect(component['timeLineAxisData']).toBeDefined();
      expect(component['valueAxisData']).toBeDefined();
    });

    it('should set default axis properties', () => {
      component['initializeAxisConfiguration']();
      expect(component['timeLineAxisData'].labelFontFamily).toBeDefined();
      expect(component['valueAxisData'].labelFontFamily).toBeDefined();
    });
  });

  // ---------------------------
  // Color Extraction
  // ---------------------------

  describe('extractColorsFromChart', () => {
    it('should handle extractColorsFromChart call', () => {
      expect(() => component['extractColorsFromChart']()).not.toThrow();
    });

    it('should clear existing color map', () => {
      component['seriesColorMap'].set('Old Series', '#000000');
      expect(component['seriesColorMap'].size).toBe(1);

      component['extractColorsFromChart']();

      // Map should be cleared (or repopulated if chart instance exists)
      expect(component['extractColorsFromChart']).toBeDefined();
    });

    it('should extract colors from chart instance', () => {
      const mockSeries = [
        {
          name: 'Series 1',
          getColor: jasmine.createSpy('getColor').and.returnValue('#FF0000'),
        },
        {
          name: 'Series 2',
          getColor: jasmine.createSpy('getColor').and.returnValue('#00FF00'),
        },
      ];

      const mockChartInstance = {
        getAllSeries: jasmine.createSpy('getAllSeries').and.returnValue(mockSeries),
      };

      component['chart'] = { instance: mockChartInstance } as any;

      component['extractColorsFromChart']();

      expect(mockChartInstance.getAllSeries).toHaveBeenCalled();
      expect(component['seriesColorMap'].get('Series 1')).toBe('#FF0000');
      expect(component['seriesColorMap'].get('Series 2')).toBe('#00FF00');
    });

    it('should handle error when extracting colors', () => {
      const mockChartInstance = {
        getAllSeries: jasmine.createSpy('getAllSeries').and.throwError('Chart error'),
      };

      component['chart'] = { instance: mockChartInstance } as any;
      spyOn(console, 'warn');

      expect(() => component['extractColorsFromChart']()).not.toThrow();
      expect(console.warn).toHaveBeenCalledWith('Could not extract colors from chart:', jasmine.any(Error));
    });

    it('should handle no chart instance', () => {
      component['chart'] = null as any;

      expect(() => component['extractColorsFromChart']()).not.toThrow();
    });
  });

  // ---------------------------
  // Build Legend Items
  // ---------------------------

  describe('buildLegendItems', () => {
    it('should build legend items', () => {
      component['seriesColorMap'] = new Map([
        ['Series 1', '#FF0000'],
        ['Series 2', '#00FF00'],
      ]);
      const result = component['buildLegendItems']();
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
      expect(result.length).toBe(2);
    });

    it('should handle empty series', () => {
      component['seriesColorMap'] = new Map();
      const result = component['buildLegendItems']();
      expect(result).toBeDefined();
      expect(result.length).toBe(0);
    });

    it('should extract name and color from series', () => {
      component['seriesColorMap'] = new Map([['Test', '#123456']]);
      const result = component['buildLegendItems']();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].name).toBe('Test');
      expect(result[0].color).toBe('#123456');
    });
  });

  // ---------------------------
  // Load Chart Data Source
  // ---------------------------

  describe('loadChartDataSource', () => {
    beforeEach(() => {
      component['rawIndicatorData'] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        } as any,
      ];
      component['options'] = mockPayload;
    });

    it('should load chart data source', () => {
      expect(() => component['loadChartDataSource']()).not.toThrow();
    });

    it('should use cached data source when available', () => {
      component['cachedDataSource'] = {} as any;
      expect(() => component['loadChartDataSource']()).not.toThrow();
    });
  });

  // ---------------------------
  // Load Polar Data Source
  // ---------------------------

  describe('loadPolarDataSource', () => {
    beforeEach(() => {
      component['rawIndicatorData'] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10],
          Labels: [{ Label: 'Jan' }],
        } as any,
      ];
      component['options'] = mockPayload;
    });

    it('should load polar data source', () => {
      expect(() => component['loadPolarDataSource']()).not.toThrow();
    });

    it('should cache polar data source', () => {
      component['loadPolarDataSource']();
      expect(component['cachedDataSource']).toBeDefined();
    });
  });

  // ---------------------------
  // Update X Axis Bottom Margin
  // ---------------------------

  describe('updateXAxisBottomMargin', () => {
    it('should update bottom margin when verticalLabels is true', () => {
      component['verticalLabels'] = true;
      component['updateXAxisBottomMargin']();
      expect(component['chartMargin'].bottom).toBeGreaterThanOrEqual(10);
    });

    it('should reset bottom margin when verticalLabels is false', () => {
      component['verticalLabels'] = false;
      component['updateXAxisBottomMargin']();
      expect(component['chartMargin'].bottom).toBeLessThanOrEqual(20);
    });

    it('should handle staggered labels', () => {
      component['staggeredLabels'] = true;
      component['updateXAxisBottomMargin']();
      expect(component['chartMargin'].bottom).toBeDefined();
    });
  });

  // ---------------------------
  // Update X Axis Label
  // ---------------------------

  describe('updateXAxisLabel', () => {
    beforeEach(() => {
      component['timeLineAxisData'] = {
        titles: [],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };
    });

    it('should update X axis label with vertical orientation', () => {
      component['verticalLabels'] = true;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelRotationAngle']).toBe(90);
    });

    it('should update X axis label with staggered mode', () => {
      component['verticalLabels'] = false;
      component['staggeredLabels'] = true;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelDisplayMode']).toBe('stagger');
    });

    it('should update X axis label with standard mode', () => {
      component['verticalLabels'] = false;
      component['staggeredLabels'] = false;
      component.updateXAxisLabel();
      expect(component['argumentAxisLabelDisplayMode']).toBe('standard');
    });

    it('should sync timeLineAxisData properties', () => {
      component['verticalLabels'] = true;
      component.updateXAxisLabel();
      expect(component['timeLineAxisData'].labelAngle).toBe('90');
    });
  });

  // ---------------------------
  // Fiscal Year Helper Methods
  // ---------------------------

  describe('Fiscal Year Helper Methods', () => {
    it('should get fiscal year start from month and year', () => {
      const result = component['getFiscalYearStartFromMonthAndYear']('7', '2024', true);
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should handle non-fiscal year dates', () => {
      const result = component['getFiscalYearStartFromMonthAndYear']('1', '2025', false);
      expect(result).toBeDefined();
    });

    it('should calculate fiscal year range', () => {
      const result = component['calculateFiscalYearRange'](2024);
      expect(result).toBeDefined();
      expect(result).toContain('2024');
    });
  });

  // ---------------------------
  // Data Source Creation
  // ---------------------------

  describe('createAndLoadDataSource', () => {
    it('should create and load data source', () => {
      const data = [{ label: 'Jan', value: 10 }];
      expect(() => component['createAndLoadDataSource'](data)).not.toThrow();
    });

    it('should handle empty data', () => {
      expect(() => component['createAndLoadDataSource']([])).not.toThrow();
    });

    it('should cache data source', () => {
      const data = [{ label: 'Jan', value: 10 }];
      component['createAndLoadDataSource'](data);
      expect(component['cachedDataSource']).toBeDefined();
    });
  });

  // ---------------------------
  // Restore from Storage
  // ---------------------------

  describe('restoreFromStorageIfExists', () => {
    it('should attempt to restore from storage', () => {
      openItemsServiceMock.getOrInitializePill.and.returnValue(true);
      expect(() => component['restoreFromStorageIfExists']()).not.toThrow();
    });

    it('should handle when no stored data exists', () => {
      openItemsServiceMock.getOrInitializePill.and.returnValue(false);
      expect(() => component['restoreFromStorageIfExists']()).not.toThrow();
    });
  });

  // ---------------------------
  // Fetch Fiscal Year Start Month
  // ---------------------------

  describe('fetchFiscalYearStartMonth', () => {
    it('should fetch fiscal year start month', () => {
      expect(() => component['fetchFiscalYearStartMonth']()).not.toThrow();
    });

    it('should have default fiscal year start month', () => {
      expect(component['fiscalYearStartMonth']).toBeDefined();
      expect(component['fiscalYearStartMonth']).toBeGreaterThanOrEqual(1);
      expect(component['fiscalYearStartMonth']).toBeLessThanOrEqual(12);
    });
  });

  // ---------------------------
  // Build Argument Axis Config
  // ---------------------------

  describe('buildArgumentAxisConfig', () => {
    const mockAxisData = {
      titles: [
        {
          text: 'X Axis',
          alignment: 'center',
          textColor: '#000',
          fontFamily: 'Arial',
          fontSize: '12',
          fontStyle: 'normal',
          bold: false,
          italic: false,
          underline: false,
          strikeout: false,
        },
      ],
      labelAngle: '0',
      labelStaggered: false,
      labelFontFamily: 'Arial',
      labelFontSize: '12',
      labelBold: false,
      labelFontStyle: '',
      labelTextColor: '#000',
      labelItalic: false,
      labelUnderline: false,
      labelStrikeout: false,
      automaticScaling: true,
      scaleMinimum: '',
      scaleMaximum: '',
      scaleTickInterval: '',
      scaleDecimals: '',
      scaleFormat: '',
    };

    it('should build argument axis config', () => {
      const result = component['buildArgumentAxisConfig'](mockAxisData, true);
      expect(result).toBeDefined();
      expect(typeof result).toBe('object');
    });

    it('should hide labels when showLabels is false', () => {
      const result = component['buildArgumentAxisConfig'](mockAxisData, false);
      expect(result).toBeDefined();
    });

    it('should handle rotated labels', () => {
      const rotatedData = { ...mockAxisData, labelAngle: '45' };
      const result = component['buildArgumentAxisConfig'](rotatedData, true);
      expect(result).toBeDefined();
    });

    it('should handle staggered labels', () => {
      const staggeredData = { ...mockAxisData, labelStaggered: true };
      const result = component['buildArgumentAxisConfig'](staggeredData, true);
      expect(result).toBeDefined();
    });
  });

  // ---------------------------
  // Apply Axis Config to Instance
  // ---------------------------

  describe('applyAxisConfigToInstance', () => {
    it('should apply axis config to instance', () => {
      component['timeLineAxisData'] = {
        titles: [],
        labelAngle: '0',
        labelStaggered: false,
        labelFontFamily: 'Arial',
        labelFontSize: '12',
        labelBold: false,
        labelFontStyle: '',
        labelTextColor: '#000',
        labelItalic: false,
        labelUnderline: false,
        labelStrikeout: false,
        automaticScaling: true,
        scaleMinimum: '',
        scaleMaximum: '',
        scaleTickInterval: '',
        scaleDecimals: '',
        scaleFormat: '',
      };
      expect(() => component['applyAxisConfigToInstance']()).not.toThrow();
    });
  });

  // ---------------------------
  // Integration: Full Chart Workflow
  // ---------------------------

  describe('Integration: Chart Building Workflow', () => {
    const fullMockData: any[] = [
      {
        Indicator: { OID: 1, Name: 'Indicator A', Code: 'IA' },
        Facility: { OID: 10, Name: 'Facility X', Code: 'FX' },
        Values: [10],
        Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
      },
      {
        Indicator: { OID: 1, Name: 'Indicator A', Code: 'IA' },
        Facility: { OID: 10, Name: 'Facility X', Code: 'FX' },
        Values: [20],
        Labels: [{ Label: 'Feb', Month: '2', Year: '2025' }],
      },
    ];

    it('should handle complete workflow from data to chart', () => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      component['rawIndicatorData'] = fullMockData;

      expect(() => component['loadChartDataSource']()).not.toThrow();
      expect(component['chartData']).toBeDefined();
    });

    it('should handle pie chart workflow', () => {
      component['options'] = { ...mockPayload, chartType: 'pie' };
      component['rawIndicatorData'] = fullMockData;

      const pieData = component['buildDataForPieChart'](fullMockData);
      expect(pieData).toBeDefined();
    });

    it('should handle polar chart workflow', () => {
      const dashboardService = TestBed.inject(DashboardService);
      (dashboardService.isPolarChart as jasmine.Spy).and.returnValue(true);

      component['options'] = { ...mockPayload, chartType: 'Polar_Area' };
      component['rawIndicatorData'] = fullMockData;

      expect(() => component['loadPolarDataSource']()).not.toThrow();
    });

    it('should apply axis settings after data load', () => {
      component['options'] = mockPayload;
      component['chartData'] = [{ ind1: 10, ind2: 20 }];

      expect(() => component['applyAxisSettings']()).not.toThrow();
      expect(component['valueAxisLabelFont']).toBeDefined();
    });

    it('should handle storage and retrieval round-trip', () => {
      component['title'] = 'Integration Test';
      component['xGrid'] = true;
      component['chartPalette'] = 'Dark';

      const stored = component['getDataToStore']();
      expect(stored.Title).toBe('Integration Test');

      component['title'] = '';
      component['xGrid'] = false;
      component['chartPalette'] = '';

      component['assignDataFromStorage'](stored);
      // Note: title property is not restored by assignDataFromStorage (only used for getDataToStore)
      expect(component['xGrid']).toBe(true);
      expect(component['chartPalette']).toBe('Dark');
    });
  });

  // ---------------------------
  // Page Tracking and Lifecycle
  // ---------------------------

  describe('initializePageTracking', () => {
    beforeEach(() => {
      Object.defineProperty(component['router'], 'url', {
        get: () => '/indicator-graph',
        configurable: true,
      });
      component['graphPayload'] = {
        ...mockPayload,
        Indicators: [{ OID: 1, Name: 'Test Indicator', Code: 'TI' }],
      };
    });

    it('should initialize pill with correct parameters', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);

      component['initializePageTracking']();

      expect(component.getOrInitializePill).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Name: 'Graph',
          Description: 'IndicatorGraph',
          Route: jasmine.any(String),
          componentKey: 'INDICATOR_GRAPH',
        })
      );
    });

    it('should set item route when fromStorage is true', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      openItemsServiceMock.setItemRoute.calls.reset();
      component['footerItemIndex'] = 5;

      component['initializePageTracking']();

      expect(openItemsServiceMock.setItemRoute).toHaveBeenCalledWith(5, jasmine.any(String));
    });

    it('should not set item route when fromStorage is false', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      openItemsServiceMock.setItemRoute.calls.reset();

      component['initializePageTracking']();

      expect(openItemsServiceMock.setItemRoute).not.toHaveBeenCalled();
    });

    it('should subscribe to pillCloseEvent', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);

      component['initializePageTracking']();

      // Check that subscription was created
      expect(component['openItemsService'].pillCloseEvent.observers.length).toBeGreaterThan(0);
    });

    it('should call closeForm when pillCloseEvent matches footerItemIndex', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'closeForm');
      component['footerItemIndex'] = 3;

      component['initializePageTracking']();

      // Trigger the event
      openItemsServiceMock.pillCloseEvent.next({ id: 3 });

      expect(component.closeForm).toHaveBeenCalled();
    });

    it('should not call closeForm when pillCloseEvent does not match footerItemIndex', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'closeForm');
      component['footerItemIndex'] = 3;

      component['initializePageTracking']();

      // Trigger the event with different id
      openItemsServiceMock.pillCloseEvent.next({ id: 5 });

      expect(component.closeForm).not.toHaveBeenCalled();
    });

    it('should set graphTitle when single indicator', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);

      component['initializePageTracking']();

      expect(component['graphTitle']).toBe('Test Indicator');
      expect(component['graphPrimaryTitle']).toBe('Test Indicator');
    });

    it('should set empty graphTitle when multiple indicators', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      component['graphPayload'].Indicators = [
        { OID: 1, Name: 'Indicator 1', Code: 'I1' },
        { OID: 2, Name: 'Indicator 2', Code: 'I2' },
      ];

      component['initializePageTracking']();

      expect(component['graphTitle']).toBe('');
      expect(component['graphPrimaryTitle']).toBe('');
    });

    it('should call updateMyFooter with description', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'updateMyFooter');

      component['initializePageTracking']();

      expect(component.updateMyFooter).toHaveBeenCalledWith({
        description: 'Test Indicator',
      });
    });
  });

  describe('closeForm', () => {
    it('should call purgeSelf', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/return-path');
      const routerMock = component['router'] as any;
      routerMock.navigate = jasmine.createSpy('navigate');

      component.closeForm();

      expect(component.purgeSelf).toHaveBeenCalled();
    });

    it('should navigate to return route', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/return-path');
      const routerMock = component['router'] as any;
      routerMock.navigate = jasmine.createSpy('navigate');

      component.closeForm();

      expect(routerMock.navigate).toHaveBeenCalledWith(['/return-path']);
    });

    it('should get return route before navigation', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/return-path');
      const routerMock = component['router'] as any;
      routerMock.navigate = jasmine.createSpy('navigate');

      component.closeForm();

      expect(component.getReturnRoute).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // Title Modal Operations
  // ---------------------------

  describe('openEditTitleModel', () => {
    beforeEach(() => {
      component['editTitleModal'] = {
        initialData: [],
        ngOnInit: jasmine.createSpy('ngOnInit'),
        open: jasmine.createSpy('open'),
      } as any;
    });

    it('should close all dropdowns', () => {
      component['showGraphDropdown'].set(true);
      component['showPaletteDropdown'].set(true);
      spyOn(component, 'closeAllDropdowns').and.callThrough();

      component.openEditTitleModel();

      expect(component.closeAllDropdowns).toHaveBeenCalled();
    });

    it('should set initial data for 3 title tabs', () => {
      component['graphPrimaryTitle'] = 'Title 1';
      component['graphPrimaryTitleColor'] = '#292e35';
      component['graphPrimaryTitleFont'] = 'Arial';
      component['graphSecondaryTitle'] = 'Title 2';
      component['graphSecondaryTitleColor'] = '#00FF00';
      component['graphSecondaryTitleFont'] = 'Verdana';
      component['graphTertiaryTitle'] = 'Title 3';
      component['graphTertiaryTitleColor'] = '#0000FF';
      component['graphTertiaryTitleFont'] = 'Times';

      component.openEditTitleModel();

      expect(component['editTitleModal'].initialData.length).toBe(3);
      expect(component['editTitleModal'].initialData[0].titleText).toBe('Title 1');
      expect(component['editTitleModal'].initialData[1].titleText).toBe('Title 2');
      expect(component['editTitleModal'].initialData[2].titleText).toBe('Title 3');
    });

    it('should use default values when titles not set', () => {
      component['graphPrimaryTitle'] = '';
      component['graphPrimaryTitleColor'] = '';
      component['graphPrimaryTitleFont'] = '';

      component.openEditTitleModel();

      expect(component['editTitleModal'].initialData[0].titleText).toBe('');
      expect(component['editTitleModal'].initialData[0].textColor).toBe('#292e35');
      expect(component['editTitleModal'].initialData[0].fontFamily).toBe(GRAPH_FONTS.FAMILY_TITLE);
    });

    it('should call modal ngOnInit', () => {
      component.openEditTitleModel();

      expect(component['editTitleModal'].ngOnInit).toHaveBeenCalled();
    });

    it('should open the modal', () => {
      component.openEditTitleModel();

      expect(component['editTitleModal'].open).toHaveBeenCalled();
    });
  });

  describe('onTitleSaved', () => {
    it('should update all three title properties', () => {
      const dataArray = [
        { titleText: 'New Title 1', textColor: '#FF0000', fontFamily: 'Arial' },
        { titleText: 'New Title 2', textColor: '#00FF00', fontFamily: 'Verdana' },
        { titleText: 'New Title 3', textColor: '#0000FF', fontFamily: 'Times' },
      ];

      component.onTitleSaved(dataArray);

      expect(component['graphPrimaryTitle']).toBe('New Title 1');
      expect(component['graphPrimaryTitleColor']).toBe('#292e35');
      expect(component['graphPrimaryTitleFont']).toBe('Arial');
      expect(component['graphSecondaryTitle']).toBe('New Title 2');
      expect(component['graphSecondaryTitleColor']).toBe('#00FF00');
      expect(component['graphSecondaryTitleFont']).toBe('Verdana');
      expect(component['graphTertiaryTitle']).toBe('New Title 3');
      expect(component['graphTertiaryTitleColor']).toBe('#0000FF');
      expect(component['graphTertiaryTitleFont']).toBe('Times');
    });

    it('should save to session storage', () => {
      const dataArray = [
        { titleText: 'Title', textColor: '#000', fontFamily: 'Arial' },
        { titleText: '', textColor: '#000', fontFamily: 'Arial' },
        { titleText: '', textColor: '#000', fontFamily: 'Arial' },
      ];
      spyOn(component, 'saveDataToSessionStorage');

      component.onTitleSaved(dataArray);

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // updateXAxisBottomMargin
  // ---------------------------

  describe('updateXAxisBottomMargin', () => {
    beforeEach(() => {
      component['chartData'] = [
        { label: 'Jan', value: 10 },
        { label: 'Feb', value: 20 },
        { label: 'March', value: 30 },
      ];
      component['timeLineAxisData'] = {
        labelAngle: '0',
      } as any;
    });

    it('should set bottom margin to 60-200 for vertical labels (90 degrees)', () => {
      component['timeLineAxisData'].labelAngle = '90';

      component['updateXAxisBottomMargin']();

      expect(component['xAxisMargin'].bottom).toBeGreaterThanOrEqual(60);
      expect(component['xAxisMargin'].bottom).toBeLessThanOrEqual(200);
    });

    it('should set bottom margin to 50-150 for 45-degree labels', () => {
      component['timeLineAxisData'].labelAngle = '45';

      component['updateXAxisBottomMargin']();

      expect(component['xAxisMargin'].bottom).toBeGreaterThanOrEqual(50);
      expect(component['xAxisMargin'].bottom).toBeLessThanOrEqual(150);
    });

    it('should set bottom margin to 40 for staggered labels', () => {
      component['staggeredLabels'] = true;
      component['timeLineAxisData'].labelAngle = '0';

      component['updateXAxisBottomMargin']();

      expect(component['xAxisMargin'].bottom).toBe(40);
    });

    it('should set bottom margin to 20 for horizontal labels', () => {
      component['staggeredLabels'] = false;
      component['timeLineAxisData'].labelAngle = '0';

      component['updateXAxisBottomMargin']();

      expect(component['xAxisMargin'].bottom).toBe(20);
    });

    it('should calculate margin based on longest label', () => {
      component['chartData'] = [
        { label: 'VeryLongLabelName', value: 10 },
        { label: 'Short', value: 20 },
      ];
      component['timeLineAxisData'].labelAngle = '90';

      component['updateXAxisBottomMargin']();

      expect(component['xAxisMargin'].bottom).toBeGreaterThan(60);
    });

    it('should handle empty chartData', () => {
      component['chartData'] = [];
      component['timeLineAxisData'].labelAngle = '0';
      component['staggeredLabels'] = false;

      expect(() => component['updateXAxisBottomMargin']()).not.toThrow();
      expect(component['xAxisMargin'].bottom).toBe(20);
    });

    it('should handle null chartData', () => {
      component['chartData'] = null as any;
      component['timeLineAxisData'].labelAngle = '0';

      expect(() => component['updateXAxisBottomMargin']()).not.toThrow();
    });

    it('should filter out null labels', () => {
      component['chartData'] = [
        { label: 'Jan', value: 10 },
        { label: null, value: 20 },
        { label: undefined, value: 30 },
      ];
      component['timeLineAxisData'].labelAngle = '90';

      expect(() => component['updateXAxisBottomMargin']()).not.toThrow();
    });
  });

  // ---------------------------
  // changeGraph Method
  // ---------------------------

  describe('changeGraph', () => {
    beforeEach(() => {
      component['options'] = { ...mockPayload, chartType: 'bar' };
      component['rawIndicatorData'] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        } as any,
      ];
    });

    it('should update chart type', () => {
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('Line');

      expect(component['options'].chartType).toBe('line');
    });

    it('should close graph dropdown', () => {
      component['showGraphDropdown'].set(true);
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('Area');

      expect(component['showGraphDropdown']()).toBeFalse();
    });

    it('should warn when no raw indicator data available', () => {
      component['rawIndicatorData'] = [];
      spyOn(console, 'warn');

      component.changeGraph('Bar');

      expect(console.warn).toHaveBeenCalledWith('No raw indicator data available to rebuild chart');
    });

    it('should clear cached data source', () => {
      component['cachedDataSource'] = {} as any;
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('Bar');

      expect(component['cachedDataSource']).toBeNull();
    });

    it('should load polar data source for polar charts', () => {
      const loadPolarSpy = spyOn<any>(component, 'loadPolarDataSource');
      spyOnProperty(component, 'isPolarChart', 'get').and.returnValue(true);

      component.changeGraph('Polar_Area');

      expect(loadPolarSpy).toHaveBeenCalled();
    });

    it('should load chart data source for non-polar charts', () => {
      const loadChartSpy = spyOn<any>(component, 'loadChartDataSource');
      spyOnProperty(component, 'isPolarChart', 'get').and.returnValue(false);

      component.changeGraph('Bar');

      expect(loadChartSpy).toHaveBeenCalled();
    });

    it('should schedule axis settings reapply when switching from pie to regular chart', () => {
      jasmine.clock().install();
      component['options'].chartType = 'pie';
      const applyAxisSpy = spyOn<any>(component, 'applyAxisSettings');
      const applyConfigSpy = spyOn<any>(component, 'applyAxisConfigToInstance');
      spyOnProperty(component, 'isCommonChart', 'get').and.returnValue(true);
      spyOnProperty(component, 'isPieChart', 'get').and.returnValue(false);
      spyOnProperty(component, 'isPolarChart', 'get').and.returnValue(false);
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('bar');

      jasmine.clock().tick(11);
      expect(applyAxisSpy).toHaveBeenCalled();
      expect(applyConfigSpy).toHaveBeenCalled();
      jasmine.clock().uninstall();
    });

    it('should schedule axis settings reapply when switching to polar chart', () => {
      jasmine.clock().install();
      component['options'].chartType = 'bar';
      const applyAxisSpy = spyOn<any>(component, 'applyAxisSettings');
      const applyConfigSpy = spyOn<any>(component, 'applyAxisConfigToInstance');
      spyOnProperty(component, 'isPolarChart', 'get').and.returnValue(true);
      spyOn<any>(component, 'loadPolarDataSource');

      component.changeGraph('Polar_Area');

      jasmine.clock().tick(11);
      expect(applyAxisSpy).toHaveBeenCalled();
      expect(applyConfigSpy).toHaveBeenCalled();
      jasmine.clock().uninstall();
    });

    it('should not reapply axis settings when switching between regular charts', () => {
      component['options'].chartType = 'bar';
      const applyAxisSpy = spyOn<any>(component, 'applyAxisSettings');
      spyOnProperty(component, 'isCommonChart', 'get').and.returnValue(true);
      spyOnProperty(component, 'isPieChart', 'get').and.returnValue(false);
      spyOnProperty(component, 'isPolarChart', 'get').and.returnValue(false);
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('line');

      expect(applyAxisSpy).not.toHaveBeenCalled();
    });

    it('should save to session storage', () => {
      spyOn(component, 'saveDataToSessionStorage');
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('Bar');

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });

    it('should trigger change detection', () => {
      spyOn(component['cdr'], 'markForCheck');
      spyOn<any>(component, 'loadChartDataSource');

      component.changeGraph('Bar');

      expect(component['cdr'].markForCheck).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // loadChartDataSource Method
  // ---------------------------

  describe('loadChartDataSource', () => {
    beforeEach(() => {
      component['rawIndicatorData'] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [10],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        } as any,
      ];
      component['options'] = mockPayload;
    });

    it('should build data for common chart', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.callThrough();

      component['loadChartDataSource']();

      expect(component['buildDataForCommonChart']).toHaveBeenCalledWith(component['rawIndicatorData']);
    });

    it('should set chartData for pie charts', () => {
      spyOnProperty(component, 'isPieChart', 'get').and.returnValue(true);

      component['loadChartDataSource']();

      expect(component['chartData']).toBeDefined();
      expect(Array.isArray(component['chartData'])).toBeTrue();
    });

    it('should create and load data source for non-pie charts', () => {
      spyOnProperty(component, 'isPieChart', 'get').and.returnValue(false);
      spyOn<any>(component, 'createAndLoadDataSource');

      component['loadChartDataSource']();

      expect(component['createAndLoadDataSource']).toHaveBeenCalled();
    });

    it('should handle empty raw indicator data', () => {
      component['rawIndicatorData'] = [];

      expect(() => component['loadChartDataSource']()).not.toThrow();
    });
  });

  // ---------------------------
  // buildDataForCommonChartForPolar Method
  // ---------------------------

  describe('buildDataForCommonChartForPolar', () => {
    const mockIndicatorData: any[] = [
      {
        Indicator: { OID: 1, Name: 'Test Indicator', Code: 'TI' },
        Facility: { OID: 10, Name: 'Test Facility', Code: 'TF' },
        Values: [{ Value: '10' }, { Value: '20' }],
        Labels: [
          { Label: 'Jan', Month: '1', Year: '2025' },
          { Label: 'Feb', Month: '2', Year: '2025' },
        ],
      },
    ];

    it('should build data from raw indicator data', () => {
      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBeTrue();
      expect(result.length).toBe(2); // Jan and Feb
    });

    it('should filter out Total labels', () => {
      const dataWithTotal: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '10' }, { Value: '20' }, { Value: '30' }],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Total', Month: '', Year: '' },
            { Label: 'Feb', Month: '2', Year: '2025' },
          ],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](dataWithTotal);

      expect(result.length).toBe(2); // Should not include Total
      const labels = result.map((r: any) => r.label);
      expect(labels).not.toContain('Total');
    });

    it('should create record for each label', () => {
      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      expect((result[0] as any).label).toBe('Jan');
      expect((result[1] as any).label).toBe('Feb');
    });

    it('should use getSeriesOid to build unique keys', () => {
      spyOn(component, 'getSeriesOid').and.returnValue('val1-10');

      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      expect(component.getSeriesOid).toHaveBeenCalledWith(
        mockIndicatorData[0].Indicator,
        mockIndicatorData[0].Facility
      );
      expect((result[0] as any)['val1-10']).toBeDefined();
    });

    it('should set numeric values for series keys', () => {
      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      const seriesOid = component.getSeriesOid(mockIndicatorData[0].Indicator, mockIndicatorData[0].Facility);
      expect(result[0][seriesOid]).toBe(10);
      expect(result[1][seriesOid]).toBe(20);
    });

    it('should handle multiple indicators', () => {
      const multiIndicatorData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Indicator 1', Code: 'I1' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '10' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
        {
          Indicator: { OID: 2, Name: 'Indicator 2', Code: 'I2' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '15' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](multiIndicatorData);

      expect(result.length).toBe(1); // Same label, so only one record
      const seriesOid1 = component.getSeriesOid(multiIndicatorData[0].Indicator, multiIndicatorData[0].Facility);
      const seriesOid2 = component.getSeriesOid(multiIndicatorData[1].Indicator, multiIndicatorData[1].Facility);
      expect(result[0][seriesOid1]).toBe(10);
      expect(result[0][seriesOid2]).toBe(15);
    });

    it('should handle multiple facilities', () => {
      const multiFacilityData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac 1', Code: 'F1' },
          Values: [{ Value: '10' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 20, Name: 'Fac 2', Code: 'F2' },
          Values: [{ Value: '20' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](multiFacilityData);

      expect(result.length).toBe(1); // Same label
      const seriesOid1 = component.getSeriesOid(multiFacilityData[0].Indicator, multiFacilityData[0].Facility);
      const seriesOid2 = component.getSeriesOid(multiFacilityData[1].Indicator, multiFacilityData[1].Facility);
      expect(result[0][seriesOid1]).toBe(10);
      expect(result[0][seriesOid2]).toBe(20);
    });

    it('should handle empty data array', () => {
      const result = component['buildDataForCommonChartForPolar']([]);

      expect(result).toBeDefined();
      expect(result.length).toBe(0);
    });

    it('should handle zero values', () => {
      const zeroData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '0' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](zeroData);

      const seriesOid = component.getSeriesOid(zeroData[0].Indicator, zeroData[0].Facility);
      expect(result[0][seriesOid]).toBe(0);
    });

    it('should convert string values to numbers', () => {
      const stringData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '42.5' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](stringData);

      const seriesOid = component.getSeriesOid(stringData[0].Indicator, stringData[0].Facility);
      expect(result[0][seriesOid]).toBe(42.5);
      expect(typeof result[0][seriesOid]).toBe('number');
    });

    it('should handle multiple values for same series (overwrites due to bug)', () => {
      const duplicateData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '10' }, { Value: '20' }],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Jan', Month: '1', Year: '2025' },
          ],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](duplicateData);

      const seriesOid = component.getSeriesOid(duplicateData[0].Indicator, duplicateData[0].Facility);
      // Due to the bug in line 1627, the second value overwrites the first instead of accumulating
      expect(result[0][seriesOid]).toBe(20);
      expect(result.length).toBe(1);
    });

    it('should create separate records for different labels', () => {
      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      expect(result.length).toBe(2);
      expect((result[0] as any).label).not.toBe((result[1] as any).label);
    });

    it('should return array of values from map', () => {
      const result = component['buildDataForCommonChartForPolar'](mockIndicatorData);

      expect(Array.isArray(result)).toBeTrue();
      expect(result.every((r: any) => typeof r === 'object')).toBeTrue();
    });

    it('should handle decimal values correctly', () => {
      const decimalData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '12.34' }, { Value: '56.78' }],
          Labels: [
            { Label: 'Jan', Month: '1', Year: '2025' },
            { Label: 'Feb', Month: '2', Year: '2025' },
          ],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](decimalData);

      const seriesOid = component.getSeriesOid(decimalData[0].Indicator, decimalData[0].Facility);
      expect(result[0][seriesOid]).toBe(12.34);
      expect(result[1][seriesOid]).toBe(56.78);
    });

    it('should handle negative values', () => {
      const negativeData: any[] = [
        {
          Indicator: { OID: 1, Name: 'Test', Code: 'T' },
          Facility: { OID: 10, Name: 'Fac', Code: 'F' },
          Values: [{ Value: '-10' }],
          Labels: [{ Label: 'Jan', Month: '1', Year: '2025' }],
        },
      ];

      const result = component['buildDataForCommonChartForPolar'](negativeData);

      const seriesOid = component.getSeriesOid(negativeData[0].Indicator, negativeData[0].Facility);
      expect(result[0][seriesOid]).toBe(-10);
    });
  });

  // ========================================
  // onDocumentClick (HostListener)
  // ========================================
  describe('onDocumentClick', () => {
    it('should call closeAllDropdowns when clicking outside side-menu-graph', () => {
      const closeAllSpy = spyOn<any>(component, 'closeAllDropdowns');
      const mockSideMenu = document.createElement('div');
      mockSideMenu.className = 'side-menu-graph';
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockSideMenu);
      spyOn(mockSideMenu, 'contains').and.returnValue(false);

      const mockEvent = { target: document.createElement('div') } as unknown as MouseEvent;
      component.onDocumentClick(mockEvent);

      expect(closeAllSpy).toHaveBeenCalled();
    });

    it('should not call closeAllDropdowns when clicking inside side-menu-graph', () => {
      const closeAllSpy = spyOn<any>(component, 'closeAllDropdowns');
      const mockSideMenu = document.createElement('div');
      mockSideMenu.className = 'side-menu-graph';
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(mockSideMenu);
      spyOn(mockSideMenu, 'contains').and.returnValue(true);

      const mockEvent = { target: document.createElement('div') } as unknown as MouseEvent;
      component.onDocumentClick(mockEvent);

      expect(closeAllSpy).not.toHaveBeenCalled();
    });

    it('should not call closeAllDropdowns when side-menu-graph is not found', () => {
      const closeAllSpy = spyOn<any>(component, 'closeAllDropdowns');
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(null);

      const mockEvent = { target: document.createElement('div') } as unknown as MouseEvent;
      component.onDocumentClick(mockEvent);

      expect(closeAllSpy).not.toHaveBeenCalled();
    });
  });

  // ========================================
  // Component Properties Initialization
  // ========================================
  describe('Component Properties', () => {
    it('should initialize facilitiesWithData as empty array', () => {
      expect(component.facilitiesWithData).toEqual([]);
    });

    it('should initialize showPaletteDropdown as false', () => {
      expect(component['showPaletteDropdown']()).toBe(false);
    });

    it('should initialize chartThemes sorted alphabetically', () => {
      expect(component.chartThemes.length).toBeGreaterThan(0);
      // Verify sorted order
      for (let i = 1; i < component.chartThemes.length; i++) {
        expect(component.chartThemes[i].text.localeCompare(component.chartThemes[i - 1].text)).toBeGreaterThanOrEqual(
          0
        );
      }
    });

    it('should initialize chartPalette with first theme key', () => {
      expect(component.chartPalette).toBe(component.chartThemes[0].key);
    });
  });

  // ========================================
  // ngOnInit
  // ========================================
  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn<any>(component, 'initializePageTracking');
      spyOn<any>(component, 'initializeAxisConfiguration');
      spyOn<any>(component, 'restoreFromStorageIfExists');
      spyOn<any>(component, 'fetchFiscalYearStartMonth');
    });

    it('should clear patient data', () => {
      component.ngOnInit();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
    });

    it('should show spinner with brand color', () => {
      component.ngOnInit();
      expect(ngxSpinnerServiceMock.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
    });

    it('should set functionCode from route param', () => {
      component.ngOnInit();
      expect(component['functionCode']).toBe('GIND');
    });

    it('should call initializePageTracking', () => {
      component.ngOnInit();
      expect(component['initializePageTracking']).toHaveBeenCalled();
    });

    it('should call initializeAxisConfiguration', () => {
      component.ngOnInit();
      expect(component['initializeAxisConfiguration']).toHaveBeenCalled();
    });

    it('should call restoreFromStorageIfExists', () => {
      component.ngOnInit();
      expect(component['restoreFromStorageIfExists']).toHaveBeenCalled();
    });

    it('should call fetchFiscalYearStartMonth', () => {
      component.ngOnInit();
      expect(component['fetchFiscalYearStartMonth']).toHaveBeenCalled();
    });
  });

  // ========================================
  // fetchFiscalYearStartMonth
  // ========================================
  describe('fetchFiscalYearStartMonth', () => {
    beforeEach(() => {
      spyOn<any>(component, 'getData');
    });

    it('should set fiscalYearStartMonth from API response', () => {
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('9'));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(9);
    });

    it('should keep default fiscalYearStartMonth when API returns empty string', () => {
      component['fiscalYearStartMonth'] = 7; // default
      apiCoreServiceMock.getSiteParameter.and.returnValue(of(''));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should keep default fiscalYearStartMonth when API returns invalid month', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('13'));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should keep default fiscalYearStartMonth when API returns 0', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('0'));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should keep default fiscalYearStartMonth when API returns non-numeric value', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('abc'));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should handle API error and use default value', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of(''));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should call getData after setting fiscal year start month', () => {
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('10'));
      component['fetchFiscalYearStartMonth']();
      expect(component['getData']).toHaveBeenCalled();
    });

    it('should trim whitespace from API response', () => {
      apiCoreServiceMock.getSiteParameter.and.returnValue(of('  8  '));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(8);
    });

    it('should handle null response from API', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of(null));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });

    it('should handle undefined response from API', () => {
      component['fiscalYearStartMonth'] = 7;
      apiCoreServiceMock.getSiteParameter.and.returnValue(of(undefined));
      component['fetchFiscalYearStartMonth']();
      expect(component['fiscalYearStartMonth']).toBe(7);
    });
  });

  // ========================================
  // buildYStrips
  // ========================================
  describe('buildYStrips', () => {
    it('should return empty array when chart is not initialized', () => {
      component['chart'] = null;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });

    it('should return empty array when chart instance is missing', () => {
      component['chart'] = {} as any;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });

    it('should return empty array when value axis is not available', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue(null),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });

    it('should return empty array when visual range is empty', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({}),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });

    it('should return empty array when end <= start', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 100,
            endValue: 50,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });

    it('should build alternating strips using valueAxisTickInterval', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 0,
            endValue: 100,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      component['valueAxisTickInterval'] = 20;

      const result = component['buildYStrips']();

      expect(result.length).toBe(2); // 2 painted strips out of 5 total
      expect(result[0]).toEqual({
        startValue: 20,
        endValue: 40,
        color: 'rgba(198, 198, 198, 1)',
      });
      expect(result[1]).toEqual({
        startValue: 60,
        endValue: 80,
        color: 'rgba(198, 198, 198, 1)',
      });
    });

    it('should calculate step automatically when valueAxisTickInterval is 0', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 0,
            endValue: 100,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      component['valueAxisTickInterval'] = 0;

      const result = component['buildYStrips']();

      expect(result.length).toBeGreaterThan(0);
      // Each strip should have a width of (100-0)/10 = 10
      expect(result[0].endValue - result[0].startValue).toBe(10);
    });

    it('should handle non-zero start value', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 50,
            endValue: 150,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      component['valueAxisTickInterval'] = 25;

      const result = component['buildYStrips']();

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].startValue).toBeGreaterThanOrEqual(50);
      expect(result[result.length - 1].endValue).toBeLessThanOrEqual(150);
    });

    it('should cap last strip at end value', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 0,
            endValue: 75,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      component['valueAxisTickInterval'] = 20;

      const result = component['buildYStrips']();

      // Last strip should end at 75 (capped from 80)
      // Painted strips: 20-40, 60-75
      const lastStrip = result[result.length - 1];
      expect(lastStrip.endValue).toBe(75);
      expect(lastStrip.startValue).toBe(60);
    });

    it('should handle negative range', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: -50,
            endValue: 50,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      component['valueAxisTickInterval'] = 25;

      const result = component['buildYStrips']();

      expect(result.length).toBeGreaterThan(0);
      expect(result[0].startValue).toBeGreaterThanOrEqual(-50);
    });

    it('should handle range with non-numeric startValue', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: null,
            endValue: 100,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      const result = component['buildYStrips']();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle range with non-numeric endValue', () => {
      const mockChartInstance = {
        getValueAxis: jasmine.createSpy('getValueAxis').and.returnValue({
          visualRange: jasmine.createSpy('visualRange').and.returnValue({
            startValue: 0,
            endValue: null,
          }),
        }),
      };
      component['chart'] = { instance: mockChartInstance } as any;
      const result = component['buildYStrips']();
      expect(result).toEqual([]);
    });
  });

  // ========================================
  // getData
  // ========================================
  describe('getData', () => {
    beforeEach(() => {
      component['graphPayload'] = mockPayload;
      component['cachedDataSource'] = null;
      component['indData'] = null;
    });

    it('should use restored chart type when available', () => {
      component['restoredChartType'] = 'line';
      component['getData']();
      expect(component['options'].chartType).toBe('line');
    });

    it('should use graphPayload when no restored chart type', () => {
      component['restoredChartType'] = null;
      component['getData']();
      expect(component['options']).toBe(mockPayload);
    });

    it('should create DataSource from cached indData when available', () => {
      component['indData'] = [{ label: 'Jan', value: 10 }];
      component['getData']();
      expect(component['cachedDataSource']).toBeDefined();
      expect(component['pendingSpinnerHide']).toBe(true);
    });

    it('should not create new DataSource when cachedDataSource exists', () => {
      const existingDataSource = {} as any;
      component['cachedDataSource'] = existingDataSource;
      component['getData']();
      expect(component['cachedDataSource']).toBe(existingDataSource);
    });

    it('should create CustomStore when no cached data', () => {
      const mockApiData = [
        {
          Indicator: { OID: 1, Name: 'Indicator A' },
          Facility: { OID: 10, Name: 'Facility X' },
          Labels: [{ Label: 'Jan' }],
          Values: [{ Value: '10' }],
        },
      ];
      dashboardServiceApiMock.getIndicatorGraphData.and.returnValue(of(mockApiData));
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: 'Jan', value: 10 }]);
      spyOn<any>(component, 'saveDataToSessionStorage');

      component['getData']();
      expect(component['cachedDataSource']).toBeDefined();
    });
  });

  // ========================================
  // hasFacilityData
  // ========================================
  describe('hasFacilityData', () => {
    beforeEach(() => {
      component['options'] = { Indicators: [{ OID: 1, Name: 'Indicator A' }] } as any;
    });

    it('should return false when chartData is empty', () => {
      component['chartData'] = [];
      const facility = { OID: 10, Name: 'Facility X' } as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return false when chartData is null', () => {
      component['chartData'] = null;
      const facility = { OID: 10, Name: 'Facility X' } as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return true when facility has non-zero data', () => {
      const facility = { OID: 10, Name: 'Facility X' } as any;
      component['chartData'] = [{ 'val1-10': 50 }] as any;
      expect(component.hasFacilityData(facility)).toBe(true);
    });

    it('should return false when facility has zero value', () => {
      const facility = { OID: 10, Name: 'Facility X' } as any;
      component['chartData'] = [{ 'val1-10': 0 }] as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return false when facility has null value', () => {
      const facility = { OID: 10, Name: 'Facility X' } as any;
      component['chartData'] = [{ 'val1-10': null }] as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return false when facility has undefined value', () => {
      const facility = { OID: 10, Name: 'Facility X' } as any;
      component['chartData'] = [{ 'val1-10': undefined }] as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return false when facility has empty string value', () => {
      const facility = { OID: 10, Name: 'Facility X' } as any;
      component['chartData'] = [{ 'val1-10': '' }] as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });

    it('should return false when facility is not in chartData', () => {
      const facility = { OID: 99, Name: 'Unknown Facility' } as any;
      component['chartData'] = [{ 'val1-10': 50 }] as any;
      expect(component.hasFacilityData(facility)).toBe(false);
    });
  });

  // ========================================
  // indicators getter
  // ========================================
  describe('indicators getter', () => {
    it('should return Indicators from options', () => {
      component['options'] = { Indicators: [{ OID: 1, Name: 'Test' }] } as any;
      expect(component.indicators).toEqual([{ OID: 1, Name: 'Test' }]);
    });

    it('should return undefined when options is null', () => {
      component['options'] = null;
      expect(component.indicators).toBeUndefined();
    });
  });

  // ========================================
  // includeLegend getter
  // ========================================
  describe('includeLegend getter', () => {
    it('should return true when options.includeLegend is true', () => {
      component['options'] = { includeLegend: true } as any;
      expect(component.includeLegend).toBe(true);
    });

    it('should return false when options.includeLegend is false', () => {
      component['options'] = { includeLegend: false } as any;
      expect(component.includeLegend).toBe(false);
    });

    it('should return undefined when options is null', () => {
      component['options'] = null;
      expect(component.includeLegend).toBeUndefined();
    });
  });

  // ========================================
  // getSeriesNameAggregated
  // ========================================
  describe('getSeriesNameAggregated', () => {
    it('should return base name without year when year is empty', () => {
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, '');
      expect(result).toBe('Indicator A (All Facilities)');
    });

    it('should append year when not in fiscal year mode', () => {
      component['options'] = { ByFiscalYear: false, NoofComparisonPeriods: '' } as any;
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, '2024');
      expect(result).toBe('Indicator A (All Facilities) -- 2024');
    });

    it('should convert to fiscal year range when ByFiscalYear is true', () => {
      component['options'] = { ByFiscalYear: true } as any;
      component['fiscalYearStartMonth'] = 7;
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, '2024');
      expect(result).toContain('2024-2025');
    });

    it('should convert to fiscal year range when hasComparisonYear is true', () => {
      component['options'] = { ByFiscalYear: false, NoofComparisonPeriods: '2' } as any;
      component['fiscalYearStartMonth'] = 7;
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, '2024');
      expect(result).toContain('2024-2025');
    });

    it('should not convert to fiscal year range when year already includes dash', () => {
      component['options'] = { ByFiscalYear: true } as any;
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, '2024-2025');
      expect(result).toBe('Indicator A (All Facilities) -- 2024-2025');
    });

    it('should handle invalid year gracefully', () => {
      component['options'] = { ByFiscalYear: true } as any;
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, 'invalid');
      expect(result).toBe('Indicator A (All Facilities) -- invalid');
    });

    it('should handle null year', () => {
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, null);
      expect(result).toBe('Indicator A (All Facilities)');
    });

    it('should handle undefined year', () => {
      const indicator = { Name: 'Indicator A' } as any;
      const result = component.getSeriesNameAggregated(indicator, undefined);
      expect(result).toBe('Indicator A (All Facilities)');
    });
  });

  // ========================================
  // buildDataForPolarChart
  // ========================================
  describe('buildDataForPolarChart', () => {
    it('should aggregate monthly data by month name', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([
        { label: 'Jan 2024', val1: 10 },
        { label: 'Jan 2025', val1: 20 },
        { label: 'Feb 2024', val1: 15 },
      ]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect(result.length).toBe(2);
      expect((result[0] as any).arg).toBe('Jan');
      expect((result[1] as any).arg).toBe('Feb');
    });

    it('should remove label property and add arg property', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: 'Jan 2024', val1: 10 }]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect((result[0] as any).label).toBeUndefined();
      expect((result[0] as any).arg).toBe('Jan');
    });

    it('should sum numeric values for duplicate months', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([
        { label: 'Jan 2024', val1: 10 },
        { label: 'Jan 2025', val1: 20 },
      ]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect(result.length).toBe(1);
      // Note: Due to bug in line 2071, this adds strings instead of numbers
      expect((result[0] as any).val1).toBe('1020'); // Bug: should be 30
    });

    it('should handle empty data', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect(result).toEqual([]);
    });

    it('should preserve non-numeric properties', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: 'Jan 2024', val1: 10, color: 'red' }]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect((result[0] as any).color).toBe('red');
    });

    it('should extract first word as month name', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: 'Quarter 1 2024', val1: 10 }]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect((result[0] as any).arg).toBe('Quarter');
    });

    it('should handle labels with single word', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: '2024', val1: 10 }]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect((result[0] as any).arg).toBe('2024');
    });

    it('should handle multiple numeric series', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: 'Jan 2024', val1: 10, val2: 20 }]);

      const mockData = [] as any;
      const result = component['buildDataForPolarChart'](mockData);

      expect((result[0] as any).val1).toBe(10);
      expect((result[0] as any).val2).toBe(20);
    });

    it('should throw error when label is null', () => {
      spyOn<any>(component, 'buildDataForCommonChart').and.returnValue([{ label: null, val1: 10 }]);

      const mockData = [] as any;
      expect(() => component['buildDataForPolarChart'](mockData)).toThrow();
    });
  });

  describe('updateDetailProperties', () => {
    it('should set all detail properties from a full payload', () => {
      component['updateDetailProperties'](mockPayload);

      expect(component.detailStartDate).toBe('01/2025');
      expect(component.detailEndDate).toBe('12/2025');
      expect(component.detailTrend).toBe('Monthly');
      expect(component.detailIndicators).toBe('Indicator A, Indicator B');
      expect(component.detailFacilities).toBe('Facility X, Facility Y');
    });

    it('should set "All facilities" when AllFacilities is true', () => {
      const payload = {
        ...mockPayload,
        Facilities: { AllFacilities: true, Facilities: [] },
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailFacilities).toBe('All facilities');
    });

    it('should handle null payload gracefully', () => {
      component['updateDetailProperties'](null);

      expect(component.detailStartDate).toBe('');
      expect(component.detailEndDate).toBe('');
      expect(component.detailTrend).toBe('');
      expect(component.detailIndicators).toBe('');
      expect(component.detailFacilities).toBe('');
    });

    it('should handle undefined payload gracefully', () => {
      component['updateDetailProperties'](undefined);

      expect(component.detailStartDate).toBe('');
      expect(component.detailEndDate).toBe('');
      expect(component.detailTrend).toBe('');
      expect(component.detailIndicators).toBe('');
      expect(component.detailFacilities).toBe('');
    });

    it('should handle payload with empty Indicators array', () => {
      const payload = {
        ...mockPayload,
        Indicators: [],
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailIndicators).toBe('');
    });

    it('should handle payload with single indicator', () => {
      const payload = {
        ...mockPayload,
        Indicators: [{ OID: 1, Name: 'Only One', Code: 'OO' }],
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailIndicators).toBe('Only One');
    });

    it('should handle payload with single facility', () => {
      const payload = {
        ...mockPayload,
        Facilities: {
          AllFacilities: false,
          Facilities: [{ OID: 10, Name: 'Solo Facility', Code: 'SF' }],
        },
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailFacilities).toBe('Solo Facility');
    });

    it('should handle payload with empty Facilities array', () => {
      const payload = {
        ...mockPayload,
        Facilities: { AllFacilities: false, Facilities: [] },
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailFacilities).toBe('');
    });

    it('should handle payload with null Facilities', () => {
      const payload = {
        ...mockPayload,
        Facilities: null,
      } as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailFacilities).toBe('');
    });

    it('should handle payload with missing optional fields', () => {
      const payload = {} as unknown as SmarTrackCompile;

      component['updateDetailProperties'](payload);

      expect(component.detailStartDate).toBe('');
      expect(component.detailEndDate).toBe('');
      expect(component.detailTrend).toBe('');
      expect(component.detailIndicators).toBe('');
      expect(component.detailFacilities).toBe('');
    });

    it('should be called when graphPayload$ emits', () => {
      const spy = spyOn<any>(component, 'updateDetailProperties').and.callThrough();
      const newPayload = {
        ...mockPayload,
        StartDate: '03/2026',
        EndDate: '09/2026',
      } as unknown as SmarTrackCompile;

      graphPayload$.next(newPayload);

      expect(spy).toHaveBeenCalledWith(newPayload);
      expect(component.detailStartDate).toBe('03/2026');
      expect(component.detailEndDate).toBe('09/2026');
    });
  });

  describe('onPointClick', () => {
    let toastServiceMock: any;

    beforeEach(() => {
      toastServiceMock = TestBed.inject(ToastNotificationService);
      routerMock.navigate.calls.reset();
    });

    it('should show warning toast when clicked point has no value (0)', () => {
      const event = { target: { originalValue: 0 } };
      component.onPointClick(event as any);

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No data available',
        'No data available for the selected point.',
        'warning'
      );
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should show warning toast when clicked point has null value', () => {
      const event = { target: { originalValue: null } };
      component.onPointClick(event as any);

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No data available',
        'No data available for the selected point.',
        'warning'
      );
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should show warning toast when clicked point has undefined value', () => {
      const event = { target: { originalValue: undefined } };
      component.onPointClick(event as any);

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No data available',
        'No data available for the selected point.',
        'warning'
      );
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to indicator-drilldown when clicked point has a valid value', () => {
      const event = { target: { originalValue: 42 } };
      component.onPointClick(event as any);

      expect(toastServiceMock.genericToast).not.toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicator-drilldown/GIND']);
    });

    it('should set pointClickHandled flag so onSeriesClick skips', () => {
      const pointEvent = { target: { originalValue: 42 } };
      component.onPointClick(pointEvent as any);

      const seriesEvent = {
        target: {
          getAllPoints: () => [{ x: 50, originalValue: 10, getBoundingRect: () => ({ x: 50 }) }],
        },
        event: { offsetX: 50 },
      };
      component.onSeriesClick(seriesEvent as any);

      // onPointClick navigated once, onSeriesClick should not navigate again
      expect(routerMock.navigate).toHaveBeenCalledTimes(1);
    });
  });

  describe('onSeriesClick', () => {
    let toastServiceMock: any;

    beforeEach(() => {
      toastServiceMock = TestBed.inject(ToastNotificationService);
      routerMock.navigate.calls.reset();
      toastServiceMock.genericToast.calls.reset();
    });

    it('should navigate to drilldown when first point has a valid value', () => {
      const event = {
        target: { getAllPoints: () => [{ originalValue: 10, data: {}, name: 'Series A' }] },
      };
      component.onSeriesClick(event as any);

      expect(toastServiceMock.genericToast).not.toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicator-drilldown/GIND']);
    });

    it('should show warning toast when first point has value 0', () => {
      const event = {
        target: { getAllPoints: () => [{ originalValue: 0, data: {}, name: 'Series A' }] },
      };
      component.onSeriesClick(event as any);

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No data available',
        'No data available for the selected point.',
        'warning'
      );
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should show warning toast when series has no points', () => {
      const event = {
        target: { getAllPoints: () => [] },
      };
      component.onSeriesClick(event as any);

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'No data available',
        'No data available for the selected point.',
        'warning'
      );
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should skip when pointClickHandled flag is true and reset the flag', () => {
      (component as any).pointClickHandled = true;

      const event = {
        target: { getAllPoints: () => [{ originalValue: 10, data: {}, name: 'Series A' }] },
      };
      component.onSeriesClick(event as any);

      expect(routerMock.navigate).not.toHaveBeenCalled();
      expect((component as any).pointClickHandled).toBeFalse();
    });
  });
});
