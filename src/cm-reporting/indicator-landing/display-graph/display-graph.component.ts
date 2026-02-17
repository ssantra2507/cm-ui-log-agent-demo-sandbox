import { AfterViewInit, CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import {
  DashboardService as DashboardServiceAPI,
  DictTerm,
  SmarTrackCompileGINDIndicator,
} from 'projects/cm-midas-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DxChartComponent, DxChartModule } from 'devextreme-angular';
import { FormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';

export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-app-display-graph',
  standalone: true,
  imports: [DxChartModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './display-graph.component.html',
  styleUrl: './display-graph.component.scss',
})
export class DisplayGraphComponent extends OpenComponent<IndicatorStorageEntity> implements OnInit, AfterViewInit {
  showGraphDropdown = false;

  public dataSource: DataSource;
  protected indData: unknown[];
  protected chartData = [];
  protected series = [];
  protected options: SmarTrackCompile;
  protected includeLegendToggle: boolean;
  protected showAxesDropdown: boolean = false;
  protected functionCode: string;
  protected title: string = 'Graph';

  // X Axis flags
  xGrid = false;
  verticalLabels = true;
  staggeredLabels = false;
  showXLabels = true;
  yGrid = true;
  yInterlaced = true;

  // Flag to prevent recursive render calls
  private isApplyingAxisConfig = false;

  @ViewChild('chart', { static: false }) chart!: DxChartComponent;
  xAxisMargin: { bottom: number } = { bottom: 60 };

  xAxisLabelConfig: any = {
    visible: true,
    rotationAngle: 90,
    overlappingBehavior: 'rotate',
  };

  constructor(
    private dashboardServiceApi: DashboardServiceAPI,
    protected modalRef: BsModalRef,
    protected modalService: BsModalService,
    protected router: Router,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {
    super(openItemsService, modalService, router);
  }

  facilitiesWithData: DictTerm[] = [];

  valueAxes = [
    {
      name: 'default',
      position: 'left',
      valueType: 'numeric',
    },
  ];

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.initializePageTracking({ FunctionCode: this.functionCode });
    this.loadIndicatorGraph();
  }

  ngAfterViewInit() {
    // Hook into DevExtreme's drawn event
    // This fires every time the chart finishes rendering
    if (this.chart?.instance) {
      this.hookDrawnEvent();
    }
  }

  // KEY METHOD: Hook the drawn event on the chart instance
  private hookDrawnEvent(): void {
    const inst = this.chart?.instance;
    if (!inst) return;

    inst.on('drawn', () => {
      // Every time DevExtreme redraws, reapply our axis config
      // This handles legend toggle, resize, data reload, etc.
      if (!this.isApplyingAxisConfig) {
        this.applyAxisConfigToInstance();
      }
    });
  }

  // Separate method to apply config to instance without triggering re-render loop
  private applyAxisConfigToInstance(): void {
    const inst = this.chart?.instance;
    if (!inst) return;

    this.isApplyingAxisConfig = true;

    const labelConfig = {
      visible: this.showXLabels,
      rotationAngle: this.verticalLabels ? 90 : 0,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'none',
    };

    // Use the SVG DOM directly to force the transform
    // This is what DevExtreme does internally
    inst.option('argumentAxis', {
      label: labelConfig,
      margin: this.xAxisMargin,
      grid: { visible: this.xGrid },
    } as any);

    this.isApplyingAxisConfig = false;
  }

  protected getDataToStore(): string | IndicatorStorageEntity {
    return this.title;
  }

  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Graph',
      Description: 'IndicatorGraph',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'IndicatorGraph' });
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  updateXAxisLabel() {
    // Update the config object
    this.xAxisLabelConfig = {
      visible: this.showXLabels,
      rotationAngle: this.verticalLabels ? 90 : 0,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'none',
    };

    this.updateXAxisBottomMargin();

    // Apply to instance immediately
    this.applyAxisConfigToInstance();
  }

  private updateXAxisBottomMargin() {
    const labels = this.chartData?.map((d) => d?.label).filter(Boolean) ?? [];
    const longest = labels.reduce((m, s) => Math.max(m, String(s).length), 0);

    let bottom = 20;
    if (this.verticalLabels) {
      bottom = Math.min(200, Math.max(60, 8 * Math.log2(longest + 3) * 7));
    } else if (this.staggeredLabels) {
      bottom = 40;
    }
    this.xAxisMargin = { bottom };
  }

  loadIndicatorGraph(): void {
    // this.options = {
    //   Indicators: [{ OID: 59611, Name: 'AAB TEST RACE 09/08', Code: 'string' }],
    //   Facilities: {
    //     Facilities: [
    //       { OID: 1, Name: 'Midas General Hospital', Code: 'string' },
    //       { OID: 8, Name: 'Midas Health System', Code: 'string' },
    //       { OID: 9, Name: 'Midas HealthSpan', Code: 'string' },
    //       { OID: 5, Name: 'Midas Medical Center', Code: 'string' },
    //       { OID: 134, Name: 'Midas Medical Center nh', Code: 'string' },
    //       { OID: 2, Name: 'Midas Outpatient Clinic', Code: 'string' },
    //     ],
    //     AllFacilities: false,
    //   },
    //   chartTitle: 'widget 1',
    //   chartType: 'stackedarea',
    //   chartTheme: 'Dark Moon',
    //   Trend: 'Monthly',
    //   predefinedPeriod: 'Last36Months',
    //   includeLegend: true,
    // } as SmarTrackCompile;

    this.options = {
      Indicators: [
        {
          OID: 59611,
          Name: 'AAB TEST RACE 09/08',
          Code: '2024',
        },
      ],
      Facilities: {
        AllFacilities: false,
        Facilities: [
          {
            OID: 1,
            Name: 'Midas General Hospital',
            Code: 'MGH',
          },
          {
            OID: 8,
            Name: 'Midas Health System',
            Code: 'CORP',
          },
          {
            OID: 9,
            Name: 'Midas HealthSpan',
            Code: 'MHS',
          },
          {
            OID: 5,
            Name: 'Midas Medical Center',
            Code: 'MMC',
          },
          {
            OID: 134,
            Name: 'Midas Medical Center nh',
            Code: 'MMCM',
          },
          {
            OID: 2,
            Name: 'Midas Outpatient Clinic',
            Code: 'MOC',
          },
        ],
      },
      Trend: 'Monthly',
      ByFiscalYear: false,
      CurrentTypeOID: 0,
      StartDate: '01/2000',
      EndDate: '01/2026',
      NoofComparisonPeriods: 0,
      ProfileType: 'Provider',
    };

    this.includeLegendToggle = this.options.includeLegend;

    this.dashboardServiceApi.getIndicatorData(this.options).subscribe((results) => {
      this.chartData = this.buildDataForCommonChart(results);
      this.cdr.markForCheck();

      this.facilitiesWithData = this.facilities.filter((facility) => this.hasFacilityData(facility));

      this.updateXAxisBottomMargin();

      // Update the label config
      this.xAxisLabelConfig = {
        visible: this.showXLabels,
        rotationAngle: this.verticalLabels ? 90 : 0,
        overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'none',
      };

      // this.cdr.detectChanges();

      // Hook drawn event now that chart exists
      setTimeout(() => {
        this.hookDrawnEvent();
        this.applyAxisConfigToInstance();
      }, 100);
    });
  }

  get chartHeight(): number {
    const seriesCount = (this.indicators?.length || 0) * (this.facilities?.length || 0);
    if (seriesCount === 0) return 600;
    const baseHeight = 400;
    const legendItemHeight = 18;
    const totalHeight = baseHeight + seriesCount * legendItemHeight;
    return Math.min(totalHeight, 2500);
  }

  // SIMPLE toggleLegend - the drawn event handler does the heavy lifting
  toggleLegend(): void {
    this.includeLegendToggle = !this.includeLegendToggle;

    const inst = this.chart?.instance;
    if (!inst) return;

    inst.beginUpdate();
    inst.option('legend.visible', this.includeLegendToggle);
    inst.option('margin.right', this.includeLegendToggle ? 150 : 20);
    inst.endUpdate();

    // The 'drawn' event will fire after the update
    // and applyAxisConfigToInstance() will be called automatically
  }

  hasFacilityData(facility: DictTerm): boolean {
    if (!this.chartData || this.chartData.length === 0) return false;
    return this.chartData.some((record) => {
      const seriesOid = this.getSeriesOid(this.indicators[0], facility);
      const value = record[seriesOid];
      return value !== undefined && value !== null && value !== '' && value !== 0;
    });
  }

  public get indicators(): DictTerm[] {
    return this.options?.Indicators;
  }

  public get includeLegend(): boolean {
    return this.options?.includeLegend;
  }

  public get facilities(): DictTerm[] {
    return this.options?.Facilities.Facilities;
  }

  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }

  public getSeriesName(indicator: DictTerm, facility: DictTerm): string {
    return indicator.Name + ' (' + facility.Name + ')';
  }

  // private buildBarChartData(results) {
  //   let data = new Map<string, unknown>();
  //   const seriesWithData = new Set<string>(); // Track which series have data

  //   for (let indicatorData of results) {
  //     indicatorData.Values.map((v, ind) => {
  //       if (indicatorData.Labels[ind].Label !== 'Total') {
  //         let record = data.get(indicatorData.Labels[ind].Label);
  //         if (!record) {
  //           record = { label: indicatorData.Labels[ind].Label };
  //           data.set(indicatorData.Labels[ind].Label, record);
  //         }
  //         const seriesOid = this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);
  //         const value = v.Value === '' ? 0 : +v.Value;

  //         if (value !== 0) {
  //           seriesWithData.add(seriesOid); // Mark this series as having data
  //         }

  //         if (record[seriesOid]) {
  //           record[seriesOid] = record[seriesOid] + value;
  //         } else {
  //           record[seriesOid] = value;
  //         }
  //       }
  //     });
  //   }
  //   return Array.from(data.values());
  // }

  /**
   * buildDataForCommonChart - build the data object from API response
   * @param results - API response
   * @returns - data point object array
   */
  private buildDataForCommonChart(results: SmarTrackCompileGINDIndicator[]): unknown[] {
    let data = new Map<string, unknown>();

    for (let indicatorData of results) {
      indicatorData.Values.map((v, ind) => {
        if (indicatorData.Labels[ind].Label !== 'Total') {
          // Get DataSource record based on compiled indicator label
          let record = data.get(indicatorData.Labels[ind].Label);
          // If it doesn't exist, initialize record - which is a multideminsional array item using key:value pairs for each data set
          if (!record) {
            record = { label: indicatorData.Labels[ind].Label };
            data.set(indicatorData.Labels[ind].Label, record);
          }
          // Build unique key given indicator and facility OIDs
          const seriesOid = this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);
          // Set key:value pairing used for plotting series data sets
          if (record[seriesOid]) {
            record[seriesOid] = record[seriesOid] + +v.Value;
          }
          record[seriesOid] = +v.Value;
        }
      });
    }
    return Array.from(data.values());
  }
  public getSeriesOid(indicator: DictTerm, facility: DictTerm): string {
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    }
    return 'val' + indicator.OID + '-' + facility.OID;
  }

  toggleGraphDropdown() {
    this.showGraphDropdown = !this.showGraphDropdown;
  }

  public customizeTooltip(arg) {
    return {
      text: `${arg.seriesName}<br/>${
        arg.argument?.toDateString ? arg.argument?.toDateString() : arg.argument
      }<br/>${parseFloat(arg.valueText).toLocaleString()}`,
    };
  }

  selectChartType() {
    this.showGraphDropdown = false;
  }

  closeDropdown() {
    this.showGraphDropdown = false;
  }

  toggleAxesDropdown() {
    this.showAxesDropdown = !this.showAxesDropdown;
  }
}
