import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnInit,
  Renderer2,
  TemplateRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Table } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/public_api';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { debounceTime, of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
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
export class GridComponent implements OnInit {
  @Input() expandedRowTemplateRef: TemplateRef<unknown> = null;
  @Input() tableInfo: Array<customTable> = [];
  @Input() pTableParam: pTableParameters;
  @Input() theForm: FormGroup;
  @ViewChild('customGrid') customGrid: Table;
  isInquiry = false;
  isExpanded = false;
  isTabDevice: boolean;
  selectedRow: number = -1;
  public contextMenuList: Array<{}> = [];
  previouslyClickedContextIndex = -1;
  private currentIndex = -1;

  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2,
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {
    window.addEventListener('scroll', this.scroll.bind(this), true);
  }

  public rowExpand(index: number) {
    if (this.customGrid?.value?.length > 0) {
      this.customGrid.toggleRow(this.customGrid.value[index]);
    }
  }

  public isAnObject(val: object | string | number): boolean {
    return typeof val === 'object';
  }
  public closeRowExpansion(index: number): void {
    let Btn: string = 'cm_rowId' + index;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    eleValue.click();
  }

  public onRowExpand(state) {
    this.isExpanded = this.isTabDevice && state === true ? true : false;
    if (state && this.pTableParam?.id ==='Appeals') {
      this.tableHeight = 'auto'; // or any appropriate value to allow flex
      this.tableScrollHeight = 'flex';
      const headerElm = this.elementRef?.nativeElement?.querySelector('#certificationTable #table-container');
      if (headerElm) {
        this.renderer.setAttribute(headerElm, 'style', `max-height:none !important;`);
      }
    } else {
      this.tableHeight = '206px';
      this.tableScrollHeight = '206px';
      const headerElm = this.elementRef?.nativeElement?.querySelector('#certificationTable #table-container');
      if (headerElm) {
        this.renderer.setAttribute(headerElm, 'style', `max-height:413px !important;`);
      }
    }
  }

  tableHeight: string = '206px';
  tableScrollHeight: string = '206px';

  public addNewRow(pTableId) {
    const length = this.theForm.controls.length as unknown as number;
    this.caseManagementService.setNewRow({ length, pTableId });
    this.rowExpand(length);
  }
  contextMenuAction($event) {
    $event?.stopPropagation();
  }
  setDefaultMenuItems() {
    this.contextMenuList = [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'Dupicate',
        disabled: this.isInquiry || this.theForm?.controls[this.selectedRow]?.invalid ? true : false,
      },
      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: this.isInquiry ? true : false,
      },
    ];
  }
  public oncontextMenuClick(menuItemKey: string, rowIndex, historyData): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(rowIndex, historyData);
        return;
      case 'Delete':
        this.removeRow(rowIndex, historyData);
        return;
    }
  }

  toggleContext($event, index) {
    this.contextMenuAction($event);
    this.currentIndex = index;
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

    scroll(event) {
      //to hide context menu on table scroll
      if (event?.target?.className === 'p-datatable-wrapper') {
        of({})
          .pipe(debounceTime(200))
          .subscribe(() => {
            const currentElement = this.elementRef.nativeElement.querySelector('#contextMenuSelector_' + this.currentIndex );
            if(currentElement?.lastElementChild){
              currentElement.lastElementChild.hide();
              this.cdRef.detectChanges();
            }
          });
        }
      }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  duplicateRow(rowIndex, historyData) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public removeRow(rowIndex, isContextClick: boolean = false) {
    const message = 'Are you sure you want to delete this certification?';
    const modalOptions = this.modelWindow(message, true);
    modalOptions.ignoreBackdropClick = true;
    const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    let removeData = this.modalService?.onHide?.subscribe(() => {
      if (this.modalServiceResponseCheck(responseTypeChangeModelRef, removeData)) {
        if (this.customGrid?.value?.length > 0 && isContextClick) {
          this.customGrid.toggleRow(this.customGrid.value[rowIndex]);
        }
        //this.removeHistory.emit(rowIndex);
        const length = this.theForm.controls.length as unknown as number;
        this.caseManagementService.setRemoveRow({ length, rowIndex }, isContextClick);
        this.selectedRow = -1;
        this.theForm?.markAsTouched();
        this.theForm?.markAsDirty();
        //this.updateTotalCertDays();
      }
    });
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
        title: 'Delete certification',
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
}
