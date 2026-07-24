import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientService } from 'src/cm-services/core/patient.service';
import { StaffWorkAssignmentDefinitionComponent } from './staff-work-assignment-definition/staff-work-assignment-definition.component';
import { StaffWorkAssignmentComponent } from './staff-work-assignment/staff-work-assignment.component';
import { StaffWorklistPendingReviewsComponent } from './staff-worklist-pending-reviews/staff-worklist-pending-reviews.component';
import { StaffWorklistReassignmentProcessingComponent } from './staff-worklist-reassignment-processing/staff-worklist-reassignment-processing.component';
import { StaffWorklistRescheduleReviewsComponent } from './staff-worklist-reschedule-reviews/staff-worklist-reschedule-reviews.component';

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
export class ConcurrentReviewStaffAssignmentComponent implements OnInit {
  @ViewChild(StaffWorklistReassignmentProcessingComponent)
  reassignmentProcessing: StaffWorklistReassignmentProcessingComponent;

  activeTab = 'Staff Work Assignment Definition';

  constructor(
    private router: Router,
    private patientService: PatientService
  ) {}

  ngOnInit(): void {
    this.patientService.clearPatient();
  }

  onTabSelect(tabName: string): void {
    if (tabName) {
      this.activeTab = tabName;
    }
  }

  saveForm(): void {
    // TODO: delegate save to the active child tab
  }

  cancelForm(): void {
    this.router.navigate(['/home']);
  }
}
