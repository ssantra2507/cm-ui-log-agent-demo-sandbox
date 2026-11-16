import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  OnInit,
  ViewChild,
} from '@angular/core';

import DataSource from 'devextreme/data/data_source';
import CustomStore from 'devextreme/data/custom_store';
import { DxChartComponent, DxChartModule } from 'devextreme-angular/ui/chart';
import { DxPieChartComponent, DxPieChartModule } from 'devextreme-angular/ui/pie-chart';
import { DxPolarChartComponent, DxPolarChartModule } from 'devextreme-angular/ui/polar-chart';
import { DictTerm, SmarTrackCompileGINDIndicator } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { map, tap } from 'rxjs/operators';
import { lastValueFrom } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MONTH_MAP, QUARTER_MAP } from 'src/cm-reporting/indicator-landing/display-graph/graph.constants';
import { BaseWidgetComponent } from './basewidget.component';

@Component({
  selector: 'cm-indicator-widget',
  templateUrl: './indicatorWidget.component.html',
  styleUrls: ['./indicatorWidget.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [DxChartModule, DxPieChartModule, DxPolarChartModule],
})
export class IndicatorWidgetComponent extends BaseWidgetComponent<SmarTrackCompile> implements OnInit {
  public dataSource: DataSource;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  chartDataSource: any = {};

  public smartrackCompileGIndInput: SmarTrackCompileGINDInput;
  public indicatorData: SmarTrackCompileGINDIndicator[];

  // eslint-disable-next-line no-undef
  @ViewChild('modalRemoveWidget') modalRefRemoveWidget!: ElementRef<HTMLSymplModalElement>;

  public toolbarItems = [
    /* Removing for initial deployment, but retaining logic for future consideration
    {
      key: 'downloadImage',
      icon: 'si-download',
    },
    {
      key: 'downloadData',
      text: 'Export',
      icon: 'si-file-input',
    },
    */
  ];

  public get chartTitle(): string {
    return this.options?.chartTitle;
  }

  public get includeLegend(): boolean {
    return this.options?.includeLegend;
  }

  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }

  public get indicators(): DictTerm[] {
    return this.options?.Indicators;
  }

  // facilities array is not returned from base options getter since it may need to be manipulated for charting purposes
  public facilities: DictTerm[];

  public get isCommonChart(): boolean {
    return this.dashboardService.isCommonChart(this.options?.chartType);
  }

  public get isPieChart(): boolean {
    return this.dashboardService.isPieChart(this.options?.chartType);
  }

  public get isPolarChart(): boolean {
    return this.dashboardService.isPolarChart(this.options?.chartType);
  }
  protected indData: unknown[];

  @ViewChild('dxChartComponent')
  private indicatorChart: DxChartComponent | DxPieChartComponent | DxPolarChartComponent;

  constructor(
    changeDetector: ChangeDetectorRef,
    dashboardService: DashboardService,
    private dashboardServiceApi: DashboardServiceAPI,
    private toastService: ToastNotificationService
  ) {
    super(changeDetector, dashboardService);
  }
  ngOnInit(): void {
    super.ngOnInit();
    this.getData();
  }

  public getData(): void {
    this.facilities = this.options?.Facilities?.Facilities;

    this.dataSource = new DataSource({
      store: new CustomStore({
        load: () => {
          return lastValueFrom(
            this.dashboardServiceApi.getIndicatorData(this.options, this.options?.predefinedPeriod).pipe(
              map((results) => {
                if (this.isCommonChart || this.isPieChart) {
                  const processedData = this.buildDataForCommonChart(results);
                  return processedData;
                } else if (this.isPolarChart) {
                  const processedData = this.buildDataForPolarChart(results);
                  return processedData;
                }
              }),
              tap((results) => {
                this.indData = results;
                // Trigger change detection after data is loaded to re-render series if facilities were modified
                this.changeDetector.markForCheck();
              })
            )
          );
        },

        loadMode: 'raw',
      }),
      paginate: false,
    });
    // Leaving console log in place in case needed for future troubleshooting, but commenting out for now to prevent performance issues with large data sets
    // console.log(this.dataSource);
    // Trigger change detection for OnPush strategy
    this.changeDetector.markForCheck();
  }

  /**
   * buildDataForCommonChart - build the data object from API response
   * @param results - API response
   * @returns - data point object array
   */
  private buildDataForCommonChart(results: SmarTrackCompileGINDIndicator[]): unknown[] {
    let data = new Map<string, unknown>();
    let facilitiesModified = false;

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
          // If Facility object is not available, insert default 'all facilities' into facilities array if it doesn't already exist to ensure series is captured in charting, and use default for series OID and name generation
          if (!indicatorData.Facility) {
            if (!this.facilities) {
              this.facilities = [];
            }
            if (!this.facilities.some((f) => f.OID === 0)) {
              this.facilities.push({ OID: 0, Name: 'All Facilities' });
              facilitiesModified = true;
            }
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

    // If facilities were modified during data processing, trigger change detection
    if (facilitiesModified) {
      this.changeDetector.markForCheck();
    }

    // Sort chronologically by the period each label represents so bars/lines
    // render in time order (fixes month-name labels sorting alphabetically).
    return Array.from(data.values()).sort((a, b) => {
      const labelA = (a as Record<string, unknown>).label as string;
      const labelB = (b as Record<string, unknown>).label as string;
      return this.getChronologicalKey(labelA) - this.getChronologicalKey(labelB);
    });
  }

  /**
   * getChronologicalKey - derive a numeric sort key from a period label so
   * labels order chronologically instead of alphabetically.
   *
   * Handles every Trend granularity:
   * - Daily/Weekly/Biweekly: "yyyy/mm/dd" (or "yyyy-mm-dd") - already numeric
   * - Monthly: "Apr 2025" / "April 2025"
   * - Quarterly: "Q1 2025", "Q1 2025 (FY)", "Jan-Mar 2025"
   * - Semiannually: "First Half 2025" / "Second Half 2025"
   * - Annually: "2025", "Annual", "Jan-Dec"
   *
   * Key scale is year*10000 + month*100 + day; word-based trends leave day at 0.
   * All labels in a single chart share one Trend, so the two shapes never mix.
   * Unrecognized labels sort last (stable) rather than throwing.
   * @param label - the period label to derive a sort key from
   * @returns - numeric chronological sort key
   */
  private getChronologicalKey(label: string): number {
    if (!label) {
      return Number.MAX_SAFE_INTEGER;
    }

    const clean = label.replace(/\(FY\)$/i, '').trim();

    // Daily / Weekly / Biweekly - fully numeric "yyyy/mm/dd" or "yyyy-mm-dd"
    const ymd = clean.match(/^(\d{4})[/\-](\d{1,2})[/\-](\d{1,2})$/);
    if (ymd) {
      return +ymd[1] * 10000 + +ymd[2] * 100 + +ymd[3];
    }

    // Word-based trends: "Apr 2025", "Q1 2025", "First Half 2025", "Jan-Mar 2025", "2025"
    const year = +(clean.match(/\b(\d{4})\b/)?.[1] ?? 0);
    const period = clean.replace(/\b\d{4}\b/, '').trim();

    let periodIndex = 0; // annual / bare-year stays 0
    const monthIdx = MONTH_MAP[period];
    if (monthIdx != null) {
      periodIndex = monthIdx;
    } else {
      const quarterIdx = QUARTER_MAP[period];
      if (quarterIdx != null) {
        periodIndex = quarterIdx;
      } else if (period === 'First Half') {
        periodIndex = 1;
      } else if (period === 'Second Half') {
        periodIndex = 7;
      } else if (period.includes('-')) {
        periodIndex = MONTH_MAP[period.split('-')[0]] ?? 0;
      }
    }

    return year * 10000 + periodIndex * 100;
  }

  /**
   * buildDataForPolarChart - build the data object from API response
   * @param results - API response
   * @returns - data point object array
   */
  private buildDataForPolarChart(results: SmarTrackCompileGINDIndicator[]): unknown[] {
    //get the processed data same as common chart
    let rawData = [...this.buildDataForCommonChart(results)];
    //monthlyDataMap will contains the unique month name for which data points are available
    let monthlyDataMap: Map<string, { [key: string]: string | number }> = new Map();
    //loop through the data points
    rawData.forEach((item: { label: string }) => {
      let month = item?.label.split(' ')[0];
      // check if key exist then add the property which are of number type to property of map entry
      //set the modified object again in the Map
      if (monthlyDataMap.get(month)) {
        let monthlyData = monthlyDataMap.get(month);
        Object.keys(item).forEach((key) => {
          if (typeof item[key] === 'number') {
            monthlyData[key] = (monthlyData[key].toString() || '0') + item[key];
          }
        });
        monthlyDataMap.set(month, monthlyData);
      } else {
        //else make a new entry for the Map
        let monthlyData = { arg: month, ...item };
        delete monthlyData?.label;
        monthlyDataMap.set(month, monthlyData);
      }
    });
    return [...monthlyDataMap.values()];
  }

  public customizeTooltip(arg) {
    return {
      text: `${arg.seriesName}
      <br/>${arg.argument?.toDateString ? arg.argument?.toDateString() : arg.argument}
      <br/>${parseFloat(arg.valueText).toLocaleString()}
      `,
    };
  }

  public getChartTitle(): string {
    if (this.options?.chartTitle) {
      return this.options?.chartTitle;
    } else {
      return this.options?.Indicators?.length === 1 ? this.options?.Indicators[0]?.Name : 'Multiple Indicators';
    }
  }

  public getSeriesOid(indicator: DictTerm, facility: DictTerm = { OID: 0, Name: 'All Facilities' }): string {
    return 'val' + indicator.OID + '-' + facility.OID;
  }

  public getSeriesName(indicator: DictTerm, facility: DictTerm = { OID: 0, Name: 'All Facilities' }): string {
    return indicator.Name + ' (' + facility.Name + ')';
  }

  /** Method to change the Indicator Settings and save them */
  private onSettingsClick(): void {
    // Invoke Edit Widget Subject
    this.dashboardService.openWidgetDefinition(this.options);
  }

  /** Method to remove widget */
  public onRemoveClick(): void {
    this.modalOpenRemoveWidget();
  }

  /** REMOVE WIDGET MODAL Methods */
  /** opens Remove Widget modal */
  modalOpenRemoveWidget() {
    this.modalRefRemoveWidget.nativeElement.open();
  }
  /** closes Remove Widget modal */
  modalCancelRemoveWidget() {
    this.modalRefRemoveWidget.nativeElement.close();
  }
  /** removes selected widget */
  modalConfirmRemoveWidget() {
    this.dashboardService.removeWidget(this.gridsterItem);
    // Display toast
    this.toastService.genericToast(
      'Widget deleted',
      '"' + this.chartTitle + '" was successfully removed from the dashboard.',
      'success'
    );
    this.modalRefRemoveWidget.nativeElement.close();
  }

  /** To implement drill down, add (onPointClick)="onPointClick($event)" to <dx-chart> element (future implementation)
   * @param event is the trigger event where event.target.data can be used to retrieve data series record.
   * extract Indicator and Facility OIDs from index and call API for Cache 'ServerMethods.SmarTrackCompileDrillDown'
   */
  onPointClick(event: CustomEvent) {
    console.log(event);
  }

  /** Toolbar select options - NOTE: 'downloadImage' and 'downloadData' not available at this time but retained in case future implementation is desired. */
  public toolbarMenuSelected(event: CustomEvent): void {
    switch (event.detail) {
      case 'downloadImage': {
        this.indicatorChart?.instance?.exportTo(this.chartTitle, 'png');
        break;
      }
      case 'downloadData': {
        Utilities.exportCSVFile(this.indData, this.chartTitle);
        break;
      }
      case 'settings': {
        this.onSettingsClick();
        break;
      }
      case 'remove': {
        this.onRemoveClick();
        break;
      }
    }
  }
}
