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
  OnDestroy,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';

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
} from 'src/cm-model/form-definition';
import { SelectItem } from 'primeng/api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CdkDragStart, moveItemInArray } from '@angular/cdk/drag-drop';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subscription, delay, of } from 'rxjs';
@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges, AfterViewInit, OnDestroy
{
  @Input() theModel;
  @Input() theType;
  @Input() displayDeactivatedItems;
  @ViewChild('fields') fieldsTableWrapper: Table;

  @ViewChild('datatable') pTable: Table;

  @ViewChild('tableDrag', { static: false }) tableDrag: Table;
  @ViewChild('menu') public menu;
  @ViewChild('tableDrag') aTable: Table;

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
  items: ISymplContextualMenuItem[] = [];
  dragging = false;
  currentRowIndex: number;
  currentRowIndexDragging: number;
  tableScrollbody;
  fieldClassName: string = 'field-wrapper';
  itemsbtn: ISymplContextualMenuItem[] = [];
  selectedIndex: number;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
  }
  private previewSubscription: Subscription;
  public addTopsubscription: Subscription;
  public addBottomsubscription: Subscription;
  public addAboveSelectedsubscription: Subscription;
  ngOnInit(): void {
    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;

    this.isFD = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
    this.items = [
      { text: 'Copy & paste row', icon: 'pi si-copy', key: 'CloneRow' },
      { text: 'Customize row', icon: 'pi si-edit', key: 'Customize' },
      { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete' },
    ];
    this.previewSubscription = this.formDefinitionService.enableEditBInfo$.subscribe((className: string) => {
      this.fieldClassName = className;
    });
    this.addTopsubscription = this.formDefinitionService.addtopRow$.subscribe(() => {
      this.addtop();
    });
    this.addBottomsubscription = this.formDefinitionService.addbottomRow$.subscribe(() => {
      this.addbottom();
    });
    this.addAboveSelectedsubscription = this.formDefinitionService.addaboveSelectedRow$.subscribe(() => {
      this.addselected(this.selectedIndex);
    });
  }

  ngOnDestroy(): void {
    if (this.previewSubscription) {
      this.previewSubscription.unsubscribe();
    }
    if (this.addTopsubscription) {
      this.addTopsubscription.unsubscribe();
    }
    if (this.addBottomsubscription) {
      this.addBottomsubscription.unsubscribe();
    }
    if (this.addAboveSelectedsubscription) {
      this.addAboveSelectedsubscription.unsubscribe();
    }
  }

  cloneRow(rowIndex, definitionGridData) {
    let newData = Object.assign({}, definitionGridData);
    newData.isDuplicate = true;
    newData.ResponseValidation = {
      OID: null,
      Name: definitionGridData.ResponseValidation.Name,
      Code: definitionGridData.ResponseValidation.Code,
    };
    const nextindex = rowIndex + 1;
    this.fieldsData.splice(nextindex, 0, newData);
  }
  removeRow(rowIndex) {
    this.fieldsData.splice(rowIndex, 1);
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

    const selectedRow = this.selectedField;
    this.selectedIndex = this.fieldsData?.findIndex((row) => row === selectedRow);
    this.subtabList = [];
    this.cdRef.detectChanges();
    if (this.selectedField?.ResponseValidation?.Name) {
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
  }

  selected() {
    this.formDefinitionService.toggleAddAbove(false);
  }
  unselected() {
    this.formDefinitionService.toggleAddAbove(true);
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

  oncontextMenuClick(menuItemKey: string, rowIndex, definitionGridData): void {
    switch (menuItemKey) {
      case 'CloneRow':
        this.cloneRow(rowIndex, definitionGridData);

        return;
      case 'Delete':
        this.removeRow(rowIndex);

        return;
    }
  }

  addtop() {
    const newRowTop = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const nextindex = 0;
    this.fieldsData.splice(nextindex, 0, newRowTop);
    //Scroll to the top
    this.aTable.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  addbottom() {
    const newRowBottom = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    const nextindex = this.fieldsData.length;
    this.fieldsData.splice(nextindex, 0, newRowBottom);

    //let the new row load
    of(null)
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        const lastRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${nextindex + 1})`);
        if (lastRow) {
          lastRow.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
      });
  }
  addselected(rowIndex) {
    const newRowSelected = {
      Criteria: '',
      ResponseValidation: { OID: null, Name: '', Code: '' },
      Active: '',
      MemberOf: { Name: '' },
    };
    this.fieldsData.splice(rowIndex, 0, newRowSelected);

    // Use RxJS 'of' and 'delay' operators to wait for the new row to be rendered
    of(null)
      .pipe(delay(0))
      .subscribe(() => {
        const specificRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${rowIndex + 1})`);
        if (specificRow) {
          specificRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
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
