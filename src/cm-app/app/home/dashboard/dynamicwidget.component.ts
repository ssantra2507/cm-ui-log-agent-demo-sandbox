import { ChangeDetectionStrategy, Component, EventEmitter, Input, ViewEncapsulation } from '@angular/core';
import { MidasGridsterItem } from 'src/cm-services/app/dashboard.service';

@Component({
  selector: 'cm-widget-dynamic',
  templateUrl: './dynamicWidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class DynamicWidgetComponent {
  @Input()
  public gridsterItem: MidasGridsterItem;
  @Input()
  public resizeEvent: EventEmitter<MidasGridsterItem>;
  @Input()
  public editModeChangeEvent: EventEmitter<boolean>;
}
