import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { EmergencyRoom } from 'src/cm-model/emergency-room';
import { DiagnosisTestIds } from './diagnosis.testids';

/** Discharge Diagnoses tab of the Emergency Room form. Renders a SINGLE multiple-select
 * dictionary (cm-dictionarymultr) over ICD-9 diagnosis terms (Dictionary.ICD9Diagnoses44 /
 * 'ICD9Diagnoses_44'), mirroring the legacy grid's AllowMultipleSelectInLookup behavior — NOT
 * a p-table grid. The control manages its own DischargeDiagnosis FormArray on the received form
 * slice (the parent's DischargeDiagnosesTab sub-group); the parent seeds it via [multiSelect]. */
@Component({
  selector: 'cm-emergency-room-diagnosis',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './diagnosis.component.html',
  styleUrls: ['./diagnosis.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyRoomDiagnosisComponent extends MidasTabComponent<EmergencyRoom> {
  readonly testIds: Readonly<Record<string, string>> = DiagnosisTestIds;


  // theForm / isInquiry / submittedInvalid inherited @Input()s — do NOT redeclare.

  /** Seed data for the multi-select dictionary (parent's multiSelectData.DischargeDiagnosis). */
  @Input() multiSelect;

  /** Template item for the Discharge Diagnoses multi-select (dictionary key + display-only suffix name).
   * Held on the component - not inlined in the template - so the @Input identity is stable across
   * change-detection passes and the control's templateItem setter isn't re-run on every check. */
  public dischargeDiagnosisTemplate = { DischargeDiagnosis: [''], DischargeDiagnosisName: '' };

  constructor(modalService: BsModalService) {
    super(modalService);
  }
}
