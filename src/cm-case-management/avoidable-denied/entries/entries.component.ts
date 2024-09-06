import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  ViewEncapsulation,
  Output,
  EventEmitter,
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormBuilder } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-entries',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, GridComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './entries.component.html',
  styleUrl: './entries.component.scss',
})
export class EntriesComponent implements OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean;
  @Input() selectedRowIndex: number;
  @Input() expandRow: boolean = false;
  @Input() isStoreData: boolean = false;
  @Output() selectedRow = new EventEmitter<number>();
  @Output() cloneRow = new EventEmitter<number>();
  @Output() deleteRow = new EventEmitter<number>();
  @Output() numOfDays = new EventEmitter();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  expandedRowIndex = {};
  public utils = new Utilities();
  public formControl;
  public dtSelectedRows;
  private previousIndex;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  emptyFormArray = this.fb.array([]);
  constructor(
    protected modalService: BsModalService,
    public caseManagementService: CmCaseManagementService,
    public fb: UntypedFormBuilder
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.initialConfig();
    this.dtSelectedRows = this.theForm.controls[this.selectedRowIndex];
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
          headerName: 'Start Date',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'DateOfADDaysBegin',
      },
      {
        tableHeader: {
          headerName: 'End Date',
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
      tableHeight: '272px',
      heightPro: '272px',
      deleteTitle: 'entry?',
      headerConfigSort: [
        { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
        { field: 'DateOfADDaysBegin', dataType: 'date' },
        { field: 'DateOfADDaysEnd', dataType: 'date' },
      ],
    };
  }
  public setExpandedRow(index) {
    let status = true;
    if (index === -1) {
      index = this.previousIndex;
      status = false;
    }
    this.previousIndex = index;
    this.selectedRow.emit(index);
    this.caseManagementService.customGridState.Entry = { ID: index, Status: status };
  }
  public getDeletedRow(index) {
    this.deleteRow.emit(index);
  }

  public validationError(field: AbstractControl): string | boolean {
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

  // validateEntryGrid() {
  //   let copiedFormGroup = this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  //   let isInlineError: boolean = false;
  //   copiedFormGroup?.controls.forEach((field) => {
  //     if (
  //       field?.get('DateOfADDaysBegin').status === 'INVALID' ||
  //       field?.get('DateOfADDaysEnd').status === 'INVALID' ||
  //       field?.get('DollarsAvoidableDenied').status === 'INVALID'
  //     ) {
  //       isInlineError = true;
  //       return isInlineError;
  //     }
  //   });
  //   return isInlineError;
  // }

  // /**
  //  * this method is used to toggle context-menu
  //  * @param $event - event
  //  * @param index selected row
  //  */

  // public duplicateRow(index) {
  //   this.cloneRow.emit(index);
  // }
  // public removeRow(selectedIndex) {
  //   this.deleteRow.emit(selectedIndex);
  // }
  // /**to calculate number of days between start and end date */
  public onUIControlDateChange(rowData): void {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData?.controls['DateOfADDaysBegin']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData.controls['DateOfADDaysEnd']?.updateValueAndValidity();

    let days;
    const startDate = rowData?.get('DateOfADDaysBegin').value;
    const enddDate = rowData?.get('DateOfADDaysEnd').value;
    if (startDate && enddDate) {
      const beginDate = new Date(startDate).toLocaleDateString();
      const endDate = new Date(enddDate).toLocaleDateString();
      if (beginDate === endDate) {
        days = 1;
      } else {
        days = this.utils.calculateDays(startDate, enddDate);
      }
    } else {
      days = null;
    }
    rowData?.get('AvoidableDeniedDays').setValue(days);
  }

  // public checkIsRowInvalid(avoidableDeniedDatas) {
  //   let isRowInvalid: boolean = false;
  //   if (
  //     avoidableDeniedDatas?.get('DateOfADDaysBegin')?.status === 'INVALID' ||
  //     avoidableDeniedDatas?.get('DateOfADDaysEnd')?.status === 'INVALID' ||
  //     avoidableDeniedDatas?.get('DollarsAvoidableDenied')?.status === 'INVALID'
  //   ) {
  //     isRowInvalid = true;
  //   }
  //   return isRowInvalid;
  // }
}
