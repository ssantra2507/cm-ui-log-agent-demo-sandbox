import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalService } from 'ngx-bootstrap/modal';

import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-lookup-tab',
  templateUrl: './lookup-tab.component.html',
  styleUrls: ['./lookup-tab.component.scss'],
})
export class LookupTabComponent implements OnInit {
  fieldsToShow = {
    ProcessFocusLookUpColHeader: true,
  };
  @Input() definitionGridData;
  private columnHeader;
  private message: string;
  private subSink = new SubSink();

  constructor(
    protected modalService: BsModalService,
    protected fieldTabService: FieldTabService,
    private cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService
  ) {}

  ngOnInit(): void {
    this.columnHeader = 'Subcriteria - ' + this.definitionGridData?.getRawValue()?.Criteria;
  }
  private validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }
}
