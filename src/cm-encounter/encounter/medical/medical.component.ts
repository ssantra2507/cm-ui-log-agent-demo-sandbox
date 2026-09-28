import { Component, OnInit, Input, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { MedicalTestIds } from './medical.testids';

/** Component declaration for the medical tab */
@Component({
  standalone: false,
  selector: 'cm-encounter-medical',
  templateUrl: './medical.component.html',
  styleUrls: ['./medical.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** MedicalComponent for use as the MedicalTab on the Encounter Entry form */
export class MedicalComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = MedicalTestIds;


  /** theForm is the responsive form group for the overall Risk Event Form */
  @Input() theForm: UntypedFormGroup;

  /** Constructor for Medical component */
  constructor() {}

  /** on init function for Medical Tab */
  ngOnInit() {}
}
