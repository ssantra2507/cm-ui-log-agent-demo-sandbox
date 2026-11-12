import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observation } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { ObservationGeneralTabTestIds } from './observation-general-tab.testids';

/** General tab for the Observation form. Hosts start/end date-time, providers, disposition,
 * location, room, payers (read-only) and complaint. */
@Component({
  selector: 'app-observation-general-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './observation-general-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./observation-general-tab.component.scss'],
})
export class ObservationGeneralTabComponent extends MidasTabComponent<Observation> {
  readonly testIds: Readonly<Record<string, string>> = ObservationGeneralTabTestIds;


  /** Elapsed time value (H:MM) computed by the parent and displayed read-only */
  @Input() elapsedTime: string = '0:00';
  /** Emits when a date/time control changes so the parent can recompute elapsed time */
  @Output() dateTimeChanged = new EventEmitter<void>();

  /** Called when Start Date changes. Clears/disables Start Time when Start Date is empty. */
  onStartDateChange(): void {
    const startDate = this.theForm.get('StartDate')?.value;
    const startTime = this.theForm.get('StartTime');
    if (!startDate) {
      startTime?.setValue('');
      if (!this.isInquiry) {
        startTime?.disable();
      }
    } else if (!this.isInquiry) {
      startTime?.enable();
    }
    this.theForm.get('EndDate')?.updateValueAndValidity();
    this.dateTimeChanged.emit();
  }

  /** Called when End Date changes. Clears/disables End Time when End Date is empty. */
  onEndDateChange(): void {
    const endDate = this.theForm.get('EndDate')?.value;
    const endTime = this.theForm.get('EndTime');
    if (!endDate) {
      endTime?.setValue('');
      if (!this.isInquiry) {
        endTime?.disable();
      }
    } else if (!this.isInquiry) {
      endTime?.enable();
    }
    this.dateTimeChanged.emit();
  }

  /** Called when a time control changes */
  onTimeChange(): void {
    this.dateTimeChanged.emit();
  }
}
