import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule } from 'ngx-spinner';
import { map, Observable } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { IndicatorProfileService, Dictionary } from 'projects/cm-midas-api';
import { SubSink } from 'subsink';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';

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
  providers: [IndicatorProfileService],
  templateUrl: './profile-tab.component.html',
  styleUrl: './profile-tab.component.scss',
})
export class ProfileTabComponent implements OnChanges {
  public subSink = new SubSink();
  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() placeholder$!: {
    facility: Observable<string>;
    provider: Observable<string>;
    specialty: Observable<string>;
    service: Observable<string>;
    providerGroup: Observable<string>;
  };
  @Input({ required: true }) graphForm!: UntypedFormGroup;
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
  @Input() disableAllFacilityCheck: boolean = false;
  @Input() submittedIPForm: boolean = false;

  @Input() labelTrend!: SymplLabelData;
  @Input() restrictionData: {
    mbSingleFacility: boolean;
    mbHasSecurityForAllFacilities: boolean;
  };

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
    type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility';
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
  crossTabCount$: Observable<unknown>;

  get monthYearConfig(): Partial<BsDatepickerConfig> {
    return {
      ...this.baseDpConfig,
      ...this.monthYearDpConfig,
    };
  }
  public isProfileDisabled: boolean = false;
  public disableNumberofComaprison: boolean = false;
  public asterisksMessage = constantRDE?.asterisksMessage;
  public selectedProfile = 'Total';
  public enableFiscalYear = false;
  public profileTypeOptions: ISymplDropdownOption[] = [
    { key: 'Total', text: 'Total' },
    { key: 'Service', text: 'Service' },
    { key: 'Specialty', text: 'Specialty' },
    { key: 'Provider', text: 'Provider' },
    { key: 'Provider Group', text: 'Provider group' },
  ];

  private indicatorService = inject(IndicatorProfileService);
  private cdr = inject(ChangeDetectorRef);
  private modalService = inject(BsModalService);
  private modalRef: BsModalRef;

  onSelectAllChange(event: Event, Type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility'): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab',
      type: Type,
    });
  }

  onIncludeAllProvidersChange(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    const isChecked = !!target?.checked;

    // Update form controls for all three checkboxes
    this.theForm?.get('includeAllProvidersCheckBox')?.setValue(isChecked, { emitEvent: false });
    this.theForm?.get('selectAllServicesCheckBox')?.setValue(isChecked, { emitEvent: false });
    this.theForm?.get('selectAllSpecialitiesCheckBox')?.setValue(isChecked, { emitEvent: false });

    // Emit events for all three types
    ['provider', 'service', 'specialty'].forEach((type) => {
      this.selectAllToggle.emit({
        checked: isChecked,
        tab: 'ProfileTab',
        type: type as 'provider' | 'service' | 'specialty',
      });
    });

    this.cdr.detectChanges();
  }

  valueChanged(option): void {
    const profileTypeValue = String(option?.detail);
    const previousProfileType = this.theForm?.get('profileType')?.value;

    this.theForm?.get('profileType')?.setValue(profileTypeValue);
    this.disableNumberofComaprison = profileTypeValue !== 'Total';
    this.theForm?.get('numberOfComparisonYears')?.setValue(null);
    this.cdr.detectChanges();

    if (profileTypeValue === 'Provider') {
      this.handleProviderSelection();
    } else if (previousProfileType === 'Provider') {
      this.clearServiceAndSpecialtySelections();
    }
  }

  private handleProviderSelection(): void {
    Promise.resolve().then(() => {
      const isIncludeAllChecked = this.theForm?.get('includeAllProvidersCheckBox')?.value;
      const types: Array<'provider' | 'service' | 'specialty'> = ['provider', 'service', 'specialty'];

      this.theForm?.get('selectAllServicesCheckBox')?.setValue(isIncludeAllChecked);
      this.theForm?.get('selectAllSpecialitiesCheckBox')?.setValue(isIncludeAllChecked);

      types.forEach((type) => {
        this.selectAllToggle.emit({ checked: !!isIncludeAllChecked, tab: 'ProfileTab', type });
      });

      this.cdr.detectChanges();
    });
  }

  private clearServiceAndSpecialtySelections(): void {
    this.theForm?.get('selectAllServicesCheckBox')?.setValue(false);
    this.theForm?.get('selectAllSpecialitiesCheckBox')?.setValue(false);
    this.selectAllToggle.emit({ checked: false, tab: 'ProfileTab', type: 'service' });
    this.selectAllToggle.emit({ checked: false, tab: 'ProfileTab', type: 'specialty' });
    this.cdr.detectChanges();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  profileChange(options: { Code: string; Name: string; OID: number }) {
    const data$ = this.indicatorService.smarTrackCompileProfileXTabsGet(options.OID);
    this.crossTabCount$ = data$.pipe(map((res) => res?.CrossTabs?.length ?? 0));

    const facilityControl = this.theForm?.get('selectAllFacilitiesCheckBox');
    const updateFacilityControl = (value: boolean, disabled: boolean) => {
      facilityControl.setValue(value, { emitEvent: false });
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      disabled ? facilityControl.disable({ emitEvent: false }) : facilityControl.enable({ emitEvent: false });
    };

    if (options?.OID > 0) {
      this.subSink.sink = this.indicatorService.smarTrackCompileProfileCheck(options.OID)?.subscribe({
        next: (result) => {
          if (result) {
            /**
             * 'If employee health or workman's comp profile, all facilities
                'checkbox is checked and disabled.
             */
            this.selectAllToggle.emit({
              checked: true,
              tab: 'ProfileTab',
              type: 'facility',
            });

            updateFacilityControl(true, true);
            return;
          }
          facilityControl.enable({ emitEvent: false });
          if (this.restrictionData?.mbSingleFacility) {
            /**
             * If single facility site, all facilities checkbox is checked and disabled.
             */
            updateFacilityControl(true, true);
            return;
          }

          if (!this.restrictionData?.mbHasSecurityForAllFacilities) {
            /**
             *  If user doesn't have inquiry security for all facilities,facilities checkbox is
             *  unchecked and disabled and the facilities grid is not readonly.
             */

            updateFacilityControl(false, true);
            return;
          }
          /**
           *  If chkAllFacilities.Checked = False Then FormReadOnly.MakeControlReadOnly(Me.grdFacility, False)
           */
          if (!facilityControl?.value) {
            updateFacilityControl(false, false);
          }
        },
        error: (err) => {
          console.error('Something went wrong while validating the profile.', err);
        },
      });
    } else {
      updateFacilityControl(false, false);
      this.selectAllToggle.emit({
        checked: false,
        tab: 'ProfileTab',
        type: 'facility',
      });
    }

    this.cdr.detectChanges();
  }
  enableCrossTab(): void {
    // Open dictionary lookup modal temporarily to see the design
    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: 'Providers_1' as Dictionary,
        title: 'Select Crosstab Value',
        fieldLabelText: 'Select crosstab variable',
        selectionMode: 'multiple',
        searchSelectors: ['Description', 'Code'],
      },
      'dictionary-lookup-modal',
      false
    );

    this.modalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden.subscribe(() => {
      if (this.modalRef?.content?.selectedData) {
        // Selected data available in this.modalRef.content.selectedData
      }
    });
  }
  onTrendChanged(val): void {
    this.trendChange.emit(val);
    this.theForm.get('trend')?.setValue(val);
    if (String(val) === 'Period') {
      this.theForm?.get('profileType')?.setValue('Total');
      this.isProfileDisabled = true;
      this.disableNumberofComaprison = false;
    } else {
      this.isProfileDisabled = false;
      this.disableNumberofComaprison = this.theForm?.get('profileType')?.value !== 'Total';
    }
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes.disableAllFacilityCheck;
    if (!change) return;

    const control = this.theForm?.get('selectAllFacilitiesCheckBox');
    if (!control) return;

    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    change.currentValue ? control.disable({ emitEvent: false }) : control.enable({ emitEvent: false });
  }
}
