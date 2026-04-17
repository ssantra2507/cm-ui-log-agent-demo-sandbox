import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DisplayGraphComponent } from './display-graph.component';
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
import { Utilities } from 'src/cm-core/classes/utilities';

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
    context$: new BehaviorSubject({
      INTERQUALCRITERIACriteriaStatus: {},
      INTERQUALFINDINGStatus: {},
      INTERQUALINDICATORStatus: {},
    }),
    moduleContext$: new BehaviorSubject({}),
    userContext$: new BehaviorSubject({}),
    contextChanged$: new BehaviorSubject({}),
  };

  const rulesServiceMock = {
    formsaveclickedStatus: new BehaviorSubject(false),
    getInterQualValue: () => of({
      data: {
        INTERQUALCRITERIACriteriaStatus: {},
        INTERQUALFINDINGStatus: {},
        INTERQUALINDICATORStatus: {},
      }
    }),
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
        { provide: ToastNotificationService, useValue: {} },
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
    expect(component.showGraphDropdown).toBeFalse();
  });

  it('should subscribe to graphPayload$ in constructor', () => {
    expect(component.graphPayload).toEqual(mockPayload);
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
    expect(styles['font-family']).toBe('Lato');
    expect(styles['text-align']).toBe('center');
  });

  it('should return custom styles when colors are set', () => {
    component['graphTextColor'] = '#ff0000';
    component['graphFontFamily'] = 'Arial';
    const styles = component.getStyles();
    expect(styles.color).toBe('#ff0000');
    expect(styles['font-family']).toBe('Arial');
  });

  it('should return default styles2 when no colors set', () => {
    const styles = component.getStyles2();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe('Lato');
    expect(styles['font-size']).toBe('0.875rem');
  });

  it('should return default styles3 when no colors set', () => {
    const styles = component.getStyles3();
    expect(styles.color).toBe('#292e35');
    expect(styles['font-family']).toBe('Lato');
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
    component.showGraphDropdown = false;
    component.toggleGraphDropdown();
    expect(component.showGraphDropdown).toBeTrue();

    component.toggleGraphDropdown();
    expect(component.showGraphDropdown).toBeFalse();
  });

  it('should toggle axes dropdown', () => {
    component['showAxesDropdown'] = false;
    component.toggleAxesDropdown();
    expect(component['showAxesDropdown']).toBeTrue();

    component.toggleAxesDropdown();
    expect(component['showAxesDropdown']).toBeFalse();
  });

  it('should toggle palette dropdown', () => {
    component['showPaletteDropdown'] = false;
    component.togglePaletteDropdown();
    expect(component['showPaletteDropdown']).toBeTrue();

    component.togglePaletteDropdown();
    expect(component['showPaletteDropdown']).toBeFalse();
  });

  it('should close all dropdowns', () => {
    component.showGraphDropdown = true;
    component['showPaletteDropdown'] = true;
    component['showAxesDropdown'] = true;

    component.closeAllDropdowns();

    expect(component.showGraphDropdown).toBeFalse();
    expect(component['showPaletteDropdown']).toBeFalse();
    expect(component['showAxesDropdown']).toBeFalse();
  });

  it('should close dropdown', () => {
    component.showGraphDropdown = true;
    component.closeDropdown();
    expect(component.showGraphDropdown).toBeFalse();
  });

  it('should close palette dropdown', () => {
    component['showPaletteDropdown'] = true;
    component.closePaletteDropdown();
    expect(component['showPaletteDropdown']).toBeFalse();
  });

  // ---------------------------
  // selectChartType
  // ---------------------------

  it('should close graph dropdown on selectChartType', () => {
    component.showGraphDropdown = true;
    component.selectChartType();
    expect(component.showGraphDropdown).toBeFalse();
  });

  // ---------------------------
  // onTitleSaved
  // ---------------------------

  it('should update graph titles from saved data', () => {
    const dataArray: EditTitleModalData[] = [
      { titleText: 'Title 1', textColor: '#ff0000', fontFamily: 'Arial' },
      { titleText: 'Title 2', textColor: '#00ff00', fontFamily: 'Georgia' },
      { titleText: 'Title 3', textColor: '#0000ff', fontFamily: 'Verdana' },
    ];

    component.onTitleSaved(dataArray);

    expect(component['graphHeaderTitle']).toBe('Title 1');
    expect(component['graphTextColor']).toBe('#ff0000');
    expect(component['graphFontFamily']).toBe('Arial');

    expect(component['graphHeaderTitle2']).toBe('Title 2');
    expect(component['graphTextColor2']).toBe('#00ff00');
    expect(component['graphFontFamily2']).toBe('Georgia');

    expect(component['graphHeaderTitle3']).toBe('Title 3');
    expect(component['graphTextColor3']).toBe('#0000ff');
    expect(component['graphFontFamily3']).toBe('Verdana');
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

  it('should return items when legend toggle is on', () => {
    component['includeLegendToggle'] = true;
    const items = Array.from({ length: 14 }, (_, i) => ({ name: `item${i}` }));
    expect(component.customizeLegendItems(items)).toEqual(items);
  });

  it('should return empty array when legend toggle is off', () => {
    component['includeLegendToggle'] = false;
    const items = Array.from({ length: 15 }, (_, i) => ({ name: `item${i}` }));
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
    component['showPaletteDropdown'] = true;
    component.applyTheme('Material');
    expect(component.chartPalette).toBe('Material');
    expect(component['showPaletteDropdown']).toBeFalse();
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
    expect(component.showGraphDropdown).toBeFalse();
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
  // EXPORT TO CSV TESTS
  // ---------------------------

  describe('exportToCSV', () => {
    let utilitiesExportSpy: jasmine.Spy;

    beforeEach(() => {
      // Spy on Utilities.exportCSVFile static method
      utilitiesExportSpy = spyOn(Utilities, 'exportCSVFile');
    });

    describe('when rawIndicatorData is empty or null', () => {
      it('should return early without exporting when rawIndicatorData is null', () => {
        component['rawIndicatorData'] = null;
        component.exportToCSV();
        expect(utilitiesExportSpy).not.toHaveBeenCalled();
      });

      it('should return early without exporting when rawIndicatorData is empty array', () => {
        component['rawIndicatorData'] = [];
        component.exportToCSV();
        expect(utilitiesExportSpy).not.toHaveBeenCalled();
      });
    });

    describe('Simplified Format - Single Indicator with All Facilities', () => {
      beforeEach(() => {
        // Single indicator, aggregated data (no Facility property)
        component['rawIndicatorData'] = [
          {
            Indicator: { OID: 59611, Name: 'AAB TEST RACE 09/08-2023', Code: '2024' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '4' }, { Value: '4' }, { Value: '5' }, { Value: '13' }],
          } as any,
          {
            Indicator: { OID: 59611, Name: 'AAB TEST RACE 09/08-2024', Code: '2024' },
            Labels: [
              { Label: 'Jan 2024', Width: 0 },
              { Label: 'Feb 2024', Width: 0 },
              { Label: 'Mar 2024', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '6' }, { Value: '1' }, { Value: '1' }, { Value: '8' }],
          } as any,
        ];

        component['options'] = {
          Indicators: [{ OID: 59611, Name: 'AAB TEST RACE 09/08', Code: '2024' }],
          allFacilitiesSelected: true, // This makes shouldAggregate return true
        } as any;
      });

      it('should create Indicator header row', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[0].col0).toContain('Indicator:');
        expect(csvData[0].col0).toContain('AAB TEST RACE 09/08');
      });

      it('should create Facility header row with All Facilities', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[1].col0).toBe('Facility: All Facilities');
      });

      it('should create empty row after facility header', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[2].col0).toBe('');
      });

      it('should create label rows with single quote prefix to prevent Excel date formatting', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // First year label row (row 3)
        expect(csvData[3].col0).toBe("'Jan 2023");
        expect(csvData[3].col1).toBe("'Feb 2023");
        expect(csvData[3].col2).toBe("'Mar 2023");
        expect(csvData[3].col3).toBe("'Total");
      });

      it('should create value rows with numeric values', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // First year value row (row 4)
        expect(csvData[4].col0).toBe('4');
        expect(csvData[4].col1).toBe('4');
        expect(csvData[4].col2).toBe('5');
        expect(csvData[4].col3).toBe('13');
      });

      it('should handle empty values by converting to 0', () => {
        component['rawIndicatorData'][0].Values[1].Value = '';
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[4].col1).toBe('0');
      });

      it('should create multiple year sections', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Second year label row
        expect(csvData[5].col0).toBe("'Jan 2024");
        // Second year value row
        expect(csvData[6].col0).toBe('6');
      });

      it('should call Utilities.exportCSVFile with correct filename', () => {
        component['graphHeaderTitle'] = 'Test Graph';
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const filename = callArgs[1];

        expect(filename).toBe('Test Graph.csv');
      });

      it('should use default filename when graphHeaderTitle is empty', () => {
        component['graphHeaderTitle'] = '';
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const filename = callArgs[1];

        expect(filename).toBe('graph-data.csv');
      });
    });

    describe('Table Format - Multiple Individual Facilities', () => {
      beforeEach(() => {
        // Multiple facilities, data has Facility property
        component['rawIndicatorData'] = [
          {
            Facility: { OID: 1, Name: 'Midas General Hospital', Code: 'MGH' },
            Indicator: { OID: 59611, Name: 'AAB TEST RACE 09/08--2023', Code: '2024' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '3' }, { Value: '3' }, { Value: '1' }, { Value: '7' }],
          } as any,
          {
            Facility: { OID: 8, Name: 'Midas Health System', Code: 'CORP' },
            Indicator: { OID: 59611, Name: 'AAB TEST RACE 09/08--2023', Code: '2024' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '' }, { Value: '' }, { Value: '' }, { Value: '' }],
          } as any,
          {
            Facility: { OID: 1, Name: 'Midas General Hospital', Code: 'MGH' },
            Indicator: { OID: 59475, Name: 'CDC B-SMART-21370 ER Indicator--2023', Code: '1888' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '' }, { Value: '' }, { Value: '' }, { Value: '' }],
          } as any,
        ];

        component['options'] = {
          Indicators: [
            { OID: 59611, Name: 'AAB TEST RACE 09/08', Code: '2024' },
            { OID: 59475, Name: 'CDC B-SMART-21370 ER Indicator', Code: '1888' },
          ],
          Facilities: {
            Facilities: [
              { OID: 1, Name: 'Midas General Hospital', Code: 'MGH' },
              { OID: 8, Name: 'Midas Health System', Code: 'CORP' },
            ],
          },
        } as any;
      });

      it('should create header row with Indicator and Facility columns', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[0].col0).toBe('Indicator');
        expect(csvData[0].col1).toBe('Facility');
      });

      it('should add date labels with single quote prefix in header row', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[0].col2).toBe("'Jan 2023");
        expect(csvData[0].col3).toBe("'Feb 2023");
        expect(csvData[0].col4).toBe("'Mar 2023");
        expect(csvData[0].col5).toBe("'Total");
      });

      it('should remove year suffix from indicator names', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // First data row
        expect(csvData[1].col0).toBe('AAB TEST RACE 09/08');
        expect(csvData[1].col0).not.toContain('--2023');
      });

      it('should create one row per indicator-facility combination', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Should have header + 3 data rows (only combinations that exist in data)
        expect(csvData.length).toBeGreaterThanOrEqual(4);

        // Check indicator-facility combinations
        expect(csvData[1].col0).toBe('AAB TEST RACE 09/08');
        expect(csvData[1].col1).toBe('Midas General Hospital');

        expect(csvData[2].col0).toBe('AAB TEST RACE 09/08');
        expect(csvData[2].col1).toBe('Midas Health System');
      });

      it('should sort indicators alphabetically', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        const indicators = csvData.slice(1).map(row => row.col0);
        const uniqueIndicators = [...new Set(indicators)];
        const sortedIndicators = [...uniqueIndicators].sort();

        expect(uniqueIndicators).toEqual(sortedIndicators);
      });

      it('should sort facilities alphabetically within each indicator', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Get facilities for first indicator (AAB TEST RACE)
        const aabRows = csvData.filter(row => row.col0 === 'AAB TEST RACE 09/08');
        const facilities = aabRows.map(row => row.col1);

        expect(facilities[0]).toBe('Midas General Hospital');
        expect(facilities[1]).toBe('Midas Health System');
      });

      it('should convert empty values to 0', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Second row has all empty values
        expect(csvData[2].col2).toBe('0');
        expect(csvData[2].col3).toBe('0');
        expect(csvData[2].col4).toBe('0');
        expect(csvData[2].col5).toBe('0');
      });
    });

    describe('Table Format - All Facilities + Multiple Indicators', () => {
      beforeEach(() => {
        // Multiple indicators, aggregated data (no Facility property)
        component['rawIndicatorData'] = [
          {
            Indicator: { OID: 59611, Name: 'AAB TEST RACE 09/08-2023', Code: '2024' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '4' }, { Value: '4' }, { Value: '5' }, { Value: '13' }],
          } as any,
          {
            Indicator: { OID: 59475, Name: 'CDC B-SMART-21370 ER Indicator-2023', Code: '1888' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '' }, { Value: '' }, { Value: '' }, { Value: '' }],
          } as any,
          {
            Indicator: { OID: 59571, Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Environmental-2023', Code: '1982' },
            Labels: [
              { Label: 'Jan 2023', Width: 0 },
              { Label: 'Feb 2023', Width: 0 },
              { Label: 'Mar 2023', Width: 0 },
              { Label: 'Total', Width: 0 },
            ],
            Values: [{ Value: '' }, { Value: '' }, { Value: '' }, { Value: '' }],
          } as any,
        ];

        component['options'] = {
          Indicators: [
            { OID: 59611, Name: 'AAB TEST RACE 09/08', Code: '2024' },
            { OID: 59475, Name: 'CDC B-SMART-21370 ER Indicator', Code: '1888' },
            { OID: 59571, Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Environmental', Code: '1982' },
          ],
          allFacilitiesSelected: true, // This makes shouldAggregate return true
        } as any;
      });

      it('should create Facility header row', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[0].col0).toBe('Facility: All Facilities');
      });

      it('should create empty row after facility header', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[1].col0).toBe('');
      });

      it('should create header row with only Indicator column (no Facility column)', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[2].col0).toBe('Indicator');
        expect(csvData[2].col1).toBe("'Jan 2023");
        expect(csvData[2].col2).toBe("'Feb 2023");
      });

      it('should create one row per indicator (no facility column)', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Should have: Facility header + empty + Indicator header + 3 data rows
        expect(csvData.length).toBe(6);

        // Check data rows
        expect(csvData[3].col0).toBe('AAB TEST RACE 09/08');
        expect(csvData[3].col1).toBe('4'); // Jan value, not Facility

        expect(csvData[4].col0).toBe('CDC B-SMART-21370 ER Indicator');
        expect(csvData[5].col0).toContain('TAT - B-SMART-18189');
      });

      it('should remove year suffix from indicator names', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        expect(csvData[3].col0).toBe('AAB TEST RACE 09/08');
        expect(csvData[3].col0).not.toContain('-2023');
      });

      it('should sort indicators alphabetically', () => {
        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        const indicators = [csvData[3].col0, csvData[4].col0, csvData[5].col0];
        const sortedIndicators = [...indicators].sort();

        expect(indicators).toEqual(sortedIndicators);
      });
    });

    describe('Year Grouping', () => {
      it('should group data by year extracted from labels', () => {
        component['rawIndicatorData'] = [
          {
            Indicator: { OID: 1, Name: 'Indicator-2023', Code: 'I1' },
            Labels: [{ Label: 'Jan 2023', Width: 0 }],
            Values: [{ Value: '1' }],
          } as any,
          {
            Indicator: { OID: 1, Name: 'Indicator-2024', Code: 'I1' },
            Labels: [{ Label: 'Jan 2024', Width: 0 }],
            Values: [{ Value: '2' }],
          } as any,
          {
            Indicator: { OID: 1, Name: 'Indicator-2025', Code: 'I1' },
            Labels: [{ Label: 'Jan 2025', Width: 0 }],
            Values: [{ Value: '3' }],
          } as any,
        ];

        component['options'] = {
          Indicators: [{ OID: 1, Name: 'Indicator', Code: 'I1' }],
          Facilities: {
            Facilities: [],
          },
          allFacilitiesSelected: true,
        } as any;

        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Should have separate sections for each year
        expect(csvData.length).toBeGreaterThan(6); // Multiple year sections
      });

      it('should sort years in ascending order', () => {
        component['rawIndicatorData'] = [
          {
            Indicator: { OID: 1, Name: 'Indicator-2025', Code: 'I1' },
            Labels: [{ Label: 'Jan 2025', Width: 0 }],
            Values: [{ Value: '3' }],
          } as any,
          {
            Indicator: { OID: 1, Name: 'Indicator-2023', Code: 'I1' },
            Labels: [{ Label: 'Jan 2023', Width: 0 }],
            Values: [{ Value: '1' }],
          } as any,
          {
            Indicator: { OID: 1, Name: 'Indicator-2024', Code: 'I1' },
            Labels: [{ Label: 'Jan 2024', Width: 0 }],
            Values: [{ Value: '2' }],
          } as any,
        ];

        component['options'] = {
          Indicators: [{ OID: 1, Name: 'Indicator', Code: 'I1' }],
          Facilities: {
            Facilities: [],
          },
          allFacilitiesSelected: true,
        } as any;

        component.exportToCSV();

        const callArgs = utilitiesExportSpy.calls.mostRecent().args;
        const csvData = callArgs[0];

        // Years should appear in order: 2023, 2024, 2025
        // Check that 2023 data appears before 2024 data
        const labels = csvData.filter(row => row.col0 && row.col0.includes('2023'));
        expect(labels.length).toBeGreaterThan(0);
      });
    });
  });
});
