import { Component, Input } from '@angular/core';

@Component({
  selector: 'cm-app-numeric-tab',
  templateUrl: './numeric-tab.component.html',
  styleUrls: ['./numeric-tab.component.scss'],
})
export class NumericTabComponent {
  @Input() definitionGridData;

  constructor() {}
}
