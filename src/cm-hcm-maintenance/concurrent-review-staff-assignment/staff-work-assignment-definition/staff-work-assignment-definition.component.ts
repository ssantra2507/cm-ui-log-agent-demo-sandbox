import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-work-assignment-definition',
  templateUrl: './staff-work-assignment-definition.component.html',
  styleUrls: ['./staff-work-assignment-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class StaffWorkAssignmentDefinitionComponent implements OnInit {
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      AssignmentType: [null, Validators.required],
      WorkQueue: [null, Validators.required],
      Description: [null],
      Active: [false],
    });
  }
}
