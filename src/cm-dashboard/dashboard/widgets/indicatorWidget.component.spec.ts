import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, EventEmitter, CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA, ElementRef } from '@angular/core';
import { IndicatorWidgetComponent } from './indicatorWidget.component';
import { DashboardService, MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { DashboardService as DashboardServiceAPI, SmarTrackCompileGINDIndicator, DictTerm } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { of, BehaviorSubject } from 'rxjs';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';

describe('IndicatorWidgetComponent', () => {
  let component: IndicatorWidgetComponent;
  let fixture: ComponentFixture<IndicatorWidgetComponent>;
  let dashboardService: jasmine.SpyObj<DashboardService>;
  let dashboardServiceAPI: jasmine.SpyObj<DashboardServiceAPI>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let lockObjectSubject: BehaviorSubject<any>;

  const mockGridsterItem: MidasGridsterItem = {
    x: 0,
    y: 0,
    rows: 2,
    cols: 2,
    id: 1,
    type: 'indicator',
    options: JSON.stringify({
      chartTitle: 'Test Chart',
      chartType: 'bar',
      chartTheme: 'Material',
      Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
      Facilities: {
        Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
      },
      includeLegend: true,
    } as SmarTrackCompile),
  };

  const mockIndicatorData: SmarTrackCompileGINDIndicator[] = [
    {
      Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
      Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
      Labels: [
        { Label: 'January 2024' },
        { Label: 'February 2024' },
        { Label: 'March 2024' },
      ],
      Values: [
        { Value: '10' },
        { Value: '20' },
        { Value: '30' },
      ],
    } as any,
  ];

  beforeEach(async () => {
    lockObjectSubject = new BehaviorSubject(null);

    const dashboardSpy = jasmine.createSpyObj(
      'DashboardService',
      ['setIsDirty', 'saveDashboard', 'isCommonChart', 'isPieChart', 'isPolarChart', 'openWidgetDefinition', 'removeWidget'],
      {
        isLocked: false,
        isReadOnly: false,
        lockObject$: lockObjectSubject.asObservable(),
      }
    );

    // Setup default return values for chart type methods
    dashboardSpy.isCommonChart.and.returnValue(true);
    dashboardSpy.isPieChart.and.returnValue(false);
    dashboardSpy.isPolarChart.and.returnValue(false);

    const dashboardAPISpy = jasmine.createSpyObj('DashboardServiceAPI', ['getIndicatorData']);
    dashboardAPISpy.getIndicatorData.and.returnValue(of(mockIndicatorData));

    const toastSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    const changeDetectorSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    await TestBed.configureTestingModule({
      imports: [IndicatorWidgetComponent],
      providers: [
        { provide: DashboardService, useValue: dashboardSpy },
        { provide: DashboardServiceAPI, useValue: dashboardAPISpy },
        { provide: ToastNotificationService, useValue: toastSpy },
        { provide: ChangeDetectorRef, useValue: changeDetectorSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA, CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorWidgetComponent);
    component = fixture.componentInstance;
    dashboardService = TestBed.inject(DashboardService) as jasmine.SpyObj<DashboardService>;
    dashboardServiceAPI = TestBed.inject(DashboardServiceAPI) as jasmine.SpyObj<DashboardServiceAPI>;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
    changeDetectorRef = TestBed.inject(ChangeDetectorRef) as jasmine.SpyObj<ChangeDetectorRef>;

    // Set up required inputs
    component.gridsterItem = mockGridsterItem;
    component.resizeEvent = new EventEmitter<MidasGridsterItem>();

    // Mock the modal element ref
    component.modalRefRemoveWidget = {
      nativeElement: {
        open: jasmine.createSpy('open'),
        close: jasmine.createSpy('close'),
      },
    } as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should initialize dataSource on ngOnInit', () => {
      component.ngOnInit();
      expect(component.dataSource).toBeDefined();
    });

    it('should subscribe to resizeEvent from base class', () => {
      spyOn(component.resizeEvent, 'subscribe').and.callThrough();
      component.ngOnInit();
      expect(component.resizeEvent.subscribe).toHaveBeenCalled();
    });

    it('should subscribe to lockObject$ from base class', () => {
      component.ngOnInit();
      expect(component.subSink).toBeDefined();
    });

    it('should call getData when dataSource loads', (done) => {
      component.ngOnInit();

      component.dataSource.load().then((data) => {
        expect(dashboardServiceAPI.getIndicatorData).toHaveBeenCalled();
        expect(data).toBeDefined();
        done();
      });
    });

    it('should create dataSource with getData', () => {
      component.getData();
      expect(component.dataSource).toBeDefined();
      // The markForCheck is called in getData() method
    });
  });

  describe('Chart Type Getters', () => {
    it('should return true for isCommonChart when chartType is bar', () => {
      dashboardService.isCommonChart.and.returnValue(true);
      component.gridsterItem.options = JSON.stringify({ chartType: 'bar' } as any);
      expect(component.isCommonChart).toBe(true);
    });

    it('should return false for isCommonChart when chartType is pie', () => {
      dashboardService.isCommonChart.and.returnValue(false);
      component.gridsterItem.options = JSON.stringify({ chartType: 'pie' } as any);
      expect(component.isCommonChart).toBe(false);
    });

    it('should return true for isPieChart when chartType is pie', () => {
      dashboardService.isPieChart.and.returnValue(true);
      component.gridsterItem.options = JSON.stringify({ chartType: 'pie' } as any);
      expect(component.isPieChart).toBe(true);
    });

    it('should return true for isPolarChart when chartType is polar', () => {
      dashboardService.isPolarChart.and.returnValue(true);
      component.gridsterItem.options = JSON.stringify({ chartType: 'polar' } as any);
      expect(component.isPolarChart).toBe(true);
    });
  });

  describe('Property Getters', () => {
    beforeEach(() => {
      // Create a fresh mock item for each test with new options string
      component.gridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Test Chart',
          chartType: 'bar',
          chartTheme: 'Material',
          Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
          Facilities: {
            Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
          },
          includeLegend: true,
        } as SmarTrackCompile),
      };
    });

    it('should return chartTitle from options', () => {
      expect(component.chartTitle).toBe('Test Chart');
    });

    it('should return chartType from options', () => {
      expect(component.chartType).toBe('bar');
    });

    it('should return default chartType when not specified', () => {
      component.gridsterItem.options = JSON.stringify({} as SmarTrackCompile);
      expect(component.chartType).toBe('bar');
    });

    it('should return chartTheme from options', () => {
      expect(component.chartTheme).toBe('Material');
    });

    it('should return default chartTheme when not specified', () => {
      component.gridsterItem.options = JSON.stringify({} as SmarTrackCompile);
      expect(component.chartTheme).toBe('Bright');
    });

    it('should return indicators from options', () => {
      expect(component.indicators).toEqual([{ OID: 1, Name: 'Indicator 1' }]);
      expect(component.indicators.length).toBe(1);
    });

    it('should return facilities from options', () => {
      component.getData();
      expect(component.facilities).toEqual([{ OID: 1, Name: 'Facility 1' }]);
      expect(component.facilities.length).toBe(1);
    });

    it('should return includeLegend from options', () => {
      expect(component.includeLegend).toBe(true);
    });
  });

  describe('Data Transformation - buildDataForCommonChart', () => {
    beforeEach(() => {
      // Ensure fresh gridsterItem for each test
      component.gridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Test Chart',
          chartType: 'bar',
          chartTheme: 'Material',
          Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
          Facilities: {
            Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
          },
          includeLegend: true,
        } as SmarTrackCompile),
      };
    });

    it('should transform API data into chart data format', () => {
      component.facilities = JSON.parse(component.gridsterItem.options).Facilities?.Facilities;
      const result = component['buildDataForCommonChart'](mockIndicatorData);

      // Labels are returned in chronological order (Jan, Feb, Mar), not alphabetical
      expect(result.length).toBe(3);
      expect(result[0]['label']).toBe('January 2024');
      expect(result[1]['label']).toBe('February 2024');
      expect(result[2]['label']).toBe('March 2024');
    });

    it('should set values using series OID as key', () => {
      component.facilities = JSON.parse(component.gridsterItem.options).Facilities?.Facilities;
      const result = component['buildDataForCommonChart'](mockIndicatorData);

      // Values follow the chronological label order: Jan=10, Feb=20, Mar=30
      const seriesKey = component.getSeriesOid(component.indicators[0], component.facilities[0]);
      expect(result[0][seriesKey]).toBe(10);
      expect(result[1][seriesKey]).toBe(20);
      expect(result[2][seriesKey]).toBe(30);
    });

    it('should skip "Total" labels', () => {
      const dataWithTotal: SmarTrackCompileGINDIndicator[] = [
        {
          Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
          Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
          Labels: [
            { Label: 'January 2024' },
            { Label: 'Total' },
          ],
          Values: [
            { Value: '10' },
            { Value: '100' },
          ],
        } as any,
      ];

      const result = component['buildDataForCommonChart'](dataWithTotal);

      expect(result.length).toBe(1);
      expect(result[0]['label']).toBe('January 2024');
    });

    it('should handle multiple indicators and facilities', () => {
      const multiData: SmarTrackCompileGINDIndicator[] = [
        {
          Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
          Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
          Labels: [{ Label: 'January 2024' }],
          Values: [{ Value: '10' }],
        } as any,
        {
          Indicator: { OID: 2, Name: 'Indicator 2' } as DictTerm,
          Facility: { OID: 2, Name: 'Facility 2' } as DictTerm,
          Labels: [{ Label: 'January 2024' }],
          Values: [{ Value: '20' }],
        } as any,
      ];

      const result = component['buildDataForCommonChart'](multiData);

      expect(result.length).toBe(1);
      // Should have keys for both indicator-facility combinations
      expect(result[0]['val1-1']).toBe(10);
      expect(result[0]['val2-2']).toBe(20);
    });
  });

  describe('Chronological ordering - buildDataForCommonChart', () => {
    const buildData = (labels: string[]): SmarTrackCompileGINDIndicator[] => [
      {
        Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
        Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
        Labels: labels.map((Label) => ({ Label })),
        Values: labels.map((_, i) => ({ Value: String(i) })),
      } as any,
    ];

    const orderedLabels = (labels: string[]): string[] =>
      component['buildDataForCommonChart'](buildData(labels)).map((r: any) => r.label);

    it('orders Monthly labels chronologically across year boundaries (not alphabetically)', () => {
      // Alphabetical would give Apr, Aug, Dec, Feb, Jan...; chronological must respect month + year.
      const input = ['Aug 2024', 'Apr 2025', 'Jan 2025', 'Dec 2024', 'Apr 2026'];
      expect(orderedLabels(input)).toEqual(['Aug 2024', 'Dec 2024', 'Jan 2025', 'Apr 2025', 'Apr 2026']);
    });

    it('orders Quarterly labels chronologically (including (FY) suffix)', () => {
      const input = ['Q4 2024', 'Q1 2025', 'Q2 2024 (FY)', 'Q3 2024'];
      expect(orderedLabels(input)).toEqual(['Q2 2024 (FY)', 'Q3 2024', 'Q4 2024', 'Q1 2025']);
    });

    it('orders Semiannually labels chronologically', () => {
      const input = ['Second Half 2024', 'First Half 2025', 'First Half 2024'];
      expect(orderedLabels(input)).toEqual(['First Half 2024', 'Second Half 2024', 'First Half 2025']);
    });

    it('orders Annually (bare year) labels chronologically', () => {
      const input = ['2025', '2023', '2024'];
      expect(orderedLabels(input)).toEqual(['2023', '2024', '2025']);
    });

    it('preserves chronological order for Daily/Weekly yyyy/mm/dd labels (no regression)', () => {
      const input = ['2025/04/17', '2024/12/01', '2025/04/03', '2025/01/09'];
      expect(orderedLabels(input)).toEqual(['2024/12/01', '2025/01/09', '2025/04/03', '2025/04/17']);
    });
  });

  describe('Data Transformation - buildDataForPolarChart', () => {
    it('should transform data grouping by month', () => {
      const polarData: SmarTrackCompileGINDIndicator[] = [
        {
          Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
          Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
          Labels: [
            { Label: 'January 2024' },
            { Label: 'January 2023' },
            { Label: 'February 2024' },
          ],
          Values: [
            { Value: '10' },
            { Value: '20' },
            { Value: '30' },
          ],
        } as any,
      ];

      const result = component['buildDataForPolarChart'](polarData);

      // Should group by month (January, February)
      expect(result.some((item: any) => item.arg === 'January')).toBe(true);
      expect(result.some((item: any) => item.arg === 'February')).toBe(true);
    });

    it('should not have label property in polar data', () => {
      const result = component['buildDataForPolarChart'](mockIndicatorData);

      result.forEach((item: any) => {
        expect(item.label).toBeUndefined();
        expect(item.arg).toBeDefined();
      });
    });
  });

  describe('Helper Methods', () => {
    beforeEach(() => {
      // Create a fresh gridsterItem for each test
      component.gridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Test Chart',
          chartType: 'bar',
          chartTheme: 'Material',
          Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
          Facilities: {
            Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
          },
          includeLegend: true,
        } as SmarTrackCompile),
      };
    });

    it('should generate correct series OID', () => {
      const indicator = { OID: 1, Name: 'Test Indicator' } as DictTerm;
      const facility = { OID: 2, Name: 'Test Facility' } as DictTerm;

      const result = component.getSeriesOid(indicator, facility);

      expect(result).toBe('val1-2');
    });

    it('should generate correct series name', () => {
      const indicator = { OID: 1, Name: 'Test Indicator' } as DictTerm;
      const facility = { OID: 2, Name: 'Test Facility' } as DictTerm;

      const result = component.getSeriesName(indicator, facility);

      expect(result).toBe('Test Indicator (Test Facility)');
    });

    it('should return correct chart title from getChartTitle', () => {
      expect(component.getChartTitle()).toBe('Test Chart');
    });

    it('should return single indicator name when only one indicator and no title', () => {
      component.gridsterItem.options = JSON.stringify({
        Indicators: [{ OID: 1, Name: 'Single Indicator' }],
        Facilities: { Facilities: [] },
      } as any);

      expect(component.getChartTitle()).toBe('Single Indicator');
    });

    it('should return "Multiple Indicators" when more than one indicator and no title', () => {
      component.gridsterItem.options = JSON.stringify({
        Indicators: [
          { OID: 1, Name: 'Indicator 1' },
          { OID: 2, Name: 'Indicator 2' },
        ],
        Facilities: { Facilities: [] },
      } as any);

      expect(component.getChartTitle()).toBe('Multiple Indicators');
    });
  });

  describe('Tooltip Customization', () => {
    it('should format tooltip with label and value', () => {
      const arg = {
        argument: 'January 2024',
        seriesName: 'Test Indicator (Test Facility)',
        valueText: '25.5',
      };

      const result = component.customizeTooltip(arg);

      expect(result.text).toContain('January 2024');
      expect(result.text).toContain('Test Indicator (Test Facility)');
      expect(result.text).toContain('25.5');
    });

    it('should handle date argument with toDateString', () => {
      const date = new Date('2024-01-15');
      const arg = {
        argument: date,
        seriesName: 'Test',
        valueText: '10',
      };

      const result = component.customizeTooltip(arg);

      expect(result.text).toContain(date.toDateString());
    });
  });

  describe('Modal Operations', () => {
    beforeEach(() => {
      // Create a fresh gridsterItem for each test
      component.gridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Test Chart',
          chartType: 'bar',
          chartTheme: 'Material',
          Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
          Facilities: {
            Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
          },
          includeLegend: true,
        } as SmarTrackCompile),
      };
    });

    it('should open remove widget modal', () => {
      component.modalOpenRemoveWidget();

      expect(component.modalRefRemoveWidget.nativeElement.open).toHaveBeenCalled();
    });

    it('should close remove widget modal on cancel', () => {
      component.modalCancelRemoveWidget();

      expect(component.modalRefRemoveWidget.nativeElement.close).toHaveBeenCalled();
    });

    it('should confirm remove widget and call removeWidget service', () => {
      component.modalConfirmRemoveWidget();

      expect(dashboardService.removeWidget).toHaveBeenCalledWith(component.gridsterItem);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Widget deleted',
        '"Test Chart" was successfully removed from the dashboard.',
        'success'
      );
      expect(component.modalRefRemoveWidget.nativeElement.close).toHaveBeenCalled();
    });
  });

  describe('Toolbar Menu Selection', () => {
    it('should call openWidgetDefinition when settings is selected', () => {
      const event = { detail: 'settings' } as CustomEvent;

      component.toolbarMenuSelected(event);

      expect(dashboardService.openWidgetDefinition).toHaveBeenCalledWith(component.options);
    });

    it('should open remove modal when remove is selected', () => {
      spyOn(component, 'modalOpenRemoveWidget');
      const event = { detail: 'remove' } as CustomEvent;

      component.toolbarMenuSelected(event);

      expect(component.modalOpenRemoveWidget).toHaveBeenCalled();
    });

    it('should do nothing when invalid option is selected', () => {
      spyOn(component, 'modalOpenRemoveWidget');
      const event = { detail: 'invalid' } as CustomEvent;

      component.toolbarMenuSelected(event);

      expect(component.modalOpenRemoveWidget).not.toHaveBeenCalled();
      expect(dashboardService.openWidgetDefinition).not.toHaveBeenCalled();
    });
  });

  describe('Base Widget Functionality', () => {
    beforeEach(() => {
      // Create fresh gridsterItem for each test
      component.gridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Test Chart',
          chartType: 'bar',
          chartTheme: 'Material',
          Indicators: [{ OID: 1, Name: 'Indicator 1' } as DictTerm],
          Facilities: {
            Facilities: [{ OID: 1, Name: 'Facility 1' } as DictTerm],
          },
          includeLegend: true,
        } as SmarTrackCompile),
      };
    });

    it('should parse options from gridsterItem', () => {
      const options = component.options;

      expect(options).toBeDefined();
      expect(options.chartTitle).toBe('Test Chart');
      expect(options.chartType).toBe('bar');
    });

    it('should set options on gridsterItem', () => {
      // Create a fresh component instance for this test
      const testGridsterItem: MidasGridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 99,
        type: 'indicator',
        options: JSON.stringify({
          chartTitle: 'Original',
          chartType: 'bar',
        } as any),
      };
      component.gridsterItem = testGridsterItem;

      const newOptions: SmarTrackCompile = {
        chartTitle: 'Updated Chart',
        chartType: 'line',
        chartTheme: 'Generic',
        Indicators: [],
        Facilities: { Facilities: [] },
        includeLegend: false,
      } as any;

      component.options = newOptions;

      const parsedOptions = JSON.parse(component.gridsterItem.options);
      expect(parsedOptions.chartTitle).toBe('Updated Chart');
      expect(parsedOptions.chartType).toBe('line');
    });

    it('should handle invalid JSON in options gracefully', () => {
      component.gridsterItem.options = 'invalid json';

      const options = component.options;

      expect(options).toBeDefined();
    });

    it('should disable remove button when calling disableRemoveButton', () => {
      // Verify initial state
      const initialRemoveButton = component.editToolbarItems.find((item) => item.key === 'remove');
      expect(initialRemoveButton?.disabled).toBe(false);

      // Manually trigger disableRemoveButton
      component.disableRemoveButton();

      // Verify button is now disabled
      const removeButton = component.editToolbarItems.find((item) => item.key === 'remove');
      expect(removeButton?.disabled).toBe(true);
    });

    it('should have editToolbarItems inherited from base class', () => {
      expect(component.editToolbarItems.length).toBe(2);
      expect(component.editToolbarItems[0].key).toBe('settings');
      expect(component.editToolbarItems[1].key).toBe('remove');
    });
  });

  describe('Cleanup', () => {
    it('should unsubscribe on destroy', () => {
      component.ngOnInit();
      spyOn(component.subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(component.subSink.unsubscribe).toHaveBeenCalled();
    });
  });
});
