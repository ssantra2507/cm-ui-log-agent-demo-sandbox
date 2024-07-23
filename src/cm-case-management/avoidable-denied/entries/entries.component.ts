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
import * as moment from 'moment';
import { AvoidableDeniedComponent } from '../avoidable-denied.component';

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
  @Output() selectedRow = new EventEmitter<object>();
  private attachModalRef: BsModalRef;
  public isTabDevice: boolean;
  public rowBasedContextList: ISymplContextualMenuItem[] = [];
  @ViewChild('entriesTable') entriesTable: Table;
  @Output() addNewRow = new EventEmitter();

  constructor(
    protected fb: UntypedFormBuilder,
    private avoidableDeniableComponent: AvoidableDeniedComponent,
    public elementRef: ElementRef,
    protected authenticationService: AuthenticationService,
    protected modalService: BsModalService,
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
    const controls = this.avoidableDeniedDays.controls as unknown as FormArray;
    let Btn: string = 'btnName' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
    controls?.at(index)?.get('isNew').setValue(false);
  }
  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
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
  oncontextMenuClick(menuItemKey: string, rowIndex, gridData): void {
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

  /**adding new row */
  public addNewEntries(){
    const length = this.avoidableDeniedDays.controls.length as unknown as number;
    this.addNewRow.emit(length);
    this.rowExpand(length);
  }

  /**to calculate number of days between start and end date */
  public onUIControlDateChange(index): void {
    const controls = this.avoidableDeniedDays.controls as unknown as FormArray;
    if (controls?.at(index)?.get('DateOfADDaysBegin').value && controls?.at(index)?.get('DateOfADDaysEnd').value) {
      if (controls?.at(index)?.get('DateOfADDaysBegin').value === controls?.at(index)?.get('DateOfADDaysEnd').value) {
        controls?.at(index)?.get('AvoidableDeniedDays').setValue(1);
      } else {
        const sdt = moment(controls?.at(index)?.get('DateOfADDaysBegin').value, 'MM:DD:YYYY');
        const edt = moment(controls?.at(index)?.get('DateOfADDaysEnd').value, 'MM:DD:YYYY');
        const nofDays = edt.diff(sdt, 'days');
        controls?.at(index)?.get('AvoidableDeniedDays').setValue(nofDays);
      }
      this.avoidableDeniableComponent.totalAvoidableDeniableDaysCount = this.getAvoidableDeniableFormControls(
        this.theForm.controls,index
      );
    } else {
      controls?.at(index)?.get('AvoidableDeniedDays').setValue(null);
      this.avoidableDeniableComponent.totalAvoidableDeniableDaysCount = this.getAvoidableDeniableFormControls(
        this.theForm.controls,index
      );
    }
  }

  getAvoidableDeniableFormControls(controls,index){
    return this.avoidableDeniableComponent.getTotalAvoidableDeniableDays(
      controls,index
    );
  }
  public rowExpand(index) {
    this.entriesTable.toggleRow(this.entriesTable.value[index]);
  }
}
