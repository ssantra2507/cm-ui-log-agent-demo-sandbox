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
import { map, Observable, tap } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { IndicatorProfileService, SmarTrackCompileCrossTabs } from 'projects/cm-midas-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SubSink } from 'subsink';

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
  @Input() disableProviderLookup: boolean = false;
  @Input() disableSpecialtyLookup: boolean = false;
  @Input() disableServiceLookup: boolean = false;
  @Input() disableProviderGroupLookup: boolean = false;
  @Input() disableFacilityLookup: boolean = false;
  @Input() disableAllFacilityCheck: boolean = false;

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
  private sidebarService = inject(SidebarCommentsService);
  private selectedProfileOID: number | null = null;
  private crossTabsData$: Observable<SmarTrackCompileCrossTabs> | null = null;
  private cdr = inject(ChangeDetectorRef);

  onSelectAllChange(event: Event, Type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility'): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab',
      type: Type,
    });
  }

  valueChanged(option): void {
    const profileTypeValue = String(option?.detail);
    this.theForm?.get('profileType')?.setValue(profileTypeValue);
    this.disableNumberofComaprison = profileTypeValue !== 'Total';
    this.theForm?.get('numberOfComparisonYears')?.setValue(null);
    this.cdr.detectChanges();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  profileChange(options: { Code: string; Name: string; OID: number }) {
    this.selectedProfileOID = options.OID;
    this.crossTabsData$ = this.indicatorService.smarTrackCompileProfileXTabsGet(options.OID);
    this.crossTabCount$ = this.crossTabsData$.pipe(map((res) => res?.CrossTabs?.length ?? 0));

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
  toggleCrossTabButton(): void {
    const currentStatus = this.sidebarService.showCrossTabSidebar.value;

    if (currentStatus) {
      // If sidebar is open, close it
      this.sidebarService.setCrossTabSidebarStatus(false);
    } else if (this.crossTabsData$ && this.selectedProfileOID) {
      // If sidebar is closed, set details and open it
      this.crossTabsData$
        .pipe(
          tap((data) => {
            const ProfileName = this.theForm.get('profile')?.value?.Name || 'Unknown Profile';
            this.sidebarService.setCrossTabDetails({
              crossTabs: data?.CrossTabs || [],
              profileOID: this.selectedProfileOID,
              profileName: ProfileName,
            });
            this.sidebarService.setCrossTabSidebarStatus(true);
          })
        )
        .subscribe();
    }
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
