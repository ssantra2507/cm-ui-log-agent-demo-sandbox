import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  ViewChild,
} from '@angular/core';
import { DxChartComponent, DxPieChartComponent, DxPolarChartComponent } from 'devextreme-angular';
import CustomStore from 'devextreme/data/custom_store';
import DataSource from 'devextreme/data/data_source';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, SmarTrackCompileGINDIndicator } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { map, tap } from 'rxjs/operators';
import { BaseWidgetComponent } from './basewidget.component';

@Component({
  selector: 'cm-indicator-widget',
  templateUrl: './indicatorWidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorWidgetComponent extends BaseWidgetComponent<SmarTrackCompile> implements OnInit {
  public dataSource: DataSource;

  public smartrackCompileGIndInput: SmarTrackCompileGINDInput;
  public indicatorData: SmarTrackCompileGINDIndicator[];

  public toolbarItems = [
    {
      key: 'downloadImage',
      icon: 'si-download',
    },
    {
      key: 'downloadData',
      icon: 'si-sheet',
    },
  ];

  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }

  public get indicators(): DictTerm[] {
    return this.options?.Indicators;
  }

  public get isCommonChart(): boolean {
    return !this.isPieChart && !this.isPolarChart;
  }

  public get isPieChart(): boolean {
    return this.options?.chartType === 'pie' || this.options?.chartType === 'doughnut';
  }

  public get isPolarChart(): boolean {
    return this.options?.chartType?.startsWith('Polar_');
  }
  protected indData: unknown[];

  @ViewChild('dxChartComponent')
  private indicatorChart: DxChartComponent | DxPieChartComponent | DxPolarChartComponent;

  constructor(
    changeDetector: ChangeDetectorRef,
    dashboardService: DashboardService,
    private dashboardServiceApi: DashboardServiceAPI,
    private modalService: BsModalService
  ) {
    super(changeDetector, dashboardService);
  }
  ngOnInit(): void {
    super.ngOnInit();
    this.getData();
  }
  /** Method to get the Indicator data based on the options selected */
  public getData(): void {
    // Subscribe first, then set to store?
    this.subSink.sink = this.dashboardServiceApi
      .getIndicatorData(this.options, this.options?.predefinedPeriod)
      .subscribe((response) => {
        if (response) {
          this.indicatorData = response;
          console.log('indicatorData: ', response);
        }
      });

    // This does not execute getIndicatorData api
    this.dataSource = new DataSource({
      store: new CustomStore({
        load: () =>
          this.dashboardServiceApi
            .getIndicatorData(this.options, this.options?.predefinedPeriod)
            .pipe(
              map((results) => {
                if (this.isCommonChart || this.isPieChart) {
                  return this.buildDataForCommonChart(results);
                } else if (this.isPolarChart) {
                  return this.buildDataForPolarChart(results);
                }
              }),
              tap((results) => {
                this.indData = results;
              })
            )
            .toPromise(),

        loadMode: 'raw',
      }),
      paginate: false,
    });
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
        if (v.Value && indicatorData.Labels[ind].Label !== 'Total') {
          let record = data.get(indicatorData.Labels[ind].Label);

          if (!record) {
            record = { label: indicatorData.Labels[ind].Label };

            data.set(indicatorData.Labels[ind].Label, record);
          }

          if (record[`val${indicatorData.Indicator.OID}`]) {
            record[`val${indicatorData.Indicator.OID}`] = record[`val${indicatorData.Indicator.OID}`] + +v.Value;
          }

          record[`val${indicatorData.Indicator.OID}`] = +v.Value;
        }
      });
    }
    return Array.from(data.values());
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

  protected onResize(): void {
    this.indicatorChart?.instance?.render();
  }

  protected onEditModeChange(): void {
    setTimeout(() => {
      this.indicatorChart?.instance?.render();
    }, 50);
  }

  public customizeTooltip(arg) {
    return {
      text: `${arg.argument?.toDateString ? arg.argument?.toDateString() : arg.argument}
      <br/>${parseFloat(arg.valueText).toLocaleString()}<br/><br/>${arg.seriesName}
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

  /** Methhod to change the Indicator Settings and save them */
  private onSettingsClick(): void {
    /* TO DO - Tie in new way of updating widget settings
    const modalOptions = Utilities.getModalOptions<IndicatorWidgetSettingsComponent>(
      {
        isEditMode: true,
        indicatorWidgetSettingModel: this.options,
      },
      'patient-lookup-modal'
    );
    let bsModalRef = this.modalService.show(IndicatorWidgetSettingsComponent, modalOptions);

    const finishedSubscriber = bsModalRef.content.savedSettings.subscribe(() => {
      if (bsModalRef.content?.savedSettings) {
        this.options = bsModalRef.content.indicatorWidgetSettingModel;
        this.getData();
        this.indicatorChart?.instance?.refresh();
        this.changeDetector.detectChanges();
      }
      finishedSubscriber.unsubscribe();
    });
    */
  }

  public toolbarMenuSelected(event: CustomEvent): void {
    switch (event.detail) {
      case 'downloadImage': {
        this.indicatorChart?.instance?.exportTo(this.getChartTitle(), 'png');
        break;
      }
      case 'downloadData': {
        Utilities.exportCSVFile(this.indData, this.getChartTitle());
        break;
      }
      case 'settings': {
        this.onSettingsClick();
        break;
      }
      case 'removeWidget': {
        this.removeWidget();
        break;
      }
    }
  }
}
