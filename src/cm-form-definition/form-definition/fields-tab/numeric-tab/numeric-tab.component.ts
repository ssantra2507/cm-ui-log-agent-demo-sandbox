import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { NumericTabTestIds } from './numeric-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-numeric-tab',
  templateUrl: './numeric-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./numeric-tab.component.scss'],
})
export class NumericTabComponent {
  readonly testIds: Readonly<Record<string, string>> = NumericTabTestIds;


  @Input() definitionGridData;

  constructor() {}
}
