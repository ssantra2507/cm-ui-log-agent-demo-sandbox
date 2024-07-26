import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-department',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './department.component.html',
  styleUrl: './department.component.scss',
})
export class DepartmentComponent implements OnChanges, OnInit {
  @Input() theForm: FormGroup;

  public tableData: Array<customTable>;

  public tableParam: pTableParameters;

  constructor() {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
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
        formControl: 'DepartmentDays',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'DepartmentAttribution',
      dataKey: 'value.customID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
    };
  }

  ngOnInit() {}

  ngOnChanges() {}
}
