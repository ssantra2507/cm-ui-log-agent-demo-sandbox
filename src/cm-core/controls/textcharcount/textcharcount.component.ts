import { Component, Input, ViewEncapsulation } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-textcharcount',
  templateUrl: './textcharcount.component.html',
  styleUrls: ['./textcharcount.component.scss'],
})
export class TextcharcountComponent {
  /** Variable declaration */
  @Input() editClickChange: string = 'textarea-comment';
  public maxlen: number = 32500;
  @Input() placeHolder = '';

  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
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
}
