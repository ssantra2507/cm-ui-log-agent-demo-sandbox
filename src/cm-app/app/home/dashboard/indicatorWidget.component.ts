import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ViewChild, ViewEncapsulation } from '@angular/core';
import { DxChartComponent, DxPieChartComponent, DxPolarChartComponent } from 'devextreme-angular';
import DataSource from 'devextreme/data/data_source';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DashboardService } from 'src/cm-services/app/dashboard.service';

@Component({
  selector: 'cm-indicator-widget',
  templateUrl: './indicatorWidget.component.html',
  styleUrls: ['../../app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class IndicatorWidgetComponent {
  public dataSource: DataSource;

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
  protected indData: unknown[];

  @ViewChild('dxChartComponent')
  private indicatorChart: DxChartComponent | DxPieChartComponent | DxPolarChartComponent;

  constructor(
    changeDetector: ChangeDetectorRef,
    dashboardService: DashboardService,
    private modalService: BsModalService
  ) {}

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
}
