import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  UntypedFormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  CoreService as ApiCoreService,
  Dictionary,
  DictItem,
  DictLookupParameters,
  MidasFunctions,
} from 'projects/cm-midas-api/';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { PillEntity } from 'src/cm-model/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { BehaviorSubject } from 'rxjs';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { TabBooleanMap } from 'src/cm-model/indicator';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { IndicatorGraphComponent } from './indicator-graph/indicator-graph.component';
import { ProfileTabComponent } from './profile-tab/profile-tab.component';

export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}

export interface IndicatorEntity {
  OID?: number;
  LockID?: number;
  LockMessage?: string;
  ExtScreenID?: string;
}

type DictItemType = 'facility' | 'provider' | 'speciality' | 'service' | 'providerGroup';

interface PlaceholderMap {
  facility: BehaviorSubject<string>;
  provider?: BehaviorSubject<string>;
  speciality?: BehaviorSubject<string>;
  service?: BehaviorSubject<string>;
  providerGroup?: BehaviorSubject<string>;
}

interface CountCache {
  facility?: number;
  provider?: number;
  speciality?: number;
  service?: number;
  providerGroup?: number;
}

interface CountingFlags {
  facility: boolean;
  provider?: boolean;
  speciality?: boolean;
  service?: boolean;
  providerGroup?: boolean;
}

@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    IndicatorGraphComponent,
    ProfileTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss',
})
export class IndicatorLandingComponent
  extends ModuleComponent<IndicatorEntity, IndicatorStorageEntity>
  implements OnInit, OnDestroy
{
  submittedIGForm = false;

  facilityList = [];
  providerList = [];
  specialityList = [];
  serviceList = [];
  providerGroupList = [];

  public multiSelectData = {
    indicator: [],
    facilities: [],
  };
  facilityListLength: number = 0;
  public addlParams: DictLookupParameters = {};

  disableFacilityLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  // Separate placeholders for each type
  placeholderSubjectMap: Record<'GraphTab' | 'ProfileTab', PlaceholderMap> = {
    GraphTab: {
      facility: new BehaviorSubject<string>(''),
    },
    ProfileTab: {
      facility: new BehaviorSubject<string>(''),
      provider: new BehaviorSubject<string>(''),
      speciality: new BehaviorSubject<string>(''),
      service: new BehaviorSubject<string>(''),
      providerGroup: new BehaviorSubject<string>(''),
    },
  };

  // Count cache for all types
  allCountCacheMap: Record<'GraphTab' | 'ProfileTab', CountCache> = {
    GraphTab: {},
    ProfileTab: {},
  };

  // Counting flags for all types
  private isCountingMap: Record<'GraphTab' | 'ProfileTab', CountingFlags> = {
    GraphTab: {
      facility: false,
    },
    ProfileTab: {
      facility: false,
      provider: false,
      speciality: false,
      service: false,
      providerGroup: false,
    },
  };

  private readonly dictionaryKeyMap: Record<DictItemType, keyof typeof DictionaryEnum> = {
    facility: 'Facilities',
    provider: 'Providers',
    speciality: 'Specialties',
    service: 'Services',
    providerGroup: 'ProviderGroups',
  };

  activeTab: 'GraphTab' | 'ProfileTab' | 'ManualEntryTab';

  protected getDataToStore(): string | IndicatorStorageEntity {
    return this.title;
  }

  title: string = 'Indicator';

  public trendOptions: ISymplDropdownOption[] = [
    { key: 'Monthly', text: 'Monthly' },
    { key: 'Quarterly', text: 'Quarterly' },
    { key: 'Semiannually', text: 'Semiannually' },
    { key: 'Annually', text: 'Annually' },
    { key: 'Period', text: 'Period' },
  ];

  fb: FormBuilder = new FormBuilder();
  disableFiscalYearOptions: boolean = true;
  spHasValue: boolean = false;
  selectAllFacilities: boolean;
  public cptCopyright$ = this.commonPropertiesService?.getLoginCPTCopyrightNotice();

  disableProviderLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  disableSpecialityLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  disableServiceLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  disableProviderGroupLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  protected tabAccess = {
    graphs: false,
    profiles: false,
    manualEntry: false,
  };

  constructor(
    authenticationService: AuthenticationService,
    private apiCoreService: ApiCoreService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    protected toastService: ToastNotificationService,
    private dictionaryService: DictionaryService,
    protected commonPropertiesService: CommonPropertiesService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.SupportServices,
      helpService,
      toastService
    );
  }

  ngOnInit(): void {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.functionCode = functionCode;
    // clear patient
    this.patientService.clearPatient();
    this.initializePageTracking({ FunctionCode: functionCode });
    this.theForm = this.getDefaultForm();
    this.getSiteParameters();
    this.tabAccess.graphs = this.getIndicatorTabAccess('GIND');
    this.tabAccess.profiles = this.getIndicatorTabAccess('RIND');
    this.tabAccess.manualEntry = this.getIndicatorTabAccess('MIND');
    this.setActiveTab();
  }

  protected getIndicatorTabAccess(funCode: string): boolean {
    return this.commonPropertiesService.getMidasUser().AuthFunctionsObj[funCode] >= 0;
  }

  setActiveTab() {
    if (this.tabAccess.graphs) {
      this.activeTab = 'GraphTab';
    } else if (this.tabAccess.manualEntry) {
      this.activeTab = 'ManualEntryTab';
    } else if (this.tabAccess.profiles) {
      this.activeTab = 'ProfileTab';
    } else {
      this.activeTab = null;
    }
  }

  selectedTabWithInfo(selected) {
    const name = selected?.detail?.name?.toLowerCase();
    switch (name) {
      case 'graph':
        this.activeTab = 'GraphTab';
        break;
      case 'profile':
        this.activeTab = 'ProfileTab';
        break;
      default:
        this.activeTab = null;
    }
  }

  getSiteParameters(): void {
    this.subSink.sink = this.apiCoreService?.getSiteParameter('IND-FISCAL YEAR START MONTH').subscribe((response) => {
      const sp = (response ?? '').toString().trim();
      this.spHasValue = sp.length > 0;

      const graphTrend = this.theForm.get('GraphTab.trend')?.value;
      const profileTrend = this.theForm.get('ProfileTab.trend')?.value;

      this.applyFiscalYearRule(graphTrend, 'GraphTab');
      this.applyFiscalYearRule(profileTrend, 'ProfileTab');
    });
  }

  onTrendChange(trendValue: string): void {
    if (this.activeTab === 'GraphTab') {
      this.theForm.get('GraphTab.trend')?.setValue(trendValue);
      this.applyFiscalYearRule(trendValue, 'GraphTab');
    }

    if (this.activeTab === 'ProfileTab') {
      this.theForm.get('ProfileTab.trend')?.setValue(trendValue);
      this.applyFiscalYearRule(trendValue, 'ProfileTab');
    }
  }

  applyFiscalYearRule(trendValue: string, tab: 'GraphTab' | 'ProfileTab') {
    const ctrl = this.theForm.get(`${tab}.referenceByFiscalYear`);
    if (!ctrl) return;

    const shouldDisable = !this.spHasValue || trendValue === 'Monthly' || trendValue === 'Period';

    if (shouldDisable) {
      ctrl.disable();
      ctrl.setValue(false);
    } else {
      ctrl.enable();
    }
  }

  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'Graph' });
  }

  getDefaultForm(): UntypedFormGroup {
    const graphTab = this.fb.group(
      {
        startMonth: ['', [Validators.required]],
        endMonth: ['', [Validators.required]],
        trend: ['Monthly'],
        numberOfComparisonYears: [0, [Validators.min(0), Validators.max(9), Validators.pattern(/^\d+$/)]],
        referenceByFiscalYear: [{ value: false, disabled: false }],
        selectAllFacilitiesCheckBox: [false],
        indicators: this.fb.array(
          [this.emptyDictEntry],
          [
            this.dictionaryRequiredValidator('SmarTrackRules'),
            this.customValidators?.noDuplicateValidator('SmarTrackRules'),
          ]
        ),
        facilities: this.fb.array(
          [this.emptyDictEntry],
          [this.dictionaryRequiredValidator('facility'), this.customValidators?.noDuplicateValidator('facility')]
        ),
      },
      {
        validators: [
          this.customValidators?.monthRangeValidator,
          this.customValidators?.maxTwelveMonthRangeWhenComparisonValidator,
        ],
      }
    );

    const profileTab = this.fb.group({
      startMonth: ['', [Validators.required]],
      endMonth: ['', [Validators.required]],
      trend: ['Monthly', [Validators.required]],
      numberOfComparisonYears: [0, [Validators.min(0), Validators.max(9), Validators.pattern(/^\d+$/)]],
      referenceByFiscalYear: [{ value: false, disabled: false }],

      // Separate checkbox for each type
      selectAllProvidersCheckBox: [false],
      selectAllSpecialitiesCheckBox: [false],
      selectAllServicesCheckBox: [false],
      selectAllProviderGroupsCheckBox: [false],
      selectAllFacilitiesCheckBox: [false],

      profileType: ['', [Validators.required]],
      profile: ['', [Validators.required]],

      facilities: this.fb.array(
        [this.emptyDictEntry],
        [this.dictionaryRequiredValidator('facility'), this.customValidators?.noDuplicateValidator('facility')]
      ),
      provider: this.fb.array(
        [this.emptyDictEntry],
        [this.dictionaryRequiredValidator('provider'), this.customValidators?.noDuplicateValidator('provider')]
      ),
      speciality: this.fb.array(
        [this.emptyDictEntry],
        [this.dictionaryRequiredValidator('speciality'), this.customValidators?.noDuplicateValidator('speciality')]
      ),
      services: this.fb.array(
        [this.emptyDictEntry],
        [this.dictionaryRequiredValidator('service'), this.customValidators?.noDuplicateValidator('service')]
      ),
      providerGroups: this.fb.array(
        [this.emptyDictEntry],
        [
          this.dictionaryRequiredValidator('providerGroup'),
          this.customValidators?.noDuplicateValidator('providerGroup'),
        ]
      ),
    });

    return this.fb.group({
      GraphTab: graphTab,
      ProfileTab: profileTab,
    });
  }

  dictionaryRequiredValidator(dictKey: string) {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;

      if (!Array.isArray(value)) {
        return { required: true };
      }

      const hasValidEntry = value.some((item) => item?.[dictKey]?.OID);

      return hasValidEntry ? null : { required: true };
    };
  }

  getTrendName(value?): string {
    if (value) {
      return typeof value === 'string' ? value : '';
    }
  }

  updateReferenceByFYControl(trendValue: string, tab: 'GraphTab' | 'ProfileTab') {
    const ctrl = this.theForm.get(`${tab}.referenceByFiscalYear`);
    if (!ctrl) return;

    const shouldDisable = !this.spHasValue || trendValue === 'Monthly' || trendValue === 'Period';

    if (shouldDisable) {
      ctrl.disable({ emitEvent: false });
      ctrl.setValue(false, { emitEvent: false });
    } else {
      ctrl.enable({ emitEvent: false });
    }
  }

  protected getTabReferences(): { ByField; ByTab? } {
    const ByField: Record<string, string> = {
      'GraphTab.startMonth': 'graph',
      'GraphTab.endMonth': 'graph',
      'GraphTab.trend': 'graph',
      'GraphTab.numberOfComparisonYears': 'graph',
      'GraphTab.referenceByFiscalYear': 'graph',
      'GraphTab.indicator.id': 'graph',
      'GraphTab.indicator.display': 'graph',
      'GraphTab.indicator.type': 'graph',
      'GraphTab.facility.id': 'graph',
      'GraphTab.facility.display': 'graph',
      'GraphTab.selectAllFacilitiesCheckBox': 'graph',
    };

    const ByTab: Record<string, string[]> = Object.entries(ByField).reduce((acc, [field, tab]) => {
      (acc[tab] ??= []).push(field);
      return acc;
    }, {} as Record<string, string[]>);

    return { ByField, ByTab };
  }

  /**
   * Toggles the "Select All" state for a lookup filter within a tab.
   * Resets the corresponding FormArray, updates disable state, and manages placeholder text.
   * Fetches and caches total item count when selecting all.
   * @param event.checked  Whether "Select All" is enabled.
   * @param event.tab      Target tab ('GraphTab' | 'ProfileTab').
   * @param event.type     Lookup type (provider | speciality | service | providerGroup | facility).
   */
  onSelectAllToggle = (event: { checked: boolean; tab: 'GraphTab' | 'ProfileTab'; type?: string }) => {
    const { tab, checked, type } = event;

    // Configuration map
    const config = {
      provider: { formArrayName: 'provider', dictKey: 'provider' as DictItemType, displayName: 'providers' },
      speciality: { formArrayName: 'speciality', dictKey: 'speciality' as DictItemType, displayName: 'specialities' },
      service: { formArrayName: 'services', dictKey: 'service' as DictItemType, displayName: 'services' },
      providerGroup: {
        formArrayName: 'providerGroups',
        dictKey: 'providerGroup' as DictItemType,
        displayName: 'provider groups',
      },
      facility: { formArrayName: 'facilities', dictKey: 'facility' as DictItemType, displayName: 'facilities' },
    };

    const { formArrayName, dictKey, displayName } = config[type as keyof typeof config] || config.facility;

    const formArray = this.theForm.get(`${tab}.${formArrayName}`) as FormArray;
    const placeholder$ = this.placeholderSubjectMap[tab][dictKey as keyof PlaceholderMap];

    // Map dictKey to corresponding disable lookup property
    const lookupMap = {
      provider: 'disableProviderLookup',
      speciality: 'disableSpecialityLookup',
      service: 'disableServiceLookup',
      providerGroup: 'disableProviderGroupLookup',
      facility: 'disableFacilityLookup',
    } as const;

    const lookupProperty = lookupMap[dictKey] || 'disableFacilityLookup';
    this[lookupProperty] = { ...this[lookupProperty], [tab]: checked };

    if (checked) {
      this.resetFormArray(formArray, dictKey);
      placeholder$.next(`Selecting all ${displayName}...`);

      const cachedCount = this.allCountCacheMap[tab][dictKey];
      if (cachedCount !== undefined) {
        placeholder$.next(`All ${displayName} selected (${cachedCount})`);
        return;
      }

      this.fetchItemCount(tab, dictKey)
        .then((count) => {
          this.allCountCacheMap[tab][dictKey] = count;
          placeholder$.next(`All ${displayName} selected (${count})`);
        })
        .catch((err) => {
          console.error(`Failed to get ${displayName} count`, err);
          placeholder$.next(`All ${displayName} selected`);
        });
    } else {
      placeholder$.next('');
    }
  };

  /**
   * Generic fetch count method for all types
   * Fetches the count of items from the dictionary service and caches it
   */
  fetchItemCount(tab: 'GraphTab' | 'ProfileTab', dictKey: DictItemType): Promise<number> {
    if (this.isCountingMap[tab][dictKey]) {
      return Promise.resolve(this.allCountCacheMap[tab][dictKey] ?? 0);
    }

    this.isCountingMap[tab][dictKey] = true;

    const additionalParameters: DictLookupParameters = { ...this.addlParams };
    const enumKey = this.dictionaryKeyMap[dictKey];

    return new Promise<number>((resolve, reject) => {
      const sub = this.dictionaryService
        .getDictionary(DictionaryEnum[enumKey] as Dictionary, additionalParameters, false)
        .subscribe({
          next: (response) => {
            const total = Number(response?.Results?.Dict?.length) || 0;
            this.allCountCacheMap[tab][dictKey] = total;
            resolve(total);
          },
          error: (err) => {
            this.isCountingMap[tab][dictKey] = false;
            reject(err);
          },
          complete: () => {
            this.isCountingMap[tab][dictKey] = false;
            sub.unsubscribe();
          },
        });

      this.subSink.sink = sub;
    });
  }

  fetchAllFacilitiesCount(tab: 'GraphTab' | 'ProfileTab'): Promise<number> {
    return this.fetchItemCount(tab, 'facility');
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  mapToDictItem(source: { OID: unknown; Name: unknown; Code: unknown }): DictItem {
    return {
      OID: Number(source.OID),
      Name: String(source.Name),
      Code: String(source.Code),
    };
  }

  onViewGraph(): void {
    const graphTab = this.theForm.get('GraphTab');
    this.submittedIGForm = true;
    graphTab?.markAllAsTouched();
    graphTab?.markAsDirty();
    graphTab?.updateValueAndValidity({ emitEvent: false });

    if (graphTab?.invalid) {
      return;
    }

    const graph = this.theForm.get('GraphTab')?.getRawValue();

    const indicators: DictItem[] = (graph.indicators ?? [])
      .filter((r): r is { SmarTrackRules: DictItem } => !!r?.SmarTrackRules?.OID)
      .map((r) => this.mapToDictItem(r.SmarTrackRules));

    const facilitiesSelected: DictItem[] = (graph.facilities ?? [])
      .filter((r): r is { facility: DictItem } => !!r?.facility?.OID)
      .map((r) => this.mapToDictItem(r.facility));

    const buildPayload = {
      Indicators: indicators,

      Facilities: {
        AllFacilities: !!graph.selectAllFacilitiesCheckBox,
        ...(graph.selectAllFacilitiesCheckBox ? { Facilities: this.facilityList } : { Facilities: facilitiesSelected }),
      },

      Trend: graph.trend,
      ByFiscalYear: graph.referenceByFiscalYear,
      CurrentTypeOID: 0,
      StartDate: graph.startMonth,
      EndDate: graph.endMonth,
      NoofComparisonPeriods: graph.numberOfComparisonYears,
      ProfileType: 'Provider',
    } as SmarTrackCompile;

    //keeping the console for validation when next page integration done will remove it
    console.log(buildPayload);
    const pillParams: PillParameter = {
      Name: 'Graph',
      Description: 'Indicator Graph',
      Route: `/reporting/display-graph/${this.functionCode}`,
      componentKey: 'INDICATOR_GRAPH',
    };
    this.getOrInitializePill(pillParams);
    this.router.navigate([pillParams.Route]);
  }

  cleanUpForm(): void {
    this.onReset();
  }

  onReset(): void {
    this.theForm.reset(
      {
        GraphTab: {
          startMonth: '',
          endMonth: '',
          trend: 'Monthly',
          numberOfComparisonYears: 0,
          referenceByFiscalYear: false,
          selectAllFacilitiesCheckBox: false,
          indicators: [this.emptyDictEntry],
          facilities: [this.emptyDictEntry],
        },
        ProfileTab: {
          startMonth: '',
          endMonth: '',
          trend: 'Monthly',
          numberOfComparisonYears: 0,
          referenceByFiscalYear: false,
          selectAllProvidersCheckBox: false,
          selectAllSpecialitiesCheckBox: false,
          selectAllServicesCheckBox: false,
          selectAllProviderGroupsCheckBox: false,
          selectAllFacilitiesCheckBox: false,
          profileType: '',
          profile: '',
          facilities: [this.emptyDictEntry],
          provider: [this.emptyDictEntry],
          speciality: [this.emptyDictEntry],
          services: [this.emptyDictEntry],
          providerGroups: [this.emptyDictEntry],
        },
      },
      { emitEvent: false }
    );

    // Reset all form arrays
    this.resetFormArray(this.theForm.get('GraphTab.indicators') as FormArray, 'indicator');
    this.resetFormArray(this.theForm.get('GraphTab.facilities') as FormArray, 'facility');
    this.resetFormArray(this.theForm.get('ProfileTab.facilities') as FormArray, 'facility');
    this.resetFormArray(this.theForm.get('ProfileTab.provider') as FormArray, 'provider');
    this.resetFormArray(this.theForm.get('ProfileTab.speciality') as FormArray, 'speciality');
    this.resetFormArray(this.theForm.get('ProfileTab.services') as FormArray, 'service');
    this.resetFormArray(this.theForm.get('ProfileTab.providerGroups') as FormArray, 'providerGroup');

    // Reset all disable flags
    this.disableFacilityLookup = {
      GraphTab: false,
      ProfileTab: false,
    };
    this.disableProviderLookup = {
      GraphTab: false,
      ProfileTab: false,
    };
    this.disableSpecialityLookup = {
      GraphTab: false,
      ProfileTab: false,
    };
    this.disableServiceLookup = {
      GraphTab: false,
      ProfileTab: false,
    };
    this.disableProviderGroupLookup = {
      GraphTab: false,
      ProfileTab: false,
    };

    this.facilityList = [];
    this.providerList = [];
    this.specialityList = [];
    this.serviceList = [];
    this.providerGroupList = [];

    this.placeholderSubjectMap.GraphTab.facility.next('');
    this.placeholderSubjectMap.ProfileTab.facility.next('');
    this.placeholderSubjectMap.ProfileTab.provider?.next('');
    this.placeholderSubjectMap.ProfileTab.speciality?.next('');
    this.placeholderSubjectMap.ProfileTab.service?.next('');
    this.placeholderSubjectMap.ProfileTab.providerGroup?.next('');

    this.theForm.markAsPristine();
    this.theForm.markAsUntouched();
    this.theForm.updateValueAndValidity({ emitEvent: true });
    this.cd.markForCheck();
  }

  resetIndicatorsAndFacilities(): void {
    this.resetFormArray(this.theForm.get('GraphTab.indicators') as FormArray, 'indicator');
    this.resetFormArray(this.theForm.get('GraphTab.facilities') as FormArray, 'facility');
  }

  resetFormArray(
    fa: FormArray,
    type: 'indicator' | 'facility' | 'provider' | 'speciality' | 'service' | 'providerGroup'
  ): void {
    if (!fa) {
      return;
    }

    while (fa.length) {
      fa.removeAt(0);
    }

    switch (type) {
      case 'indicator':
        fa.push(
          new UntypedFormGroup({
            SmarTrackRules: new FormControl(null),
            SmarTrackRulesName: new FormControl(''),
          })
        );
        break;
      case 'facility':
        fa.push(
          new UntypedFormGroup({
            facility: new FormControl(null),
            facilityName: new FormControl(''),
          })
        );
        break;
      case 'provider':
        fa.push(
          new UntypedFormGroup({
            provider: new FormControl(null),
            providerName: new FormControl(''),
          })
        );
        break;
      case 'speciality':
        fa.push(
          new UntypedFormGroup({
            speciality: new FormControl(null),
            specialityName: new FormControl(''),
          })
        );
        break;
      case 'service':
        fa.push(
          new UntypedFormGroup({
            service: new FormControl(null),
            serviceName: new FormControl(''),
          })
        );
        break;
      case 'providerGroup':
        fa.push(
          new UntypedFormGroup({
            providerGroup: new FormControl(null),
            providerGroupName: new FormControl(''),
          })
        );
        break;
    }

    fa.markAsPristine();
    fa.markAsUntouched();
    fa.updateValueAndValidity({ emitEvent: false });
  }

  public saveForm(): void {
    //will implement later
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Indicators');
  }
}
