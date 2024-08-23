import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-non-attributed-causes',
  standalone: true,
  imports: [CommonModule, GridComponent, CmCoreModule],
  templateUrl: './non-attributed-causes.component.html',
  styleUrl: './non-attributed-causes.component.scss',
})
export class NonAttributedCausesComponent implements OnChanges {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable>;
  expandedRowIndex = -1;
  public tableParam: pTableParameters;

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: '',
        },
        formControl: 'NonAttributedCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
        },
        rowCssClass: 'text-end',
        formControl: 'NonAttributedCauseDays',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'NonAttributedCauses',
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
      editText: 'Edit cause',
      deleteText: 'non-attributed cause',
      tableHeight: '263px',
      heightPro: '262px',
      deleteTitle: 'cause?',
    };
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.NonAttributedCauses;
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.NonAttributedCauses = index;
  }
}
