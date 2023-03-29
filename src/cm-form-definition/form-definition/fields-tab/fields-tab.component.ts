import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MenuItem } from 'primeng/api';
import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import {
  FieldSubTabsUFD,
  FieldSubTabsRDE,
  FocusSubTabProcess,
  FocusSubTabPatient,
  FocusSubTabEncounter,
  UFDResponseTypes,
  ResponseDropDownType,
  FieldTypeTableColWidth,
} from 'src/cm-model/form-definition';
import { SelectItem } from 'primeng/api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CdkDragStart, moveItemInArray } from '@angular/cdk/drag-drop';

import { ContextMenu } from 'primeng/contextmenu';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges, AfterViewInit
{
  @Input() theModel;
  @Input() theType;
  @Input() displayDeactivatedItems;
  @ViewChild('fields') fieldsTableWrapper: Table;

  @ViewChild('contextMenu') cmTab: ContextMenu;
  @ViewChild('datatable') pTable: Table;

  @ViewChild('tableDrag', { static: false }) tableDrag: Table;

  columns = ['Field Name', 'Response Type', 'Active', 'Member Of'];
  selectedField;
  fieldsData;
  subtabList: string[] = [];
  isRDE: boolean = false;
  isFD: boolean = false;
  contMenuExpand: boolean = true;
  type: string = '';
  selectedTab = '';
  statuses: SelectItem[] = [];
  memberoFList: SelectItem[] = [];
  items: MenuItem[];
  dragging = false;
  currentRowIndex: number;
  currentRowIndexDragging: number;
  tableScrollbody;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
  }
  ngOnInit(): void {
    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;

    this.isFD = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
  }
  addNewRow(rowIndex) {
    const newRow = {
      Criteria: '',
      ResponseValidation: ['Name', ''],
      Active: '',
      MemberOf: '',
    };
    const nextindex = rowIndex + 1;
    this.fieldsData.splice(nextindex, 0, newRow);
    this.removeMoreSelection();
  }
  cloneRow(rowIndex, definitionGridData) {
    let newData = Object.assign({}, definitionGridData);
    newData.isDuplicate = true;
    const nextindex = rowIndex + 1;
    this.fieldsData.splice(nextindex, 0, newData);
    this.removeMoreSelection();
  }
  removeRow(rowIndex) {
    this.fieldsData.splice(rowIndex, 1);
    this.removeMoreSelection();
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.tableScrollbody =
        this.tableDrag.containerViewChild.nativeElement.getElementsByClassName('ui-table-scrollable-body')[0];
    }, 0);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.updateFieldMemberOfListData();
      this.selectedField = this.fieldsData[0];
    }
  }

  updateFieldMemberOfListData() {
    this.memberoFList = [];
    this.fieldsData.forEach((rowData) => {
      if (rowData.MemberOf && rowData.MemberOf.Name && this.memberoFList.indexOf(rowData.MemberOf.Name) === -1) {
        this.memberoFList.push(rowData.MemberOf.Name);
      }
    });
    this.fieldsData = this.fieldsData.map((rowData) => {
      let rowObj: FocusCriteriaDefnCriteria = {};
      rowObj = rowData.MemberOf ? rowData : { ...rowData, MemberOf: {} };
      return rowObj;
    });
  }

  checkValidTab() {
    this.type = '';
    if (this.selectedField.MemberOf) {
      this.fieldsData.map((value) => {
        if (value.Criteria === this.selectedField.MemberOf.Name) {
          this.type = value.ResponseValidation.Name;
        }
      });
    }
  }

  getSubtabList() {
    this.checkValidTab();

    this.subtabList = [];
    this.cdRef.detectChanges();
    if (this.isRDE) {
      this.subtabList = FieldSubTabsRDE[this.selectedField.ResponseValidation.Name].split('|');
    } else if (this.isFD) {
      if (this.theType === 'Process') {
        this.subtabList = FocusSubTabProcess[this.selectedField.ResponseValidation.Name].split('|');
        if (this.type === 'GRID') {
          this.subtabList = this.subtabList.filter((element) => element !== 'Lookup');
        }
      } else {
        this.subtabList =
          this.theType === 'Patient'
            ? FocusSubTabPatient[this.selectedField.ResponseValidation.Name].split('|')
            : FocusSubTabEncounter[this.selectedField.ResponseValidation.Name].split('|');
        if (this.type === 'GRID') {
          this.subtabList = this.subtabList.filter((element) => element !== 'Explorer');
        }
      }
    } else {
      this.subtabList = FieldSubTabsUFD[this.selectedField.ResponseValidation.Name].split('|');
    }
  }

  getResponseTypes(responseTypeName) {
    if (
      responseTypeName?.ResponseValidation.Name === 'SELECT SINGLE' ||
      responseTypeName?.ResponseValidation.Name === 'SELECT MULTIPLE'
    ) {
      return ResponseDropDownType;
    } else {
      return UFDResponseTypes;
    }
  }

  oncontextMenuClick(event, contextMenu, rowIndex, definitionGridData): void {
    event.stopPropagation();

    this.items = [
      { label: 'New row', icon: 'pi si-plus-circle', command: () => this.addNewRow(rowIndex) },
      { label: 'Copy & paste row', icon: 'pi si-copy', command: () => this.cloneRow(rowIndex, definitionGridData) },
      { label: 'Customize row', icon: 'pi si-edit' },
      { label: 'Delete row', icon: 'pi si-trash-2', command: () => this.removeRow(rowIndex) },
    ];

    //this.removeMoreSelection();
    event.srcElement.classList.add('active');
    this.cmTab.hide();

    contextMenu?.show(event);
  }
  removeMoreSelection() {
    document.querySelectorAll('.alloyMenu-More')?.forEach((x) => x.classList?.remove('active'));
  }
  handleHide() {
    if (!this.contMenuExpand) {
      this.removeMoreSelection();
    }
    this.contMenuExpand = !this.contMenuExpand;
  }

  drop(event) {
    setTimeout(() => {
      moveItemInArray(this.fieldsData, this.currentRowIndexDragging, event.currentIndex);
    });
  }

  dragStart(event: CdkDragStart<string[]>, i) {
    this.dragging = true;
    this.currentRowIndexDragging = i;
    event.source.element.nativeElement.classList.add('draggingRow');
  }
}
