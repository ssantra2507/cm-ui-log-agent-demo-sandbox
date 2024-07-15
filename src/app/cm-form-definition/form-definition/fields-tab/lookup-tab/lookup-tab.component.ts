import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';

import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/app/cm-core/classes/utilities';

import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { BsModalService } from 'ngx-bootstrap/modal';

import { SubSink } from 'subsink';

@Component({
  selector: 'cm-app-lookup-tab',
  templateUrl: './lookup-tab.component.html',
  styleUrls: ['./lookup-tab.component.scss'],
})
export class LookupTabComponent implements OnInit {
  fieldsToShow = {
    ProcessFocusLkupColHeader: true,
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
  public validationError(validate: AbstractControl) {
    return Utilities?.validationError(validate);
  }
}
