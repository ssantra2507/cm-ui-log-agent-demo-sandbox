import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ControlContainer, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';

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
  constructor(public controlContainer: ControlContainer, private rulesService: RulesService) {
    this.rulesService.getQualifyingCret().subscribe((data) => {
      this.getChildControls().patchValue({
        textareaChar: data,
      });
      if (data) {
        this.viewDataCharcount(data);
      }
    });
  }

  getChildControls() {
    return this.controlContainer.control as FormGroup;
  }

  onCharupdates(event) {
    this.updateCharacterCount(event);
  }

  private viewDataCharcount(textAreaValue) {
    textAreaValue = textAreaValue.trim();
    let regex = /^\s*$(?:\r\n?|\n)/gm;
    let removeEmptyLines = textAreaValue.replace(regex, '');
    this.getChildControls().patchValue({
      textareaChar: removeEmptyLines,
    });
    const lineCount = removeEmptyLines?.match(/\n/g)?.length || 0;
    this.characterCount = removeEmptyLines?.length;
    this.counter = `${this.characterCount - lineCount}/${this.maxlen} characters`;
    this.updateCharCount.emit(this.counter);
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
