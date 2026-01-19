import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input } from '@angular/core';
import { MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { IndicatorWidgetComponent } from './indicatorWidget.component';

@Component({
  selector: 'cm-widget-dynamic',
  templateUrl: './dynamicwidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [IndicatorWidgetComponent],
})
export class DynamicWidgetComponent {
  @Input()
  public gridsterItem: MidasGridsterItem;
  @Input()
  public resizeEvent: EventEmitter<MidasGridsterItem>;
}
