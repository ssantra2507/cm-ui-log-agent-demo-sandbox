import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'cm-app-response-select-multiple',
  templateUrl: './response-select-multiple.component.html',
  styleUrls: ['./response-select-multiple.component.scss'],
})
export class ResponseSelectMultipleComponent implements OnInit {
  @Input() responseTypeTitle;
  @Input() definitionGridData;
  displayOrderCollection = [];
  termsModel;
  selectColumns = [];
  selectedField;
  selectSubCriteria;
  constructor() {}

  radioCallback(event) {
    console.log(event);
  }

  ngOnInit(): void {
    console.log(this.definitionGridData.get('SubCriteria'));
    this.selectColumns.push({ name: 'Subcriteria - ' + 'xx' });
  }
}
