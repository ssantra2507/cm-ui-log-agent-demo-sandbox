import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ButtonsTestIds } from './buttons.testids';

@Component({
  standalone: false,
  selector: 'cm-app-buttons',
  templateUrl: './buttons.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./buttons.component.scss'],
})
export class ButtonsTabComponent {
  readonly testIds: Readonly<Record<string, string>> = ButtonsTestIds;


  @Input() theForm;
  @Input() isInquiryMode = false;
  @Output() public formClose: EventEmitter<boolean> = new EventEmitter();
  @Output() public formSaveAndClose: EventEmitter<boolean> = new EventEmitter();
  @Output() public formSaveAndContinue: EventEmitter<boolean> = new EventEmitter();

  onCancel() {
    this.formClose.emit();
  }
  onSaveCont() {
    this.formSaveAndContinue.emit();
  }
  onSaveClose() {
    this.formSaveAndClose.emit();
  }
}
