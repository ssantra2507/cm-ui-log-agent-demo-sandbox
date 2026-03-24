import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Dictionary } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-app-line-tab',
  templateUrl: './line-tab.component.html',
  styleUrls: ['./line-tab.component.scss'],
})
export class LineTabComponent {
  FunctionCode = Dictionary;

  @Input() definitionGridData: FormGroup;
}
