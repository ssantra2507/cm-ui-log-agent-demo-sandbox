import { Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from '../../cm-core/cm-core.module';

@Component({
  selector: 'cm-app-concurrent-referral',
  standalone: true,
  templateUrl: './concurrent-referral.component.html',
  styleUrls: ['./concurrent-referral.component.scss'],
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConcurrentReferralComponent {
  private maxlen: number = 32500;
  @Input() referralForm: FormGroup;
  public charCounter: string = `0/${this.maxlen} characters`;
  public updateCharCount($event: string): void {
    this.charCounter = $event;
  }
  public checkSpelling(): void {
    Utilities.refreshKeyotiControls();
  }
  public validationError(validate: AbstractControl): string | boolean {
    return Utilities.validationError(validate);
  }
}
