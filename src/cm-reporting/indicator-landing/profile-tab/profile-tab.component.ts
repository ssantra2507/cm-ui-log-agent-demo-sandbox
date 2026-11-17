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
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  computed,
} from '@angular/core';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { AbstractControl, FormArray, FormBuilder, Validators } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule } from 'ngx-spinner';
import { Observable, take, tap } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { IndicatorProfileService, Dictionary, SmarTrackCompileCrossTabs } from 'projects/cm-midas-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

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
export class ProfileTabComponent implements OnChanges, OnInit, OnDestroy {
  constructor(private fb: FormBuilder) {}

  private toastService = inject(ToastNotificationService);
  public subSink = new SubSink();
  /** The Profile field's cm-dictionary control - its displayed text is set directly (not via the form value) when hand-off pre-fills only a name, without a matching OID. */
  @ViewChild(DictionaryComponent) profileDictionary?: DictionaryComponent;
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
  /** True when the Profile field shows a display-only DVN hand-off hint (no confirmed IndicatorProfiles OID) - locks the field read-only since there is nothing for the lookup to resolve against. */
  @Input() isProfileReadOnly: boolean = false;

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
  @Output() trendChange = new EventEmitter<{ tab: 'ProfileTab'; value: string }>();
  @Output() selectAllToggle = new EventEmitter<{
    checked: boolean;
    tab: 'ProfileTab';
    type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility';
    enablefacility?: boolean;
  }>();
  @Output() profileTypeChange = new EventEmitter<{
    previousType: string;
    newType: string;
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

  crossTabCount$ = computed(() => this.sidebarService.crossTabCheckedCount());
  hasCrossTabVariables: boolean = false;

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
  private sidebarService = inject(SidebarCommentsService);
  public selectedProfileOID: number | null = null;
  private crossTabsData$: Observable<SmarTrackCompileCrossTabs> | null = null;
  private cdr = inject(ChangeDetectorRef);

  public userOID: number;
  public authservice = inject(AuthenticationService);
  public lookupID: string | number;
  public filterParameter: string = 'R';
  public _functionCode: string = 'RIND';
  public _filter: string = 'FacilitiesForUser';

  ngOnInit(): void {
    this.userOID = this.authservice.getUser().OID;
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = responseType?.SessionID;
  }

  /**
   * Shows a name as text in the Profile field without setting a fake OID - used for the DVN
   * hand-off, where the derived title does not correspond 1:1 with an IndicatorProfiles record
   * and the user must still confirm the actual profile via the lookup.
   */
  public setProfileNameHint(name: string): void {
    if (this.profileDictionary) {
      this.profileDictionary.valueName = name;
    }
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
  private modalService = inject(BsModalService);
  private modalRef: BsModalRef;

  onSelectAllChange(event: Event, Type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility'): void {
    const target = event.target as HTMLInputElement | null;
    if (Type === 'facility' && target?.checked) {
      const control = this.theForm.get('facilities');
      // Clear all errors when "Select all facilities" is checked
      control?.setErrors(null);
    }
    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab',
      type: Type,
      enablefacility: true,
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
    this.selectedProfile = profileTypeValue;
    // Emit profile type change event for parent to save/restore state
    this.profileTypeChange.emit({
      previousType: previousProfileType,
      newType: profileTypeValue,
    });

    this.selectedProfile = profileTypeValue;
    this.theForm?.get('profileType')?.setValue(profileTypeValue);
    this.disableNumberofComaprison = profileTypeValue !== 'Total';
    if (this.disableNumberofComaprison) {
      this.theForm?.get('numberOfComparisonYears')?.setValue(null);
    }

    if (profileTypeValue === 'Provider') {
      const specialtyArray = this.theForm?.get('specialty');
      const serviceArray = this.theForm?.get('services');

      specialtyArray?.setErrors(null);
      serviceArray?.setErrors(null);
      specialtyArray?.markAsUntouched();
      serviceArray?.markAsUntouched();

      this.handleProviderSelection();
    } else {
      // State management is handled by parent component's onProfileTypeChange
      // No need to clear selections here as parent restores saved state

      if (this.submittedIPForm) {
        const specialtyArray = this.theForm?.get('specialty');
        const serviceArray = this.theForm?.get('services');

        if (profileTypeValue === 'Specialty' || profileTypeValue === 'Provider Group') {
          specialtyArray?.markAsTouched();
          specialtyArray?.updateValueAndValidity();
        }

        if (profileTypeValue === 'Service' || profileTypeValue === 'Provider Group') {
          serviceArray?.markAsTouched();
          serviceArray?.updateValueAndValidity();
        }
      }
    }

    if (profileTypeValue !== 'Total') {
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.hasCrossTabVariables = false;
    } else {
      this.profileChange({
        Code: this.theForm?.get('profile')?.value?.Code,
        Name: this.theForm?.get('profile')?.value?.Name,
        OID: this.selectedProfileOID,
      });
    }
    this.cdr.detectChanges();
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

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public resetCrosstabState(): void {
    this.selectedProfileOID = null;
    this.hasCrossTabVariables = false;
  }

  profileChange(options: { Code: string; Name: string; OID: number }) {
    const isProfileChanging = this.selectedProfileOID !== options.OID;

    this.selectedProfileOID = options.OID;

    // Re-arm the required validator (dropped for a DVN hand-off that had no confirmed OID match)
    // once the user picks a real profile via the lookup, so later clears are still caught.
    const profileCtrl = this.theForm.get('profile');
    if (options.OID > 0 && !profileCtrl?.hasValidator(Validators.required)) {
      profileCtrl?.setValidators([
        Validators.required,
        (control: AbstractControl) => (control.value && +control.value?.OID === 0 ? { required: true } : null),
      ]);
      profileCtrl?.updateValueAndValidity({ emitEvent: false });
    }

    if (!options.OID || options.OID <= 0) {
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.hasCrossTabVariables = false;
      return;
    }

    this.crossTabsData$ = this.indicatorService.smarTrackCompileProfileXTabsGet(options.OID);

    // Check if we have existing data with componentState (restoration scenario)
    const existingData = this.sidebarService.crossTabDetails.value;
    const shouldPreserveData = Number(existingData?.profileOID) === Number(options.OID) && existingData?.componentState;

    // Only clear if profile is actually changing and we're not restoring saved state
    if (isProfileChanging && !shouldPreserveData) {
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.hasCrossTabVariables = false;
    }

    if (!shouldPreserveData) {
      this.subSink.sink = this.crossTabsData$.subscribe((res) => {
        const count = res?.CrossTabs?.length ?? 0;
        this.hasCrossTabVariables = count > 0;
        if (this.selectedProfile === 'Total') {
          this.sidebarService.crossTabCheckedCount.set(count);
        }
        const ProfileName = this.theForm?.get('profile')?.value?.Name || '';
        this.sidebarService.setCrossTabDetails({
          crossTabs: res?.CrossTabs || [],
          profileOID: Number(options.OID),
          profileName: ProfileName,
          checkedCount: count,
        });
        this.cdr.detectChanges();
      });
    } else {
      // If preserving data, set hasCrossTabVariables based on existing data
      this.hasCrossTabVariables = (existingData?.crossTabs?.length ?? 0) > 0;
    }
    const facilityControl = this.theForm?.get('selectAllFacilitiesCheckBox');

    if (options?.OID > 0) {
      this.subSink.sink = this.indicatorService.smarTrackCompileProfileCheck(options.OID)?.subscribe({
        next: (result) => {
          if (result) {
            /**
             * 'If employee health or workman's comp profile, all facilities
                'checkbox is checked and disabled.
             */
            this.updateFacilityCOntrol(true);

            facilityControl.enable({ emitEvent: false });
            facilityControl.setValue(true, { emitEvent: false });
            facilityControl.disable({ emitEvent: false });
            this.removeExistingFacilities();
          } else {
            facilityControl.enable({ emitEvent: false });
            if (this.restrictionData?.mbSingleFacility) {
              /**
               * If single facility site, all facilities checkbox is checked and disabled.
               */
              facilityControl.setValue(true, { emitEvent: false });
              facilityControl.disable({ emitEvent: false });
              this.updateFacilityCOntrol(true);
              this.removeExistingFacilities();
            } else if (!this.restrictionData?.mbHasSecurityForAllFacilities) {
              /**
               *  If user doesn't have inquiry security for all facilities,facilities checkbox is
               *  unchecked and disabled and the facilities grid is not readonly.
               */
              facilityControl.setValue(false, { emitEvent: false });
              facilityControl.disable({ emitEvent: false });
              this.updateFacilityCOntrol(false);
            } else {
              /**
               *  If chkAllFacilities.Checked = False Then FormReadOnly.MakeControlReadOnly(Me.grdFacility, False)
               */
              if (!facilityControl?.value) {
                this.updateFacilityCOntrol(false);
              }
            }
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.toastService.genericToast('Error', 'Something went wrong while validating the profile.', 'error');
        },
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

    const modalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);
    this.modalRef = modalRef;

    // Listen on this modal's own ref, not the service-wide onHidden stream (which fires for any modal).
    // take(1) releases the subscription once this modal closes, so repeated opens don't accumulate listeners.
    this.subSink.sink = modalRef.onHidden?.pipe(take(1)).subscribe(() => {
      if (modalRef.content?.selectedData) {
        // Selected data available in modalRef.content.selectedData
      }
    });
  }

  toggleCrossTabButton(): void {
    const currentStatus = this.sidebarService.showCrossTabSidebar.value;

    if (currentStatus) {
      this.sidebarService.requestCloseCrossTabSidebar();
    } else if (this.crossTabsData$ && this.selectedProfileOID) {
      const existingData = this.sidebarService.crossTabDetails.value;
      const hasExistingData = existingData && Number(existingData.profileOID) === Number(this.selectedProfileOID);

      if (hasExistingData) {
        this.sidebarService.setCrossTabSidebarStatus(true);
      } else {
        this.crossTabsData$
          .pipe(
            tap((data) => {
              const ProfileName = this.theForm.get('profile')?.value?.Name || 'Unknown Profile';
              const totalCount = data?.CrossTabs?.length ?? 0;
              this.hasCrossTabVariables = totalCount > 0;
              this.sidebarService.crossTabCheckedCount.set(totalCount);
              this.sidebarService.setCrossTabDetails({
                crossTabs: data?.CrossTabs || [],
                profileOID: Number(this.selectedProfileOID),
                profileName: ProfileName,
                checkedCount: totalCount,
              });
              this.sidebarService.setCrossTabSidebarStatus(true);
              this.cdr.detectChanges();
            })
          )
          .subscribe();
      }
    }
  }
  onTrendChanged(val): void {
    this.trendChange.emit({ tab: 'ProfileTab', value: val });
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

  updateFacilityCOntrol(status: boolean): void {
    this.selectAllToggle.emit({
      checked: status,
      tab: 'ProfileTab',
      type: 'facility',
      enablefacility: false,
    });
  }

  removeExistingFacilities(): void {
    const facilitiesArray = this.theForm.get('facilities') as FormArray;
    facilitiesArray.clear();
    // Add back the default empty entry (since your default form starts with [this.emptyDictEntry])
    facilitiesArray.push(this.fb.control([{ OID: 0, Code: '', Name: '' }]));
  }
}
