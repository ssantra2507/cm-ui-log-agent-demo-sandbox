import { Component, Input } from '@angular/core';
import { MicrobiologyResults } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-micro-interface-tab',
  templateUrl: './interface-tab.component.html',
  styleUrls: ['./interface-tab.component.scss'],
})
export class InterfaceTabComponent {
  @Input() theModel: MicrobiologyResults;
}
