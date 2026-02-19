import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import CustomStore from 'devextreme/data/custom_store'; // ← ADDED
import {
  DashboardService as DashboardServiceAPI,
  DictTerm,
  SmarTrackCompileGINDIndicator,
} from 'projects/cm-midas-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DxChartComponent, DxChartModule } from 'devextreme-angular';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { chartThemes } from 'src/cm-dashboard/cm-dashboard';
import { CommonModule } from '@angular/common';
import { lastValueFrom } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { NgxSpinnerService } from 'ngx-spinner';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { EditTitleModalComponent, EditTitleModalData } from './edit-title-modal/edit-title-modal.component';

export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-app-display-graph',
  standalone: true,
  imports: [DxChartModule, FormsModule, ReactiveFormsModule, CommonModule, EditTitleModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './display-graph.component.html',
  styleUrl: './display-graph.component.scss',
})
export class DisplayGraphComponent extends OpenComponent<IndicatorStorageEntity> implements OnInit {
  showGraphDropdown = false;

  protected graphTextColor: string;
  protected graphFontFamily: string;
  @ViewChild('editTitleModal') editTitleModal!: EditTitleModalComponent;

  protected graphHeaderTitle: string = '';
  public dataSource: DataSource;
  protected indData: unknown[];
  protected chartData = [];
  protected series = [];
  protected options: SmarTrackCompile;
  protected includeLegendToggle: boolean = false;
  protected showAxesDropdown: boolean = false;
  protected functionCode: string;
  protected title: string = 'Graph';
  protected showPalettePopover: boolean = false;
  protected graphTitle: string = 'Graph';

  // X Axis flags
  protected xGrid = false;
  protected verticalLabels = false;
  protected staggeredLabels = false;
  protected showXLabels = true;
  protected yGrid = true;
  protected yInterlaced = true;

  // Flag to prevent recursive render calls
  private isApplyingAxisConfig = false;

  @ViewChild('chart', { static: false }) chart!: DxChartComponent;
  xAxisMargin: { bottom: number } = { bottom: 60 };

  xAxisLabelConfig = {
    visible: true,
    rotationAngle: 0,
    overlappingBehavior: 'hide',
  };
  graphPayload: SmarTrackCompile;

  constructor(
    private dashboardServiceApi: DashboardServiceAPI,
    protected modalRef: BsModalRef,
    protected modalService: BsModalService,
    protected router: Router,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
    private spinner: NgxSpinnerService,
    private dashboardService: DashboardService
  ) {
    super(openItemsService, modalService, router);
    this.subSink.sink = this.dashboardService.graphPayload$.subscribe((payload) => {
      this.graphPayload = payload;
    });
  }

  facilitiesWithData: DictTerm[] = [];
  showPaletteDropdown: boolean = false;
  chartThemes: ISymplDropdownOption[] = chartThemes.sort((a, b) => a.text.localeCompare(b.text));
  chartPalette = this.chartThemes[0].key;

  ngOnInit(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.initializePageTracking({ FunctionCode: this.functionCode });
    this.getData();
  }

  // Separate method to apply config to instance without triggering re-render loop
  private applyAxisConfigToInstance(): void {
    const inst = this.chart?.instance;
    if (!inst) return;

    this.isApplyingAxisConfig = true;

    const labelConfig = {
      visible: this.showXLabels,
      rotationAngle: this.verticalLabels ? 90 : 0,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'hide', // ← FIX: was 'none'
    };
    /* eslint-disable @typescript-eslint/no-explicit-any */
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
    this.graphTitle = this.graphPayload.Indicators.length === 1 ? this.graphPayload.Indicators[0].Name : '';
    this.updateMyFooter({
      description: this.graphTitle,
    });
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  updateXAxisLabel() {
    this.xAxisLabelConfig = {
      visible: this.showXLabels,
      rotationAngle: this.verticalLabels ? 90 : 0,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'hide',
    };

    this.updateXAxisBottomMargin();
    this.applyAxisConfigToInstance();
  }

  private updateXAxisBottomMargin() {
    /* eslint-disable @typescript-eslint/no-unsafe-return */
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

  openEditTitleModel(): void {
    // Set initial data for the modal
    this.editTitleModal.initialData = {
      titleText: this.graphHeaderTitle || '',
      textColor: this.graphTextColor || '#292e35',
      fontFamily: this.graphFontFamily || 'Lato',
    };

    // Load the data into the form
    this.editTitleModal.ngOnInit();

    // Open the modal
    this.editTitleModal.open();
  }

  onTitleSaved(data: EditTitleModalData): void {
    // Update the graph with new values
    this.graphHeaderTitle = data.titleText;
    this.graphTextColor = data.textColor;
    this.graphFontFamily = data.fontFamily;
  }
  public getData(): void {
    this.options = this.graphPayload;
    this.dataSource = new DataSource({
      store: new CustomStore({
        load: () => {
          return lastValueFrom(
            this.dashboardServiceApi.getIndicatorData(this.options, this.options?.predefinedPeriod).pipe(
              map((results) => {
                console.log('results: ', results);
                const processedData = this.buildDataForCommonChart(results);
                return processedData;
              }),
              tap((results) => {
                this.indData = results;
              })
            )
          );
        },

        loadMode: 'raw',
      }),
      paginate: false,
    });
    this.cdr.markForCheck();
    this.spinner.hide();
  }

  get chartHeight(): number {
    const seriesCount = (this.indicators?.length || 0) * (this.facilities?.length || 0);
    if (seriesCount === 0) return 600;
    const baseHeight = 400;
    const legendItemHeight = 18;
    const totalHeight = baseHeight + seriesCount * legendItemHeight;
    return Math.min(totalHeight, 2500);
  }

  toggleLegend(): void {
    this.includeLegendToggle = !this.includeLegendToggle;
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

  togglePaletteDropdown(): void {
    this.showPaletteDropdown = !this.showPaletteDropdown;
  }

  closePaletteDropdown(): void {
    this.showPaletteDropdown = false;
  }

  applyTheme(paletteName: string): void {
    this.chartPalette = paletteName;
    this.closePaletteDropdown();
  }

  customizeLegendItems = (items) => {
    return items.length > 14 ? [] : items;
  };
}
