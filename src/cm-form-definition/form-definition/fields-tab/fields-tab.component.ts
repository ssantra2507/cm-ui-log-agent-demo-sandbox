import { ChangeDetectorRef, Component, Input, OnChanges, OnInit, SimpleChanges, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  FieldSubTabsUFD,
  DynamicSubTabItems,
  fieldSubTabsRDE,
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
  @Input() displayDeactivatedItems;
  @ViewChild('fields') fieldsTableWrapper: Table;
  columns = ['Field Name', 'Response Type', 'Active', 'Mandatory', 'Member Of'];
  selectedField;
  fieldsData;
  subtabList: string[] = [];
  isRDE: boolean = false;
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
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.selectedField = this.fieldsData[0];
      this.getSubtabList();
    }
  }

  getSubtabList(event?, unselect = false) {
    if (unselect && this.selectedField === null) {
      this.selectedField = event.data;
    }

    this.subtabList = [];
    this.cdRef.detectChanges();
    if (this.isRDE) {
      this.subtabList = fieldSubTabsRDE[this.selectedField.ResponseValidation.Name].split('|');
      console.log('subtablist', this.subtabList);
    } else {
      this.subtabList = FieldSubTabsUFD[this.selectedField.ResponseValidation.Name].split('|');
    }
  }

  public checkDynamicTab(subTab: string): string {
    return DynamicSubTabItems.indexOf(subTab) !== -1 ? subTab : '';
  }

  public getTableHeight(): string {
    return (this.fieldsTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
