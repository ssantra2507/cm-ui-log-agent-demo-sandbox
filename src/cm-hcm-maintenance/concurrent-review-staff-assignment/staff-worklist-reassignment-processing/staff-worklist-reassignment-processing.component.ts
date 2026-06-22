import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorklistReassignmentProcessingComponent implements OnInit {
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      FromStaffMember: [null, Validators.required],
      ToStaffMember: [null, Validators.required],
      ReassignmentDate: [null],
      Facility: [null],
    });
  }
}
