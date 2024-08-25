import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-physician',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './physician.component.html',
  styleUrl: './physician.component.scss',
})
export class PhysicianComponent implements OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable>;
  expandedRowIndex = -1;
  public tableParam: pTableParameters;

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Physician',
          headerCssClass: '',
        },
        formControl: 'Physician',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'col-5',
        },
        formControl: 'PhysicianCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
        },
        rowCssClass: 'text-end',
        formControl: 'PhysicianDays',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'PhysicianAttribution',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      columnResizeMode: 'expand',
      responsiveLayout: 'scroll',
      scrollable: true,
      lazy: true,
      selectionMode: 'single',
      compareSelectionBy: 'equals',
      reorderableColumns: true,
      editMode: '',
      rowExpandMode: 'single',
      expandableRows: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add cause',
      editText:'Edit cause',
      tableHeight: '262px',
      heightPro: '262px',
      deleteText: 'physician cause',
      deleteTitle: 'cause?'
    };
  }

  ngOnChanges(){
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.PhysicianAttribution;
  }

  public setExpandedRowFromStore(index){
    this.cmCaseManagementService.customGridState.PhysicianAttribution = index;
  }
}
