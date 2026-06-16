import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-work-assignment-definition',
  templateUrl: './staff-work-assignment-definition.component.html',
  styleUrls: ['./staff-work-assignment-definition.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, CmCoreModule],
})
export class StaffWorkAssignmentDefinitionComponent {}
