import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-sociodemographic-info',
  standalone: true,
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './sociodemographic-info.component.html',
  styleUrl: './sociodemographic-info.component.scss',
})
export class SociodemographicInfoComponent implements OnInit {
  @Input() theForm: FormGroup;
  @Input() theModel;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  ngOnInit(): void {
    this.initialConfig();
  }
  private initialConfig() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'SDOH term',
          headerCssClass: 'typeWidth',
          isSortEnabled: true,
        },
        formControl: 'TypeOfDaysAD',
      },
      {
        tableHeader: {
          headerName: 'SDOH group',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'DateOfADDaysBegin',
      },
      {
        tableHeader: {
          headerName: 'SDOH class',
          headerCssClass: 'dateWidth',
          isSortEnabled: true,
        },
        formControl: 'DateOfADDaysEnd',
      },
      {
        tableHeader: {
          headerName: 'Date entered',
          headerCssClass: 'daysWidth',
          isSortEnabled: true,
        },
        formControl: 'sociodemographic',
        rowCssClass: 'text-end',
      },
      {
        tableHeader: {
          headerName: 'Notes',
          headerCssClass: 'typeWidth',
        },
        formControl: 'Location',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'sociodemographic',
      dataKey: 'value.FieldID',
      scrollHeight: 240,
      lazy: true,
      responsiveLayout: 'scroll',
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add term',
      editText: 'Edit entry',
      deleteText: ' type </br> and  all its associated information',
      tableHeight: '224px',
      heightPro: '224px',
      deleteTitle: 'entry?',
      SelectionRequired: true,
      headerConfigSort: [
        { field: 'TypeOfDaysAD', dataType: 'string', isDictionary: true },
        { field: 'DateOfADDaysBegin', dataType: 'date' },
        { field: 'DateOfADDaysEnd', dataType: 'date' },
      ],
      isExpandInError: true,
    };
  }
}
