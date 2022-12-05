import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
})
export class RulesTabComponent implements OnInit {
  @Input() rulesTabData;
  columns = ['Apply Rule', 'Rule Name', 'Active ', 'Apply Always'];
  selectedRule;
  rulesData;
  constructor() {}

  ngOnInit(): void {
    this.rulesData = this.rulesTabData;
    this.selectedRule = this.rulesData[0];
  }
}
