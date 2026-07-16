import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PillEntity } from 'src/cm-model/core';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CommonModule, Location } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CriticalEventScanComponent } from '../critical-event-scan/critical-event-scan.component';
import { CommentsTemplateDefinitionComponent } from '../comments-template-definition/comments-template-definition.component';
import { ConcurrentReviewStaffAssignmentComponent } from '../concurrent-review-staff-assignment/concurrent-review-staff-assignment.component';
<<<<<<< HEAD
import { SystemRuleFunctionDefinitionComponent } from '../system-rule-function-definition/system-rule-function-definition.component';
import { ReviewCriteriaAssignmentComponent } from '../review-criteria-assignment/review-criteria-assignment.component';
=======
import { ReviewCriteriaAssignmentComponent } from '../review-criteria-assignment/review-criteria-assignment.component';
>>>>>>> 2f3f4a4fe89869019320147d7cd1ff63dbbce567

export interface HcmMaintenanceStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-hcm-maintenance',
  templateUrl: './hcm-maintenance.component.html',
  styleUrls: ['./hcm-maintenance.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, CriticalEventScanComponent, CommentsTemplateDefinitionComponent, ConcurrentReviewStaffAssignmentComponent, SystemRuleFunctionDefinitionComponent],
  imports: [
    CommonModule,
    AlloyFormsModule,
    CriticalEventScanComponent,
    CommentsTemplateDefinitionComponent,
    ConcurrentReviewStaffAssignmentComponent,
    ReviewCriteriaAssignmentComponent,
  ],
})
export class HcmMaintenanceComponent extends OpenComponent<HcmMaintenanceStorageEntity> implements OnInit, OnDestroy {
  title: string = 'HCM Maintenance';
  functionCode: MidasFunctions;

  @ViewChild(CommentsTemplateDefinitionComponent) commentsTemplateDefinition: CommentsTemplateDefinitionComponent;
  @ViewChild(ReviewCriteriaAssignmentComponent) reviewCriteriaAssignment: ReviewCriteriaAssignmentComponent;

  protected tabAccess = {
    commentsTemplate: false,
    criticalEventScan: false,
    missingDataScan: false,
    reviewCriteriaAssignment: false,
    staffWorkAssignment: false,
    systemRuleFunctionDefinition: false,
  };

  protected activeTab: string = '';

  private readonly tabToFunctionCode: Record<string, MidasFunctions> = {
    'Critical Event Scan': 'URCES' as MidasFunctions,
    'Comments Template Definition': 'URET' as MidasFunctions,
    'Missing Data': 'URMDS' as MidasFunctions,
    'Staff Work Assignment': 'URSD' as MidasFunctions,
    'Review Criteria Assignment': 'CSA' as MidasFunctions,
    'System Rule Function Definition': 'SRF' as MidasFunctions,
  };

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    private location: Location
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  private setTabAccess(): void {
    const criticalEventScanAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'URCES' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const commentsTemplateAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'URET' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const missingDataScanAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'URMDS' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const reviewCriteriaAssignmentAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'CSA' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const staffWorkAssignmentAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'URS' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const systemRuleFunctionDefinitionAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'SRF' as MidasFunctions,
      true,
      false,
      false,
      false
    );

    this.tabAccess.criticalEventScan = criticalEventScanAccess;
    this.tabAccess.commentsTemplate = commentsTemplateAccess;
    this.tabAccess.missingDataScan = missingDataScanAccess;
    this.tabAccess.reviewCriteriaAssignment = reviewCriteriaAssignmentAccess;
    this.tabAccess.staffWorkAssignment = staffWorkAssignmentAccess;
    this.tabAccess.systemRuleFunctionDefinition = systemRuleFunctionDefinitionAccess;

    // Default to the first visible tab
    if (criticalEventScanAccess) {
      this.activeTab = 'Critical Event Scan';
    } else if (commentsTemplateAccess) {
      this.activeTab = 'Comments Template Definition';
    } else if (missingDataScanAccess) {
      this.activeTab = 'Missing Data';
    } else if (staffWorkAssignmentAccess) {
      this.activeTab = 'Staff Work Assignment';
    } else if (reviewCriteriaAssignmentAccess) {
      this.activeTab = 'Review Criteria Assignment';
    } else if (systemRuleFunctionDefinitionAccess) {
      this.activeTab = 'System Rule Function Definition';
    }
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.setTabAccess();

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

  onTabSelect(tab: string): void {
    if (!tab || this.activeTab === tab || !this.tabToFunctionCode[tab]) {
      return;
    }
    this.activeTab = tab;
    const newFunctionCode = this.tabToFunctionCode[tab];
    if (newFunctionCode) {
      this.rewriteURL(newFunctionCode);
    }
  }

  private rewriteURL(newFunctionCode: MidasFunctions): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = newFunctionCode;
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    if (this.openItemsService.cmItemList?.OpenItems?.[this.footerItemIndex]) {
      this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    }
    this.location.go(newUrl);
  }

  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  saveForm(closeForm: boolean = false): void {
    if (this.activeTab === 'Comments Template Definition') {
      this.commentsTemplateDefinition?.save();
    }
    if (this.activeTab === 'Review Criteria Assignment') {
      this.reviewCriteriaAssignment?.save();
    }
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
