import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-work-assignment',
  templateUrl: './staff-work-assignment.component.html',
  styleUrls: ['./staff-work-assignment.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, CmCoreModule],
})
export class StaffWorkAssignmentComponent {}
