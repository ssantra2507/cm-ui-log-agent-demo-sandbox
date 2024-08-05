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
  SimpleChanges,
  AfterViewInit,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { Table } from 'primeng/table';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import * as moment from 'moment';
import { SortEvent } from 'primeng/api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SubSink } from 'subsink';
import { delay, of } from 'rxjs';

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
  @Input() expandRow: boolean;
  @Output() selectedRow = new EventEmitter<number>();
  @Output() cloneRow = new EventEmitter<number>();
  @Output() numOfDays = new EventEmitter();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  public rowBasedContextList: ISymplContextualMenuItem[] = [];
  @ViewChild('entriesTable') entriesTable: Table;
  @ViewChild('entriesTable', { static: true }) entries: ElementRef;
  public utils = new Utilities();
  private subSink = new SubSink();
  previouslyClickedContextIndex: number = -1;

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
    this.rowBasedContextList = this.setDefaultMenuItems();
  }
  ngOnChanges(changes: SimpleChanges): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();

    if (changes.expandRow.currentValue) {
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions, @typescript-eslint/dot-notation
      let footer: HTMLElement = this.entries['el']?.nativeElement?.querySelector('tfoot');
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      this.isNotEmptyForm ? footer?.classList?.add('d-none') : '';
      this.rowExpand(this.selectedRowIndex);
      this.scrollToIndex();
    }
  }
  private scrollToIndex() {
    this.subSink.sink = of({})
      .pipe(delay(0))
      .subscribe(() => {
        const index = this.selectedRowIndex !== 0 ? this.selectedRowIndex - 1 : this.selectedRowIndex;
        const expRow = this.elementRef?.nativeElement?.querySelector(`.p-datatable-tbody #cm_rowId${index}`);
        if (expRow) {
          (expRow as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
  }
  ngAfterViewInit(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions, @typescript-eslint/dot-notation
    let footer: HTMLElement = this.entries['el']?.nativeElement?.querySelector('tfoot');
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isNotEmptyForm ? footer?.classList?.add('d-none') : '';
  }
  public closeRowExpansion(index): void {
    const controls = this.avoidableDeniedDays?.controls as unknown as FormArray;
    const formGroup = controls?.at(index) as FormGroup;

    if (formGroup && formGroup.valid) {
      let Btn: string = 'btnName' + index;
      const btnSelct = `#${Btn}`;
      const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
      eleValue.click();
      formGroup.get('isNew')?.setValue(false);
    }
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  public getSelectedRows(index) {
    this.selectedRow.emit(index);
  }
  public CountFiles(rowData) {
    const f = new Filefunctions();
    return rowData ? f.CountFiles(rowData) : 0;
  }
  public AttachFiles(rowData, event?) {
    this.handleRowEdit(event);
    const f = new Filefunctions();
    f.AttachFile(rowData, this.attachModalRef, this.isInquiry, 'Avoidable/Denied Days', this.modalService, []);
  }

  showContextMenu(event) {
    this.handleRowEdit(event);
  }

  public setDefaultMenuItems(isInquiryMode: boolean = false) {
    return [
      {
        text: 'Duplicate',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: isInquiryMode,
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
        // this.removeRow(rowIndex, gridData);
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
  public removeRow(controlName) {
    this.caseManagementService.setDeleteRow(controlName);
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
    this.entriesTable.toggleRow(this.entriesTable.value[index]);
  }
  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
    { field: 'DateOfADDaysBegin', dataType: 'date' },
    { field: 'DateOfADDaysEnd', dataType: 'date' },
  ];

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.avoidableDeniedDays?.controls, this.headerConfig) as unknown;
  }
}
