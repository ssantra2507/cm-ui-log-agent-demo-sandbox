import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { DashboardService, MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { SubSink } from 'subsink';

@Component({
  selector: '',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export abstract class BaseWidgetComponent<T> implements OnInit, OnDestroy {
  @Input()
  public gridsterItem: MidasGridsterItem;
  @Input()
  public resizeEvent: EventEmitter<MidasGridsterItem>;
  @Input()
  public editModeChangeEvent: EventEmitter<boolean>;

  private subSink = new SubSink();

  public isEditMode: boolean = false;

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
    this.subSink.sink = this.resizeEvent.subscribe((widget) => {
      if (widget === this.gridsterItem) {
        setTimeout(() => this.onResize(), 100);
      }
    });

    this.subSink.sink = this.editModeChangeEvent.subscribe((editMode) => {
      this.isEditMode = editMode;
      this.onEditModeChange();
      this.changeDetector.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  protected onResize(): void {}

  protected onEditModeChange(): void {}

  // public removeWidget(): void {
  //   this.dashboardService.removeWidget(this.gridsterItem);
  // }
}
