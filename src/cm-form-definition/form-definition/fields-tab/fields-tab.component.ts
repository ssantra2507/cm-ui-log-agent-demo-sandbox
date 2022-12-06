import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
})
export class FieldsTabComponent implements OnInit, OnChanges {
  @Input() fieldsTabData;
  @Input() functionCode;
  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];

  /** Content for RDE tool tips per columns in the same order */
  RDEToolTips = [
    '(Mandatory) Displays the name of the field.',
    '(Mandatory) Displays the Response Type for the field.',
    'Mark or clear the Active checkbox to activate or deactivate the field. Deactivated fields are not visible to the user.',
    'Mark the Mandatory checkbox to require the user to enter data on the entry form for this field.<br><br> Clear the Mandatory checkbox to allow the user to submit form data without requiring an entry in this field.',
    'Select a container field to make this field a member of that container. Container fields may include grids, groups, radio groups, and tabs.',
  ];

  /** Content for UFD tool tips per columns in the same order */
  ESDToolTips = [
    'Enter the name you want to assign to the field. Keep your field names under 80 characters.',
    'Select the appropriate response type for the question in the Field Name field.',
    'The Active checkbox is marked by default. Clear the checkbox when you do not want the field to be displayed on the User Fields Definition form, the User Fields Preview form, or on the User Fields page in the Provider Entry functions.',
    'Mandatory checkbox is cleared by default.Mark the checkbox if you want to require that users complete the item before they can save La Provider Entry form. Mandatory items are Dindicated on Provider Entry forms by a bold field label.',
    'If you have defined any fields as container fields by selecting the GRID, GROUP, or TAB as the field response type, you can then use the Member Of field to define other User Fields Definition fields as members of the previously defined container field. In the Member Of field, click the ellipsis to display the Member Of lookup form. Select the appropriate container field description and click OK.',
  ];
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
