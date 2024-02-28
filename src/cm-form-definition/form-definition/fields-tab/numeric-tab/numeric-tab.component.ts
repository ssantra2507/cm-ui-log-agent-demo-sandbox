import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'cm-app-numeric-tab',
  templateUrl: './numeric-tab.component.html',
  styleUrls: ['./numeric-tab.component.scss'],
})
export class NumericTabComponent implements OnInit {
  @Input() definitionGridData;
  columnHeader;
  constructor() {}

  ngOnInit(): void {
    this.columnHeader = 'Subcriteria - ' + this.definitionGridData?.getRawValue()?.Criteria;
  }
}
