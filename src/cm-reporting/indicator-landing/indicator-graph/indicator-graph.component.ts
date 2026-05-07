import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule, AbstractControl, FormArray } from '@angular/forms';
import { forkJoin, Observable } from 'rxjs';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgxSpinnerModule } from 'ngx-spinner';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { constantRDE } from 'src/cm-core/classes/constant';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { IndicatorProfileService } from 'projects/cm-midas-api/api/indicatorProfile.service';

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
  styleUrl: './indicator-graph.component.scss',
})
export class IndicatorGraphComponent implements OnInit, OnChanges {
  @Input() placeholder$!: Observable<string>;
  @Input({ required: true }) graphForm!: UntypedFormGroup;
  @Input() disableAllFacilityCheck: boolean = false;

  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() disableFacilityLookup;
  @Input() submittedIGForm: boolean;
  /** Whatever the dictionary components need for their input values */
  @Input() multiSelectData;
  @Input() functionCode;
  @Output() trendChange = new EventEmitter<{ tab: 'GraphTab'; value: TrendKey }>();
  @Output() selectAllToggle = new EventEmitter<{
    checked: boolean;
    tab: 'GraphTab';
    enablefacility?: boolean;
  }>();

  @Input() rowResetTrigger?: Observable<void>;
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

  private indicatorProfileService = inject(IndicatorProfileService);

  public asterisksMessage = constantRDE?.asterisksMessage;

  public userOID: number;
  public authservice = inject(AuthenticationService);
  public lookupID: string | number;
  public filterParameter: string = 'R';
  public _functionCode: string = 'GIND';
  public _filter: string = 'FacilitiesForUser';
  @Input() disableProfileLookup: {
    ProfileFacility: boolean;
    ProfileProvider: boolean;
    ProfileSpecialty: boolean;
    ProfileService: boolean;
    ProfileProviderGroup: boolean;
  } = {
    ProfileFacility: false,
    ProfileProvider: false,
    ProfileSpecialty: false,
    ProfileService: false,
    ProfileProviderGroup: false,
  };

  /** FINAL merged config */
  get monthYearConfig(): Partial<BsDatepickerConfig> {
    return {
      ...this.baseDpConfig,
      ...this.monthYearDpConfig,
    };
  }

  onTrendChange(val) {
    this.trendChange.emit({ tab: 'GraphTab', value: val });
  }
  ngOnInit() {
    this.userOID = this.authservice.getUser().OID;
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = responseType?.SessionID;
  }

  onSelectAllChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'GraphTab',
      enablefacility: true,
    });
  }

  get comparisonYearsError(): string | null {
    const control = this.graphForm.get('numberOfComparisonYears');

    if (!control || !control.value || !control.invalid) {
      return null;
    }

    if (control.hasError('pattern') || control.hasError('min') || control.hasError('max')) {
      return 'Number of comparison years must be between 1 and 9.';
    }

    return null;
  }

  validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  get indicators(): FormArray {
    return this.graphForm.get('indicators') as FormArray;
  }

  get facilities(): FormArray {
    return this.graphForm.get('facilities') as FormArray;
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes.disableAllFacilityCheck;
    if (!change) return;

    const control = this.graphForm?.get('selectAllFacilitiesCheckBox');
    if (!control) return;

    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    change.currentValue ? control.disable({ emitEvent: false }) : control.enable({ emitEvent: false });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onIndicatorChange(e: any) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    const oids: number[] = e.filter((item) => item?.SmarTrackRules?.OID).map((item) => item.SmarTrackRules.OID);
    const selectAllCtrl = this.graphForm.get('selectAllFacilitiesCheckBox');
    if (!oids.length && !this.disableAllFacilityCheck) {
      selectAllCtrl?.setValue(false, { emitEvent: false });
      this.selectAllToggle.emit({ checked: false, tab: 'GraphTab' });
      selectAllCtrl?.enable({ emitEvent: false });
      return;
    }

    if (this.disableAllFacilityCheck && !oids.length) {
      this.selectAllToggle.emit({ checked: false, tab: 'GraphTab' });
      selectAllCtrl?.setValue(false, { emitEvent: false });
    }

    const indicatorOIDs = oids.map((oid) => this.indicatorProfileService.getIndicatorIsEmpHealthWorkCompRule(oid));

    forkJoin(indicatorOIDs).subscribe({
      next: (responses) => {
        const allIndicatorsEmpHelath = responses.every((res) => res === true);

        if (this.disableAllFacilityCheck) {
          if (allIndicatorsEmpHelath) {
            selectAllCtrl?.setValue(true, { emitEvent: false });
            this.selectAllToggle.emit({ checked: true, tab: 'GraphTab' });
          }

          if (!allIndicatorsEmpHelath) {
            selectAllCtrl?.setValue(false, { emitEvent: false });
            this.selectAllToggle.emit({ checked: false, tab: 'GraphTab' });
          }
        } else {
          if (allIndicatorsEmpHelath) {
            selectAllCtrl?.setValue(true, { emitEvent: false });
            this.selectAllToggle.emit({ checked: true, tab: 'GraphTab' });
            selectAllCtrl?.disable({ emitEvent: false });
          }

          if (!allIndicatorsEmpHelath) {
            // Only reset if it was auto-set (disabled) by a previous EmpHealth check
            if (selectAllCtrl?.disabled) {
              selectAllCtrl?.setValue(false, { emitEvent: false });
              this.selectAllToggle.emit({ checked: false, tab: 'GraphTab' });
            }
            selectAllCtrl?.enable({ emitEvent: false });
          }
        }
      },
      error: (err) => {
        console.error('API error:', err);
      },
    });
  }
}
