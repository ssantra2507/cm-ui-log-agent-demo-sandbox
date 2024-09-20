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
  selector: 'cm-app-physician',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './physician.component.html',
  styleUrl: './physician.component.scss',
})
export class PhysicianComponent implements OnChanges, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Output() updateDaysCount = new EventEmitter<number>();
  @Input() isNotEmptyForm: boolean;

  public tableData: Array<customTable>;
  expandedRowIndex = {};
  public tableParam: pTableParameters;
  totalNumber: number = 0;
  private subSink = new SubSink();

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Physician',
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'Physician',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'col-5',
          isMandatory: false,
        },
        formControl: 'PhysicianCause',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
          isMandatory: false,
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
      addText: 'Add Phys cause',
      editText: 'Edit Phys cause',
      tableHeight: '225px',
      heightPro: '225px',
      deleteText: 'physician cause',
      deleteTitle: 'cause?',
      SelectionRequired: false,
    };
  }

  ngOnChanges(simpleChanges: SimpleChanges) {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.PhysicianAttribution;
    if (simpleChanges?.theForm) {
      this.getTotalDays();
      this.getUpdatedDaysCount();
    }
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.PhysicianAttribution = { ID: index, Status: true };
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
    this.totalNumber = this.cmCaseManagementService.calculateTotalDays(this.theForm, 'PhysicianDays');
    this.updateDaysCount.emit(this.totalNumber);
  }

  ngOnDestroy() {
    if (this.subSink) {
      this.subSink.unsubscribe();
    }
  }
}
