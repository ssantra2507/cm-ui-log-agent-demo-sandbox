/* eslint-disable @typescript-eslint/quotes */
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMDischPlanning, HCMService, PatientService } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { AbstractControl, FormGroup, UntypedFormGroup } from '@angular/forms';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { customTable, dischargeGridStateManagement, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
@Component({
  selector: 'cm-assessment-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './assessment-tab.component.html',
  styleUrl: './assessment-tab.component.scss',
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AssessmentTabComponent
  extends MidasTabPushComponent<HCMDischPlanning>
  implements OnInit, OnDestroy, AfterViewInit
{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() customGridState: dischargeGridStateManagement;
  @Input() multiSelect;

  public encounterID: number;
  public patientID: number;
  currentFormGroup: UntypedFormGroup = null;
  public isTabDevice: boolean;

  /** local dictionary arrays. */
  @Input() agencyDataDict: DictLookupAndLookupResults;
  @Input() agencyTypeDataDict: DictLookupAndLookupResults;
  /** grid templates. */
  @Input() currentAgencyTemplate;
  @Output() selectedindexfromassesment = new EventEmitter<object>();
  public tableDataAgency: Array<customTable> = [];
  public tableDataDependentCare: Array<customTable> = [];
  public tableDataCaretaker: Array<customTable> = [];
  public tableParamAgency: pTableParameters;
  public tableParamDependentCare: pTableParameters;
  public tableParamCaretaker: pTableParameters;

  constructor(
    protected modalService: BsModalService,
    protected apiHCMService: HCMService,
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    public cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
    this.tableDataAgency = [
      {
        tableHeader: {
          headerName: 'Agency',
          headerCssClass: '',
          isMandatory: false,
        },
        formControl: 'Agency',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Type',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'Type',
        rowCssClass: 'word-break-all',
      },
    ];
    this.tableDataDependentCare = [
      {
        tableHeader: {
          headerName: 'Dependents being cared for',
          headerCssClass: '',
          isMandatory: false,
        },
        formControl: 'DependentCare',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Hours',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'DependentCareHours',
        rowCssClass: 'word-break-all',
      },
    ];
    this.tableDataCaretaker = [
      {
        tableHeader: {
          // eslint-disable-next-line @typescript-eslint/quotes
          headerName: "Patient's caretakers",
          headerCssClass: '',
          isMandatory: false,
        },
        formControl: 'PatientCare',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Frequency',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'Frequency',
        rowCssClass: 'word-break-all',
      },
    ];
    this.tableParamAgency = {
      cssClass: 'color-table',
      id: 'CurrentAgency',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add agency',
      editText: 'Edit agency',
      tableHeight: this.isTabDevice ? '224px' : '220px',
      heightPro: this.isTabDevice ? '224px' : '220px',
      deleteText: 'agency',
      deleteTitle: 'agency?',
      SelectionRequired: false,
    };

    this.tableParamDependentCare = {
      cssClass: 'color-table',
      id: 'DependentCare',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add dependents',
      editText: 'Edit dependents',
      deleteText: 'dependent care details',
      deleteTitle: 'dependent care details?',
      tableHeight: this.isTabDevice ? '224px' : '220px',
      heightPro: this.isTabDevice ? '224px' : '220px',
      SelectionRequired: false,
    };

    this.tableParamCaretaker = {
      cssClass: 'color-table',
      id: 'PatientCare',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add patient caretakers',
      editText: 'Edit patient caretakers',
      deleteText: 'caretaker details',
      deleteTitle: 'caretaker details?',
      tableHeight: this.isTabDevice ? '224px' : '220px',
      heightPro: this.isTabDevice ? '224px' : '220px',
      SelectionRequired: false,
    };
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public updateSelectedIndex(EventIndex, gridName) {
    this.selectedindexfromassesment.emit({ selectedIndex: EventIndex, gridname: gridName });
  }
}
