import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  ViewEncapsulation,
  OnChanges,
  Output,
  EventEmitter,
  OnInit,
} from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-non-attributed-causes',
  standalone: true,
  imports: [CommonModule, GridComponent, CmCoreModule],
  templateUrl: './non-attributed-causes.component.html',
  styleUrl: './non-attributed-causes.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
})
export class NonAttributedCausesComponent implements OnChanges, OnInit {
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
          headerName: 'Cause',
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'NonAttributedCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
          isMandatory: false,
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

  ngOnInit() {
    this.getUpdatedDaysCount();
    this.calculateTotalDays();
  }

  ngOnChanges() {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.NonAttributedCauses;
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public setExpandedRowFromStore(index) {
    this.cmCaseManagementService.customGridState.NonAttributedCauses = index;
  }

  public getUpdatedDaysCount() {
    this.theForm.valueChanges.subscribe(() => {
      this.calculateTotalDays();
    });
  }

  public calculateTotalDays() {
    const formArray = this.theForm as unknown as UntypedFormArray;
    this.totalNumber = formArray.controls.reduce((total, control) => {
      const certDays = control.get('NonAttributedCauseDays')?.value;
      return total + (certDays ? parseInt(certDays, 10) : 0);
    }, 0);
    this.updateDaysCount.emit(this.totalNumber);
  }
}
