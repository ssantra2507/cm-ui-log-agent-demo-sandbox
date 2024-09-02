import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';


@Component({
  selector: 'cm-app-physician',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './physician.component.html',
  styleUrl: './physician.component.scss',
})
export class PhysicianComponent implements OnChanges, OnInit{
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Output() updateDaysCount = new EventEmitter<number>();
  public tableData: Array<customTable>;
  expandedRowIndex = -1;
  public tableParam: pTableParameters;
  totalNumber: number;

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

  ngOnInit() {
    this.getUpdatedDaysCount();
    this.calculateTotalDays();
  }

  ngOnChanges(){
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.PhysicianAttribution;
  }

  public setExpandedRowFromStore(index){
    this.cmCaseManagementService.customGridState.PhysicianAttribution = index;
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
    this.totalNumber = formArray.controls?.reduce((total, control) => {
      const certDays = control.get('PhysicianDays')?.value;
      return total + (certDays ? parseInt(certDays, 10) : 0);
    }, 0);
    this.updateDaysCount.emit(this.totalNumber);
  }
}
