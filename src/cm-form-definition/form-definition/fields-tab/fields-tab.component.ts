import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabDirective, TabsetComponent } from 'ngx-bootstrap/tabs';
import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  FieldSubTabsUFD,
  DynamicSubTabItems,
  FieldSubTabsRDE,
  FocusSubTabProcess,
  FocusSubTabPatient,
  FocusSubTabEncounter,
} from 'src/cm-model/form-definition';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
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
  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
  selectedField;
  fieldsData;
  subtabList: string[] = [];
  isRDE: boolean = false;
  isFD : boolean = false;
  type:string = '';
  selectedTab = '';
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;

    this.isFD = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
  }
  ngOnInit(): void {}

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.selectedField = this.fieldsData[0];
      this.getSubtabList();
      this.checkValidTab();
    }
  }

  checkValidTab(){
    this.type = '';
    if(this.selectedField.MemberOf){
      this.fieldsData.map(value =>{
       if(value.Criteria === this.selectedField.MemberOf.Name){
        this.type = value.ResponseValidation.Name;
       }
      })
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
    } else if (this.isFD && this.theType === 'Process') {
      this.subtabList = FocusSubTabProcess[this.selectedField.ResponseValidation.Name].split('|');
      if(this.type === 'GRID'){
        this.subtabList = this.subtabList.filter(element => element !== 'Lookup');
      }
    }
    else if(this.isFD && this.theType === 'Patient'){
      this.subtabList = FocusSubTabPatient[this.selectedField.ResponseValidation.Name].split('|');
      if(this.type === 'GRID'){
        this.subtabList = this.subtabList.filter(element => element !== 'Explorer');
      }
    }
    else if(this.isFD && this.theType === 'Encounter'){
      this.subtabList = FocusSubTabEncounter[this.selectedField.ResponseValidation.Name].split('|');
      if(this.type === 'GRID'){
        this.subtabList = this.subtabList.filter(element => element !== 'Explorer');
      }
    }
    else {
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
    return (this.fieldsTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 40) - 20 + 'vh';
  }

  onSelect(data: TabDirective): void {
    this.selectedTab = data.heading;
  }
}
