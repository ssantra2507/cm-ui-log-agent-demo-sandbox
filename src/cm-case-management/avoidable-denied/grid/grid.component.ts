import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  Renderer2,
  TemplateRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import {
  AbstractControl,
  FormGroup,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { Table } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/public_api';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CoreService } from 'projects/cm-midas-api';
import { debounceTime, delay, of } from 'rxjs';
import { SortEvent } from 'primeng/api';
import { SubSink } from 'subsink';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { customTable, pTableParameters } from '../../cm-case-management';
import { CmCaseManagementService } from '../../cm-case-management.service';

@Component({
  selector: 'cm-app-grid',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './grid.component.html',
  styleUrl: './grid.component.scss',
})
export class GridComponent implements AfterViewInit, OnChanges {
  @Input() expandedRowTemplateRef: TemplateRef<unknown> = null;
  @Input() tableInfo: Array<customTable> = [];
  @Input() pTableParam: pTableParameters;
  @Input() theForm: FormGroup;
  @Input() isSideBarExpanded: boolean;
  @Input() enableAddBtn: boolean = false;
  @Input() expandedRowIndex: { ID; Status };
  @Input() isInquiry: boolean;
  @Input() entrySelectedRow;
  @Output() getExpandedRowIndexFromStore = new EventEmitter<number>();
  @Output() selectedRowIndex = new EventEmitter<number>();
  @Output() getDeletedRow = new EventEmitter<number>();
  @ViewChild('customGrid') customGrid: Table;
  visible = true;
  @Input() trackingURL: string;
  @Output() trackingLinkData = new EventEmitter<{ trackingNumber: string; CarrierCode: number }>();
  @Input() focusTrackingNumber: boolean;

  isExpanded = false;
  isTabDevice: boolean;
  selectedRow: number = -1;
  public contextMenuList: Array<{}> = [];
  private currentIndex = -1;
  theformData;
  tableHeight: string;
  heightPro = 'auto';
  isResetRequired: boolean = false;
  selectedRows: number[] = [];
  private subSink = new SubSink();
  private attachModalRef: BsModalRef;
  isSuTable;
  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2,
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    private coreService: CoreService
  ) {
    this.isTabDevice = isIOSDevice();
  }
  @HostListener('document:mouseup')
  onMouseUp() {
    const currentTable = this.elementRef?.nativeElement?.querySelector('#' + this.pTableParam?.id);
    currentTable?.addEventListener('scroll', this.scroll.bind(this), true);
  }
  ngAfterViewInit() {
    this.tableHeight = this.pTableParam.tableHeight;
    this.checkTabSwitch();
  }

  ngOnChanges() {
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        this.rowExpand(this.expandedRowIndex?.ID, true, this.expandedRowIndex?.Status);
        this.selectedRow = this.expandedRowIndex?.ID;
        if (
          this.expandedRowIndex?.Status === false &&
          (this.entrySelectedRow === null || this.entrySelectedRow === undefined)
        ) {
          this.entrySelectedRow = [];
          this.isSuTable = true;
        }
      });
    this.resetTableHeight();
  }

  updateVisibility(): void {
    this.visible = false;
    setTimeout(() => {
      this.visible = true;
      this.resetTable();
    }, 200);
  }

  resetTable() {
    setTimeout(() => {
      const divElement = this.elementRef?.nativeElement?.querySelector('#table-container' + this.pTableParam?.id);
      if (divElement) {
        divElement.style.maxHeight = this.pTableParam?.tableHeight;
        divElement.style.height = this.checkMaxHeight();
      }
    }, 100);
  }

  resetTableHeight() {
    this.isResetRequired = true;
    setTimeout(() => {
      this.isResetRequired = false;
      this.heightPro = this.checkMaxHeight();
    }, 100);
  }

  checkTabSwitch() {
    this.caseManagementService.getIsTabSwitched().subscribe((value) => {
      if (value) {
        this.resetTableHeight();
      }
    });
  }

  public rowExpand(index: number, isRowExpanded: boolean = false, status: boolean = true) {
    if (this.tableInfo?.length > 0 && index >= 0 && !isRowExpanded && !this.theForm.invalid) {
      this.customGrid?.toggleRow(this.customGrid?.value[index]);
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + index + ` input`, index);
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      this.isSuTable ? (this.entrySelectedRow = []) : (this.entrySelectedRow = this.theForm?.controls[index]);
      this.getExpandedRowIndexFromStore.emit(index);
      this.selectedRow = index;
    } else if (isRowExpanded && this.tableInfo?.length > 0 && index >= 0) {
      const isExpanded = this.customGrid?.isRowExpanded(this.customGrid?.value[index]);
      if (isExpanded !== status) {
        this.customGrid?.toggleRow(this.customGrid?.value[index]);
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      !status ? (this.entrySelectedRow = []) : (this.entrySelectedRow = this.theForm?.controls[index]);
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + index + ` input`, index);
    } else {
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + this.selectedRow + ` input`, this.selectedRow);
    }
    this.scrollToTop();
    this.selectedRowIndex.emit(index);
  }

  public scrollToTop() {
    of({})
      .pipe(delay(this.isTabDevice ? 500 : 50))
      .subscribe(() => {
        const InputField = this.elementRef?.nativeElement?.querySelector(`.expandedBackground`);
        if (InputField !== null) {
          (InputField as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'start' });
        }
      });
  }

  public isAnObject(val: object | string | number): boolean {
    return typeof val === 'object';
  }
  public closeRowExpansion(index: number): void {
    if (this.customGrid?.value?.length > 0) {
      this.customGrid?.toggleRow(this.customGrid?.value[index]);
      this.selectedRows = [];
      if (
        this.expandedRowIndex?.Status === false &&
        (this.entrySelectedRow === null || this.entrySelectedRow === undefined)
      ) {
        this.entrySelectedRow = [];
      }
      this.getExpandedRowIndexFromStore.emit(-1);
      this.resetTableHeight();
    }
  }

  public onRowExpand(state) {
    this.heightPro = 'auto';
    if (state) {
      this.tableHeight = 'none';
    } else {
      this.heightPro = this.checkMaxHeight();
      this.tableHeight = this.pTableParam.tableHeight;
    }
  }
  public addNewRow(pTableId: string) {
    this.selectedRows = [];
    const gridLength = this.theForm?.controls?.length as unknown as number;
    const length = this.getFieldID();
    this.caseManagementService.setNewRow({ length, pTableId });
    setTimeout(() => {
      this.rowExpand(gridLength);
    }, 150);
  }
  handleExpand(event) {
    event?.stopPropagation();
  }

  setDefaultMenuItems() {
    this.contextMenuList = [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: this.isInquiry || this.theForm?.invalid ? true : false,
      },
      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: this.isInquiry ? true : false,
      },
    ];
  }

  private setFocus(element: string, rowIndex: number) {
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        let focusEle = this.elementRef?.nativeElement?.querySelector(
          `#expandedRow_${this.pTableParam?.id}${rowIndex} .expandedContainer ${element}`
        );
        if (focusEle !== null) {
          this.renderer?.selectRootElement(focusEle)?.focus();
        }
      });
  }

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.theForm?.controls, this.pTableParam?.headerConfigSort) as unknown;
  }

  public oncontextMenuClick(menuItemKey: string, rowIndex): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(rowIndex);
        return;
      case 'Delete':
        this.removeRow(rowIndex);
        return;
    }
  }

  toggleContext(index) {
    this.currentIndex = index;
    const currentElement = this.elementRef?.nativeElement?.querySelector(
      '#contextMenuSelector_' + this.pTableParam?.id + index
    );
    if (this.currentIndex === 0) {
      const currentTable = this.elementRef?.nativeElement?.querySelector(
        '#' + this.pTableParam?.id + ' .p-datatable-thead'
      );
      if (currentTable) {
        this.renderer?.setAttribute(currentTable, 'style', 'z-index:0 !important;');
      }
    }
    if (currentElement?.lastElementChild) {
      currentElement.lastElementChild.directionalHint = 'bottom-end';
    }
  }

  scroll(event) {
    //to hide context menu on table scroll
    if (event?.target?.className === 'p-datatable-wrapper') {
      of({})
        .pipe(debounceTime(200))
        .subscribe(() => {
          const currentElement = this.elementRef?.nativeElement?.querySelector(
            '#contextMenuSelector_' + this.pTableParam?.id + this.currentIndex
          );
          if (currentElement?.lastChild) {
            currentElement.lastChild.visible = false;
            const currentTable = this.elementRef?.nativeElement?.querySelector(
              '#' + this.pTableParam?.id + ' .p-datatable-thead'
            );
            if (currentTable) {
              this.renderer?.setAttribute(currentTable, 'style', 'z-index:566 !important;');
            }
          }
        });
    }
  }

  duplicateRow(rowIndex: number) {
    let selectedGrid = this.theForm as unknown as UntypedFormArray;
    const originalFormGroup = selectedGrid.at(rowIndex) as UntypedFormGroup;

    this.isSuTable = true;
    this.subSink.sink = of({})
      .pipe(delay(150))
      .subscribe(() => {
        this.selectedRows = [];
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions
        this.isSuTable ? (this.entrySelectedRow = []) : (this.entrySelectedRow = this.theForm?.controls[rowIndex]);
      });

    // Clone the original form group, including the group-level validator
    const clonedFormGroup = this.fb.group(
      {},
      {
        validator: originalFormGroup?.validator, // Copy synchronous validators
        asyncValidator: originalFormGroup?.asyncValidator, // Copy asynchronous validators
      }
    );

    // Copy controls and their values
    for (const controlName in originalFormGroup.controls) {
      if (originalFormGroup.controls.hasOwnProperty(controlName)) {
        const control = originalFormGroup.get(controlName);
        if (this.isFormArray(control)) {
          let clonedForm = this.duplicatedFormArray(control);
          clonedFormGroup.addControl(controlName, clonedForm);
        } else {
          clonedFormGroup.addControl(
            controlName,
            this.fb.control(control?.value, control?.validator, control?.asyncValidator)
          );
        }
      }
    }
    // Insert the cloned form group into the form array
    selectedGrid.insert(rowIndex + 1, clonedFormGroup);

    // Set specific values for the cloned row
    clonedFormGroup.get('FieldID')?.setValue(this.getFieldID());
    clonedFormGroup.get('isNew')?.setValue(true);

    // Expand the new row if needed
    this.rowExpand(rowIndex + 1);
  }

  duplicatedFormArray(control: AbstractControl): AbstractControl {
    if (control instanceof FormGroup) {
      const group = {};
      Object.keys(control.controls).forEach((key) => {
        group[key] = this.duplicatedFormArray(control.get(key));
      });
      return this.fb.group(group, { validators: control.validator, asyncValidators: control.asyncValidator });
    } else if (control instanceof UntypedFormArray) {
      const controls = control.controls.map((c) => this.duplicatedFormArray(c));
      return this.fb.array(controls, { validators: control.validator, asyncValidators: control.asyncValidator });
    } else if (control instanceof UntypedFormControl) {
      const clonedControl = this.fb.control(control.value, control.validator, control.asyncValidator);
      clonedControl.updateValueAndValidity();
      return clonedControl;
    }
  }

  isFormArray(control): boolean {
    return control && Array.isArray(control.controls);
  }

  private getFieldID() {
    let selectedGrid = this.theForm as unknown as UntypedFormArray;
    let latestIndex = selectedGrid?.value?.map((obj) => obj?.FieldID as unknown);
    let newIndex = latestIndex?.length ? Math.max(...latestIndex) : -1;
    return newIndex + 1;
  }

  public removeRow(rowIndex, isContextClick: boolean = false, event?) {
    const message = 'Are you sure you want to delete this ' + this.pTableParam?.deleteText + '?';
    const modalOptions = this.modelWindow(message, true);
    modalOptions.ignoreBackdropClick = true;
    const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    let removeData = this.modalService?.onHide?.subscribe(() => {
      if (this.modalServiceResponseCheck(responseTypeChangeModelRef, removeData)) {
        if (this.customGrid?.value?.length > 0 && isContextClick) {
          this.customGrid.toggleRow(this.customGrid.value[rowIndex]);
        }
        let form = this.theForm as unknown as UntypedFormArray;
        form.removeAt(rowIndex);
        this.selectedRow = -1;
        this.getDeletedRow.emit(rowIndex);
        this.theForm?.markAsTouched();
        this.theForm?.markAsDirty();
        this.resetTableHeight();
      }
    });
    event?.stopPropagation();
  }
  /**
   * Common method used to handle model config
   * @param windowMessage Message for modal
   * @param canButton Cancel button required or not - boolean
   * @returns Modal object
   */
  public modelWindow(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Delete' + ' ' + this.pTableParam?.deleteTitle,
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }
  /**
   * This method is used to handle user clik on warning message
   * @param responseTypeSubscribe model object
   * @param subscribe subscription
   * @returns true or false based on user click
   */
  public modalServiceResponseCheck(responseTypeSubscribe, subscribe): boolean {
    let modelResponse = false;
    if (responseTypeSubscribe) {
      responseTypeSubscribe.hide();
      if (responseTypeSubscribe.content?.value === 'OK') {
        modelResponse = true;
      }
    }
    subscribe.unsubscribe();
    return modelResponse;
  }
  checkMaxHeight(): string {
    const divElement = this.elementRef?.nativeElement?.querySelector('#table-container' + this.pTableParam?.id);
    if (divElement) {
      const currentHeight = divElement?.clientHeight;
      const maxHeight = window.getComputedStyle(divElement)?.maxHeight;
      const maxHeightValue = parseInt(maxHeight, 10);
      if (maxHeightValue && currentHeight >= maxHeightValue) {
        return this.pTableParam.tableHeight;
      }
    }
    return 'auto';
  }
  setHeight() {
    if (this.tableHeight === 'none' || this.isResetRequired) {
      return { maxHeight: this.tableHeight };
    }
    return { maxHeight: this.tableHeight, height: this.heightPro };
  }
  trackLink(trackingNumber, CarrierCode) {
    this.trackingLinkData.emit({ trackingNumber, CarrierCode });
  }
  public CountFiles(rowData) {
    const f = new Filefunctions();
    return rowData ? f.CountFiles(rowData) : 0;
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
}
