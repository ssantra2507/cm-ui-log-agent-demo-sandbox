import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SubSink } from 'subsink';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-department',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './department.component.html',
  styleUrl: './department.component.scss',
})
export class DepartmentComponent implements OnChanges, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Output() updateDaysCount = new EventEmitter<number>();
  @Input() isNotEmptyForm: boolean = false;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  isTabDevice: boolean;
  expandedRowIndex = {};
  totalNumber: number = 0;
  private subSink = new SubSink();

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'Department',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'DepartmentCause',
        rowCssClass: 'word-break-all',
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
      addText: 'Add Dept cause',
      editText: 'Edit Dept cause',
      deleteText: 'department cause',
      tableHeight: '225px',
      heightPro: '225px',
      deleteTitle: 'cause?',
      SelectionRequired: false,
    };
  }

  ngOnChanges(simpleChanges: SimpleChanges) {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.DepartmentAttribution;
    if (simpleChanges?.theForm) {
      this.getTotalDays();
      this.getUpdatedDaysCount();
    }
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.DepartmentAttribution = {
      ID: index,
      Status: true,
    };
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public getUpdatedDaysCount() {
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      this.getTotalDays();
    });
  }

  public getTotalDays() {
    this.totalNumber = this.cmCaseManagementService.calculateTotalDays(this.theForm, 'DepartmentDays');
    this.updateDaysCount.emit(this.totalNumber);
  }

  ngOnDestroy() {
    if (this.subSink) {
      this.subSink.unsubscribe();
    }
  }
}
