import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SubSink } from 'subsink';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';

export interface RescheduleReviewRow {
  PatientName: string;
  EncounterNo: string;
  AssignedTo: string;
}

@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
})
export class StaffWorklistRescheduleReviewsComponent implements OnInit, OnDestroy {
  theForm: FormGroup;

  rows: RescheduleReviewRow[] = [
    { PatientName: '[First name, Last name]', EncounterNo: '[##]', AssignedTo: '[First name, Last name]' },
    { PatientName: '[First name, Last name]', EncounterNo: '[##]', AssignedTo: '[First name, Last name]' },
    { PatientName: '[First name, Last name]', EncounterNo: '[##]', AssignedTo: '[First name, Last name]' },
  ];
  selectedRowIndex: number | null = null;

  private subSink = new SubSink();

  constructor(
    private fb: FormBuilder,
    private sidebarCommentsService: SidebarCommentsService,
    private authenticationService: AuthenticationService
  ) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Reviewer: [null, Validators.required],
      Facility: [null],
      CurrentReviewDate: [null, Validators.required],
      NewReviewDate: [null, Validators.required],
      Reason: [null],
    });
  }

  ngOnDestroy(): void {
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(false);
    this.subSink.unsubscribe();
  }

  /** selectRow marks the active row and opens/updates the detail sidebar */
  selectRow(index: number): void {
    this.selectedRowIndex = index;
    const row = this.rows[index];
    if (!row) return;

    if (!this.authenticationService.getSideBarState()) {
      this.authenticationService.setSideBarState(true, false);
    }
    this.sidebarCommentsService.setRescheduleReviewSidebarStatus(true);
    this.sidebarCommentsService.setRescheduleReviewDetails({
      title: `Details for ${row.PatientName}`,
      PatientName: row.PatientName,
      EncounterNo: row.EncounterNo,
      AssignedTo: row.AssignedTo,
    });
  }

  addReview(): void {
    // TODO: implement Add Review action
  }
}
