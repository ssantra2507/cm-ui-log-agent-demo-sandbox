import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  DoCheck,
  AfterViewInit,
} from '@angular/core';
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
  IndicatorProfileService,
  MidasFunctions,
} from 'projects/cm-midas-api/';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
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
import { BehaviorSubject, catchError, map, of, switchMap } from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { IndicatorStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import { IndicatorEntity, PlaceholderSubjectMap, TabBooleanMap } from 'src/cm-model/indicator';
import { IndicatorGraphComponent } from './indicator-graph/indicator-graph.component';
import { ProfileTabComponent } from './profile-tab/profile-tab.component';
import { CrosstabSidebarComponent } from './crosstab-sidebar/crosstab-sidebar.component';

type TabKey = 'GraphTab' | 'ProfileTab';
type DictItemType = 'facility' | 'provider' | 'specialty' | 'service' | 'providerGroup';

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
    CrosstabSidebarComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss',
})
export class IndicatorLandingComponent
  extends ModuleComponent<IndicatorEntity, IndicatorStorageEntity>
  implements OnInit, OnDestroy, DoCheck, AfterViewInit
{
  private indicatorService = inject(IndicatorProfileService);
  public isSmartMenuCountUpdated = false;
  public iSmartBtnCount = 0;
  public disableAllFacilityCheck: boolean = false;
  public restrictionData = {
    mbSingleFacility: false,
    mbHasSecurityForAllFacilities: false,
  };

  submittedIGForm = false;
  submittedIPForm = false;
  facilityList = [];
  public multiSelectData = {
    indicators: [],
    facilities: [],
    provider: [],
    specialties: [],
    Services: [],
    providerGroups: [],
  };
  facilityListLength: number = 0;
  public addlParams: DictLookupParameters = {};

  // Unified lookup disable state
  disableLookupMap: TabBooleanMap = {
    GraphTab: {
      facility: false,
    },
    ProfileTab: {
      facility: false,
      provider: false,
      specialty: false,
      service: false,
      providerGroup: false,
    },
  };

  // Separate placeholders for each type
  placeholderSubjectMap: PlaceholderSubjectMap = {
    GraphTab: {
      facility: new BehaviorSubject<string>(''),
    },
    ProfileTab: {
      facility: new BehaviorSubject<string>(''),
      provider: new BehaviorSubject<string>(''),
      specialty: new BehaviorSubject<string>(''),
      service: new BehaviorSubject<string>(''),
      providerGroup: new BehaviorSubject<string>(''),
    },
  };

  // Count cache for all types
  allCountCacheMap: Record<TabKey, Partial<Record<DictItemType, number>>> = {
    GraphTab: {},
    ProfileTab: {},
  };

  // Counting flags for all types
  private isCountingMap: TabBooleanMap = {
    GraphTab: {
      facility: false,
    },
    ProfileTab: {
      facility: false,
      provider: false,
      specialty: false,
      service: false,
      providerGroup: false,
    },
  };

  private readonly dictionaryKeyMap: Record<DictItemType, keyof typeof DictionaryEnum> = {
    facility: 'Facilities',
    provider: 'Providers',
    specialty: 'Specialties',
    service: 'Services',
    providerGroup: 'ProviderGroups',
  };
  private facilities;
  buildPayload: SmarTrackCompile;

  /**
   * Creates an empty form group for the specified type
   */

  private createEmptyFormGroup(type: 'indicator' | DictItemType): UntypedFormGroup {
    const controlName = type === 'indicator' ? 'SmarTrackRules' : type;
    const nameControl = type === 'indicator' ? 'SmarTrackRulesName' : `${type}Name`;

    const emptyDictItem: DictItem = {
      OID: undefined,
      Name: '',
      Code: '',
      DictNum: undefined,
    };

    return new UntypedFormGroup({
      [controlName]: new FormControl(emptyDictItem),
      [nameControl]: new FormControl(''),
    });
  }

  activeTab: TabKey | 'ManualEntryTab' = 'GraphTab';

  title: string = 'Indicator';

  public trendOptions: ISymplDropdownOption[] = [
    { key: 'Monthly', text: 'Monthly' },
    { key: 'Quarterly', text: 'Quarterly' },
    { key: 'Semiannually', text: 'Semiannually' },
    { key: 'Annually', text: 'Annually' },
    { key: 'Period', text: 'Period' },
  ];

  disableFiscalYearOptions: boolean = true;
  spHasValue: boolean = false;
  public cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  protected tabAccess = {
    graphs: false,
    profiles: false,
    manualEntry: false,
  };

  public showCrossTabSidebar: boolean = false;

  // Backward compatibility getters for template access
  get disableFacilityLookup() {
    return {
      GraphTab: this.disableLookupMap.GraphTab?.facility ?? false,
      ProfileTab: this.disableLookupMap.ProfileTab?.facility ?? false,
    };
  }

  get disableProfileLookup() {
    return {
      ProfileFacility: this.disableLookupMap.ProfileTab?.facility ?? false,
      ProfileProvider: this.disableLookupMap.ProfileTab?.provider ?? false,
      ProfileSpecialty: this.disableLookupMap.ProfileTab?.specialty ?? false,
      ProfileService: this.disableLookupMap.ProfileTab?.service ?? false,
      ProfileProviderGroup: this.disableLookupMap.ProfileTab?.providerGroup ?? false,
    };
  }

  constructor(
    authenticationService: AuthenticationService,
    private dashboardService: DashboardService,
    private apiCoreService: ApiCoreService,
    patientService: PatientService,
    protected fb: FormBuilder,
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
    protected commonPropertiesService: CommonPropertiesService,
    private sidebarService: SidebarCommentsService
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
    this.patientService.clearPatient();

    // Initialize form first before other operations
    this.theForm = this.getDefaultForm();
    this.indicatorsMaintSingleFac();
    this.initializePageTracking({ FunctionCode: functionCode });

    this.tabAccess.graphs = this.getIndicatorTabAccess('GIND');
    this.tabAccess.profiles = this.getIndicatorTabAccess('RIND');
    this.tabAccess.manualEntry = this.getIndicatorTabAccess('MIND');
    this.setActiveTab();

    // Subscribe to crosstab sidebar visibility
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showCrossTabSidebar = status;
      this.cd.markForCheck();
    });
    this.restoreFromStorageIfExists();
    this.getSiteParameters();
  }

  protected getIndicatorTabAccess(funCode: string): boolean {
    return this.commonPropertiesService.getMidasUser().AuthFunctionsObj[funCode] >= 0;
  }

  setActiveTab() {
    if (this.tabAccess.graphs) {
      this.activeTab = 'GraphTab';
      this.updateMyFooter({ description: 'Graph' });
    } else if (this.tabAccess.manualEntry) {
      this.activeTab = 'ManualEntryTab';
    } else if (this.tabAccess.profiles) {
      this.activeTab = 'ProfileTab';
      this.updateMyFooter({ description: 'Profile' });
    } else {
      this.activeTab = null;
    }
  }

  selectedTabWithInfo(selected) {
    const name = selected?.detail?.name?.toLowerCase();
    switch (name) {
      case 'graph':
        this.activeTab = 'GraphTab';
        this.updateMyFooter({ description: 'Graph' });
        break;
      case 'profile':
        this.activeTab = 'ProfileTab';
        this.updateMyFooter({ description: 'Profile' });
        if (!this.isSmartMenuCountUpdated) {
          this.SmartMenuUpdateCount('RIND');
        }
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
    if (!this.activeTab || this.activeTab === 'ManualEntryTab') return;

    const ctrl = this.theForm.get(`${this.activeTab}.trend`);
    ctrl?.setValue(trendValue);
    this.applyFiscalYearRule(trendValue, this.activeTab);
  }

  private applyFiscalYearRule(trendValue: string, tab: TabKey, emitEvent = true) {
    const ctrl = this.theForm.get(`${tab}.referenceByFiscalYear`);
    if (!ctrl) return;

    const shouldDisable = !this.spHasValue || trendValue === 'Monthly' || trendValue === 'Period';

    if (shouldDisable) {
      ctrl.disable({ emitEvent });
      ctrl.setValue(false, { emitEvent });
    } else {
      ctrl.enable({ emitEvent });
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
  }
  ngAfterViewInit(): void {
    setTimeout(() => {
      const stored = this.getStoredData?.();
      const graphData = stored?.theData?.graphData;

      if (!graphData) {
        return;
      }

      // Validate  option keys
      const validKeys = new Set(this.trendOptions.map((o) => o.key));
      const restoredTrend = validKeys.has(graphData.trend) ? graphData.trend : 'Monthly';

      const trendCtrl = this.theForm.get('GraphTab.trend');
      if (trendCtrl && trendCtrl.value !== restoredTrend) {
        trendCtrl.setValue(restoredTrend, { emitEvent: true });
        // Keep FY toggle consistent with the restored trend
        this.applyFiscalYearRule(restoredTrend, 'GraphTab', false);
      }

      // Ensure the UI paints the updated value
      this.cd.detectChanges();
    }, 0);
  }
  getDefaultForm(): UntypedFormGroup {
    const graphTab = this.fb.group(
      {
        startMonth: ['', [Validators.required, this.customValidators.monthYearSyntaxValidator('startMonth')]],
        endMonth: ['', [Validators.required, this.customValidators.monthYearSyntaxValidator('startMonth')]],
        trend: ['Monthly'],
        numberOfComparisonYears: ['', [Validators.min(1), Validators.max(9), Validators.pattern(/^[1-9]$/)]],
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

    const profileTab = this.fb.group(
      {
        startMonth: ['', [Validators.required, this.customValidators.monthYearSyntaxValidator('startMonth')]],
        endMonth: ['', [Validators.required, this.customValidators.monthYearSyntaxValidator('endMonth')]],
        trend: ['Monthly', [Validators.required]],
        numberOfComparisonYears: ['', [Validators.min(1), Validators.max(9), Validators.pattern(/^[1-9]$/)]],
        referenceByFiscalYear: [{ value: false, disabled: false }],

        includeAllProvidersCheckBox: [false],
        selectAllSpecialitiesCheckBox: [false],
        selectAllServicesCheckBox: [false],
        selectAllProviderGroupsCheckBox: [false],
        selectAllFacilitiesCheckBox: [false],

        profileType: ['Total', [Validators.required]],
        profile: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],

        facilities: this.fb.array(
          [this.emptyDictEntry],
          [this.dictionaryRequiredValidator('facility'), this.customValidators?.noDuplicateValidator('facility')]
        ),
        provider: this.fb.array(
          [this.emptyDictEntry],
          [this.dictionaryRequiredValidator('provider'), this.customValidators?.noDuplicateValidator('provider')]
        ),
        specialty: this.fb.array(
          [this.emptyDictEntry],
          [this.dictionaryRequiredValidator('specialty'), this.customValidators?.noDuplicateValidator('specialty')]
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
      },
      {
        validators: [
          this.customValidators?.monthRangeValidator,
          this.customValidators?.maxTwelveMonthRangeWhenComparisonValidator,
        ],
      }
    );

    return this.fb.group({
      GraphTab: graphTab,
      ProfileTab: profileTab,
    });
  }

  viewProfile() {
    this.submittedIPForm = true;
    const profileTab = this.theForm.get('ProfileTab');
    profileTab?.markAllAsTouched();
    profileTab?.markAsDirty();
    profileTab?.updateValueAndValidity({ emitEvent: false });

    if (profileTab?.invalid) {
      return;
    }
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
   */
  onSelectAllToggle = (event: { checked: boolean; tab: TabKey; type?: DictItemType }) => {
    const { tab, checked, type = 'facility' } = event;

    const config: Record<DictItemType, { formArray: string; label: string }> = {
      facility: { formArray: 'facilities', label: 'facilities' },
      provider: { formArray: 'provider', label: 'providers' },
      specialty: { formArray: 'specialty', label: 'specialties' },
      service: { formArray: 'services', label: 'services' },
      providerGroup: { formArray: 'providerGroups', label: 'provider groups' },
    };

    const { formArray, label } = config[type];

    const fa = this.theForm.get(`${tab}.${formArray}`) as FormArray;
    const placeholder$ = this.placeholderSubjectMap[tab]?.[type];

    this.disableLookupMap[tab][type] = checked;

    if (!placeholder$) return;

    if (!checked) {
      placeholder$.next('');
      return;
    }

    this.resetFormArray(fa, type);
    placeholder$.next(`Selecting all ${label}...`);

    const cached = this.allCountCacheMap[tab][type];
    if (cached !== undefined) {
      placeholder$.next(`All ${label} selected (${cached})`);
      return;
    }

    this.fetchItemCount(tab, type)
      .then((count) => {
        this.allCountCacheMap[tab][type] = count;
        placeholder$.next(`All ${label} selected (${count})`);
        this.saveDataToSessionStorage();
      })
      .catch(() => {
        placeholder$.next(`All ${label} selected`);
      });
  };

  /**
   * Generic fetch count method for all types
   * Fetches the count of items from the dictionary service and caches it
   */
  fetchItemCount(tab: TabKey, dictKey: DictItemType): Promise<number> {
    if (this.isCountingMap[tab][dictKey]) {
      return Promise.resolve(this.allCountCacheMap[tab][dictKey] ?? 0);
    }

    this.isCountingMap[tab][dictKey] = true;

    const enumKey = this.dictionaryKeyMap[dictKey];

    return new Promise<number>((resolve, reject) => {
      const sub = this.dictionaryService
        .getDictionary(DictionaryEnum[enumKey] as Dictionary, { ...this.addlParams }, false)
        .subscribe({
          next: (response) => {
            const total = Number(response?.Results?.Dict?.length) || 0;
            this.allCountCacheMap[tab][dictKey] = total;
            resolve(total);
          },
          error: (err) => {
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

  // No-op: this form is not saved, so skip dirty state tracking from ModuleComponent
  ngDoCheck(): void {}

  closeForm(): void {
    this.pageCleanup = true;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  ngOnDestroy(): void {
    // Complete all BehaviorSubjects to prevent memory leaks
    this.placeholderSubjectMap.GraphTab?.facility?.complete();
    this.placeholderSubjectMap.ProfileTab?.facility?.complete();
    this.placeholderSubjectMap.ProfileTab?.provider?.complete();
    this.placeholderSubjectMap.ProfileTab?.specialty?.complete();
    this.placeholderSubjectMap.ProfileTab?.service?.complete();
    this.placeholderSubjectMap.ProfileTab?.providerGroup?.complete();

    // Unsubscribe from all subscriptions
    this.subSink.unsubscribe();
    super.ngOnDestroy();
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
    /* eslint-disable @typescript-eslint/no-unsafe-return */
    const facilities$ = graph.selectAllFacilitiesCheckBox
      ? this.dictionaryService.getDictionary(DictionaryEnum.Facilities, {}, false).pipe(
          map((response) =>
            response.Results.Dict.map((item) => ({
              OID: item.OID,
              Code: item.Code,
              Name: item.Description,
            }))
          )
        )
      : of(facilitiesSelected);

    facilities$.subscribe((facilities) => {
      const buildPayload = {
        Indicators: indicators,
        Facilities: {
          AllFacilities: false,
          Facilities: facilities,
        },
        Trend: graph.trend,
        ByFiscalYear: graph.referenceByFiscalYear,
        CurrentTypeOID: 0,
        StartDate: graph.startMonth,
        EndDate: graph.endMonth,
        NoofComparisonPeriods: graph.numberOfComparisonYears,
        ProfileType: 'Provider',
      } as SmarTrackCompile;
      const pillParams: PillParameter = {
        Name: 'Graph',
        Description: indicators.length === 1 ? indicators[0].Name : '',
        Route: `/reporting/display-graph/${this.functionCode}`,
        componentKey: 'INDICATOR_GRAPH',
      };
      this.getOrInitializePill(pillParams);
      this.dashboardService.graphPayload$.next(buildPayload);

      this.router.navigate([pillParams.Route]);
    });
  }

  cleanUpForm(): void {
    this.onReset();
  }

  /**
   * Resets only the currently active tab (GraphTab or ProfileTab) to default values.
   * ProfileTab resets profileType to 'Total'.
   */
  onReset(): void {
    if (!this.activeTab || this.activeTab === 'ManualEntryTab') return;

    const tabConfig = {
      GraphTab: {
        resetValues: {
          startMonth: '',
          endMonth: '',
          trend: 'Monthly',
          numberOfComparisonYears: '',
          referenceByFiscalYear: false,
          selectAllFacilitiesCheckBox: false,
          indicators: [this.emptyDictEntry],
          facilities: [this.emptyDictEntry],
        },
        formArrays: [
          { path: 'indicators', type: 'indicator' as const },
          { path: 'facilities', type: 'facility' as const },
        ],
        resetFlags: () => {
          this.disableLookupMap.GraphTab = { facility: false };
          this.submittedIGForm = false;
        },
      },
      ProfileTab: {
        resetValues: {
          startMonth: '',
          endMonth: '',
          trend: 'Monthly',
          numberOfComparisonYears: '',
          referenceByFiscalYear: false,
          includeAllProvidersCheckBox: false,
          selectAllSpecialitiesCheckBox: false,
          selectAllServicesCheckBox: false,
          selectAllProviderGroupsCheckBox: false,
          selectAllFacilitiesCheckBox: false,
          profileType: 'Total',
          profile: '',
          facilities: [this.emptyDictEntry],
          provider: [this.emptyDictEntry],
          specialty: [this.emptyDictEntry],
          services: [this.emptyDictEntry],
          providerGroups: [this.emptyDictEntry],
        },
        formArrays: [
          { path: 'facilities', type: 'facility' as const },
          { path: 'provider', type: 'provider' as const },
          { path: 'specialty', type: 'specialty' as const },
          { path: 'services', type: 'service' as const },
          { path: 'providerGroups', type: 'providerGroup' as const },
        ],
        resetFlags: () => {
          this.disableLookupMap.ProfileTab = {
            facility: false,
            provider: false,
            specialty: false,
            service: false,
            providerGroup: false,
          };
          this.submittedIPForm = false;
        },
      },
    };

    const config = tabConfig[this.activeTab];
    if (!config) return;

    this.theForm.get(this.activeTab)?.reset(config.resetValues, { emitEvent: false });

    config.formArrays.forEach(({ path, type }) => {
      this.resetFormArray(this.theForm.get(`${this.activeTab}.${path}`) as FormArray, type);
    });

    config.resetFlags();

    const subjects = Object.values(this.placeholderSubjectMap[this.activeTab]);
    subjects.forEach((subj) => subj?.next(''));

    const tab = this.theForm.get(this.activeTab);
    tab?.markAsPristine();
    tab?.markAsUntouched();

    this.theForm.updateValueAndValidity({ emitEvent: true });
    this.cd.markForCheck();
  }

  /**
   * Resets a FormArray to contain a single empty entry
   */
  resetFormArray(fa: FormArray, type: 'indicator' | DictItemType): void {
    if (!fa) return;

    fa.clear();
    fa.push(this.createEmptyFormGroup(type));

    fa.markAsPristine();
    fa.markAsUntouched();
    fa.updateValueAndValidity({ emitEvent: false });
  }

  //changes for state management
  private buildDataForStore(): void {
    const graph = this.theForm.get('GraphTab')?.getRawValue();
    const profile = this.theForm.get('ProfileTab')?.getRawValue();

    // Get current crosstab data from the service
    const crossTabDetails = this.sidebarService.crossTabDetails.getValue();

    this.theData = {
      graphData: {
        startMonth: graph?.startMonth,
        endMonth: graph?.endMonth,
        trend: graph?.trend,
        numberOfComparisonYears: graph?.numberOfComparisonYears,
        referenceByFiscalYear: graph?.referenceByFiscalYear,
        indicators: graph?.indicators ?? [],
        facilities: graph?.facilities ?? [],
        selectAllFacilitiesCheckBox: graph?.selectAllFacilitiesCheckBox,
        facilitiesPlaceholder: this.placeholderSubjectMap.GraphTab?.facility?.getValue(),
        facilitiesCountCache: this.allCountCacheMap.GraphTab?.facility,
        submittedIGForm: this.submittedIGForm,
      },
      profileData: {
        // Date and trend fields
        startMonth: profile?.startMonth,
        endMonth: profile?.endMonth,
        trend: profile?.trend,
        numberOfComparisonYears: profile?.numberOfComparisonYears,
        referenceByFiscalYear: profile?.referenceByFiscalYear,

        // Profile configuration
        profileType: profile?.profileType,
        profile: profile?.profile,

        // Select all checkboxes
        includeAllProvidersCheckBox: profile?.includeAllProvidersCheckBox,
        selectAllSpecialitiesCheckBox: profile?.selectAllSpecialitiesCheckBox,
        selectAllServicesCheckBox: profile?.selectAllServicesCheckBox,
        selectAllProviderGroupsCheckBox: profile?.selectAllProviderGroupsCheckBox,
        selectAllFacilitiesCheckBox: profile?.selectAllFacilitiesCheckBox,

        // Dictionary arrays
        facilities: profile?.facilities ?? [],
        provider: profile?.provider ?? [],
        specialty: profile?.specialty ?? [],
        services: profile?.services ?? [],
        providerGroups: profile?.providerGroups ?? [],

        // Placeholder cache
        facilitiesPlaceholder: this.placeholderSubjectMap.ProfileTab?.facility?.getValue(),
        providersPlaceholder: this.placeholderSubjectMap.ProfileTab?.provider?.getValue(),
        specialtiesPlaceholder: this.placeholderSubjectMap.ProfileTab?.specialty?.getValue(),
        servicesPlaceholder: this.placeholderSubjectMap.ProfileTab?.service?.getValue(),
        providerGroupsPlaceholder: this.placeholderSubjectMap.ProfileTab?.providerGroup?.getValue(),

        // Count cache
        facilitiesCountCache: this.allCountCacheMap.ProfileTab?.facility,
        providersCountCache: this.allCountCacheMap.ProfileTab?.provider,
        specialtiesCountCache: this.allCountCacheMap.ProfileTab?.specialty,
        servicesCountCache: this.allCountCacheMap.ProfileTab?.service,
        providerGroupsCountCache: this.allCountCacheMap.ProfileTab?.providerGroup,

        submittedIPForm: this.submittedIPForm,
      },
      profileData: {},
      crossTabData: crossTabDetails
        ? {
            crossTabs: crossTabDetails.crossTabs,
            profileOID: crossTabDetails.profileOID,
            profileName: crossTabDetails.profileName,
            formValues: crossTabDetails.formValues,
            checkedCount: crossTabDetails.checkedCount,
          }
        : undefined,
    };
  }

  protected getDataToStore(): IndicatorStorageEntity {
    this.buildDataForStore();
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      activeTab: this.activeTab,
      isSmartMenuCountUpdated: this.isSmartMenuCountUpdated,
    };
  }

  // Bypass ModuleComponent.getTheDataToStore() which appends fields irrelevant to this search form
  protected getTheDataToStore(): IndicatorStorageEntity {
    return this.getDataToStore();
  }

  private restoreFromStorageIfExists(): void {
    const stored = this.getStoredData();
    if (stored) {
      this.assignDataFromStorage(stored);
    }
  }

  protected assignDataFromStorage(storedData: IndicatorStorageEntity): void {
    if (!storedData?.theData) return;

    this.theData = storedData.theData;
    this.activeTab = storedData.activeTab;
    this.functionCode = storedData.functionCode;
    this.isSmartMenuCountUpdated = storedData.isSmartMenuCountUpdated ?? false;

    // Update footer based on restored active tab
    if (this.activeTab === 'GraphTab') {
      this.updateMyFooter({ description: 'Graph' });
    } else if (this.activeTab === 'ProfileTab') {
      this.updateMyFooter({ description: 'Profile' });
    }

    // Restore Graph Tab state
    const graphData = this.theData.graphData;
    if (graphData) {
      this.theForm.get('GraphTab')?.patchValue(
        {
          startMonth: graphData.startMonth,
          endMonth: graphData.endMonth,
          trend: graphData.trend,
          numberOfComparisonYears: graphData.numberOfComparisonYears,
          referenceByFiscalYear: graphData.referenceByFiscalYear,
          selectAllFacilitiesCheckBox: graphData.selectAllFacilitiesCheckBox,
        },
        { emitEvent: false }
      );

      this.multiSelectData.indicators = graphData.indicators;
      this.multiSelectData.facilities = graphData.facilities;

      if (graphData.facilitiesPlaceholder) {
        this.placeholderSubjectMap.GraphTab?.facility?.next(graphData.facilitiesPlaceholder);
      }

      if (graphData.selectAllFacilitiesCheckBox) {
        this.allCountCacheMap.GraphTab.facility = graphData.facilitiesCountCache ?? 0;

        this.onSelectAllToggle({
          checked: true,
          tab: 'GraphTab',
          type: 'facility',
        });
      }

      if (graphData.selectAllFacilitiesCheckBox) {
        this.disableLookupMap.GraphTab.facility = true;
      }

      // Restore validation state
      this.submittedIGForm = graphData.submittedIGForm ?? false;
    }

    // Restore Profile Tab state
    const profileData = this.theData.profileData;
    if (profileData) {
      this.theForm.get('ProfileTab')?.patchValue(
        {
          startMonth: profileData.startMonth,
          endMonth: profileData.endMonth,
          trend: profileData.trend,
          numberOfComparisonYears: profileData.numberOfComparisonYears,
          referenceByFiscalYear: profileData.referenceByFiscalYear,
          profileType: profileData.profileType,
          profile: profileData.profile,
          includeAllProvidersCheckBox: profileData.includeAllProvidersCheckBox,
          selectAllSpecialitiesCheckBox: profileData.selectAllSpecialitiesCheckBox,
          selectAllServicesCheckBox: profileData.selectAllServicesCheckBox,
          selectAllProviderGroupsCheckBox: profileData.selectAllProviderGroupsCheckBox,
          selectAllFacilitiesCheckBox: profileData.selectAllFacilitiesCheckBox,
        },
        { emitEvent: false }
      );

      // Restore dictionary arrays
      this.multiSelectData.facilities = profileData.facilities;
      this.multiSelectData.provider = profileData.provider;
      this.multiSelectData.specialties = profileData.specialty;
      this.multiSelectData.Services = profileData.services;
      this.multiSelectData.providerGroups = profileData.providerGroups;

      // Restore placeholders
      if (profileData.facilitiesPlaceholder) {
        this.placeholderSubjectMap.ProfileTab?.facility?.next(profileData.facilitiesPlaceholder);
      }
      if (profileData.providersPlaceholder) {
        this.placeholderSubjectMap.ProfileTab?.provider?.next(profileData.providersPlaceholder);
      }
      if (profileData.specialtiesPlaceholder) {
        this.placeholderSubjectMap.ProfileTab?.specialty?.next(profileData.specialtiesPlaceholder);
      }
      if (profileData.servicesPlaceholder) {
        this.placeholderSubjectMap.ProfileTab?.service?.next(profileData.servicesPlaceholder);
      }
      if (profileData.providerGroupsPlaceholder) {
        this.placeholderSubjectMap.ProfileTab?.providerGroup?.next(profileData.providerGroupsPlaceholder);
      }

      // Restore count caches and handle select all state
      const selectAllConfigs: Array<{
        checkbox: boolean | undefined;
        countCache: number | undefined;
        type: 'facility' | 'provider' | 'specialty' | 'service' | 'providerGroup';
      }> = [
        {
          checkbox: profileData.selectAllFacilitiesCheckBox,
          countCache: profileData.facilitiesCountCache,
          type: 'facility',
        },
        {
          checkbox: profileData.includeAllProvidersCheckBox,
          countCache: profileData.providersCountCache,
          type: 'provider',
        },
        {
          checkbox: profileData.selectAllSpecialitiesCheckBox || profileData.includeAllProvidersCheckBox,
          countCache: profileData.specialtiesCountCache,
          type: 'specialty',
        },
        {
          checkbox: profileData.selectAllServicesCheckBox || profileData.includeAllProvidersCheckBox,
          countCache: profileData.servicesCountCache,
          type: 'service',
        },
        {
          checkbox: profileData.selectAllProviderGroupsCheckBox,
          countCache: profileData.providerGroupsCountCache,
          type: 'providerGroup',
        },
      ];

      selectAllConfigs.forEach((config) => {
        if (config.checkbox) {
          this.allCountCacheMap.ProfileTab[config.type] = config.countCache ?? 0;

          this.onSelectAllToggle({
            checked: true,
            tab: 'ProfileTab',
            type: config.type,
          });

          this.disableLookupMap.ProfileTab[config.type] = true;
        }
      });

      // Restore validation state
      this.submittedIPForm = profileData.submittedIPForm ?? false;
    }

    // Restore crosstab data if available
    const crossTabData = this.theData.crossTabData;
    if (crossTabData) {
      // Restore the crosstab details to the service
      this.sidebarService.setCrossTabDetails({
        crossTabs: crossTabData.crossTabs || [],
        profileOID: crossTabData.profileOID,
        profileName: crossTabData.profileName,
        checkedCount: crossTabData.checkedCount,
        formValues: crossTabData.formValues,
      });
    }

    this.cd.detectChanges();
  }

  public saveForm(): void {}

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Indicators');
  }

  /**
     Update a user's SmartMenu count for a function.
     <param name="FuncCode">Function code (e.g. "BBE")</param>
     <returns>n/a</returns>
  */

  private SmartMenuUpdateCount(funCode: MidasFunctions): void {
    this.subSink.sink = this.indicatorService.smartMenuUpdateCount(funCode).subscribe({
      next: (res) => {
        this.isSmartMenuCountUpdated = true;
        this.iSmartBtnCount = res;
      },
      error: (err) => {
        console.error('Error updating SmartMenu count:', err);
      },
    });
  }

  /**
    Determine if indicators are maintained for a single facility, or if
    there is only one facility defined. If true, disable the All facility select checkbox.
    <returns>Boolean</returns>
    Check and disable all facilities checkbox - indicatorsMaintainedForSingleFacility - when this return true
    else enable all facilities checkbox if user has inquiry
    security for all facilities
   */

  private indicatorsMaintSingleFac(): void {
    this.subSink.sink = this.indicatorService
      .indicatorsMaintainedForSingleFacility()
      .pipe(
        switchMap((res) => {
          if (res) {
            this.onSelectAllToggle({
              checked: true,
              tab: 'ProfileTab',
              type: 'facility',
            });

            return of({
              value: res,
              fromSecurityCheck: false,
            });
          }

          return this.coreService.userHasSecurityForFacility('Reporting', 0).pipe(
            map((securityResult) => ({
              value: securityResult,
              fromSecurityCheck: true,
            }))
          );
        }),
        catchError((err) => {
          console.error('Error in facility check:', err);
          return of({
            value: false,
            fromSecurityCheck: false,
          });
        })
      )
      .subscribe((result) => {
        if (result.fromSecurityCheck) {
          this.disableAllFacilityCheck = !result.value;
          this.restrictionData.mbHasSecurityForAllFacilities = result.value;
        } else {
          this.restrictionData.mbSingleFacility = result.value;
          this.disableAllFacilityCheck = result.value;
        }
      });
  }
}
