import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'cm-app-focus-restriction-field',
  templateUrl: './focus-restriction-field.component.html',
  styleUrls: ['./focus-restriction-field.component.scss'],
})
export class FocusRestrictionFieldComponent {
  @Input() focusRestrictionValue;
  @Output() onClickFocusRestrictionText = new EventEmitter();

  onClickFocusRestriction() {
    this.onClickFocusRestrictionText.emit();
  }
}
