import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { DashboardService, MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { SubSink } from 'subsink';

@Component({
  selector: '',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export abstract class BaseWidgetComponent<T> implements OnInit, OnDestroy {
  @Input()
  public gridsterItem: MidasGridsterItem;
  @Input()
  public resizeEvent: EventEmitter<MidasGridsterItem>;

  public subSink = new SubSink();

  public editToolbarItems = [
    {
      key: 'settings',
      icon: 'si-settings',
    },
    {
      key: 'removeWidget',
      icon: 'si-trash',
    },
  ];

  public get options(): T {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return JSON.parse(this.gridsterItem.options) ?? {};
    } catch {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return JSON.parse('{}') ?? {};
    }
  }

  public set options(value: T) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.gridsterItem.options = JSON.stringify(value as any);
  }

  constructor(protected changeDetector: ChangeDetectorRef, protected dashboardService: DashboardService) {}

  ngOnInit(): void {
    console.log('gridsterItem: ', this.gridsterItem);
    this.subSink.sink = this.resizeEvent.subscribe((widget) => {
      if (widget === this.gridsterItem) {
        setTimeout(() => this.onResize(), 100);
      }
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  protected onResize(): void {}

  public removeWidget(): void {
    this.dashboardService.removeWidget(this.gridsterItem);
  }
}
