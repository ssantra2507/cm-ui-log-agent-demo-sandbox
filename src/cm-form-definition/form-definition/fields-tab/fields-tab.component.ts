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
import { TabDirective, TabsetComponent } from 'ngx-bootstrap/tabs';
import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import {
  FieldSubTabsUFD,
  DynamicSubTabItems,
  FieldSubTabsRDE,
  FocusSubTabProcess,
  FocusSubTabPatient,
  FocusSubTabEncounter,
  UFDResponseTypes,
  ResponseDropDownType,
} from 'src/cm-model/form-definition';
import { SelectItem } from 'primeng/api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CdkDragStart, moveItemInArray } from '@angular/cdk/drag-drop';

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
  @ViewChild('tabSet', { static: false }) tabSet?: TabsetComponent;
  @ViewChild('tableDrag', { static: false }) tableDrag: Table;

  columns = ['Field Name', 'Response Type', 'Active', 'Member Of'];
  selectedField;
  fieldsData;
  subtabList: string[] = [];
  isRDE: boolean = false;
  isFD: boolean = false;
  type: string = '';
  selectedTab = '';
  statuses: SelectItem[] = [];
  memberoFList: SelectItem[] = [];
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
      //this.selectedField = this.fieldsData[0];

      //This method user for sub tab integration.
      // this.getSubtabList();
      // this.checkValidTab();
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

  getSubtabList(event?, unselect = false) {
    console.log('getSubtabList');
    this.checkValidTab();
    if (unselect && this.selectedField === null) {
      this.selectedField = event.data;
    }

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

    this.cdRef.detectChanges();
    if (this.selectedTab === '') {
      this.tabSet.tabs[0].active = true;
    } else {
      const i = this.tabSet.tabs.findIndex((x) => x.heading === this.selectedTab);
      this.tabSet.tabs[i === -1 ? 0 : i].active = true;
      if (i === -1) {
        this.selectedTab = this.tabSet.tabs[0].heading;
      }
    }
  }

  public checkDynamicTab(subTab: string): string {
    return DynamicSubTabItems.indexOf(subTab) !== -1 ? subTab : '';
  }

  public getTableHeight(): string {
    return this.isIpadScreenInPotraitMode()
      ? '60vh'
      : (this.fieldsTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 85) - 20 + 'vh';
  }

  onSelect(data: TabDirective): void {
    this.selectedTab = data.heading;
  }

  getResponseTypes(responseTypeName) {
    if (
      responseTypeName.ResponseValidation.Name === 'SELECT SINGLE' ||
      responseTypeName.ResponseValidation.Name === 'SELECT MULTIPLE'
    ) {
      return ResponseDropDownType;
    } else {
      return UFDResponseTypes;
    }
  }

  public isIpadScreenInPotraitMode(): boolean {
    const deviceWidth = window.innerWidth;
    const deviceHeight = window.innerHeight;
    return deviceWidth <= 840 && deviceHeight <= 1042;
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
