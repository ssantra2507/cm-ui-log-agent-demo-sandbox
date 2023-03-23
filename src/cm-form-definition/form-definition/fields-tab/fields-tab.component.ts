import {
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabDirective, TabsetComponent } from 'ngx-bootstrap/tabs';
import { MenuItem } from 'primeng/api';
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
import { Item } from 'devextreme/ui/gallery';
import { ContextMenu } from 'primeng/contextmenu';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges
{
  @Input() theModel;
  @Input() theType;
  @Input() displayDeactivatedItems;
  @ViewChild('fields') fieldsTableWrapper: Table;
  @ViewChild('tabSet', { static: false }) tabSet?: TabsetComponent;
  @ViewChild('contextMenu') cmTab: ContextMenu;
  @ViewChild('datatable') pTable: Table;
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

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.updateFieldMemberOfListData();
      this.selectedField = this.fieldsData[0];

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
  onLeftMouseClick(event, contextMenu, rowIndex, definitionGridData): void {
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
    document.querySelectorAll('.alloyMenu-More').forEach((x) => x.classList.remove('active'));
  }
  handleHide(event) {
    if (!this.contMenuExpand) {
      this.removeMoreSelection();
    }
    this.contMenuExpand = !this.contMenuExpand;
    //this.removeMoreSelection();
  }
}
