import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { EmergencyRoom } from 'src/cm-model/emergency-room';
import { GeneralTestIds } from './general.testids';

/** General tab of the Emergency Room form — dates/times, physicians, acuity, disposition,
 * code arrest and admit diagnosis. Renders/validates only the General slice of the parent form
 * (theForm = the parent's GeneralTab sub-group). Elapsed Time is a readonly control patched by
 * the parent's computed() signal; this child only emits date/time-change events. */
@Component({
  selector: 'cm-emergency-room-general',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  // AlloyFormsModule provides BooleanValueAccessorDirective (selector: sympl-check-box) so
  // <sympl-check-box formControlName="CodeArrest"> binds two-way and marks the control dirty.
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyRoomGeneralComponent extends MidasTabComponent<EmergencyRoom> {
  readonly testIds: Readonly<Record<string, string>> = GeneralTestIds;


  // theForm / theModel / isInquiry / submittedInvalid / functionCode are inherited @Input()s — do NOT redeclare.

  /** Parent recomputes Elapsed Time (and re-runs date/time cross-validation) on emit. */
  @Output() dateTimeChanged = new EventEmitter<void>();

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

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
