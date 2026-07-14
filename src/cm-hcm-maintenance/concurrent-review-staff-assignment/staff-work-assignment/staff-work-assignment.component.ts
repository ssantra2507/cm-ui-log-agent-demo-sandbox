import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-work-assignment',
  templateUrl: './staff-work-assignment.component.html',
  styleUrls: ['./staff-work-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorkAssignmentComponent implements OnInit {
  theForm: FormGroup;
  facilityArray: { facility: object; facilityName: string }[] = [];

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      EmployeeName: [null],
      EmployeeNo: [null],
      JobTitle: [null],
      Department: [null],
      Facility: this.fb.array([]),
    });
  }
}
