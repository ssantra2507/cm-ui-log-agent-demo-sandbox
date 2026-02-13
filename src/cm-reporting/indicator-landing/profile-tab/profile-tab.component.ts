import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule } from 'ngx-spinner';
import { Observable } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';

export interface FacilityDto {
  OID: number;
  Code: string;
  Name: string;
}

@Component({
  selector: 'cm-app-profile-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, CmCoreModule, NgxSpinnerModule],
  templateUrl: './profile-tab.component.html',
  styleUrl: './profile-tab.component.scss',
})
export class ProfileTabComponent {
  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() placeholder$!: Observable<string>;
  @Input({ required: true }) graphForm!: UntypedFormGroup;

  @Input() labelTrend!: SymplLabelData;
  @Input() disableFacilityLookup;
  @Input() disableProviderLookup;
  @Input() disableSpecialityLookup;
  @Input() disableServiceLookup;
  @Input() disableProviderGroupLookup;

  /** Whatever the dictionary components need for their input values */
  @Input() multiSelect;

  @Output() monthInput = new EventEmitter<{
    event: Event;
    field: 'startMonth' | 'endMonth';
  }>();
  @Output() facilityChange = new EventEmitter<FacilityDto[]>();
  @Output() trendChange = new EventEmitter<string>();
  @Output() selectAllToggle = new EventEmitter<{
    checked: boolean;
    tab: 'ProfileTab';
  }>();

  baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date',
  };

  monthYearDpConfig: Partial<BsDatepickerConfig> = {
    dateInputFormat: 'MM/YYYY',
    minMode: 'month',
  };

  /** FINAL merged config */
  get monthYearConfig(): Partial<BsDatepickerConfig> {
    return {
      ...this.baseDpConfig,
      ...this.monthYearDpConfig,
    };
  }

  public asterisksMessage = constantRDE?.asterisksMessage;
  public selectedProfile = 'Total';
  public enableFiscalYear = false;
  public profileTypeOptions: ISymplDropdownOption[] = [
    { key: 'Total', text: 'Total' },
    { key: 'Service', text: 'Service' },
    { key: 'Speciality', text: 'Speciality' },
    { key: 'Provider', text: 'Provider' },
    { key: 'Provider Group', text: 'Provider Group' },
  ];

  onSelectAllChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab', // change to 'ProfileTab' in the other component
    });
  }

  valueChanged(option): void {
    this.selectedProfile = String(option?.detail);
  }

  onTrendChanged(val): void {
    this.trendChange.emit(val);
    console.log(val);
  }
}
