import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'cm-app-buttons',
  templateUrl: './buttons.component.html',
  styleUrls: ['./buttons.component.scss'],
})
export class ButtonsTabComponent {
  @Input() theForm;
  @Output() public formClose: EventEmitter<boolean> = new EventEmitter();

  onCancel() {
    this.formClose.emit();
  }
  onSaveCont() {}
  onSaveClose() {}

}
