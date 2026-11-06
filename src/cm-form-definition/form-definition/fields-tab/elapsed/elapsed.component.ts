import { ChangeDetectorRef, Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { ELAPSED_RANGE_REQUIRED_MESSAGE } from 'src/cm-model/form-definition';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { ElapsedTestIds } from './elapsed.testids';

@Component({
  standalone: false,
  selector: 'cm-app-elapsed',
  templateUrl: './elapsed.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./elapsed.component.scss'],
})
export class ElapsedComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ElapsedTestIds;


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
  /** Shown on every elapsed tab (Combo, Days, Time) regardless of whether the operands are filled in —
   * it states what the field needs, it is not a validation message about the current state. */
  public readonly rangeRequiredMessage = ELAPSED_RANGE_REQUIRED_MESSAGE;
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
