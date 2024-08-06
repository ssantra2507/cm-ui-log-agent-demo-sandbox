import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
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
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import { debounceTime, delay, of } from 'rxjs';
import { SortEvent } from 'primeng/api';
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
export class GridComponent implements AfterViewInit {
  @Input() expandedRowTemplateRef: TemplateRef<unknown> = null;
  @Input() tableInfo: Array<customTable> = [];
  @Input() pTableParam: pTableParameters;
  @Input() theForm: FormGroup;
  @Input() tabName: string;
  @ViewChild('customGrid') customGrid: Table;
  @Input() isInquiry = false;
  isExpanded = false;
  isTabDevice: boolean;
  selectedRow: number = -1;
  public contextMenuList: Array<{}> = [];
  private currentIndex = -1;

  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2
  ) {
    this.isTabDevice = isIOSDevice();
  }

  ngAfterViewInit() {
    const currentTable = this.elementRef?.nativeElement?.querySelector('#' + this.pTableParam.id);
    currentTable?.addEventListener('scroll', this.scroll.bind(this), true);
  }

  public rowExpand(index: number, enabled: boolean) {
    if (this.customGrid?.value?.length > 0 && enabled) {
      this.customGrid?.toggleRow(this.customGrid?.value[index]);
    }
    if (this.tableInfo?.length > 0 && index >= 0) {
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + index + ` input`, index);
    }
  }

  public isAnObject(val: object | string | number): boolean {
    return typeof val === 'object';
  }
  public closeRowExpansion(index: number): void {
    this.customGrid?.toggleRow(this.customGrid?.value[index]);
  }

  public onRowExpand(state) {
    this.isExpanded = this.isTabDevice && state === true ? true : false;
  }

  public addNewRow(pTableId) {
    const length = this.theForm?.controls?.length as unknown as number;
    this.caseManagementService.setNewRow({ length, pTableId });
    this.rowExpand(length, true);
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

  private setFocus(element: string, rowIndex: number) {
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        let focusEle = this.elementRef?.nativeElement?.querySelector(
          `#expandedRow_${this.pTableParam?.id}${rowIndex} .expandedContainer ${element}`
        );
        this.renderer?.selectRootElement(focusEle)?.focus();
      });
  }

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.theForm?.controls, this.pTableParam?.headerConfigSort) as unknown;
  }

  public oncontextMenuClick(menuItemKey: string, rowIndex, historyData): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(rowIndex, historyData);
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
          }
        });
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  duplicateRow(rowIndex, historyData) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  removeRow(rowIndex) {}
}
