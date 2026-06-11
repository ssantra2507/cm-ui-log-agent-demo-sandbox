import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Dictionary } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-app-label-tab',
  templateUrl: './label-tab.component.html',
  styleUrls: ['./label-tab.component.scss'],
})
export class LabelTabComponent {
  FunctionCode = Dictionary;
  @Input() definitionGridData: FormGroup;
}
