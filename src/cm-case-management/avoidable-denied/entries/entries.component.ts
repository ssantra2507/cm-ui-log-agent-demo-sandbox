import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  OnInit,
  ElementRef,
  ViewEncapsulation,
  Output,
  EventEmitter,
  ViewChild,
  AfterViewInit,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { Table } from 'primeng/table';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import * as moment from 'moment';
import { SortEvent } from 'primeng/api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SubSink } from 'subsink';
import { ContextualMenuItem } from 'src/cm-model/hcm-model';

@Component({
  selector: 'cm-app-entries',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './entries.component.html',
  styleUrl: './entries.component.scss',
})
export class EntriesComponent implements OnChanges, OnInit, AfterViewInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean;
  @Input() selectedRowIndex: number;
  @Input() expandRow: boolean = false;
  @Output() selectedRow = new EventEmitter<number>();
  @Output() cloneRow = new EventEmitter<number>();
  @Output() deleteRow = new EventEmitter<number>();
  @Output() numOfDays = new EventEmitter();
  @Output() attemptCollapse = new EventEmitter();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  public rowBasedContextList: ContextualMenuItem[] = [];
  @ViewChild('entriesTable') entriesTable: Table;
  @ViewChild('entriesTable', { static: true }) entries: ElementRef;
  public utils = new Utilities();
  private subSink = new SubSink();
  previouslyClickedContextIndex: number = -1;
  public dtSelectedRows;
  tableHeight: string = '260px';
  heightPro = 'auto';
  @ViewChild('tableContainerRef') tableContainer: ElementRef;
  isResetRequired: boolean = false;
  isLargeScreen: boolean = true;
  constructor(
    protected fb: UntypedFormBuilder,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    protected modalService: BsModalService,
    public caseManagementService: CmCaseManagementService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.dtSelectedRows = this.avoidableDeniedDays.controls[this.selectedRowIndex];
    this.subSink.sink = this.caseManagementService.addEntrySubscription.subscribe((data) => {
      this.rowExpand(data);
      this.scrollToIndex();
    });
  }
  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  ngAfterViewInit(): void {
    this.resetTableHeight();
    if (this.avoidableDeniedDays.controls.length) {
      this.avoidableDeniedDays.controls.forEach((formGroup) => {
        const rawValues = formGroup.getRawValue();
        if (rawValues.isExpanded) {
          this.triggerExpand();
          this.scrollToIndex();
        }
      });
    }
  }

  private triggerExpand() {
    setTimeout(() => {
      let selectedRow = this.entriesTable.value[this.selectedRowIndex]
        ? this.entriesTable.value[this.selectedRowIndex]
        : this.avoidableDeniedDays.controls[this.selectedRowIndex];
      this.entriesTable.toggleRow(selectedRow);
      this.expandRow = false;
      setTimeout(() => {
        const expRow = this.elementRef?.nativeElement?.querySelector(
          `.p-datatable-tbody #cm_expanded${this.selectedRowIndex} #cm_ep_TDaysAD input `
        );
        expRow?.focus();
      }, 50);
    }, 100);
  }

  private scrollToIndex() {
    setTimeout(() => {
      const index = this.selectedRowIndex !== 0 ? this.selectedRowIndex - 1 : this.selectedRowIndex;
      const expRow = this.elementRef?.nativeElement?.querySelector(`.p-datatable-tbody #cm_rowId${index}`);
      if (expRow) {
        (expRow as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  public closeRowExpansion(index): void {
    const controls = this.avoidableDeniedDays?.controls as unknown as FormArray;
    const formGroup = controls?.at(index) as FormGroup;
    this.attemptCollapse.emit();

    if (formGroup && formGroup.status !== 'INVALID') {
      let Btn: string = 'btnName' + index;
      const btnSelct = `#${Btn}`;
      const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
      eleValue.click();
      formGroup.get('isNew')?.setValue(false);
      formGroup.get('isExpanded')?.setValue(false);
    }
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public CountFiles(rowData) {
    const f = new Filefunctions();
    return rowData ? f.CountFiles(rowData) : 0;
  }
  public AttachFiles(rowData, event?) {
    this.handleRowEdit(event);
    const f = new Filefunctions();
    f.AttachFile(
      rowData,
      this.attachModalRef,
      this.isInquiry,
      this.getAttachmentHeader(rowData),
      this.modalService,
      []
    );
  }

  getAttachmentHeader(rowData: Map<string, { value: { Name?: string } }>): string {
    const typeOfDaysAD = rowData?.get('TypeOfDaysAD')?.value?.Name || '';
    const dateOfADDaysBeginEntry = rowData?.get('DateOfADDaysBegin');
    const dateOfADDaysBegin =
      typeof dateOfADDaysBeginEntry?.value === 'string'
        ? dateOfADDaysBeginEntry.value
        : dateOfADDaysBeginEntry?.value?.Name || '';

    const dateOfADDaysEndEntry = rowData?.get('DateOfADDaysEnd');
    const dateOfADDaysEnd =
      typeof dateOfADDaysEndEntry?.value === 'string'
        ? dateOfADDaysEndEntry.value
        : dateOfADDaysEndEntry?.value?.Name || '';

    let attachmentHeader = '';

    if (!typeOfDaysAD && !dateOfADDaysBegin && !dateOfADDaysEnd) {
      attachmentHeader = '--';
    }

    if (typeOfDaysAD) {
      attachmentHeader += typeOfDaysAD;
    }

    if (typeOfDaysAD && (dateOfADDaysBegin || dateOfADDaysEnd)) {
      attachmentHeader += ' | ';
    }

    if (dateOfADDaysBegin) {
      attachmentHeader += dateOfADDaysBegin;
    }

    if (dateOfADDaysBegin || dateOfADDaysEnd) {
      attachmentHeader += ' - ';
    }

    if (dateOfADDaysEnd) {
      attachmentHeader += dateOfADDaysEnd;
    }

    return attachmentHeader;
  }

  showContextMenu(event, avoidableDeniedDatas) {
    this.handleRowEdit(event);
    this.setDefaultMenuItems(this.isInquiry, avoidableDeniedDatas);
  }

  validateEntryGrid() {
    let copiedFormGroup = this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
    let isInlineError: boolean = false;
    copiedFormGroup?.controls.forEach((field) => {
      if (
        field?.get('DateOfADDaysBegin').status === 'INVALID' ||
        field?.get('DateOfADDaysEnd').status === 'INVALID' ||
        field?.get('DollarsAvoidableDenied').status === 'INVALID'
      ) {
        isInlineError = true;
        return isInlineError;
      }
    });
    return isInlineError;
  }

  public setDefaultMenuItems(isInquiryMode: boolean = false, avoidableDeniedDatas) {
    this.rowBasedContextList = [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: isInquiryMode || this.validateEntryGrid() || this.checkIsEmptyRow(avoidableDeniedDatas),
      },

      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: isInquiryMode,
      },
    ];
  }
  oncontextMenuClick(menuItemKey: string, rowIndex?): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(rowIndex);
        return;
      case 'Delete':
        this.removeRow(rowIndex);
        return;
    }
  }
  handleRowEdit(event) {
    event?.stopPropagation();
  }
  /**
   * this method is used to toggle context-menu
   * @param $event - event
   * @param index selected row
   */
  toggleContext($event, index) {
    this.handleRowEdit($event);
    if (index !== this.previouslyClickedContextIndex) {
      const previousElement = this.elementRef.nativeElement.querySelector(
        '#contextMenuSelector_' + this.previouslyClickedContextIndex
      );
      if (previousElement) {
        previousElement.lastElementChild.visible = false;
      }
    }
    const currentElement = this.elementRef.nativeElement.querySelector('#contextMenuSelector_' + index);
    if (currentElement) {
      currentElement.lastElementChild.directionalHint = 'bottom-end';
    }

    this.previouslyClickedContextIndex = index;
  }
  public duplicateRow(index) {
    this.cloneRow.emit(index);
  }
  public removeRow(selectedIndex) {
    this.deleteRow.emit(selectedIndex);
  }
  /**to calculate number of days between start and end date */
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

  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  }
  public rowExpand(index) {
    if ((!this.validateEntryGrid() && this.theForm.valid) || this.theForm.status === 'DISABLED') {
      let selectedRow = this.entriesTable.value[index]
        ? this.entriesTable.value[index]
        : this.avoidableDeniedDays.controls[index];
      this.entriesTable.toggleRow(selectedRow);
      this.expandRow = false;
      this.avoidableDeniedDays.controls[index]?.get('isExpanded').setValue(true);
      setTimeout(() => {
        const expRow = this.elementRef?.nativeElement?.querySelector(
          `.p-datatable-tbody #cm_expanded${index} #cm_ep_TDaysAD input `
        );
        expRow?.focus();
      }, 50);
      this.selectedRow.emit(index);
    }
  }
  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
    { field: 'DateOfADDaysBegin', dataType: 'date' },
    { field: 'DateOfADDaysEnd', dataType: 'date' },
  ];

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.avoidableDeniedDays?.controls, this.headerConfig) as unknown;
  }

  public checkIsEmptyRow(avoidableDeniedDatas) {
    let isRowEmpty: boolean = false;
    if (
      avoidableDeniedDatas?.get('TypeOfDaysAD')?.value?.Name === '' &&
      avoidableDeniedDatas?.get('DateOfADDaysBegin')?.value === '' &&
      avoidableDeniedDatas?.get('DateOfADDaysEnd')?.value === '' &&
      avoidableDeniedDatas?.get('Location')?.value?.Name === '' &&
      avoidableDeniedDatas?.get('EnteredBy')?.value?.Name === '' &&
      avoidableDeniedDatas?.get('DollarsAvoidableDenied')?.value === ''
    ) {
      isRowEmpty = true;
    }
    return isRowEmpty;
  }

  public checkIsRowInvalid(avoidableDeniedDatas) {
    let isRowInvalid: boolean = false;
    if (
      avoidableDeniedDatas?.get('DateOfADDaysBegin')?.status === 'INVALID' ||
      avoidableDeniedDatas?.get('DateOfADDaysEnd')?.status === 'INVALID' ||
      avoidableDeniedDatas?.get('DollarsAvoidableDenied')?.status === 'INVALID'
    ) {
      isRowInvalid = true;
    }
    return isRowInvalid;
  }
  setHeight() {
    if (this.tableHeight === 'none' || this.isResetRequired) {
      return { maxHeight: this.tableHeight };
    }
    return { maxHeight: this.tableHeight, height: this.heightPro };
  }
  public onRowExpand(state) {
    this.heightPro = 'auto';
    if (state) {
      this.tableHeight = 'none';
    } else {
      this.heightPro = this.checkMaxHeight();
      this.tableHeight = '260px';
    }
  }
  resetTableHeight() {
    this.isResetRequired = true;
    setTimeout(() => {
      this.isResetRequired = false;
      this.heightPro = this.checkMaxHeight();
    }, 100);
  }
  checkMaxHeight() {
    const divElement = this.tableContainer?.nativeElement;
    if (divElement) {
      const currentHeight = divElement?.clientHeight;
      const maxHeight = window.getComputedStyle(divElement).maxHeight;
      const maxHeightValue = parseInt(maxHeight, 10);
      if (maxHeightValue && currentHeight >= maxHeightValue) {
        return '525px';
      }
    }
    return 'auto';
  }
}
