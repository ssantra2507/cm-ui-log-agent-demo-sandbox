import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/public-api';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-department',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './department.component.html',
  styleUrl: './department.component.scss',
})
export class DepartmentComponent {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  isTabDevice: boolean;

  constructor(private authenticationService: AuthenticationService ) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: '',
        },
        formControl: 'Department',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'col-5',
        },
        formControl: 'DepartmentCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
        },
        rowCssClass: 'text-end',
        formControl: 'DepartmentDays',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'DepartmentAttribution',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add cause',
      editEntry:'Edit cause'
    };
  }
}
