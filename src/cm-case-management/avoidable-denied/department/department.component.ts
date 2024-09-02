import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Utilities } from 'src/cm-core/classes/utilities';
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
  @Input() isInquiry: boolean;
  @Output() updateDaysCount = new EventEmitter<number>();
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  isTabDevice: boolean;
  expandedRowIndex = -1;
  totalNumber: number;

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'Department',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'DepartmentCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
          isMandatory: false,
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
      editText: 'Edit cause',
      deleteText: 'department cause',
      tableHeight: '263px',
      heightPro: '262px',
      deleteTitle: 'cause?',
    };
  }

  ngOnInit() {
    this.getUpdatedDaysCount();
    this.calculateTotalDays();
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.DepartmentAttribution;
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.DepartmentAttribution = index;
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public getUpdatedDaysCount() {
    this.theForm.valueChanges.subscribe(() => {
      this.calculateTotalDays();
    });
  }

  public calculateTotalDays() {
    const formArray = this.theForm as unknown as UntypedFormArray;
    this.totalNumber = formArray.controls.reduce((total, control) => {
      const certDays = control.get('DepartmentDays')?.value;
      return total + (certDays ? parseInt(certDays, 10) : 0);
    }, 0);
    this.updateDaysCount.emit(this.totalNumber);
  }
}
