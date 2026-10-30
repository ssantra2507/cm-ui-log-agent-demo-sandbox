import { Component, Input } from '@angular/core';
import { NumericTabTestIds } from './numeric-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-numeric-tab',
  templateUrl: './numeric-tab.component.html',
  styleUrls: ['./numeric-tab.component.scss'],
})
export class NumericTabComponent {
  readonly testIds: Readonly<Record<string, string>> = NumericTabTestIds;


  @Input() definitionGridData;

  constructor() {}
}
