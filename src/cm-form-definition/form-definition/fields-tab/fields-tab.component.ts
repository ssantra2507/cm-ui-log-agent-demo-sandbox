import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
})
export class FieldsTabComponent implements OnInit {
  @Input() fieldsTabData;
  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
  selectedFields;
  fieldsData;

  constructor() {}

  ngOnInit(): void {
    this.fieldsData = this.fieldsTabData;
    this.selectedFields = this.fieldsData[0];
  }
}
