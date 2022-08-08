import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService, WidgetOption, WidgetType } from 'src/cm-services/app/dashboard.service';
import { IndicatorWidgetSettingsComponent } from './indicatorWidgetSettings.component';

/** Component Declarator for Settings component */
@Component({
  selector: 'cm-add-widget',
  templateUrl: './addwidget.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for Settings component */
export class AddWidgetComponent implements OnInit {
  public widgetsList: Array<WidgetOption>;
  public selectedWidgetType: WidgetType;
  public selectedWidgetOptions: unknown;
  public formSaved = false;
  private rssFeed: DictTerm;
  public widgetSettingModel: SmarTrackCompile;

  @ViewChild(IndicatorWidgetSettingsComponent) indicatorWidgetSetting: IndicatorWidgetSettingsComponent;

  constructor(
    private settingsRef: BsModalRef,
    private helpService: HelpService,
    private dashboardService: DashboardService,
    private changeDetector: ChangeDetectorRef
  ) {}

  /** Initialize current instance */
  ngOnInit() {
    this.widgetsList = this.dashboardService.getWidgetsList();
    if (this.selectedWidgetOptions) {
      this.widgetSettingModel = this.selectedWidgetOptions;
    }
  }

  /** Close Settings panel */
  public close(): void {
    this.settingsRef.hide();
  }

  public save(): void {
    this.formSaved = true;
    switch (this.selectedWidgetType) {
      case 'RssWidgetComponent':
        this.selectedWidgetOptions = this.rssFeed;
        break;
      case 'IndicatorWidgetComponent':
        this.selectedWidgetOptions = this.indicatorWidgetSetting?.setIndicatorWidgetModel();
        break;
    }
    this.close();
  }

  /** Loads Help Documentation*/

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
  /** Validates the Widget Setting form and disable the OK button if the Widget Setting Form is  not Valid */
  public disableOK(): boolean {
    if (this.selectedWidgetType === null || this.selectedWidgetType === undefined) {
      return true;
    } else if (
      this.selectedWidgetType === 'IndicatorWidgetComponent' &&
      !this.indicatorWidgetSetting?.widgetSettingForm?.touched
    ) {
      return true;
    } else if (this.indicatorWidgetSetting?.widgetSettingForm?.status === 'INVALID') {
      return true;
    }
  }
  /** Monitor the Widget Type Selector to disable Ok button if the widget setting form is not valid  */
  public onWidgetTypeChange() {
    this.changeDetector.detectChanges();
    this.disableOK();
  }
}
