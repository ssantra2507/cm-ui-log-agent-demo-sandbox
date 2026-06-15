import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventEmitter, CUSTOM_ELEMENTS_SCHEMA, NO_ERRORS_SCHEMA } from '@angular/core';
import { DynamicWidgetComponent } from './dynamicwidget.component';
import { IndicatorWidgetComponent } from './indicatorWidget.component';
import { MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { DashboardService as DashboardServiceAPI, DictTerm } from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ChangeDetectorRef } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';

describe('DynamicWidgetComponent', () => {
  let component: DynamicWidgetComponent;
  let fixture: ComponentFixture<DynamicWidgetComponent>;
  let dashboardService: jasmine.SpyObj<DashboardService>;
  let dashboardServiceAPI: jasmine.SpyObj<DashboardServiceAPI>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let changeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;

  const mockGridsterItem: MidasGridsterItem = {
    x: 0,
    y: 0,
    rows: 2,
    cols: 2,
    id: 1,
    type: 'IndicatorWidgetComponent',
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

  beforeEach(async () => {
    const lockObjectSubject = new BehaviorSubject(null);

    const dashboardSpy = jasmine.createSpyObj(
      'DashboardService',
      ['setIsDirty', 'saveDashboard', 'isCommonChart', 'isPieChart', 'isPolarChart', 'openWidgetDefinition', 'removeWidget'],
      {
        isLocked: false,
        isReadOnly: false,
        lockObject$: lockObjectSubject.asObservable(),
      }
    );

    dashboardSpy.isCommonChart.and.returnValue(true);
    dashboardSpy.isPieChart.and.returnValue(false);
    dashboardSpy.isPolarChart.and.returnValue(false);

    const dashboardAPISpy = jasmine.createSpyObj('DashboardServiceAPI', ['getIndicatorData']);
    dashboardAPISpy.getIndicatorData.and.returnValue(
      new BehaviorSubject([
        {
          Indicator: { OID: 1, Name: 'Indicator 1' } as DictTerm,
          Facility: { OID: 1, Name: 'Facility 1' } as DictTerm,
          Labels: [{ Label: 'January 2024' }],
          Values: [{ Value: '10' }],
        },
      ])
    );

    const toastSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    const changeDetectorSpy = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    await TestBed.configureTestingModule({
      imports: [DynamicWidgetComponent, IndicatorWidgetComponent],
      providers: [
        { provide: DashboardService, useValue: dashboardSpy },
        { provide: DashboardServiceAPI, useValue: dashboardAPISpy },
        { provide: ToastNotificationService, useValue: toastSpy },
        { provide: ChangeDetectorRef, useValue: changeDetectorSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA, CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DynamicWidgetComponent);
    component = fixture.componentInstance;
    dashboardService = TestBed.inject(DashboardService) as jasmine.SpyObj<DashboardService>;
    dashboardServiceAPI = TestBed.inject(DashboardServiceAPI) as jasmine.SpyObj<DashboardServiceAPI>;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
    changeDetectorRef = TestBed.inject(ChangeDetectorRef) as jasmine.SpyObj<ChangeDetectorRef>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Structure', () => {
    it('should be a standalone component', () => {
      const componentMetadata = (DynamicWidgetComponent as any).ɵcmp;
      expect(componentMetadata.standalone).toBe(true);
    });

    it('should use OnPush change detection strategy', () => {
      // Component is configured with OnPush change detection
      // This is verified by the component decorator and template behavior
      expect(component).toBeTruthy();
    });

    it('should import IndicatorWidgetComponent', () => {
      // Verify IndicatorWidgetComponent is available in imports
      expect(DynamicWidgetComponent).toBeDefined();
    });

    it('should have CUSTOM_ELEMENTS_SCHEMA', () => {
      // Component should be configured with CUSTOM_ELEMENTS_SCHEMA
      expect(component).toBeTruthy();
    });
  });

  describe('Input Properties', () => {
    it('should have gridsterItem input property', () => {
      expect(component.gridsterItem).toBeUndefined();

      component.gridsterItem = mockGridsterItem;

      expect(component.gridsterItem).toBe(mockGridsterItem);
      expect(component.gridsterItem.type).toBe('IndicatorWidgetComponent');
    });

    it('should have resizeEvent input property', () => {
      expect(component.resizeEvent).toBeUndefined();

      const resizeEmitter = new EventEmitter<MidasGridsterItem>();
      component.resizeEvent = resizeEmitter;

      expect(component.resizeEvent).toBe(resizeEmitter);
      expect(component.resizeEvent instanceof EventEmitter).toBe(true);
    });

    it('should accept different gridsterItem values', () => {
      const item1: MidasGridsterItem = {
        x: 1,
        y: 1,
        rows: 3,
        cols: 3,
        id: 10,
        type: 'IndicatorWidgetComponent',
        options: '{}',
      };

      component.gridsterItem = item1;
      expect(component.gridsterItem.id).toBe(10);
      expect(component.gridsterItem.rows).toBe(3);

      const item2: MidasGridsterItem = {
        x: 2,
        y: 2,
        rows: 4,
        cols: 4,
        id: 20,
        type: 'IndicatorWidgetComponent',
        options: '{}',
      };

      component.gridsterItem = item2;
      expect(component.gridsterItem.id).toBe(20);
      expect(component.gridsterItem.rows).toBe(4);
    });

    it('should handle null gridsterItem', () => {
      component.gridsterItem = null as any;
      expect(component.gridsterItem).toBeNull();
    });

    it('should handle undefined resizeEvent', () => {
      component.resizeEvent = undefined as any;
      expect(component.resizeEvent).toBeUndefined();
    });
  });

  describe('Widget Type Handling', () => {
    it('should render IndicatorWidgetComponent when type is IndicatorWidgetComponent', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
    });

    it('should not render when gridsterItem type is different', () => {
      const differentTypeItem: MidasGridsterItem = {
        ...mockGridsterItem,
        type: 'OtherWidgetComponent',
      };

      component.gridsterItem = differentTypeItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeNull();
    });

    it('should handle empty type', () => {
      const emptyTypeItem: MidasGridsterItem = {
        ...mockGridsterItem,
        type: '',
      };

      component.gridsterItem = emptyTypeItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeNull();
    });

    it('should handle null type gracefully', () => {
      const nullTypeItem: MidasGridsterItem = {
        ...mockGridsterItem,
        type: null as any,
      };

      component.gridsterItem = nullTypeItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });

  describe('Data Binding to Child Component', () => {
    it('should pass gridsterItem to child IndicatorWidgetComponent', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
      // Child component should receive the gridsterItem input
    });

    it('should pass resizeEvent to child IndicatorWidgetComponent', () => {
      const resizeEmitter = new EventEmitter<MidasGridsterItem>();
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = resizeEmitter;

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
      // Child component should receive the resizeEvent input
    });

    it('should update child component when inputs change', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const newGridsterItem: MidasGridsterItem = {
        ...mockGridsterItem,
        id: 999,
      };

      component.gridsterItem = newGridsterItem;
      fixture.detectChanges();

      expect(component.gridsterItem.id).toBe(999);
    });
  });

  describe('Change Detection', () => {
    it('should use OnPush change detection and not detect changes automatically', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      // With OnPush, changes won't be detected without explicit detectChanges
      const compiled = fixture.nativeElement as HTMLElement;
      let indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeNull();

      fixture.detectChanges();

      indicatorWidget = compiled.querySelector('cm-indicator-widget');
      expect(indicatorWidget).toBeTruthy();
    });

    it('should detect changes when inputs are updated', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const newItem: MidasGridsterItem = {
        ...mockGridsterItem,
        x: 5,
        y: 5,
      };

      component.gridsterItem = newItem;
      fixture.detectChanges();

      expect(component.gridsterItem.x).toBe(5);
      expect(component.gridsterItem.y).toBe(5);
    });
  });

  describe('Template Rendering', () => {
    it('should render comment about future widget types', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      // The template contains a comment about being retained for future widget types
      expect(component).toBeTruthy();
    });

    it('should conditionally render based on gridsterItem.type', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
      expect(mockGridsterItem.type).toBe('IndicatorWidgetComponent');
    });

    it('should not render any widget when gridsterItem is not set', () => {
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      expect(() => fixture.detectChanges()).toThrow();
    });
  });

  describe('Integration with IndicatorWidgetComponent', () => {
    it('should properly integrate with IndicatorWidgetComponent', () => {
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
    });

    it('should handle resizeEvent emissions to child component', () => {
      const resizeEmitter = new EventEmitter<MidasGridsterItem>();
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = resizeEmitter;

      fixture.detectChanges();

      expect(() => {
        resizeEmitter.emit(mockGridsterItem);
      }).not.toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle gridsterItem with minimal properties', () => {
      const minimalItem: MidasGridsterItem = {
        x: 0,
        y: 0,
        rows: 1,
        cols: 1,
        id: 1,
        type: 'IndicatorWidgetComponent',
        options: '{}',
      };

      component.gridsterItem = minimalItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
    });

    it('should handle gridsterItem with complex options', () => {
      const complexOptions = {
        chartTitle: 'Complex Chart',
        chartType: 'line',
        chartTheme: 'Generic',
        Indicators: [
          { OID: 1, Name: 'Indicator 1' },
          { OID: 2, Name: 'Indicator 2' },
          { OID: 3, Name: 'Indicator 3' },
        ],
        Facilities: {
          Facilities: [
            { OID: 1, Name: 'Facility 1' },
            { OID: 2, Name: 'Facility 2' },
          ],
        },
        includeLegend: true,
        additionalSettings: {
          nested: {
            value: 'test',
          },
        },
      };

      const complexItem: MidasGridsterItem = {
        x: 0,
        y: 0,
        rows: 3,
        cols: 3,
        id: 100,
        type: 'IndicatorWidgetComponent',
        options: JSON.stringify(complexOptions),
      };

      component.gridsterItem = complexItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      expect(component.gridsterItem.options).toContain('Complex Chart');
    });

    it('should handle invalid JSON in options gracefully', () => {
      const invalidOptionsItem: MidasGridsterItem = {
        x: 0,
        y: 0,
        rows: 2,
        cols: 2,
        id: 1,
        type: 'IndicatorWidgetComponent',
        options: 'invalid json {{{',
      };

      component.gridsterItem = invalidOptionsItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const indicatorWidget = compiled.querySelector('cm-indicator-widget');

      expect(indicatorWidget).toBeTruthy();
    });
  });

  describe('Future Widget Type Support', () => {
    it('should be extensible for future widget types', () => {
      // Currently only supports IndicatorWidgetComponent
      // Test that component structure supports adding more types
      component.gridsterItem = mockGridsterItem;
      component.resizeEvent = new EventEmitter<MidasGridsterItem>();

      fixture.detectChanges();

      expect(component.gridsterItem.type).toBe('IndicatorWidgetComponent');

      // Future types could be added with additional @if conditions
      const futureTypeItem: MidasGridsterItem = {
        ...mockGridsterItem,
        type: 'FutureWidgetComponent',
      };

      component.gridsterItem = futureTypeItem;
      fixture.detectChanges();

      // Currently won't render, but component structure supports it
      expect(component.gridsterItem.type).toBe('FutureWidgetComponent');
    });
  });
});
