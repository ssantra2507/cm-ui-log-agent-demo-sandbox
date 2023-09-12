import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ControlContainer, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-app-textarea-character-count',
  templateUrl: './textarea-character-count.component.html',
  styleUrls: ['./textarea-character-count.component.scss'],
})
export class TextareaCharacterCountComponent {
  private characterCount: number = 0;
  public maxlen: number = 32500;
  private constLen: number = this.maxlen;
  private counter: string = `0/${this.maxlen} characters`;
  @Output() updateCharCount: EventEmitter<string> = new EventEmitter<string>();
  @Input() placeHolder = '';
  constructor(public controlContainer: ControlContainer) {}

  getChildControls() {
    return this.controlContainer.control as FormGroup;
  }

  onCharupdates(event) {
    this.updateCharacterCount(event);
  }

  private updateCharacterCount(event) {
    const textareaValue = event?.target?.value;
    this.characterCount = textareaValue?.length;
    if (Utilities.isIPadScreen(window.outerWidth)) {
      event.target.value = textareaValue.replace(/\n+/g, '\n');
      this.characterCount = event?.target?.value?.length;
      const lineCount = textareaValue?.match(/\n/g)?.length || 0;
      this.maxlen = this.constLen + lineCount;
      this.characterCount += (textareaValue.match(/\n/g) || []).length;
      this.counter = `${this.characterCount - lineCount}/${this.constLen} characters`;
    } else {
      this.counter = `${this.characterCount}/${this.maxlen} characters`;
    }
    this.updateCharCount.emit(this.counter);
  }
}
