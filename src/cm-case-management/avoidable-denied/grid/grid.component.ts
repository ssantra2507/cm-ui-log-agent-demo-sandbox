import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  Renderer2,
  TemplateRef,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Table } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/public_api';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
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
export class GridComponent {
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

  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2
  ) {
    this.isTabDevice = isIOSDevice();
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
  }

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

  toggleContext($event, index, gridData) {
    this.contextMenuAction($event);
    if (index !== this.previouslyClickedContextIndex)
      this.theForm?.controls[this.previouslyClickedContextIndex]?.get('contextVisible')?.setValue(false);

    gridData?.get('contextVisible')?.setValue(!gridData?.get('contextVisible')?.value);
    this.previouslyClickedContextIndex = index;
  }

  /**
   * This method is used to reset context menu when clossing context-menu
   * @param gridData - row data
   */
  resetContextMenu(gridData) {
    const toggle = gridData?.get('contextVisible')?.value;
    if (toggle) {
      gridData?.get('contextVisible')?.setValue(!toggle);
    }

    if (this.pTableParam.actionsRowFrozen) {
      const headerElm = this.elementRef?.nativeElement?.querySelector(
        '#' + this.pTableParam.id + ' .p-datatable-thead'
      );
      if (headerElm) {
        if (toggle) {
          this.renderer?.setAttribute(headerElm, 'style', 'z-index:567 !important;');
        } else {
          this.renderer?.setAttribute(headerElm, 'style', 'z-index:0 !important;');
        }
      }
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  duplicateRow(rowIndex, historyData) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  removeRow(rowIndex, historyData) {}
}
