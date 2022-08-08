import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ajaxSetup } from '@devexpress/analytics-core/analytics-utils';
import { AsyncExportApproach, ExportFormatID } from 'devexpress-reporting/dx-webdocumentviewer';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
import { ReportsService } from 'projects/cm-midas-api/api/api';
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
  selector: 'cm-report-viewer',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reportviewer.component.html',
  styleUrls: [
    '../../../node_modules/jquery-ui/themes/base/all.css',
    '../../../node_modules/devextreme/dist/css/dx.light.css',
    '../../../node_modules/@devexpress/analytics-core/dist/css/dx-analytics.common.css',
    '../../../node_modules/@devexpress/analytics-core/dist/css/dx-analytics.light.css',
    '../../../node_modules/devexpress-reporting/dist/css/dx-webdocumentviewer.css',
    './reportviewer.component.scss',
  ],
})
/** Properties for the Home Page */
export class ReportViewerComponent extends OpenComponent<ReportStorageEntity> implements OnInit, OnDestroy {
  public hostUrl: string;

  private parameters: ReporTrackReportParameter[];
  public storedData: ReportStorageEntity = { isDirty: false, reportOID: 0, reportName: '' };

  constructor(
    private authenticationService: AuthenticationService,
    private route: ActivatedRoute,
    private reportService: ReportsService,
    environmentService: EnvironmentService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    router: Router
  ) {
    super(openItemsService, modalService, router);

    this.storedData.reportOID = +this.route.snapshot.paramMap.get('reportOID');

    if (this.router.getCurrentNavigation()?.extras?.state) {
      //only when navigating directly
      this.parameters = this.router.getCurrentNavigation()?.extras?.state?.parameters;
      this.sessionStorage.setItem(`ReportPreview${this.storedData.reportOID}`, this.parameters);
    } else {
      //when re-activating pill
      //we have to load it here separately form normal store data approach because in oninit it will be too late
      this.parameters = this.sessionStorage.getItemAsValue<ReporTrackReportParameter[]>(
        `ReportPreview${this.storedData.reportOID}`,
        []
      );
    }

    ajaxSetup.ajaxSettings = {
      headers: {
        Authorization: 'Bearer ' + environmentService.Config.ApiToken,
        Parameters: JSON.stringify(this.parameters),
      },
    };

    AsyncExportApproach(true);

    this.hostUrl = environmentService.Config.ApiUrl + '/';
  }

  ngOnInit() {
    this.initializePageTracking();
  }

  /** Destroy method clears anything that needs to go away when the page closes */
  ngOnDestroy() {
    if (this.authenticationService.isUserLoggedIn()) {
      this.saveDataToSessionStorage();
    }
  }

  async initializePageTracking() {
    const route = `/reports/viewer/${this.storedData.reportOID}`;

    const pillParams = {
      Name: this.storedData.reportOID.toString(),
      Description: 'View Report',
      Route: route,
      componentKey: `Viewer${this.storedData.reportOID.toString()}`,
    };

    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.storedData = this.getStoredData() ?? this.storedData;
    } else {
      this.storedData.reportName = (await this.reportService.getWebReport(this.storedData.reportOID).toPromise()).Name;
    }

    pillParams.Name = this.storedData.reportName;

    this.updateMyFooter({ name: pillParams.Name });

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

  public onCustomizeExport(event): void {
    event.args.HideFormat(ExportFormatID.MHT);
    event.args.HideFormat(ExportFormatID.RTF);
    event.args.HideFormat(ExportFormatID.XLS);
    event.args.HideFormat(ExportFormatID.HTML);
  }
}
