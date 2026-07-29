import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CriticalEventScanComponent } from '../critical-event-scan/critical-event-scan.component';
import { MissingDataScanComponent } from '../missing-data-scan/missing-data-scan.component';

export interface DataScanStorageEntity extends PillEntity {
  Title: string;
  activeTab: string;
}

const TAB_FUNCTION_CODES: Record<string, MidasFunctions> = {
  'Critical Events': 'URCES' as MidasFunctions,
  'Missing Data': 'URMDS' as MidasFunctions,
};

const FUNCTION_CODE_TABS: Record<string, string> = {
  URCES: 'Critical Events',
  URMDS: 'Missing Data',
};

@Component({
  selector: 'cm-data-scan',
  templateUrl: './data-scan.component.html',
  styleUrls: ['./data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    CriticalEventScanComponent,
    MissingDataScanComponent,
  ],
})
export class DataScanComponent
  extends OpenComponent<DataScanStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'Data Scan';
  functionCode: MidasFunctions;
  activeTab = 'Critical Events';

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private location: Location
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    if (this.functionCode && FUNCTION_CODE_TABS[this.functionCode]) {
      this.activeTab = FUNCTION_CODE_TABS[this.functionCode];
    }

    const moduleFunction = CMFunctionsTree.DataScan;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join('/'),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
        if (storedData.activeTab) {
          this.activeTab = storedData.activeTab;
        }
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  onTabSelect(tab: string): void {
    if (!tab || this.activeTab === tab) {
      return;
    }
    this.activeTab = tab;
    const newFunctionCode = TAB_FUNCTION_CODES[tab];
    if (newFunctionCode) {
      this.rewriteURL(newFunctionCode);
    }
  }

  private rewriteURL(newFunctionCode: MidasFunctions): void {
    const currentUrlTree = this.router.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = newFunctionCode;
    const newUrl = this.router.serializeUrl(currentUrlTree);
    if (this.openItemsService.cmItemList?.OpenItems?.[this.footerItemIndex]) {
      this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    }
    this.location.go(newUrl);
  }

  @ViewChild(CriticalEventScanComponent)
  criticalEventScan: CriticalEventScanComponent;

  @ViewChild(MissingDataScanComponent)
  missingDataScan: MissingDataScanComponent;

  get isMissingDataTab(): boolean {
    return this.activeTab === 'Missing Data';
  }

  saveForm(): void {
    if (this.activeTab === 'Critical Events') {
      this.subSink.sink = this.criticalEventScan?.save().subscribe();
    }
  }

  runMissingScan(): void {
    this.missingDataScan?.runScan();
  }

  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): DataScanStorageEntity {
    return { Title: this.title, activeTab: this.activeTab };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }
}
