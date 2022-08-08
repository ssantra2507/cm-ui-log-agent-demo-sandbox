import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ViewEncapsulation } from '@angular/core';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { BaseWidgetComponent } from './basewidget.component';

@Component({
  selector: 'cm-whitespace-widget',
  templateUrl: './whitespaceWidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WhitespaceWidgetComponent extends BaseWidgetComponent<null> {
  constructor(changeDetector: ChangeDetectorRef, dashboardService: DashboardService) {
    super(changeDetector, dashboardService);
  }
}
