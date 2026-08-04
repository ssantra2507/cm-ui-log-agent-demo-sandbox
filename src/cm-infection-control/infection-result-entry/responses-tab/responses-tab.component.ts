import { Component, Input } from '@angular/core';
import { MicrobiologyResults, MicrobiologyResultsResponse } from 'projects/cm-midas-api';

@Component({
  standalone: false,
  selector: 'cm-micro-responses-tab',
  templateUrl: './responses-tab.component.html',
  styleUrls: ['./responses-tab.component.scss'],
})
export class ResponsesTabComponent {
  @Input() theModel: MicrobiologyResults;

  get responses(): MicrobiologyResultsResponse[] {
    return this.theModel?.Response || [];
  }
}
