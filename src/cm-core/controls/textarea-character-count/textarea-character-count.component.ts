import { Component, Input } from '@angular/core';
import { ControlContainer, FormBuilder, FormGroup } from '@angular/forms';

@Component({
  selector: 'cm-app-textarea-character-count',
  templateUrl: './textarea-character-count.component.html',
  styleUrls: ['./textarea-character-count.component.scss'],
})
export class TextareaCharacterCountComponent {
  @Input() theForm: FormGroup;
  characterCount: number = 0;
  public maxlen: number = 100;
  spellCheckerInit = false;
  public counter: string = `0/${this.maxlen} characters`;

  constructor(public controlContainer: ControlContainer, private formBuilder: FormBuilder) {
    this.theForm = this.formBuilder?.group({
      textareaChar: [''],
    });

    this.theForm?.controls['textareaChar']?.valueChanges?.subscribe((value) => {
      this.characterCount = value?.length;
    });
  }

  getChildControls() {
    return this.controlContainer.control as FormGroup;
  }

  onCharupdates(event) {
    this.updateCharacterCount(event);
  }
  private updateCharacterCount(event) {
    this.characterCount = event?.target?.value?.length;
    this.counter = `${this.characterCount}/${this.maxlen} characters`;
  }

  // onCut(event: ClipboardEvent): void {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }

  // onPaste(event: ClipboardEvent): void {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }
  // onChange(event: ClipboardEvent) {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }

  // onInput(event: ClipboardEvent) {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }
  // onKeyUp(event: ClipboardEvent) {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }

  // onTouch(event: ClipboardEvent) {
  //   if (event?.clipboardData != null) {
  //     this.updateCharacterCounttext(event?.clipboardData?.getData('textareaChar'));
  //   }
  // }

  // private updateCharacterCounttext(text: string): void {
  //   this.characterCount = text?.length;
  // }
}
