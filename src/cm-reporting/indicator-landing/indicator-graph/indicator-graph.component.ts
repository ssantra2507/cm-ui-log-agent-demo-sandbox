import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule, AbstractControl, FormArray } from '@angular/forms';
import { Observable } from 'rxjs';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgxSpinnerModule } from 'ngx-spinner';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { constantRDE } from 'src/cm-core/classes/constant';


export type TrendKey = 'Monthly' | 'Quarterly' | 'Semiannually' | 'Annually' | 'Period';

export interface FacilityDto {
  OID: number;
  Code: string;
  Name: string;
}

export interface IndicatorDto {
  OID: number;
  Code: string;
  Name: string;
}


@Component({
  selector: 'cm-app-indicator-graph',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule, NgxSpinnerModule],
  templateUrl: './indicator-graph.component.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  styleUrl: './indicator-graph.component.scss'
})
export class IndicatorGraphComponent {

  @Input() placeholder$!: Observable<string>;
  @Input({ required: true }) graphForm!: UntypedFormGroup;

  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() disableFacilityLookup;
  @Input() submittedIGForm: boolean;
  /** Whatever the dictionary components need for their input values */
  @Input() multiSelectData;
  @Input() functionCode;
  @Output() trendChange = new EventEmitter<TrendKey>();
  @Output() selectAllToggle = new EventEmitter<{
    checked: boolean;
    tab: 'GraphTab'
  }>();

  @Input() rowResetTrigger?: Observable<void>;
  baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date'
  };

  monthYearDpConfig: Partial<BsDatepickerConfig> = {
    dateInputFormat: 'MM/YYYY',
    minMode: 'month'
  };

  public asterisksMessage = constantRDE?.asterisksMessage;

  /** FINAL merged config */
  get monthYearConfig(): Partial<BsDatepickerConfig> {
    return {
      ...this.baseDpConfig,
      ...this.monthYearDpConfig
    };
  }

  onTrendChange(val) {
    this.trendChange.emit(val);
  }

  onSelectAllChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'GraphTab'
    });
  }

  get comparisonYearsError(): string | null {
    const control = this.graphForm.get('numberOfComparisonYears');

    if (!control || !control.touched || !control.invalid) {
      return null;
    }

    if (control.hasError('pattern') || control.hasError('min') || control.hasError('max')) {
      return 'Number of comparison years must be between 1 and 9.';
    }

    return null;
  }

  validationError(field: AbstractControl, fieldLabel: string, submittedInvalid): string | boolean {
    const error = Utilities.validationError(field, fieldLabel, submittedInvalid);

    if (
      submittedInvalid &&
      field?.hasError('required') &&
      (!error || error === 'Required' || error === `${fieldLabel} is required`)
    ) {
      return `Please select at least one ${fieldLabel}`;
    }

    return Utilities.validationError(field, fieldLabel, submittedInvalid);
  }

  get indicators(): FormArray {
    return this.graphForm.get('indicators') as FormArray;
  }

  get facilities(): FormArray {
    return this.graphForm.get('facilities') as FormArray;
  }

}


