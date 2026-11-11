import { ChangeDetectorRef, Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';

import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { BsModalService } from 'ngx-bootstrap/modal';

import { SubSink } from 'subsink';
import { ExplorerTabTestIds } from './explorer-tab.testids';
@Component({
  standalone: false,
  selector: 'cm-app-explorer-tab',
  templateUrl: './explorer-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./explorer-tab.component.scss'],
})
export class ExplorerTabComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ExplorerTabTestIds;


  public fieldsToShow = {
    PatientExplorerColHeader: true,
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
