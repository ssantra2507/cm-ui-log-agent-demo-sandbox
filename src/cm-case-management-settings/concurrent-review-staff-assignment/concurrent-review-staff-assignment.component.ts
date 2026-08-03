import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { PatientService } from 'src/cm-services/core/patient.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { StaffWorkAssignmentDefinitionComponent } from './staff-work-assignment-definition/staff-work-assignment-definition.component';
import { StaffWorkAssignmentComponent } from './staff-work-assignment/staff-work-assignment.component';
import { StaffWorklistPendingReviewsComponent } from './staff-worklist-pending-reviews/staff-worklist-pending-reviews.component';
import { StaffWorklistReassignmentProcessingComponent } from './staff-worklist-reassignment-processing/staff-worklist-reassignment-processing.component';
import { StaffWorklistRescheduleReviewsComponent } from './staff-worklist-reschedule-reviews/staff-worklist-reschedule-reviews.component';

export interface ConcurrentReviewStaffAssignmentStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-concurrent-review-staff-assignment',
  templateUrl: './concurrent-review-staff-assignment.component.html',
  styleUrls: ['./concurrent-review-staff-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [
    CommonModule,
    CmCoreModule,
    StaffWorkAssignmentDefinitionComponent,
    StaffWorkAssignmentComponent,
    StaffWorklistPendingReviewsComponent,
    StaffWorklistReassignmentProcessingComponent,
    StaffWorklistRescheduleReviewsComponent,
  ],
})
export class ConcurrentReviewStaffAssignmentComponent
  extends OpenComponent<ConcurrentReviewStaffAssignmentStorageEntity>
  implements OnInit, OnDestroy
{
  title: string = 'Concurrent Review Staff Assignment';
  functionCode: MidasFunctions;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private patientService: PatientService,
    private sidebarCommentsService: SidebarCommentsService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;


    const moduleFunction = CMFunctionsTree.ConcurrentReviewStaffAssignment;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);
        this.patientService.clearPatient();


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
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  @ViewChild(StaffWorklistPendingReviewsComponent)
  pendingReviews: StaffWorklistPendingReviewsComponent;

  @ViewChild(StaffWorklistRescheduleReviewsComponent)
  rescheduleReviews: StaffWorklistRescheduleReviewsComponent;

  /** saveDisabled - disables Save / Save & close until the active tab has unsaved changes */
  get saveDisabled(): boolean {
    if (this.activeTab === 'Staff Worklist Pending Reviews') {
      return !this.pendingReviews?.isDirty;
    }
    if (this.activeTab === 'Staff Worklist Reschedule Reviews') {
      return this.rescheduleReviews?.saveDisabled() ?? true;
    }
    return false;
  }

  saveForm(): void {
    if (this.activeTab === 'Staff Work Assignment Definition') {
      this.definitionComponent?.triggerSave(false);
    }else if  (this.activeTab === 'Staff Worklist Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => {
          this.pendingReviews.isDirty = false;
        },
      });
    } else if (this.activeTab === 'Staff Worklist Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => {
          this.rescheduleReviews.isDirty = false;
        },
      });
    }
  }

  saveAndClose(): void {
    if (this.activeTab === 'Staff Work Assignment Definition') {
      this.definitionComponent?.triggerSave(true);
      return;
    }
    if (this.activeTab === 'Staff Worklist Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => this.cancelForm(),
      });
      return;
    }
    if (this.activeTab === 'Staff Worklist Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => this.cancelForm(),
      });
      return;
    }
    this.cancelForm();
  }

  onDefinitionSaveComplete(closeAfterSave: boolean): void {
    if (closeAfterSave) {
      this.cancelForm();
    }
  }

  cancelForm(): void {
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
    this.sidebarCommentsService.setRescheduleDetailsSidebarStatus(false);
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ConcurrentReviewStaffAssignmentStorageEntity {
    return { Title: this.title };
  }

  override ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  @ViewChild(StaffWorklistReassignmentProcessingComponent)
  reassignmentProcessing: StaffWorklistReassignmentProcessingComponent;

  @ViewChild(StaffWorkAssignmentDefinitionComponent)
  definitionComponent: StaffWorkAssignmentDefinitionComponent;

  activeTab = 'Staff Work Assignment Definition';



  onTabSelect(tabName: string): void {
    if (tabName) {
      if (tabName !== 'Staff Worklist Reassignment Processing') {
        this.sidebarCommentsService.setReassignedReviewsSidebarStatus(false);
      }
      if (tabName !== 'Staff Work Assignment Definition') {
        this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
      }
      if (tabName !== 'Staff Worklist Reschedule Reviews') {
        this.sidebarCommentsService.setRescheduleDetailsSidebarStatus(false);
      }
      this.activeTab = tabName;
    }
  }
}
