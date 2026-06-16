import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-worklist-reassignment-processing',
  templateUrl: './staff-worklist-reassignment-processing.component.html',
  styleUrls: ['./staff-worklist-reassignment-processing.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, CmCoreModule],
})
export class StaffWorklistReassignmentProcessingComponent {}
