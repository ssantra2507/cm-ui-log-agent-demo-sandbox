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
  ChangeDetectionStrategy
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
  changeDetection: ChangeDetectionStrategy.Eager,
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
    const target = event.target as HTMLInputElement;
    const isChecked = target.checked;

    const facilitiesCtrl = this.graphForm.get('facilities');
    if (isChecked) {
      // Clear all errors when "Select all facilities" is checked
      facilitiesCtrl?.setErrors(null);
    } else {
      // Re-validate when unchecking to ensure facilities array validation applies
      facilitiesCtrl?.updateValueAndValidity({ emitEvent: false });
    }

    this.selectAllToggle.emit({
      checked: isChecked,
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

  /**
   * Handles indicator selection changes and applies Employee Health/Worker's Comp business rule.
   * AB#1751606: When ALL selected indicators are Employee Health or Worker's Comp type,
   * force "All Facilities" checked and disabled, clear facility selections, and disable facility lookup.
   *
   * Legacy: IndicatorGraphs.vb EmployeeHealthCheck() line 945
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onIndicatorChange(e: any) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    const oids: number[] = e.filter((item) => item?.SmarTrackRules?.OID).map((item) => item.SmarTrackRules.OID);
    const selectAllCtrl = this.graphForm.get('selectAllFacilitiesCheckBox');

    // No indicators selected - re-enable controls (AB#1751606)
    if (!oids.length && !this.disableAllFacilityCheck) {
      selectAllCtrl?.enable({ emitEvent: false });
      this.selectAllToggle.emit({ checked: false, tab: 'GraphTab', enablefacility: true }); // AB#1751606
      return;
    }

    if (this.disableAllFacilityCheck && !oids.length) {
      return;
    }

    // Check each indicator to see if it's Employee Health or Worker's Comp type (AB#1751606)
    const indicatorOIDs = oids.map((oid) => this.indicatorProfileService.getIndicatorIsEmpHealthWorkCompRule(oid));

    forkJoin(indicatorOIDs).subscribe({
      next: (responses) => {
        // Check if ALL selected indicators are Employee Health/Worker's Comp (AB#1751606)
        const allIndicatorsEmpHealth = responses.every((res) => res === true);

        if (this.disableAllFacilityCheck) {
          // User has single-facility restriction or no all-facilities permission
          if (allIndicatorsEmpHealth) {
            selectAllCtrl?.setValue(true, { emitEvent: false });
            selectAllCtrl?.disable({ emitEvent: false }); // AB#1751606 (reopened): Also disable checkbox in restricted mode
            // AB#1751606 (reopened): Tell parent to disable facility lookup (also needed in restricted mode)
            this.selectAllToggle.emit({ checked: true, tab: 'GraphTab', enablefacility: false });
          } else {
            // AB#1751606 (reopened): Mixed/non-Employee Health indicators - re-enable facility lookup in restricted mode
            this.selectAllToggle.emit({ checked: selectAllCtrl?.value ?? false, tab: 'GraphTab', enablefacility: true });
          }
        } else {
          // Normal mode - user has all-facilities permission
          if (allIndicatorsEmpHealth && oids.length > 0) {
            // ALL indicators are Employee Health/Worker's Comp (no other types)
            // AB#1751606: Force "All Facilities" checked, disable checkbox and facility lookup
            selectAllCtrl?.setValue(true, { emitEvent: false });
            selectAllCtrl?.disable({ emitEvent: false });

            // AB#1751606: Tell parent to disable facility lookup
            this.selectAllToggle.emit({ checked: true, tab: 'GraphTab', enablefacility: false });
          } else {
            // Mixed indicators or no Employee Health indicators
            // Re-enable facility selection
            if (selectAllCtrl?.disabled) {
              selectAllCtrl?.setValue(false, { emitEvent: false });
            }
            selectAllCtrl?.enable({ emitEvent: false });

            // AB#1751606: Tell parent to enable facility lookup
            this.selectAllToggle.emit({
              checked: selectAllCtrl?.value ?? false,
              tab: 'GraphTab',
              enablefacility: true
            });
          }
        }
      },
      error: (err) => {
        console.error('Error checking Employee Health indicators:', err);
        // AB#1751606: On error, enable controls to allow user to proceed
        selectAllCtrl?.enable({ emitEvent: false });
        this.selectAllToggle.emit({ checked: false, tab: 'GraphTab', enablefacility: true });
      },
    });
  }
}
