import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from '../../cm-core/cm-core.module';

@Component({
  selector: 'cm-app-concurrent-referral',
  standalone: true,
  templateUrl: './concurrent-referral.component.html',
  styleUrl: './concurrent-referral.component.scss',
  imports: [CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConcurrentReferralComponent {
  private maxlen: number = 32500;

  public charCounter: string = `0/${this.maxlen} characters`;
  updateCharCount($event) {
    this.charCounter = $event;
  }
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }
}
