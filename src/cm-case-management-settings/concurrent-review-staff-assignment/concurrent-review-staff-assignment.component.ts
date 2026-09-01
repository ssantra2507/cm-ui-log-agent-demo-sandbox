import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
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

  /** Per-tab security access. A tab is only rendered/selectable when its code is granted. */
  public tabAccess = {
    pendingReviews: false,
    rescheduleReviews: false,
    workAssignment: false,
    reassignmentProcessing: false,
    assignmentDefinition: false,
  };

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private patientService: PatientService,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  private hasAccess(code: MidasFunctions): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false, false);
  }

  private setTabAccess(): void {
    this.tabAccess.pendingReviews = this.hasAccess('URP' as MidasFunctions);
    this.tabAccess.rescheduleReviews = this.hasAccess('URPR' as MidasFunctions);
    this.tabAccess.workAssignment = this.hasAccess('URS' as MidasFunctions);
    this.tabAccess.reassignmentProcessing = this.hasAccess('URSR' as MidasFunctions);
    this.tabAccess.assignmentDefinition = this.hasAccess('URSD' as MidasFunctions);

    // Pick the first accessible tab as the default active tab
    if (this.tabAccess.pendingReviews) {
      this.activeTab = 'Pending Reviews';
    } else if (this.tabAccess.rescheduleReviews) {
      this.activeTab = 'Reschedule Reviews';
    } else if (this.tabAccess.workAssignment) {
      this.activeTab = 'Work Assignment';
    } else if (this.tabAccess.reassignmentProcessing) {
      this.activeTab = 'Reassignment Processing';
    } else if (this.tabAccess.assignmentDefinition) {
      this.activeTab = 'Assignment Definition';
    }
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    this.setTabAccess();

    const moduleFunction = CMFunctionsTree.ConcurrentReviewStaffAssignment;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);
        this.patientService.clearPatient();


    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTab,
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

  /** saveDisabled - disables Save / Save & close until the active tab has unsaved changes, has pending cases, and all reviewers are assigned */
  get saveDisabled(): boolean {
    if (this.activeTab === 'Pending Reviews') {
      return !this.pendingReviews?.isDirty || !this.pendingReviews?.hasPendingCases() || !this.pendingReviews?.allReviewersAssigned();
    }
    if (this.activeTab === 'Reschedule Reviews') {
      return this.rescheduleReviews?.saveDisabled() ?? true;
    }
    if (this.activeTab === 'Work Assignment') {
      return this.workAssignment?.saveDisabled ?? true;
    }
    // Per-facility rules track their dirty state in the rules sidebar, which is flushed on save, so
    // that mode keeps Save enabled. The assignment-field screens know their own dirty state and can be
    // gated on it.
    if (this.activeTab === 'Assignment Definition' && this.assignmentFieldModeActive) {
      return this.definitionComponent?.saveDisabled ?? true;
    }
    return false;
  }

  saveForm(): void {
    if (this.activeTab === 'Assignment Definition') {
      this.definitionComponent?.triggerSave(false);
    } else if (this.activeTab === 'Work Assignment') {
      this.workAssignment?.triggerSave(false);
    } else if (this.activeTab === 'Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => {
          this.pendingReviews.isDirty = false;
        },
      });
    } else if (this.activeTab === 'Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => {
          this.rescheduleReviews.isDirty = false;
        },
      });
    }
  }

  saveAndClose(): void {
    if (this.activeTab === 'Assignment Definition') {
      this.definitionComponent?.triggerSave(true);
      return;
    }
    if (this.activeTab === 'Work Assignment') {
      this.workAssignment?.triggerSave(true);
      return;
    }
    if (this.activeTab === 'Pending Reviews') {
      this.subSink.sink = this.pendingReviews?.save().subscribe({
        next: () => this.cancelForm(),
      });
      return;
    }
    if (this.activeTab === 'Reschedule Reviews') {
      this.subSink.sink = this.rescheduleReviews?.save().subscribe({
        next: () => this.cancelForm(),
      });
      return;
    }
    this.cancelForm();
  }

  onTabSaveComplete(closeAfterSave: boolean): void {
    if (closeAfterSave) {
      this.cancelForm();
    }
  }

  cancelForm(): void {
    this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
    this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
    this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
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

  @ViewChild(StaffWorkAssignmentComponent)
  workAssignment: StaffWorkAssignmentComponent;

  activeTab = 'Pending Reviews';

  /**
   * Mirrors the Assignment Definition tab's mode, which the `HCM - PRIORITY RULE ASSIGNMENT` site
   * parameter decides, so `saveDisabled` can tell the two apart. Kept as its own field rather than read
   * off `definitionComponent`, because that ViewChild is only resolved after this view is checked.
   */
  assignmentFieldModeActive = false;

  onAssignmentModeChange(priorityRuleAssignment: boolean): void {
    this.assignmentFieldModeActive = !priorityRuleAssignment;
  }

  onTabSelect(tabName: string): void {
    if (tabName) {
      if (tabName !== 'Assignment Definition') {
        this.sidebarCommentsService.setAssignmentRulesSidebarStatus(false);
        this.sidebarCommentsService.setFacilityAssignmentSidebarStatus(false);
      }
      if (tabName !== 'Work Assignment') {
        this.sidebarCommentsService.setWorkAssignmentSidebarStatus(false);
      }
      if (tabName !== 'Reschedule Reviews') {
        this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
      }
      if (tabName === 'Assignment Definition') {
        // Which of the tab's assignment-field pages applies is stored server-side, so it is re-read on
        // every visit rather than only when the screen first opens.
        this.definitionComponent?.onTabActivated();
      }
      this.activeTab = tabName;
      this.updateMyFooter({ description: tabName });
    }
  }
}
