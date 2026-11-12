import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  standalone: false,
  selector: 'cm-app-textcharcount',
  templateUrl: './textcharcount.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./textcharcount.component.scss'],
})
export class TextcharcountComponent {
  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  public maxlen: number = 32500;
  @Input() textHolder = '';
  spellCheckerInit = false;
  public counter: string = `0/${this.maxlen} characters`;

  /** check spelling */
  checkSpelling() {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }
  /** To count the char length */
  updateCounter(event) {
    this.counter = event;
  }
  /** ipad cut the char and update count */
  cutCounter(event) {
    navigator.clipboard.writeText('cut');
    this.counter = event;
  }
}
