import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-staff-worklist-reschedule-reviews',
  templateUrl: './staff-worklist-reschedule-reviews.component.html',
  styleUrls: ['./staff-worklist-reschedule-reviews.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, CmCoreModule],
})
export class StaffWorklistRescheduleReviewsComponent {}
