import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

@Component({
  standalone: false,
  selector: 'cm-app-elapsed',
  templateUrl: './elapsed.component.html',
  styleUrls: ['./elapsed.component.scss'],
})
export class ElapsedComponent implements OnInit {
  @Input() definitionGridData: FormGroup;
  @Input() tabName: string;
  @Input() formType;
  public startLabelName;
  public endLabelName;
  public startControlName;
  public endControlName;
  private workId;
  public lookUpID;
  public dictionaryValue;
  constructor(
    protected cdRef: ChangeDetectorRef,
    protected formDefinitionService: FormDefinitionService,
    protected fieldTabService: FieldTabService
  ) {}
  ngOnInit(): void {
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};

    this.lookUpID = `${responseType?.SessionID}.${this.fieldTabService?.workId}`;

    if (this.tabName === 'Elapsed Combo') {
      this.startLabelName = 'Start Combo Date/Time';
      this.dictionaryValue = 'FocusDefnComboDateTimeFields';
      this.endLabelName = 'End Combo Date/Time';
      this.startControlName = 'StartCombinedDateTimeField';
      this.endControlName = 'EndCombinedDateTimeField';
    } else if (this.tabName === 'Elapsed Days') {
      this.startLabelName = 'Start Date';
      this.endLabelName = 'End Date';
      this.dictionaryValue = 'FocusDefnDateFields';
      this.startControlName = 'StartDateField';
      this.endControlName = 'EndDateField';
    } else {
      this.startLabelName = 'Start Time';
      this.endLabelName = 'End Time';
      this.dictionaryValue = 'FocusDefnTimeFields';
      this.startControlName = 'StartTimeField';
      this.endControlName = 'EndTimeField';
    }
  }
  changeStatus() {
    this.fieldTabService.elapsStatus = true;
  }
}
