import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  ViewEncapsulation,
  Output,
  EventEmitter,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormBuilder } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { SubSink } from 'subsink/dist/subsink';
import { CoreService } from 'src/cm-services/public-api';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-entries',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, GridComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './entries.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './entries.component.scss',
})
export class EntriesComponent implements OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean;
  @Input() selectedRowIndex: number;
  @Input() expandRow: boolean = false;
  @Output() selectedRow = new EventEmitter<number>();
  @Output() cloneRow = new EventEmitter<number>();
  @Output() deleteRow = new EventEmitter<number>();
  @Output() numOfDays = new EventEmitter();
  @Output() attemptCollapse = new EventEmitter<void>();
  public includeCertEndDate: boolean = false;
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  expandedRowIndex = {};
  public utils = new Utilities();
  public formControl;
  public dtSelectedRows;
  private previousIndex;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  private subSink = new SubSink();
  emptyFormArray = this.fb.array([]);
  constructor(
    protected modalService: BsModalService,
    public caseManagementService: CmCaseManagementService,
    public fb: UntypedFormBuilder,
    public coreService: CoreService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.initialConfig();
    this.dtSelectedRows = this.theForm.controls[this.selectedRowIndex];
    // eslint-disable-next-line quotes
    this.subSink.sink = this.coreService?.getSiteParameter("HCM - CERT & A/D DAYS AS 'TO'?").subscribe((response) => {
      this.includeCertEndDate = response === 'N';
    });
  }

  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
    this.expandedRowIndex = this.caseManagementService?.customGridState?.Entry;
  }
  private initialConfig() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Type',
          headerCssClass: 'typeWidth',
          isSortEnabled: true,
        },
        formControl: 'TypeOfDaysAD',
      },
      {
        tableHeader: {
          headerName: 'Start date',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'DateOfADDaysBegin',
      },
      {
        tableHeader: {
          headerName: 'End date',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'DateOfADDaysEnd',
      },
      {
        tableHeader: {
          headerName: '# Days',
          headerCssClass: 'daysWidth',
        },
        formControl: 'AvoidableDeniedDays',
        rowCssClass: 'text-end',
      },
      {
        tableHeader: {
          headerName: 'Location',
          headerCssClass: 'typeWidth',
        },
        formControl: 'Location',
      },
      {
        tableHeader: {
          headerName: 'Entered by',
          headerCssClass: 'typeWidth',
        },
        formControl: 'EnteredBy',
      },
      {
        tableHeader: {
          headerName: 'Amount',
          headerCssClass: 'typeWidth',
        },
        formControl: 'DollarsAvoidableDenied',
      },
      {
        tableHeader: {
          headerName: 'Atts.',
          headerCssClass: 'fileAttrWidth',
        },
        formControl: 'Files',
        isFile: true,
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'AvoidableDeniedDays',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'Avoidable/Denied type </br> and  all its associated information',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'entry?',
      SelectionRequired: true,
      headerConfigSort: [
        { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
        { field: 'DateOfADDaysBegin', dataType: 'date' },
        { field: 'DateOfADDaysEnd', dataType: 'date' },
      ],
      isExpandInError: true,
    };
  }
  public setExpandedRow(selectedObject) {
    this.selectedRow.emit(selectedObject?.ID);
    this.caseManagementService.customGridState.Entry = selectedObject;
  }
  public getDeletedRow(index) {
    this.deleteRow.emit(index);
  }

  public validationError(
    field: AbstractControl,
    fieldLabel: string = ''
  ): string | boolean {
    if (fieldLabel === 'DollarsAvoidableDenied') {
      if (field?.errors?.maxlength?.actualLength > field?.errors?.maxlength?.requiredLength) {
        field.setErrors(null);
      }
    }
    return Utilities.validationError(field);
  }

  public AttachFiles(rowData) {
    const f = new Filefunctions();
    f.AttachFile(
      rowData,
      this.attachModalRef,
      this.isInquiry,
      this.caseManagementService.getAttachmentHeader(rowData),
      this.modalService,
      []
    );
  }

  // /**to calculate number of days between start and end date */
  public onUIControlDateChange(rowData): void {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData?.controls['DateOfADDaysBegin']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData.controls['DateOfADDaysEnd']?.updateValueAndValidity();

    let days: number;
    const startDate = rowData?.get('DateOfADDaysBegin').value;
    const enddDate = rowData?.get('DateOfADDaysEnd').value;
    if (startDate && enddDate) {
      const beginDate = new Date(startDate).toLocaleDateString();
      const endDate = new Date(enddDate).toLocaleDateString();
      if (beginDate === endDate) {
        days = 1;
      } else {
        days = parseInt(this.utils.calculateDays(startDate, enddDate));
        if (this.includeCertEndDate) days = days + 1;
      }
    } else {
      days = null;
    }
    rowData?.get('AvoidableDeniedDays').setValue(days);
  }

  public collapseAttempted() {
    this.attemptCollapse.emit();
  }
}
