import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SubSink } from 'subsink';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-causese',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  templateUrl: './causes.component.html',
  styleUrl: './causes.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class CausesComponent implements OnChanges, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Output() updateDaysCount = new EventEmitter<number>();
  @Input() isNotEmptyForm: boolean = false;
  public tableData: Array<customTable> = [];
  public tableParam: pTableParameters;
  isTabDevice: boolean;
  expandedRowIndex = {};
  totalNumber: number = 0;
  causesTypeOptions = [];
  selectedTemplateOID;
  private subSink = new SubSink();

  constructor(private cmCaseManagementService: CmCaseManagementService) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Type',
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'causesType',
        rowCssClass: 'word-break-all',
      },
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
          headerCssClass: '',
          isMandatory: true,
        },
        formControl: 'NonAttributedCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
          isMandatory: true,
        },
        rowCssClass: 'text-end',
        formControl: 'Days',
      },
    ];
    this.tableParam = {
      cssClass: 'color-table',
      id: 'Causes',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add cause',
      editText: 'Edit cause',
      deleteText: 'department cause',
      tableHeight: '228px',
      heightPro: '228px',
      deleteTitle: 'cause?',
    };
    this.causesTypeOptions = [
      { text: 'Physician', key: 'Physician' },
      { text: 'Department', key: 'Department' },
      { text: 'Non-attributed', key: 'NonAttributed' },
    ];
  }

  ngOnChanges(simpleChanges: SimpleChanges) {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.DepartmentAttribution;
    if (simpleChanges?.theForm?.currentValue !== simpleChanges?.theForm?.previousValue) {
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
    this.totalNumber = this.cmCaseManagementService.calculateTotalDays(this.theForm, 'Days');
    this.updateDaysCount.emit(this.totalNumber);
  }

  causeTypeChange(event, grid) {
    if (event?.detail !== grid.get('causesType')?.value) {
      grid?.get('causesType')?.setValue(event?.detail);
      this.disableControl(event?.detail, grid);
    }
  }

  disableControl(causesType, grid) {
    const controls = [
      { ctrl: 'NonAttributedCause', option: 'NonAttributed', dayskey: 'NonAttributedCauseDays' },
      { ctrl: 'Department', option: 'Department', dayskey: 'DepartmentDays' },
      { ctrl: 'Physician', option: 'Physician', dayskey: 'PhysicianDays' },
    ];
    controls.forEach((formCtrl) => {
      if (formCtrl?.option !== causesType) {
        grid?.get(formCtrl?.ctrl)?.disable();
        grid?.get(formCtrl?.ctrl)?.setValue('');
      } else {
        grid?.get(formCtrl?.ctrl)?.enable();
        grid?.get(formCtrl?.dayskey)?.setValue('');
        grid?.get('NonAttributedCause')?.setValue('');
        grid?.get('NonAttributedCause')?.enable();
      }
    });
  }

  daysChange(formKey, grid) {
    grid?.get('Days')?.setValue(grid?.get(formKey)?.value);
  }

  ngOnDestroy() {
    if (this.subSink) {
      this.subSink.unsubscribe();
    }
  }
}
