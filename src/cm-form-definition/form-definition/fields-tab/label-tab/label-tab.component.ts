import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Dictionary } from 'projects/cm-midas-api';
import { LabelTabTestIds } from './label-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-label-tab',
  templateUrl: './label-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./label-tab.component.scss'],
})
export class LabelTabComponent {
  readonly testIds: Readonly<Record<string, string>> = LabelTabTestIds;


  FunctionCode = Dictionary;
  @Input() definitionGridData: FormGroup;
}
