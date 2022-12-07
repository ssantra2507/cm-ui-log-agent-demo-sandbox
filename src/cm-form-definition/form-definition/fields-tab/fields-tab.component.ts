import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
})
export class FieldsTabComponent implements OnInit, OnChanges {
  @Input() fieldsTabData;

  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];

  selectedFields;
  fieldsData;

  constructor() {}

  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.fieldsTabData && this.fieldsTabData) {
      this.fieldsData = this.fieldsTabData;
      this.selectedFields = this.fieldsData[0];
    }
  }
}
