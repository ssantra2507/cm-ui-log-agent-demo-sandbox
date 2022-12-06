import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';

@Component({
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
})
export class RulesTabComponent implements OnInit, OnChanges {
  @Input() rulesTabData;
  columns = ['Apply Rule', 'Rule Name', 'Active ', 'Apply Always'];
  selectedRule;
  rulesData;
  constructor() {}

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.rulesTabData && this.rulesTabData) {
      this.rulesData = this.rulesTabData;
      this.selectedRule = this.rulesData[0];
    }
  }
}
