import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CriticalEventScanComponent } from '../critical-event-scan/critical-event-scan.component';
import { CommentsTemplateDefinitionComponent } from '../comments-template-definition/comments-template-definition.component';
import { ConcurrentReviewStaffAssignmentComponent } from '../concurrent-review-staff-assignment/concurrent-review-staff-assignment.component';

export interface HcmMaintenanceStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-hcm-maintenance',
  templateUrl: './hcm-maintenance.component.html',
  styleUrls: ['./hcm-maintenance.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, CriticalEventScanComponent, CommentsTemplateDefinitionComponent, ConcurrentReviewStaffAssignmentComponent],
})
export class HcmMaintenanceComponent extends OpenComponent<HcmMaintenanceStorageEntity> implements OnInit, OnDestroy {
  title: string = 'HCM Maintenance';
  functionCode: MidasFunctions;

  protected tabAccess = {
    commentsTemplate: false,
    concurrentReviewStaffAssignment: false,
    criticalEventScan: false,
    missingDataScan: false,
  };

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private commonPropertiesService: CommonPropertiesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  private getTabAccess(funCode: string): boolean {
    return this.commonPropertiesService.getMidasUser()?.AuthFunctionsObj?.[funCode] >= 0;
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.tabAccess.commentsTemplate = this.getTabAccess('URET');
    this.tabAccess.concurrentReviewStaffAssignment = this.getTabAccess('CSA');
    this.tabAccess.criticalEventScan = this.getTabAccess('URCES');
    this.tabAccess.missingDataScan = this.getTabAccess('URMDS');

    const moduleFunction = CMFunctionsTree.HcmMaintenance;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.title,
      Route: routeParams.join(''),
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  saveForm(closeForm: boolean = false): void {
    if (closeForm) {
      this.cancelForm();
    }
  }

  protected getDataToStore(): HcmMaintenanceStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }
}
