import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorklistRescheduleReviewsComponent implements OnInit {
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      Reviewer: [null, Validators.required],
      Facility: [null],
      CurrentReviewDate: [null, Validators.required],
      NewReviewDate: [null, Validators.required],
      Reason: [null],
    });
  }
}
