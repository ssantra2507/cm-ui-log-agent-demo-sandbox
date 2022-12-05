import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';

@Component({
  selector: 'cm-app-forms-tab',
  templateUrl: './forms-tab.component.html',
  styleUrls: ['./forms-tab.component.scss'],
})
export class FormsTabComponent implements OnInit, OnChanges {
  @Input() defaultPromptWidth;
  promtWidth: number = 0;
  constructor() {}

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.defaultPromptWidth && this.defaultPromptWidth !== undefined) {
      this.promtWidth = this.defaultPromptWidth;
    }
  }
}
