import { Component, Input } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FocusRestrictionModalComponent } from '../focus-restriction-modal/focus-restriction-modal.component';
import { FormGroup, UntypedFormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-qualifying-creteria-modal',
  templateUrl: './qualifying-creteria-modal.component.html',
  styleUrls: ['./qualifying-creteria-modal.component.scss'],
})
export class QualifyingCreteriaModalComponent {
  // public QCModalForm: UntypedFormGroup;
  public title: string = 'Focus qualifying criteria';
  public closeModal(): void {}
}
