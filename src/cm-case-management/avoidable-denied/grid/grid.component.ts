import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  Input,
  OnDestroy,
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
import { debounceTime, delay, of } from 'rxjs';
import { SortEvent } from 'primeng/api';
import { SubSink } from 'subsink';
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
export class GridComponent implements OnInit, AfterViewInit, OnDestroy {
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
  private subSinks = new SubSink();

  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2,
    public cdRef: ChangeDetectorRef
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit(): void {}

  ngAfterViewInit() {
    const currentTable = this.elementRef.nativeElement.querySelector('#' + this.pTableParam.id);
    currentTable.addEventListener('scroll', this.scroll.bind(this), true);
  }

  public rowExpand(index: number) {
    if (this.customGrid?.value?.length > 0) {
      this.customGrid.toggleRow(this.customGrid.value[index]);
      this.scrollToRow(true, index);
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

  private scrollToRow(newRow, rowIndex) {
    this.subSinks.sink = of({})
      .pipe(delay(100))
      .subscribe(() => {
        const spanField = this.elementRef?.nativeElement?.querySelector(
          `#expandedRow_${this.pTableParam.id}${rowIndex}`
        );
        spanField?.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
          block: 'center',
        });
      });
  }

  customSort(event: SortEvent) {
    return Utilities.customSort(event, this.theForm?.controls, this.pTableParam.headerConfigSort) as unknown;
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

  toggleContext($event, index) {
    this.contextMenuAction($event);
    this.currentIndex = index;
    if (index !== this.previouslyClickedContextIndex) {
      const previousElement = this.elementRef.nativeElement.querySelector(
        '#contextMenuSelector_' + this.pTableParam.id + this.previouslyClickedContextIndex
      );
      if (previousElement) {
        previousElement.lastElementChild.visible = false;
      }
    }
    const currentElement = this.elementRef.nativeElement.querySelector(
      '#contextMenuSelector_' + this.pTableParam.id + index
    );
    if (currentElement) {
      currentElement.lastElementChild.directionalHint = 'bottom-end';
    }
    this.previouslyClickedContextIndex = index;
  }

  scroll(event) {
    //to hide context menu on table scroll
    if (event?.target?.className === 'p-datatable-wrapper') {
     this.subSinks.sink = of({})
        .pipe(debounceTime(200))
        .subscribe(() => {
          const currentElement = this.elementRef.nativeElement.querySelector(
            '#contextMenuSelector_' + this.pTableParam.id + this.currentIndex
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

  ngOnDestroy(){
    if(this.subSinks){
      this.subSinks.unsubscribe();
    }
  }
}
