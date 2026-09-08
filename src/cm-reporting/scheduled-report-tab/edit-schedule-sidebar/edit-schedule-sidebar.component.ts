import { Component, CUSTOM_ELEMENTS_SCHEMA, input, output, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { SidebarReportDetail } from 'src/cm-model/scheduled-reports';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { ScheduleReportComponent } from '../../indicator-landing/schedule-report/schedule-report.component';

export interface EditScheduleData {
  report: SidebarReportDetail;
  editMode: RecurrenceScopeMode;
  recurrenceData: RecurrencePatternDefn | null;
  recipientList: RecipientDetail[];
  selectedOids: string[];
}

@Component({
  selector: 'cm-edit-schedule-sidebar',
  standalone: true,
  imports: [CommonModule, ScheduleReportComponent],
  providers: [ScheduleReportingService],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './edit-schedule-sidebar.component.html',
  styleUrl: './edit-schedule-sidebar.component.scss',
})
export class EditScheduleSidebarComponent {
  readonly data = input<EditScheduleData | null>(null);
  readonly restoredState = input<ScheduleReportState | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();

  private readonly scheduleReport = viewChild(ScheduleReportComponent);

  getScheduleComponentState(): ScheduleReportState | null {
    return this.scheduleReport()?.getStateForStorage() ?? null;
  }
}
