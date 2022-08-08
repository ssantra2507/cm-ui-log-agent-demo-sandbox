import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ajaxSetup } from '@devexpress/analytics-core/analytics-utils';
import { ActionId } from 'devexpress-reporting/designer/actions/actionId';
import { ReportDesignerElements } from 'devexpress-reporting/designer/utils/reportDesignerElements';
import { AsyncExportApproach } from 'devexpress-reporting/dx-webdocumentviewer';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReportsService } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/public-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';

export interface ReportStorageEntity extends PillEntity {
  reportOID: number;
  reportName: string;
}

/** component declaration for the home component. */
@Component({
  selector: 'cm-report-designer',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reportdesigner.component.html',
  styleUrls: [
    '../../../node_modules/jquery-ui/themes/base/all.css',
    '../../../node_modules/devextreme/dist/css/dx.light.css',
    '../../../node_modules/@devexpress/analytics-core/dist/css/dx-analytics.common.css',
    '../../../node_modules/@devexpress/analytics-core/dist/css/dx-analytics.light.css',
    '../../../node_modules/devexpress-reporting/dist/css/dx-webdocumentviewer.css',
    '../../../node_modules/devexpress-reporting/dist/css/dx-reportdesigner.css',
    '../../../node_modules/@devexpress/analytics-core/dist/css/dx-querybuilder.css',
    './reportdesigner.component.scss',
  ],
})
/** Properties for the Home Page */
export class ReportDesignerComponent extends OpenComponent<ReportStorageEntity> implements OnInit, OnDestroy {
  public hostUrl: string;

  public storedData: ReportStorageEntity = { isDirty: false, reportOID: 0, reportName: '' };

  constructor(
    private authenticationService: AuthenticationService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    private reportService: ReportsService,
    private route: ActivatedRoute,
    protected router: Router,
    environmentService: EnvironmentService
  ) {
    super(openItemsService, modalService, router);
    ajaxSetup.ajaxSettings = { headers: { Authorization: 'Bearer ' + environmentService.Config.ApiToken, NoData: '' } };
    AsyncExportApproach(true);
    this.hostUrl = environmentService.Config.ApiUrl + '/';
  }

  /** Initialize Home Page */
  ngOnInit() {
    this.storedData.reportOID = +this.route.snapshot.paramMap.get('reportOID');
    this.initializePageTracking();
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.authenticationService.isUserLoggedIn()) {
      this.saveDataToSessionStorage();
    }
  }

  async initializePageTracking() {
    const route = `/reports/designer/${this.storedData.reportOID}`;

    const fromStorage = this.getOrInitializePill({
      Name: this.storedData.reportOID.toString(),
      Description: 'Edit Report',
      Route: route,
      componentKey: `Designer${this.storedData.reportOID.toString()}`,
    });

    if (fromStorage) {
      this.storedData = this.getStoredData() ?? this.storedData;
    } else {
      this.storedData.reportName = (await this.reportService.getWebReport(this.storedData.reportOID).toPromise()).Name;
    }

    this.updateMyFooter({ name: this.storedData.reportName });

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });
  }

  protected getDataToStore() {
    return this.storedData;
  }

  public onReportTabClosing(event): void {
    event.args.Handled = true;
  }

  public onCustomizeMenuActions(event): void {
    let action = event.args.GetById(ActionId.NewReport);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.NewReportViaWizard);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.SaveAs);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.OpenReport);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.Localization);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.Exit);
    if (action) {
      action.visible = false;
    }
    action = event.args.GetById(ActionId.Preview);
    if (action) {
      action.visible = true;
    }
    action = event.args.GetById(ActionId.Save);
    if (action) {
      action.container = 'toolbar';
    }
    action = event.args.GetById(ActionId.ReportWizard);
    if (action) {
      action.container = 'toolbar';
    }
  }

  public onCustomizeElements(event): void {
    let action = event.args.GetById(ReportDesignerElements.MenuButton);
    if (action) {
      event.args.Elements.splice(event.args.Elements.indexOf(action), 1);
    }
  }
}
