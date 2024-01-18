import { Component, Input } from '@angular/core';

@Component({
  selector: 'cm-app-buttons',
  templateUrl: './buttons.component.html',
  styleUrls: ['./buttons.component.scss'],
})
export class ButtonsTabComponent {
  @Input() Formtypevalue : boolean = false;
  onCancel() {}
  onSaveCont() {}
  onSaveClose() {}

}
