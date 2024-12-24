import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-race-ethnicity',
  standalone: true,
  imports: [CmCoreModule, CommonModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './race-ethnicity.component.html',
  styleUrl: './race-ethnicity.component.scss',
})
export class RaceEthnicityComponent implements OnInit {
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
          headerName: 'Race',
          headerCssClass: 'typeWidth',
          isSortEnabled: false,
        },
        formControl: 'Race',
        isSearchable: false,
      },
      {
        tableHeader: {
          headerName: 'Ethnicity',
          headerCssClass: 'typeWidth',
          isSortEnabled: false,
        },
        formArray: 'RaceEthnicities',
        isSearchable: false,
        isFormArray: true,
        formControl: 'RaceEthnicity',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'SDOHRaceEthnicityGroups',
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
      headerConfigSort: [],
      isExpandInError: true,
      searchData: {},
    };
  }
}
