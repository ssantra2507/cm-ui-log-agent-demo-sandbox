import { Component, Input } from '@angular/core';

@Component({
  selector: 'cm-app-text-tab',
  templateUrl: './text-tab.component.html',
  styleUrls: ['./text-tab.component.scss'],
})
export class TextTabComponent {
  @Input() definitionGridData;

  constructor() {}
}
