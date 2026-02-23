import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  Output,
} from '@angular/core';
import { UntypedFormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule } from 'ngx-spinner';
import { map, Observable, tap } from 'rxjs';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { IndicatorProfileService, SmarTrackCompileCrossTabs } from 'projects/cm-midas-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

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
export class ProfileTabComponent {
  @Input({ required: true }) theForm!: UntypedFormGroup;
  @Input() trendOptions: ISymplDropdownOption[] = [];
  @Input() placeholder$!: {
    facility: Observable<string>;
    provider: Observable<string>;
    Specialty: Observable<string>;
    service: Observable<string>;
    providerGroup: Observable<string>;
  };
  @Input({ required: true }) graphForm!: UntypedFormGroup;
  @Input() disableProviderLookup: boolean = false;
  @Input() disableSpecialtyLookup: boolean = false;
  @Input() disableServiceLookup: boolean = false;
  @Input() disableProviderGroupLookup: boolean = false;
  @Input() disableFacilityLookup: boolean = false;

  @Input() labelTrend!: SymplLabelData;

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

  onSelectAllChange(event: Event, Type: 'provider' | 'specialty' | 'service' | 'providerGroup' | 'facility'): void {
    const target = event.target as HTMLInputElement | null;

    this.selectAllToggle.emit({
      checked: !!target?.checked,
      tab: 'ProfileTab',
      type: Type,
    });
  }

  valueChanged(option): void {
    this.selectedProfile = String(option?.detail);
  }

  profileChange(options: { Code: string; Name: string; OID: number }) {
    this.selectedProfileOID = options.OID;
    this.crossTabsData$ = this.indicatorService.smarTrackCompileProfileXTabsGet(options.OID);
    this.crossTabCount$ = this.crossTabsData$.pipe(map((res) => res?.CrossTabs?.length ?? 0));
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
  }
}
