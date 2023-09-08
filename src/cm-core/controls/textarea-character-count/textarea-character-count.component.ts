import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ControlContainer, FormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-textarea-character-count',
  templateUrl: './textarea-character-count.component.html',
  styleUrls: ['./textarea-character-count.component.scss'],
})
export class TextareaCharacterCountComponent {
  private characterCount: number = 0;
  public maxlen: number = 32500;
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
    this.characterCount = event?.target?.value?.length;
    this.counter = `${this.characterCount}/${this.maxlen} characters`;
    this.updateCharCount.emit(this.counter);
  }
}
