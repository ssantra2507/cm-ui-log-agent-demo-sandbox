import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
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
import { CoreService as ApiCoreService, DictItem, DictLookupParameters, MidasFunctions } from 'projects/cm-midas-api/';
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
import { BehaviorSubject } from 'rxjs';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { TabBooleanMap, TabNumberMap } from 'src/cm-model/indicator';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { IndicatorStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import { IndicatorEntity } from 'src/cm-model/indicator'
import { IndicatorGraphComponent } from './indicator-graph/indicator-graph.component';
import { ProfileTabComponent } from './profile-tab/profile-tab.component';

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
  implements OnInit, OnDestroy, AfterViewInit {
  submittedIGForm = false;
  facilityList = [];
  public multiSelectData = {
    indicators: [],
    facilities: [],
  };
  facilityListLength: number = 0;
  public addlParams: DictLookupParameters = {};

  disableFacilityLookup: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  placeholderSubjectMap = {
    GraphTab: new BehaviorSubject<string>(''),
    ProfileTab: new BehaviorSubject<string>(''),
  };

  allFacilitiesCountCacheMap: TabNumberMap = {};

  private isCountingAllMap: TabBooleanMap = {
    GraphTab: false,
    ProfileTab: false,
  };

  activeTab: 'GraphTab' | 'ProfileTab' | 'ManualEntryTab';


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
    private commonService: CommonPropertiesService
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

    this.tabAccess.graphs = this.getIndicatorTabAccess('GIND');
    this.tabAccess.profiles = this.getIndicatorTabAccess('RIND');
    this.tabAccess.manualEntry = this.getIndicatorTabAccess('MIND');
    this.setActiveTab();
    this.restoreFromStorageIfExists();
    this.getSiteParameters();
  }

  protected getIndicatorTabAccess(funCode: string): boolean {
    return this.commonService.getMidasUser().AuthFunctionsObj[funCode] >= 0;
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

  onSelectAllToggle = (checkedFromTab) => {
    const facilitiesControl = this.theForm.get(`${checkedFromTab.tab}.facilities`) as FormArray;
    const placeholder$ = this.placeholderSubjectMap[checkedFromTab.tab];

    if (checkedFromTab.checked) {
      this.resetFormArray(facilitiesControl, 'facility');

      placeholder$.next('Selecting all facilities...');
      this.disableFacilityLookup[checkedFromTab.tab] = true;

      const cachedCount = this.allFacilitiesCountCacheMap[checkedFromTab.tab];
      if (cachedCount !== undefined) {
        placeholder$.next(`All facilities selected (${cachedCount})`);
        return;
      }

      this.fetchAllFacilitiesCount(checkedFromTab.tab)
        .then((count) => {
          this.allFacilitiesCountCacheMap[checkedFromTab.tab] = count;
          placeholder$.next(`All facilities selected (${count})`);
        })
        .catch((err) => {
          console.error('Failed to get facilities count', err);
          placeholder$.next('All facilities selected');
        });
    } else {
      placeholder$.next('');
      this.disableFacilityLookup[checkedFromTab.tab] = false;
    }
  };

  fetchAllFacilitiesCount(tab: 'GraphTab' | 'ProfileTab'): Promise<number> {
    if (this.isCountingAllMap[tab]) {
      return Promise.resolve(this.allFacilitiesCountCacheMap[tab] ?? 0);
    }

    this.isCountingAllMap[tab] = true;

    const additionalParameters: DictLookupParameters = { ...this.addlParams };

    return new Promise<number>((resolve, reject) => {
      const sub = this.dictionaryService
        .getDictionary(DictionaryEnum.Facilities, additionalParameters, false)
        .subscribe({
          next: (response) => {
            const total = Number(response?.Results?.Dict?.length) || 0;

            this.allFacilitiesCountCacheMap[tab] = total;
            this.facilityList.push(...(response?.Results?.Dict ?? []));
            resolve(Number(total) || 0);
          },
          error: (err) => {
            this.isCountingAllMap[tab] = false;
            reject(err);
          },
          complete: () => {
            this.isCountingAllMap[tab] = false;
            sub.unsubscribe();
          },
        });

      this.subSink.sink = sub;
    });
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
    this.onSelectAllToggle({ checked: false, tab: this.activeTab });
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

    // Update validity & mark pristine
    this.resetIndicatorsAndFacilities();
    this.theForm.markAsPristine();
    this.theForm.markAsUntouched();
    this.theForm.updateValueAndValidity({ emitEvent: true });
    this.cd.markForCheck();
  }
  resetIndicatorsAndFacilities(): void {
    this.resetFormArray(this.theForm.get('GraphTab.indicators') as FormArray, 'indicator');
    this.resetFormArray(this.theForm.get('GraphTab.facilities') as FormArray, 'facility');
  }

  resetFormArray(fa: FormArray, type: 'indicator' | 'facility'): void {
    if (!fa) {
      return;
    }

    while (fa.length) {
      fa.removeAt(0);
    }

    if (type === 'indicator') {
      fa.push(
        new UntypedFormGroup({
          SmarTrackRules: new FormControl(null),
          SmarTrackRulesName: new FormControl(''),
        })
      );
    } else if (type === 'facility') {
      fa.push(
        new UntypedFormGroup({
          facility: new FormControl(null),
          facilityName: new FormControl(''),
        })
      );
    }

    fa.markAsPristine();
    fa.markAsUntouched();
    fa.updateValueAndValidity({ emitEvent: false });
  }

  //changes for state management
  private buildDataForStore(): void {
    const graph = this.theForm.get('GraphTab')?.getRawValue();
    //const formValue = this.theForm.getRawValue() as FormValue;
    this.theData = {
      graphData: {
        startMonth: graph?.startMonth,
        endMonth: graph?.endMonth,
        trend: graph?.trend,
        numberOfComparisonYears: graph?.numberOfComparisonYears,
        referenceByFiscalYear: graph?.referenceByFiscalYear,

        indicators: (graph?.indicators ?? [])
          .filter(
            (i): i is { SmarTrackRules: DictItem } =>
              !!i?.SmarTrackRules?.OID
          )
          .map(i => i.SmarTrackRules),

        facilities: (graph?.facilities ?? [])
          .filter(
            (f): f is { facility: DictItem } =>
              !!f?.facility?.OID
          )
          .map(f => f.facility),

        selectAllFacilitiesCheckBox: graph?.selectAllFacilitiesCheckBox,
        facilitiesPlaceholder: this.placeholderSubjectMap[this.activeTab]?.value,
        facilitiesCountCache: this.allFacilitiesCountCacheMap[this.activeTab]
      },
      profileData: {}
    };
  }


  protected getDataToStore(): IndicatorStorageEntity {
    this.buildDataForStore();
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      activeTab: this.activeTab,
    };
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

    const graphData = this.theData.graphData;

    if (!graphData) return;
    this.theForm.get('GraphTab')?.patchValue({
      startMonth: graphData.startMonth,
      endMonth: graphData.endMonth,
      trend: graphData.trend,
      numberOfComparisonYears: graphData.numberOfComparisonYears,
      referenceByFiscalYear: graphData.referenceByFiscalYear,
      selectAllFacilitiesCheckBox: graphData.selectAllFacilitiesCheckBox
    }, { emitEvent: false });

    this.multiSelectData.indicators = storedData?.theData?.graphData?.indicators;
    this.multiSelectData.facilities = storedData?.theData?.graphData?.facilities;
    if (graphData.facilitiesPlaceholder) {
      this.placeholderSubjectMap[this.activeTab]
        ?.next(graphData.facilitiesPlaceholder);
    }

    if (graphData.facilitiesCountCache !== undefined) {
      this.allFacilitiesCountCacheMap[this.activeTab] =
        graphData.facilitiesCountCache;
    }
    // If Select All was true → disable lookup again
    if (graphData.selectAllFacilitiesCheckBox) {
      this.disableFacilityLookup[this.activeTab] = true;
    }
    this.cd.detectChanges();
  }

  ngAfterViewInit(): void {
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      this.saveDataToSessionStorage();
    });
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
