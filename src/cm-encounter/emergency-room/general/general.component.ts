import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { EmergencyRoom } from 'src/cm-model/emergency-room';

/** General tab of the Emergency Room form — dates/times, physicians, acuity, disposition,
 * code arrest and admit diagnosis. Renders/validates only the General slice of the parent form
 * (theForm = the parent's GeneralTab sub-group). Elapsed Time is a readonly control patched by
 * the parent's computed() signal; this child only emits date/time-change events. */
@Component({
  selector: 'cm-emergency-room-general',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // No `encapsulation` key => ViewEncapsulation.Emulated (default).
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  // AlloyFormsModule provides BooleanValueAccessorDirective (selector: sympl-check-box) so
  // <sympl-check-box formControlName="CodeArrest"> binds two-way and marks the control dirty.
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyRoomGeneralComponent extends MidasTabComponent<EmergencyRoom> {
  // theForm / theModel / isInquiry / submittedInvalid / functionCode are inherited @Input()s — do NOT redeclare.

  /** Parent recomputes Elapsed Time (and re-runs date/time cross-validation) on emit. */
  @Output() dateTimeChanged = new EventEmitter<void>();

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /** Start Time is only editable once Start Date has a value — a time on its own is meaningless
   * (calculateElapsedTime() in the parent returns 0:00 without both). */
  get isStartTimeReadonly(): boolean {
    return this.isInquiry || !this.theForm.get('StartDate')?.value;
  }

  /** End Date is only editable once Start Date has a value: an encounter cannot end before it starts. */
  get isEndDateReadonly(): boolean {
    return this.isInquiry || !this.theForm.get('StartDate')?.value;
  }

  /** End Time is only editable once End Date is itself active AND has a value. End Date being
   * active depends on Start Date, so Start Date is checked too — otherwise clearing Start Date
   * would leave End Time editable against a greyed-out End Date. */
  get isEndTimeReadonly(): boolean {
    return this.isEndDateReadonly || !this.theForm.get('EndDate')?.value;
  }

  /** Start Date changed. Emptying it also deactivates Start Time, End Date and End Time, so their
   * values are cleared — a readonly control hides its clear ("x") button, so a value left behind
   * could not be edited or removed by the user yet would still be saved. */
  onStartDateChanged(): void {
    if (!this.theForm.get('StartDate')?.value) {
      this.clearControls('StartTime', 'EndDate', 'EndTime');
    }
    this.onDateTimeChanged();
  }

  /** End Date changed. Emptying it deactivates End Time, so its value is cleared for the same
   * reason as in onStartDateChanged(). */
  onEndDateChanged(): void {
    if (!this.theForm.get('EndDate')?.value) {
      this.clearControls('EndTime');
    }
    this.onDateTimeChanged();
  }

  /** Emits the dateTimeChanged event so the parent recomputes Elapsed Time. */
  onDateTimeChanged(): void {
    this.dateTimeChanged.emit();
  }

  /** Blanks the named controls. No-op in inquiry mode, where nothing is editable to begin with. */
  private clearControls(...names: string[]): void {
    if (this.isInquiry) {
      return;
    }
    names.forEach((name) => this.theForm.get(name)?.setValue(null));
  }
}
