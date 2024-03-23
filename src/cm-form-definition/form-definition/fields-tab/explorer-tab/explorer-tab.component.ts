import { AfterViewInit, ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { constantSubTabs } from 'src/cm-core/classes/constant';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalService } from 'ngx-bootstrap/modal';

import { SubSink } from 'subsink';
@Component({
  selector: 'cm-app-explorer-tab',
  templateUrl: './explorer-tab.component.html',
  styleUrls: ['./explorer-tab.component.scss'],
})
export class ExplorerTabComponent implements OnInit, AfterViewInit {
  fieldsToShow = {
    PatientExplorerColHeader: true,
  };
  @Input() definitionGridData;
  columnHeader;
  message: string;
  private subSink = new SubSink();

  constructor(
    protected modalService: BsModalService,
    public fieldTabService: FieldTabService,
    public cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService
  ) {}

  ngOnInit(): void {
    this.columnHeader = 'Subcriteria - ' + this.definitionGridData?.getRawValue()?.Criteria;

    this.getDisplayFieldLoadCount();
  }
  validationError(validate: AbstractControl) {
    return Utilities.validationError(validate);
  }
  getDisplayFieldLoadCount() {}

  ngAfterViewInit() {
    this.checkFieldsToShow();
  }

  checkFieldsToShow() {
    this.fieldsToShow = {
      PatientExplorerColHeader: true,
    };
    if (
      [constantSubTabs.grid, constantSubTabs.tab].includes(this.definitionGridData?.value?.ResponseValidation?.Name)
    ) {
      this.fieldsToShow = { PatientExplorerColHeader: false };
    }
    // this.cdRef.detectChanges();
  }
}
