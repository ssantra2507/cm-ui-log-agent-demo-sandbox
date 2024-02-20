import { Component, Input, OnInit, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class ResponseSelectMultipleComponent implements OnInit {
  @Input() responseTypeTitle;
  @Input() definitionGridData;
  displayOrderCollection = [];
  termsModel;
  columnHeader;
  selectedField;
  selectSubCriteria;
  constructor() {}

  ngOnInit(): void {
    this.columnHeader = 'Subcriteria - ' + this.definitionGridData?.getRawValue()?.Criteria;
  }
}
