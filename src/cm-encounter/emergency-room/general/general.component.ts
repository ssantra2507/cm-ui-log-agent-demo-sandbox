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

  /** Emits the dateTimeChanged event so the parent recomputes Elapsed Time. */
  onDateTimeChanged(): void {
    this.dateTimeChanged.emit();
  }
}
