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
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormGroup, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DropdownModule } from 'primeng/dropdown';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SubSink } from 'subsink';
import { CMValidators } from 'src/cm-core/classes/validators';
import { customTable, pTableParameters } from '../../cm-case-management';
import { GridComponent } from '../grid/grid.component';

@Component({
  selector: 'cm-app-causese',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent, DropdownModule],
  templateUrl: './causes.component.html',
  styleUrl: './causes.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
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

  constructor(private cmCaseManagementService: CmCaseManagementService, private customValidators: CMValidators) {
    this.tableData = [
      {
        tableHeader: {
          headerName: 'Type',
          headerCssClass: 'causes-col-width',
        },
        formControl: 'causesType',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Physician',
          headerCssClass: 'causes-col-width',
        },
        formControl: 'Physician',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'causes-col-width',
        },
        formControl: 'Department',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: {
          headerName: 'Cause',
          headerCssClass: 'causes-col-width',
        },
        formControl: 'NonAttributedCause',
      },
      {
        tableHeader: {
          headerName: '# days',
          headerCssClass: 'col-1',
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
      deleteText: 'cause',
      tableHeight: '228px',
      heightPro: '228px',
      deleteTitle: 'cause?',
    };
    this.causesTypeOptions = [
      { name: 'Physician', code: 'Physician' },
      { name: 'Department', code: 'Department' },
      { name: 'Non-attributed', code: 'NonAttributed' },
    ];
  }

  ngOnChanges(simpleChanges: SimpleChanges) {
    this.expandedRowIndex = this.cmCaseManagementService?.customGridState?.Causes;
    if (simpleChanges?.theForm?.currentValue !== simpleChanges?.theForm?.previousValue) {
      this.getTotalDays();
      this.getUpdatedDaysCount();
      this.updateFormMandatoryStatus();
    }
  }

  public updateFormMandatoryStatus() {
    const controls = { NonAttributed: 'NonAttributedCause', Department: 'Department', Physician: 'Physician' };
    if (this.theForm?.controls?.length) {
      Object.keys(this.theForm?.controls).forEach((key) => {
        const causeGrid = this.theForm?.controls[key];
        if (causeGrid.get('causesType')?.value) {
          const gridCtrl = causeGrid.get(controls[causeGrid.get('causesType')?.value]);
          gridCtrl.setValidators([Validators.required, this.customValidators?.dictionaryRequiredValidator()]);
        }
      });
    }
  }

  public setExpandedRowFromStore(status) {
    this.cmCaseManagementService.customGridState.Causes = status;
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
    if (event?.value?.code !== grid.get('causesType')?.value) {
      grid?.get('causesType')?.setValue(event?.value?.code);
      this.disableControl(event?.value?.code, grid);
    }
  }

  disableControl(causesType, grid) {
    const controls = [
      { ctrl: 'NonAttributedCause', option: 'NonAttributed', dayskey: 'NonAttributedCauseDays' },
      { ctrl: 'Department', option: 'Department', dayskey: 'DepartmentDays' },
      { ctrl: 'Physician', option: 'Physician', dayskey: 'PhysicianDays' },
    ];
    grid?.get('Days')?.setValue('');
    controls.forEach((formCtrl) => {
      if (formCtrl?.option !== causesType) {
        grid?.get(formCtrl?.ctrl)?.disable();
        grid?.get(formCtrl?.ctrl)?.setValue('');
        grid?.get(formCtrl?.dayskey)?.setValue('');
        this.clearValidator(grid, formCtrl?.ctrl);
      } else {
        grid?.get(formCtrl?.ctrl)?.enable();
        grid?.get(formCtrl?.dayskey)?.setValue('');
        grid?.get('NonAttributedCause')?.enable();
        grid?.get('NonAttributedCause')?.setValue('');
        this.enableRequiredField(grid, formCtrl?.ctrl);
        if (causesType !== 'NonAttributed') {
          grid?.get('NonAttributedCause')?.clearValidators();
          grid?.get('NonAttributedCause')?.updateValueAndValidity();
        }
      }
    });
  }

  clearValidator(grid, formKey) {
    grid?.get(formKey)?.clearValidators();
    grid?.get(formKey)?.updateValueAndValidity();
  }

  enableRequiredField(grid, formKey) {
    grid?.get(formKey)?.setValidators([Validators.required, this.customValidators.dictionaryRequiredValidator()]);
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
