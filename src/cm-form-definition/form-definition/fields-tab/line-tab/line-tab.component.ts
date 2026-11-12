import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Dictionary } from 'projects/cm-midas-api';
import { LineTabTestIds } from './line-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-line-tab',
  templateUrl: './line-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./line-tab.component.scss'],
})
export class LineTabComponent {
  readonly testIds: Readonly<Record<string, string>> = LineTabTestIds;


  FunctionCode = Dictionary;

  @Input() definitionGridData: FormGroup;
}
