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

@Component({
  selector: 'cm-app-entries',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './entries.component.html',
  styleUrl: './entries.component.scss',
})
export class EntriesComponent implements OnChanges, OnInit {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() isNotEmptyForm: boolean;
  @Output() selectedRow = new EventEmitter<object>();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  public rowBasedContextList: ISymplContextualMenuItem[] = [];
  @ViewChild('entriesTable') entriesTable: Table;
  public utils = new Utilities();
  @Output() numOfDays = new EventEmitter();

  constructor(
    protected fb: UntypedFormBuilder,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    protected modalService: BsModalService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    this.rowBasedContextList = this.setDefaultMenuItems();
  }
  ngOnChanges(): void {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }
  public closeRowExpansion(index): void {
    this.isNotEmptyForm = true;
    const controls = this.avoidableDeniedDays?.controls as unknown as FormArray;
    let Btn: string = 'btnName' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
    controls?.at(index)?.get('isNew').setValue(false);
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }
  public getSelectedRows(rowData) {
    this.selectedRow.emit(rowData);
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
  public setDefaultMenuItems(isInquiryMode: boolean = false) {
    return [
      {
        text: 'Duplicate',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled: !isInquiryMode,
      },

      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: isInquiryMode,
      },
    ];
  }
  oncontextMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'CloneRow':
        //this.cloneRow(rowIndex, gridData);
        return;
      case 'Delete':
        // this.removeRow(rowIndex, gridData);
        return;
    }
  }
  handleRowEdit(event) {
    event?.stopPropagation();
  }

  /**to calculate number of days between start and end date */
  public onUIControlDateChange(rowData): void {
    let days;
    if (rowData?.get('DateOfADDaysBegin').value && rowData?.get('DateOfADDaysEnd').value) {
      const beginDate = new Date(rowData?.get('DateOfADDaysBegin').value).toLocaleDateString();
      const endDate = new Date(rowData?.get('DateOfADDaysEnd').value).toLocaleDateString();
      if (beginDate === endDate) {
        days = 1;
      } else {
        days = this.utils.calculateDays(rowData?.get('DateOfADDaysBegin').value, rowData?.get('DateOfADDaysEnd').value);
      }
    } else {
      days = null;
    }
    rowData?.get('AvoidableDeniedDays').setValue(days);
  }

  public rowExpand(index) {
    this.entriesTable.toggleRow(this.entriesTable.value[index]);
  }
  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
    { field: 'DateOfADDaysBegin', dataType: 'date' },
    { field: 'DateOfADDaysEnd', dataType: 'date' },
  ];

  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  }
  avoidableDeniedDaysSet(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as FormArray;
  }

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.avoidableDeniedDays?.controls, this.headerConfig) as unknown;
  }
}
