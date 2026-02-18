import { AfterViewInit, CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, ViewChild } from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import { DashboardService as DashboardServiceAPI, DictTerm } from 'projects/cm-midas-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DxChartModule } from 'devextreme-angular';
import { FormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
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
  protected graphTextColor: string;
  protected graphFontFamily: string;
  @ViewChild('editTitleModal') editTitleModal!: EditTitleModalComponent;

  protected graphHeaderTitle: string = '';

  constructor(
    private dashboardServiceApi: DashboardServiceAPI,
    protected modalRef: BsModalRef,
    protected modalService: BsModalService,
    protected router: Router,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute
  ) {
    super(openItemsService, modalService, router);
  }

  facilitiesWithData: DictTerm[] = []; // Add this

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.initializePageTracking({ FunctionCode: this.functionCode });
    this.loadIndicatorGraph();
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

  loadIndicatorGraph(): void {
    this.includeLegendToggle = this.options?.includeLegend;
    this.options = {
      Indicators: [
        {
          OID: 59575,
          Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Slip/Trip',
          Code: 'string',
        },
        {
          OID: 59571,
          Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Environmental',
          Code: 'string',
        },
        {
          OID: 10456,
          Name: 'C-RM-Falls Total x Location',
          Code: 'string',
        },
      ],
      Facilities: {
        Facilities: [
          {
            OID: 1,
            Name: 'Midas General Hospital',
            Code: 'string',
          },
        ],
        AllFacilities: false,
      },
      chartTitle: 'DJB 1',
      chartType: 'Bar',
      chartTheme: 'Bright',
      Trend: 'Monthly',
      predefinedPeriod: 'Last12Months',
      includeLegend: true,
    } as SmarTrackCompile;

    this.includeLegendToggle = this.options.includeLegend;

    this.dashboardServiceApi.getIndicatorData(this.options, this.options?.predefinedPeriod).subscribe((results) => {
      this.chartData = this.buildBarChartData(results);
      this.graphHeaderTitle = this.options.chartTitle;
      // Filter facilities after data loads
      this.facilitiesWithData = this.facilities.filter((facility) => this.hasFacilityData(facility));
    });
  }
  get chartHeight(): number {
    const seriesCount = (this.indicators?.length || 0) * (this.facilities?.length || 0);
    if (seriesCount === 0) return 600;

    // Calculate height needed: base chart (400px) + legend items (18px each)
    const baseHeight = 400;
    const legendItemHeight = 18;
    const totalHeight = baseHeight + seriesCount * legendItemHeight;

    // Return calculated height, capped at 2500px for performance
    return Math.min(totalHeight, 2500);
  }
  ngAfterViewInit() {
    // After data loads, verify series match
    setTimeout(() => {
      const expectedSeries: string[] = [];
      this.indicators?.forEach((indicator) => {
        this.facilities?.forEach((facility) => {
          const seriesOid = this.getSeriesOid(indicator, facility);
          expectedSeries.push(seriesOid);
        });
      });
      // Check if chartData has these fields
      if (this.chartData.length > 0) {
        const actualFields = Object.keys(this.chartData[0]).filter((k) => k !== 'label');
        const missing = expectedSeries.filter((s) => !actualFields.includes(s));
        if (missing.length > 0) {
          console.warn('Missing series in data:', missing);
        }
      }
    }, 1000);
  }
  toggleLegend(): void {
    this.includeLegendToggle = !this.includeLegendToggle;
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

  //apply the styles on the header
  getStyles() {
    return {
      color: this.graphTextColor ? this.graphTextColor : '#292e35',
      'font-family': this.graphFontFamily ? this.graphFontFamily : 'Lato',
    };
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
  private buildBarChartData(results) {
    let data = new Map<string, unknown>();
    const seriesWithData = new Set<string>(); // Track which series have data

    for (let indicatorData of results) {
      indicatorData.Values.map((v, ind) => {
        if (indicatorData.Labels[ind].Label !== 'Total') {
          let record = data.get(indicatorData.Labels[ind].Label);

          if (!record) {
            record = { label: indicatorData.Labels[ind].Label };
            data.set(indicatorData.Labels[ind].Label, record);
          }

          const seriesOid = this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);
          const value = v.Value === '' ? 0 : +v.Value;

          if (value !== 0) {
            seriesWithData.add(seriesOid); // Mark this series as having data
          }

          if (record[seriesOid]) {
            record[seriesOid] = record[seriesOid] + value;
          } else {
            record[seriesOid] = value;
          }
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
      text: `${arg.seriesName}
      <br/>${arg.argument?.toDateString ? arg.argument?.toDateString() : arg.argument}
      <br/>${parseFloat(arg.valueText).toLocaleString()}
      `,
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
