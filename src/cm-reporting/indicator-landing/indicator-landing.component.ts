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
  signal,
  ViewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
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
  AccessLogAction,
  CoreService as ApiCoreService,
  DictFilter,
  Dictionary,
  DictItem,
  DictLookupParameters,
  IndicatorManual,
  IndicatorProfileService,
  MidasFunctions,
  SmarTrackCompileCrossTabs,
  SmarTrackCompileIndicators,
  SmarTrackCompileInput,
  SmarTrackCompileGINDInput,
  SmarTrackCompileProfileType,
  SmarTrackCompileProviders,
} from 'projects/cm-midas-api/';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ActivatedRoute, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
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
import {
  BehaviorSubject,
  Observable,
  Subscription,
  catchError,
  debounceTime,
  forkJoin,
  map,
  of,
  switchMap,
} from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ProfileViewContext, ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { IndicatorStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import { IndicatorEntity, ManualEntryData, PlaceholderSubjectMap, TabBooleanMap } from 'src/cm-model/indicator';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { ReportDataTransferComponent } from '../report-data-transfer/report-data-transfer.component';
import { ScheduleReportComponent } from './schedule-report/schedule-report.component';
import { IndicatorGraphComponent } from './indicator-graph/indicator-graph.component';
import { ProfileTabComponent } from './profile-tab/profile-tab.component';
import { CrosstabSidebarComponent } from './crosstab-sidebar/crosstab-sidebar.component';
import { ManualEntryTabComponent } from './manual-entry-tab/manual-entry-tab.component';

type TabKey = 'GraphTab' | 'ProfileTab' | 'Report_Data_Transfer';
type DictItemType = 'facility' | 'provider' | 'specialty' | 'service' | 'providerGroup';

@Component({
  selector: 'cm-app-indicator-landing',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    ScheduleReportComponent,
    IndicatorGraphComponent,
    ProfileTabComponent,
    CrosstabSidebarComponent,
    ManualEntryTabComponent,
    ReportDataTransferComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-landing.component.html',
  styleUrl: './indicator-landing.component.scss',
})
export class IndicatorLandingComponent
  extends ModuleComponent<IndicatorEntity, IndicatorStorageEntity>
  implements OnInit, OnDestroy, DoCheck, AfterViewInit
{
  @ViewChild(CrosstabSidebarComponent) crosstabSidebarComponent: CrosstabSidebarComponent;
  @ViewChild(ProfileTabComponent) profileTabComponent: ProfileTabComponent;
  @ViewChild(ManualEntryTabComponent) manualEntryTabComponent: ManualEntryTabComponent;
  @ViewChild(ReportDataTransferComponent) reportDataTransferComponent: ReportDataTransferComponent;
  @ViewChild('graphScheduleReport') graphScheduleReportComponent: ScheduleReportComponent;
  @ViewChild('profileScheduleReport') profileScheduleReportComponent: ScheduleReportComponent;

  private indicatorService = inject(IndicatorProfileService);
  public isSmartMenuCountUpdatedRIND = false;
  public isSmartMenuCountUpdatedMIND = false;
  public iSmartBtnCount = 0;
  // Graph and Profile tabs share the same facility restriction (Reporting security)
  public disableAllFacilityCheck: boolean = false;
  // Manual Entry tab has its own facility restriction (Entry security)
  public disableAllFacilityCheckManualEntry: boolean = false;
  public restrictionData = {
    mbSingleFacility: false,
    mbHasSecurityForAllFacilities: false,
  };
  // Manual Entry specific restriction data
  public restrictionDataManualEntry = {
    mbSingleFacility: false,
    mbHasSecurityForAllFacilities: false,
  };

  submittedIGForm = false;
  submittedIPForm = false;
  submittedMEForm = false;
  /** True once the manual entry has been saved with no changes since — suppresses the discard prompt. */
  private manualEntrySaved = false;
  /** Manual Entry state awaiting restore when the child ViewChild wasn't ready yet. */
  private pendingManualEntryRestore: ManualEntryData | null = null;
  /** Handle for the deferred Manual Entry restore timer, so it can be cancelled on destroy. */
  private pendingManualEntryRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  /** Handle for the ngAfterViewInit deferred restore timer, so it can be cancelled on destroy. */
  private afterViewInitTimer: ReturnType<typeof setTimeout> | null = null;
  facilityList = [];
  public multiSelectData = {
    indicators: [],
    graphFacilities: [],
    facilities: [],
    provider: [],
    specialties: [],
    Services: [],
    providerGroups: [],
  };
  userOID: number;
  /** DataVision node passed to the embedded Report Data Transfer tab; persisted so it survives pill switches. */
  reportDataTransferNode?: DatavisionNode;
  private pendingReportDataTransferReset = false;
  private cachedReportDataTransferState?: import('src/cm-model/indicatorStorageEntity').ReportDataTransferTabState;
  /** Handle for the deferred Report Data Transfer restore timer, so it can be cancelled on destroy. */
  private pendingReportDataTransferRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  /** Display-only Profile field text from a DVN hand-off when no confirmed IndicatorProfiles record was resolved; persisted so it survives pill switches. */
  private profileNameHint?: string;
  /** Indicator(s) from a DVN hand-off (the profile container's Rate children, or a directly-selected indicator node) when no confirmed IndicatorProfiles record was resolved - used to build the Indicators payload directly (skipping SmarTrackCompileIndicatorsGet) so "View profile" lists all the profile's indicators; persisted so it survives pill switches. */
  private dvnFallbackIndicators?: DictItem[];

  /**
   * Maps the active tab to the corresponding help document key.
   */
  private readonly helpDocumentMap: Record<string, string> = {
    GraphTab: 'Indicators',
    ProfileTab: 'Indicators_Profile',
    ManualEntryTab: 'Manual_Entry',
    Report_Data_Transfer: 'Report_Data_Transfer',
  };
  /**
   * Returns initial empty state for profile type storage
   */
  private getInitialProfileTypeStorage() {
    return {
      Service: {
        services: [],
        selectAllServicesCheckBox: false,
        servicePlaceholder: '',
        serviceDisabled: false,
      },
      Specialty: {
        specialty: [],
        selectAllSpecialitiesCheckBox: false,
        specialtyPlaceholder: '',
        specialtyDisabled: false,
      },
      Provider: {
        provider: [],
        services: [],
        specialty: [],
        includeAllProvidersCheckBox: false,
        selectAllServicesCheckBox: false,
        selectAllSpecialitiesCheckBox: false,
        providerPlaceholder: '',
        servicePlaceholder: '',
        specialtyPlaceholder: '',
        providerDisabled: false,
        serviceDisabled: false,
        specialtyDisabled: false,
      },
      'Provider Group': {
        providerGroups: [],
        selectAllProviderGroupsCheckBox: false,
        providerGroupPlaceholder: '',
        providerGroupDisabled: false,
      },
    };
  }

  // Local storage for profile type specific values
  private profileTypeStorage = this.getInitialProfileTypeStorage();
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
  public lookupID: string | number;
  public filterParameter: string = 'R';
  public _functionCode: string = 'RIND';
  public _filter = 'FacilitiesForUser';
  public authservice = inject(AuthenticationService);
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
    Report_Data_Transfer: {},
  };

  // Count cache for all types
  allCountCacheMap: Record<TabKey, Partial<Record<DictItemType, number>>> = {
    GraphTab: {},
    ProfileTab: {},
    Report_Data_Transfer: {},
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
  buildPayload: SmarTrackCompile;
  scheduleGraphPayload: SmarTrackCompileGINDInput | null = null;
  scheduleProfilePayload: SmarTrackCompileInput | null = null;
  private profilePayloadSub?: Subscription;

  private readonly profileTypeMap: Record<string, SmarTrackCompileProfileType> = {
    Total: SmarTrackCompileProfileType.Total,
    Service: SmarTrackCompileProfileType.Service,
    Specialty: SmarTrackCompileProfileType.Specialty,
    Provider: SmarTrackCompileProfileType.Provider,
    'Provider Group': SmarTrackCompileProfileType.ProviderGroup,
  };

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

  activeTab: TabKey | 'ManualEntryTab' | 'Report_Data_Transfer' | null = 'GraphTab';

  title: string = 'Indicator';

  public trendOptions: ISymplDropdownOption[] = [
    { key: 'Monthly', text: 'Monthly' },
    { key: 'Quarterly', text: 'Quarterly' },
    { key: 'Semiannually', text: 'Semiannually' },
    { key: 'Annually', text: 'Annually' },
    { key: 'Period', text: 'Period' },
  ];

  spHasValue: boolean = false;
  private siteParametersLoaded: boolean = false;
  private facilityRestrictionsLoaded: boolean = false; // Graph & Profile tabs
  private facilityRestrictionsLoadedManualEntry: boolean = false; // Manual Entry tab
  public cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  protected tabAccess = {
    graphs: false,
    profiles: false,
    manualEntry: false,
    reportDataTransfer: false,
    isScheduleButtonHidden: false,
  };

  public showCrossTabSidebar = signal(false);
  public showGraphScheduleSidebar = toSignal(this.sidebarService.getGraphScheduleSidebarStatus(), {
    initialValue: false,
  });
  public showProfileScheduleSidebar = toSignal(this.sidebarService.getProfileScheduleSidebarStatus(), {
    initialValue: false,
  });
  // Tracks user intent — set only by explicit open/close, never by external close requests or form events
  private graphScheduleIntendedOpen = signal(false);
  private profileScheduleIntendedOpen = signal(false);

  // Pending sidebar open flags: set during restore, applied in ngAfterViewInit after form settles
  private pendingGraphScheduleOpen = false;
  private pendingProfileScheduleOpen = false;

  // Snapshot of a tab's schedule-relevant values captured when its sidebar opens. The
  // valueChanges auto-close compares against this so opening/closing a multiselect lookup
  // (or focusing a new empty row) without a real selection change does NOT close the sidebar.
  private graphScheduleBaseline = '';
  private profileScheduleBaseline = '';

  // Restored schedule-report state for sidebar child components
  public graphScheduleRestoredState: ScheduleReportState | null = null;
  public profileScheduleRestoredState: ScheduleReportState | null = null;

  // True while buildProfilePayloadForSchedule is waiting on async API response
  public profilePayloadLoading = signal(false);

  public showWithSidebar(): boolean {
    return (
      (this.showCrossTabSidebar() && this.activeTab === 'ProfileTab') ||
      (this.showGraphScheduleSidebar() && this.activeTab === 'GraphTab') ||
      (this.showProfileScheduleSidebar() && this.activeTab === 'ProfileTab')
    );
  }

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

  /** True when the Profile field is showing a display-only DVN hand-off hint (no confirmed IndicatorProfiles OID) - the field is locked read-only since there is nothing for the lookup to resolve against. */
  get isProfileReadOnly(): boolean {
    return !!this.profileNameHint;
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

    this.theForm = this.getDefaultForm();
    this.initializePageTracking({ FunctionCode: functionCode });

    this.tabAccess.graphs = this.getIndicatorTabAccess('GIND');
    this.tabAccess.profiles = this.getIndicatorTabAccess('RIND');
    this.tabAccess.manualEntry = this.getIndicatorTabAccess('MIND');
    this.tabAccess.reportDataTransfer = this.getIndicatorTabAccess('QIND');
    this.tabAccess.isScheduleButtonHidden = this.getIndicatorTabAccess('RSMAI');

    // Check router state for activeTab override (explicit navigation, e.g. from DataVision Navigator)
    const routerState = history.state;
    const hasRouterTabOverride =
      !!routerState?.activeTab &&
      ['GraphTab', 'ProfileTab', 'ManualEntryTab', 'Report_Data_Transfer'].includes(routerState.activeTab);

    if (hasRouterTabOverride) {
      this.activeTab = routerState.activeTab;
      this.updateMyFooter({ description: this.getTabDescription(routerState.activeTab) });
      if (routerState.activeTab === 'Report_Data_Transfer' && routerState.selectedNode) {
        this.reportDataTransferNode = routerState.selectedNode as DatavisionNode;
        this.pendingReportDataTransferReset = true;
      }
      // Pre-fill Indicator (Graph) or Profile + Profile Type (Profile) from the DataVision node
      if (routerState.activeTab === 'GraphTab' && routerState.selectedNode) {
        this.prefillGraphIndicator(routerState.selectedNode as DatavisionNode);
      }
      if (routerState.activeTab === 'ProfileTab' && routerState.selectedNode) {
        // Pass the indicator list from DVN hand-off (all Rate children for Profile containers)
        this.prefillProfile(
          routerState.selectedNode as DatavisionNode,
          routerState.profileName as string,
          this.readHandOffIndicators(routerState)
        );
      }
    } else {
      this.setActiveTab();
    }

    // Subscribe to crosstab sidebar visibility
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showCrossTabSidebar.set(status);
      if (status) {
        this.sidebarService.setProfileScheduleSidebarStatus(false);
        this.sidebarService.setGraphScheduleSidebarStatus(false);
      }
    });

    this.sidebarService.setGraphScheduleSidebarStatus(false);
    this.sidebarService.setProfileScheduleSidebarStatus(false);
    // Don't let stored tab state clobber an explicit router-state tab request
    const skipGraphIndicatorRestore =
      hasRouterTabOverride && routerState.activeTab === 'GraphTab' && !!routerState.selectedNode;
    this.restoreFromStorageIfExists(!hasRouterTabOverride, skipGraphIndicatorRestore);
    this.checkAllFacilityRestrictions(); // Check facility restrictions for all tabs
    this.getSiteParameters();
    this.userOID = this.authservice.getUser().OID;

    // Listen for router navigation to re-capture Report Data Transfer node when returning from DataVision
    this.subSink.sink = this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      const updatedRouterState = history.state;
      if (updatedRouterState?.activeTab === 'Report_Data_Transfer') {
        this.activeTab = 'Report_Data_Transfer';
        this.updateMyFooter({ description: this.getTabDescription('Report_Data_Transfer') });
        if (updatedRouterState?.selectedNode) {
          this.reportDataTransferNode = updatedRouterState.selectedNode as DatavisionNode;
          this.pendingReportDataTransferReset = true;
          this.cachedReportDataTransferState = undefined;
          this.applyReportDataTransferState();
        }
        this.cd.markForCheck();
      }
      if (updatedRouterState?.activeTab === 'GraphTab' && updatedRouterState?.selectedNode) {
        this.activeTab = 'GraphTab';
        this.updateMyFooter({ description: this.getTabDescription('GraphTab') });
        this.prefillGraphIndicator(updatedRouterState.selectedNode as DatavisionNode);
        this.cd.markForCheck();
      }
      if (updatedRouterState?.activeTab === 'ProfileTab' && updatedRouterState?.selectedNode) {
        this.activeTab = 'ProfileTab';
        this.updateMyFooter({ description: this.getTabDescription('ProfileTab') });
        this.prefillProfile(
          updatedRouterState.selectedNode as DatavisionNode,
          updatedRouterState.profileName as string,
          this.readHandOffIndicators(updatedRouterState)
        );
        this.cd.markForCheck();
      }
    });
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = responseType?.SessionID;

    this.addlParams = {
      UserOID: this.userOID,
      LookupID: this.lookupID.toString(),
      Filter: this._filter as DictFilter,
      FunctionCode: this._functionCode as MidasFunctions,
      FilterParameter: this.filterParameter,
    };

  }

  protected getIndicatorTabAccess(funCode: string): boolean {
    return this.commonPropertiesService.getMidasUser().AuthFunctionsObj[funCode] >= 0;
  }

  private getTabDescription(tabKey: string): string {
    switch (tabKey) {
      case 'GraphTab':
        return 'Graph';
      case 'ProfileTab':
        return 'Profile';
      case 'ManualEntryTab':
        return 'Manual Entry';
      case 'Report_Data_Transfer':
        return 'Report Data Transfer';
      default:
        return '';
    }
  }

  setActiveTab() {
    if (this.tabAccess.graphs) {
      this.activeTab = 'GraphTab';
      this.updateMyFooter({ description: 'Graph' });
    } else if (this.tabAccess.manualEntry) {
      this.activeTab = 'ManualEntryTab';
      this.updateMyFooter({ description: 'Manual Entry' });
    } else if (this.tabAccess.profiles) {
      this.activeTab = 'ProfileTab';
      this.updateMyFooter({ description: 'Profile' });
    } else if (this.tabAccess.reportDataTransfer) {
      this.activeTab = 'Report_Data_Transfer';
      this.updateMyFooter({ description: 'Report Data Transfer' });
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
      case 'profile': {
        this.activeTab = 'ProfileTab';
        this.updateMyFooter({ description: 'Profile' });
        if (!this.isSmartMenuCountUpdatedRIND) {
          this.accessLog.Action = AccessLogAction.None;
          this.accessLog.FunctionCode = 'RIND';
          this.accessLogAdd(AccessLogAction.None, this.accessLog, 'RIND', this.theData);
          this.SmartMenuUpdateCount('RIND');
        }
        break;
      }
      case 'manual entry':
        this.activeTab = 'ManualEntryTab';
        this.updateMyFooter({ description: 'Manual Entry' });
        this.applyPendingManualEntryRestore();
        if (!this.isSmartMenuCountUpdatedMIND) {
          this.accessLog.Action = AccessLogAction.None;
          this.accessLog.FunctionCode = 'MIND';
          this.accessLogAdd(AccessLogAction.None, this.accessLog, 'MIND', this.theData);
          this.SmartMenuUpdateCount('MIND');
        }
        break;
      case 'report data transfer':
        this.activeTab = 'Report_Data_Transfer';
        this.updateMyFooter({ description: 'Report Data Transfer' });
        break;
      default:
        this.activeTab = null;
    }
  }

  getSiteParameters(): void {
    if (this.siteParametersLoaded) {
      return;
    }
    this.subSink.sink = this.apiCoreService?.getSiteParameter('IND-FISCAL YEAR START MONTH').subscribe((response) => {
      const sp = (response ?? '').toString().trim();
      this.spHasValue = sp.length > 0;

      const graphTrend = this.theForm.get('GraphTab.trend')?.value;
      const profileTrend = this.theForm.get('ProfileTab.trend')?.value;

      this.applyFiscalYearRule(graphTrend, 'GraphTab');
      this.applyFiscalYearRule(profileTrend, 'ProfileTab');
      this.siteParametersLoaded = true;
    });
  }

  onTrendChange(event: { tab: TabKey; value: string }): void {
    const { tab, value } = event;
    if (!tab) return;

    const ctrl = this.theForm.get(`${tab}.trend`);
    ctrl?.setValue(value);
    this.applyFiscalYearRule(value, tab);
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

  initializePageTracking(parameters): boolean {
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
       this.cachedReportDataTransferState = undefined;
        this.closeForm();
      }
    });

    // Close sidebars when switching pills
    this.subSink.sink = this.openItemsService.notifyPillEvent.subscribe(() => {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.showCrossTabSidebar.set(false);
    });

    // Close schedule sidebar when requested (e.g. from favourites toggle)
    this.subSink.sink = this.sidebarService.scheduleCloseRequest$.subscribe(() => {
      this.closeScheduleSidebar();
    });

    return fromStorage;
  }
  ngAfterViewInit(): void {
    this.afterViewInitTimer = setTimeout(() => {
      this.afterViewInitTimer = null;
      const stored = this.getStoredData?.();
      const graphData = stored?.theData?.graphData;

      const manualEntryData = stored?.theData?.manualEntryData ?? this.theData?.manualEntryData;
      if (manualEntryData) {
        this.submittedMEForm = manualEntryData.submittedMEForm ?? false;
        this.manualEntrySaved = manualEntryData.manualEntrySaved ?? false;
        if (typeof this.manualEntryTabComponent?.applyStoredState === 'function') {
          this.manualEntryTabComponent.applyStoredState(manualEntryData);
        } else {
          this.pendingManualEntryRestore = manualEntryData;
        }
      }

      if (graphData) {
        // Validate option keys
        const validKeys = new Set(this.trendOptions.map((o) => o.key));
        const restoredTrend = validKeys.has(graphData.trend) ? graphData.trend : 'Monthly';

        const trendCtrl = this.theForm.get('GraphTab.trend');
        if (trendCtrl && trendCtrl.value !== restoredTrend) {
          trendCtrl.setValue(restoredTrend, { emitEvent: true });
          // Keep FY toggle consistent with the restored trend
          this.applyFiscalYearRule(restoredTrend, 'GraphTab', false);
        }
      }

      // Open schedule sidebars after form has settled (any emitEvent:true calls above fire first)
      if (this.pendingGraphScheduleOpen) {
        this.pendingGraphScheduleOpen = false;
        this.graphScheduleBaseline = this.snapshotScheduleRelevant('GraphTab');
        this.sidebarService.setGraphScheduleSidebarStatus(true);
      }
      if (this.pendingProfileScheduleOpen) {
        this.pendingProfileScheduleOpen = false;
        this.profileScheduleBaseline = this.snapshotScheduleRelevant('ProfileTab');
        this.sidebarService.setProfileScheduleSidebarStatus(true);
      }

      // Ensure the UI paints the updated value
      this.cd.detectChanges();
    }, 0);
    // When any field on a tab changes while that tab's schedule sidebar is open, close the
    // sidebar (its payload was built from the prior values). Watch the tab group itself,
    // not individual controls: the dictionary lookups (facilities, providers, etc.) replace
    // their bound FormArray instance on rebuild, so a captured array.valueChanges goes stale
    // and misses clears/removals. The group instance is stable and bubbles every descendant
    // change, including the comparison-years field.
    const graphTab$ = this.theForm.get('GraphTab')?.valueChanges;
    const profileTab$ = this.theForm.get('ProfileTab')?.valueChanges;

    if (graphTab$) {
      this.subSink.sink = graphTab$.pipe(debounceTime(150)).subscribe(() => {
        if (
          this.showGraphScheduleSidebar() &&
          this.snapshotScheduleRelevant('GraphTab') !== this.graphScheduleBaseline
        ) {
          this.closeGraphScheduleSidebar();
        }
      });
    }
    if (profileTab$) {
      this.subSink.sink = profileTab$.pipe(debounceTime(150)).subscribe(() => {
        if (
          this.showProfileScheduleSidebar() &&
          this.snapshotScheduleRelevant('ProfileTab') !== this.profileScheduleBaseline
        ) {
          this.closeProfileScheduleSidebar();
        }
      });
    }
  }

  // Serializes a tab's schedule-relevant values, dropping empty dictionary rows so that merely
  // opening a multiselect lookup or focusing a new (still-empty) row is not seen as a change.
  private snapshotScheduleRelevant(tabName: 'GraphTab' | 'ProfileTab'): string {
    const raw = (this.theForm.get(tabName)?.getRawValue() ?? {}) as Record<string, unknown>;
    const normalized: Record<string, unknown> = {};
    Object.entries(raw).forEach(([key, val]) => {
      if (Array.isArray(val)) {
        normalized[key] = val.filter(
          (row) =>
            !!row &&
            typeof row === 'object' &&
            Object.values(row as Record<string, unknown>).some(
              (d) => !!d && typeof d === 'object' && !!(d as { OID?: unknown }).OID
            )
        );
      } else {
        normalized[key] = val;
      }
    });
    return JSON.stringify(normalized);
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
          [this.conditionalFacilityValidator('facility'), this.customValidators?.noDuplicateValidator('facility')]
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

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const defaultStartMonth = `${sixMonthsAgo.getMonth() + 1}/${sixMonthsAgo.getFullYear()}`;
    const manualEntryTab = this.fb.group({
      indicator: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
      startMonth: [
        defaultStartMonth,
        [Validators.required, this.customValidators.monthYearSyntaxValidator('startMonth')],
      ],
      selectAllFacilitiesCheckBox: [false],
      facility: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
      // Pre-register the data-entry category FormArrays so cm-dictionarymultr picks
      // up the duplicate validator on buildControl. Names/keys must match the tab's
      // serviceArrayName/serviceTemplate etc. (Services/Service, Specialties/Specialty,
      // Providers/Provider).
      Services: this.fb.array([], [this.customValidators?.noDuplicateValidator('Service')]),
      Specialties: this.fb.array([], [this.customValidators?.noDuplicateValidator('Specialty')]),
      Providers: this.fb.array([], [this.customValidators?.noDuplicateValidator('Provider')]),
    });

    return this.fb.group({
      GraphTab: graphTab,
      ProfileTab: profileTab,
      ManualEntryTab: manualEntryTab,
    });
  }

  /**
   * Resolves the Indicators payload for the Profile tab. A confirmed IndicatorProfiles OID always
   * calls SmarTrackCompileIndicatorsGet. Otherwise, when a DVN hand-off already supplied indicator
   * details (dvnFallbackIndicators - the DVNavNodeGet node's Rate children), that data is used
   * directly - no dictionary lookup, no SmarTrackCompileIndicatorsGet call. With neither, pass 0
   * and let the server resolve the indicator set from profile context.
   */
  private resolveIndicators(profileOID?: number): Observable<SmarTrackCompileIndicators> {
    if (!profileOID && this.dvnFallbackIndicators?.length) {
      return of({
        Indicators: this.dvnFallbackIndicators.map((ind) => ({
          Indicator: { OID: ind.OID, Code: ind.Code || '', Name: ind.Name || '' },
        })),
      });
    }
    return this.indicatorService.smarTrackCompileIndicatorsGet(profileOID || 0);
  }

  viewProfile(): void {
    this.logButtonClick('RIND', this.profileTabComponent?.selectedProfileOID);

    this.submittedIPForm = true;
    const profileTab = this.theForm.get('ProfileTab');
    profileTab?.markAllAsTouched();
    profileTab?.markAsDirty();

    // Update validation for all FormArrays BEFORE disabling any controls
    ['facilities', 'provider', 'specialty', 'services', 'providerGroups'].forEach((arrayName) => {
      const formArray = profileTab?.get(arrayName);
      formArray?.markAsTouched();
      formArray?.updateValueAndValidity({ emitEvent: false });
    });
    profileTab?.updateValueAndValidity({ emitEvent: false });

    // Check for duplicate errors in any form array
    const hasDuplicateErrors = ['facilities', 'provider', 'specialty', 'services', 'providerGroups'].some(
      (arrayName) => {
        const formArray = profileTab?.get(arrayName);
        return formArray?.hasError('duplicates');
      }
    );

    if (hasDuplicateErrors) {
      return;
    }

    const disabledArrays = this.disableIrrelevantFormArrays(profileTab);

    if (this.showCrossTabSidebar && this.crosstabSidebarComponent?.hasValidationErrors()) {
      this.crosstabSidebarComponent.focusOnFirstError();
      this.reEnableControls(disabledArrays);
      return;
    }

    if (profileTab?.invalid) {
      this.reEnableControls(disabledArrays);
      return;
    }

    this.reEnableControls(disabledArrays);

    const profile = profileTab?.getRawValue();
    const profileType: string = profile.profileType;
    const selectAllFacilitiesChecked = profile.selectAllFacilitiesCheckBox === true;
    const profileOID = this.profileTabComponent?.selectedProfileOID;

    const facilitiesPayload = {
      AllFacilities: selectAllFacilitiesChecked,
      Facilities: this.extractFacilities(profile.facilities),
    };

    const indicators$ = this.resolveIndicators(profileOID);

    const editedCrossTabs = this.crosstabSidebarComponent?.isDataReady
      ? this.crosstabSidebarComponent.getSelectedCrossTabsForAPI()
      : this.sidebarService.crossTabDetails.getValue()?.crossTabs;
    const crossTabs: SmarTrackCompileCrossTabs = editedCrossTabs?.length ? { CrossTabs: editedCrossTabs } : undefined;

    this.subSink.sink = indicators$
      .pipe(
        switchMap((indicators) =>
          this.fetchProfileTypeData(profileType, profile, indicators, facilitiesPayload).pipe(
            map((typeResult) => ({ indicators, facilitiesPayload, ...typeResult }))
          )
        )
      )
      .subscribe({
        next: (result) => {
          const { indicators, typeItems, providerDefaults, defaultService, defaultSpecialty } = result;

          if (typeItems === null) {
            const typeLabel = profileType.toLowerCase();
            this.toastService.genericToast(
              'No data to display',
              `There is no ${typeLabel} data to display for the selected criteria.`,
              'warning'
            );
            return;
          }

          const payload: SmarTrackCompileInput = {
            StartDate: profile.startMonth,
            EndDate: profile.endMonth,
            Trend: profile.trend,
            ByFiscalYear: profile.referenceByFiscalYear,
            NoofComparisonPeriods: profile.numberOfComparisonYears || 0,
            ProfileType: this.profileTypeMap[profileType] || SmarTrackCompileProfileType.Total,
            Profile: { OID: profileOID, Name: profile.profile?.Name, Code: profile.profile?.Code },
            Facilities: facilitiesPayload,
            Indicators: indicators,
            CrossTabs: crossTabs,
            CurrentTypeOID: 0,
            PrintServiceComparison: false,
            PrintSpecialtyComparison: false,
          };

          const dropdownItems = typeItems?.length ? typeItems : this.extractDropdownItemsFromForm(profileType, profile);
          const dropdownLabelMap: Record<string, string> = {
            Service: 'Service',
            Specialty: 'Specialty',
            Provider: 'Provider',
            'Provider Group': 'Provider group',
          };

          const viewContext: ProfileViewContext = {
            profileType: this.profileTypeMap[profileType] || SmarTrackCompileProfileType.Total,
            dropdownItems,
            dropdownLabel: dropdownLabelMap[profileType] || '',
            providerDefaults,
            defaultService,
            defaultSpecialty,
            profileNameHint: this.profileNameHint,
          };

          if (viewContext.dropdownItems.length > 0) {
            payload.CurrentTypeOID = viewContext.dropdownItems[0].OID;
          }

          const ts = Date.now();
          // DVN hand-off (no confirmed IndicatorProfiles OID): title the pill "Indicator Profile
          // Viewer - {Profile Description} - {Facility scope}" instead of the normal "Profile" pill.
          const pillParams: PillParameter = this.isProfileReadOnly
            ? {
                Name: 'Indicator Profile Viewer',
                Description: `${this.profileNameHint || ''} - ${this.buildFacilityScopeLabel(
                  selectAllFacilitiesChecked,
                  facilitiesPayload.Facilities
                )}`,
                Route: `/reporting/display-profile/${this.functionCode}/${profileOID || 0}/${ts}`,
                componentKey: `INDICATOR_PROFILE|${profileOID || 0}|${ts}`,
              }
            : {
                Name: 'Profile',
                Description: profile.profile?.Name || '',
                Route: `/reporting/display-profile/${this.functionCode}/${profileOID || 0}/${ts}`,
                componentKey: `INDICATOR_PROFILE|${profileOID || 0}|${ts}`,
              };

          this.saveDataToSessionStorage();
          this.getOrInitializePill(pillParams);
          this.router.navigate([pillParams.Route], { state: { navParams: { payload, viewContext } } });
        },
        error: () => {
          this.toastService.genericToast('Error', 'Failed to load profile data.', 'error');
        },
      });
  }

  /** Build the graph payload for step-2 scheduling (same structure as onViewGraph builds). */
  private buildGraphPayloadForSchedule(): SmarTrackCompileGINDInput | null {
    const graphTab = this.theForm.get('GraphTab');
    if (!graphTab || !this.isGraphFormValid()) return null;

    const graph = graphTab.getRawValue();
    const indicators: DictItem[] = (graph.indicators ?? [])
      .filter((r): r is { SmarTrackRules: DictItem } => !!r?.SmarTrackRules?.OID)
      .map((r) => this.mapToDictItem(r.SmarTrackRules));

    const facilitiesSelected: DictItem[] = (graph.facilities ?? [])
      .filter((r): r is { facility: DictItem } => !!r?.facility?.OID)
      .map((r) => this.mapToDictItem(r.facility));

    return {
      Indicators: indicators,
      Facilities: {
        AllFacilities: graph.selectAllFacilitiesCheckBox || false,
        Facilities: facilitiesSelected,
      },
      Trend: graph.trend,
      ByFiscalYear: graph.referenceByFiscalYear,
      CurrentTypeOID: 0,
      StartDate: graph.startMonth,
      EndDate: graph.endMonth,
      NoofComparisonPeriods: graph.numberOfComparisonYears,
      ProfileType: 'Provider' as SmarTrackCompileProfileType,
    };
  }

  /**
   * Build the profile payload for step-2 scheduling (same structure as viewProfile builds).
   * This method fetches indicators, crossTabs, and typeItems to construct a complete payload
   * matching the viewProfile method structure.
   */
  private buildProfilePayloadForSchedule(): void {
    const profileTab = this.theForm.get('ProfileTab');
    if (!profileTab || !this.isProfileFormValid()) {
      this.scheduleProfilePayload = null;
      return;
    }

    const profile = profileTab.getRawValue();
    const profileType: string = profile.profileType;
    const selectAllFacilitiesChecked = profile.selectAllFacilitiesCheckBox === true;
    const profileOID = this.profileTabComponent?.selectedProfileOID;

    const facilitiesPayload = {
      AllFacilities: selectAllFacilitiesChecked,
      Facilities: this.extractFacilities(profile.facilities),
    };

    const indicators$ = this.resolveIndicators(profileOID);

    // Get crossTabs from sidebar (same as viewProfile)
    const editedCrossTabs = this.crosstabSidebarComponent?.isDataReady
      ? this.crosstabSidebarComponent.getSelectedCrossTabsForAPI()
      : this.sidebarService.crossTabDetails.getValue()?.crossTabs;
    const crossTabs: SmarTrackCompileCrossTabs = editedCrossTabs?.length ? { CrossTabs: editedCrossTabs } : undefined;

    // Fetch indicators and typeItems asynchronously, then build the complete payload
    this.profilePayloadLoading.set(true);
    this.subSink.sink = indicators$
      .pipe(
        switchMap((indicators) =>
          this.fetchProfileTypeData(profileType, profile, indicators, facilitiesPayload).pipe(
            map((typeResult) => ({ indicators, ...typeResult }))
          )
        )
      )
      .subscribe({
        next: (result) => {
          const { indicators, typeItems } = result;

          // Build the complete payload matching viewProfile structure
          const payload: SmarTrackCompileInput = {
            StartDate: profile.startMonth,
            EndDate: profile.endMonth,
            Trend: profile.trend,
            ByFiscalYear: profile.referenceByFiscalYear,
            NoofComparisonPeriods: profile.numberOfComparisonYears || 0,
            ProfileType: this.profileTypeMap[profileType] || SmarTrackCompileProfileType.Total,
            Profile: { OID: profileOID || 0, Name: profile.profile?.Name, Code: profile.profile?.Code },
            Facilities: facilitiesPayload,
            Indicators: indicators,
            CrossTabs: crossTabs,
            CurrentTypeOID: 0,
            PrintServiceComparison: false,
            PrintSpecialtyComparison: false,
          };

          // Get dropdown items (same logic as viewProfile)
          const dropdownItems = typeItems?.length ? typeItems : this.extractDropdownItemsFromForm(profileType, profile);

          // Set CurrentTypeOID from first dropdown item (matches viewProfile behavior)
          if (dropdownItems.length > 0) {
            payload.CurrentTypeOID = dropdownItems[0].OID;
          }

          // Legacy GetIndicatorProfileData (schedule-only path) also attaches the type-specific
          // selection so InsertIndicatorProfileData can rebuild the profile on each scheduled run.
          this.applyTypeParamToPayload(payload, profileType, profile, dropdownItems);

          // Assign to component property for schedule sidebar to consume
          this.scheduleProfilePayload = payload;
          this.profilePayloadLoading.set(false);
        },
        error: () => {
          this.toastService.genericToast('Error', 'Failed to build profile payload for scheduling.', 'error');
          this.scheduleProfilePayload = null;
          this.profilePayloadLoading.set(false);
        },
      });
  }

  openScheduleSidebar(): void {
    if (this.showCrossTabSidebar()) {
      this.sidebarService.setCrossTabSidebarStatus(false);
    }

    if (this.activeTab === 'GraphTab') {
      const willOpen = !this.showGraphScheduleSidebar();
      if (willOpen) {
        this.submittedIGForm = true;
        const graphTab = this.theForm.get('GraphTab');
        // Re-run validators that depend on sibling controls (e.g. the select-all
        // checkboxes) so unchecking "Select all" surfaces the Required inline errors.
        ['indicators', 'facilities', 'numberOfComparisonYears'].forEach((name) =>
          graphTab?.get(name)?.updateValueAndValidity({ emitEvent: false })
        );
        if (!this.isGraphFormValid()) return;
        this.scheduleGraphPayload = this.buildGraphPayloadForSchedule();
        this.graphScheduleBaseline = this.snapshotScheduleRelevant('GraphTab');
        this.graphScheduleReportComponent?.resetState();
      }
      this.graphScheduleIntendedOpen.set(willOpen);
      this.sidebarService.setGraphScheduleSidebarStatus(willOpen);
    } else if (this.activeTab === 'ProfileTab') {
      const willOpen = !this.showProfileScheduleSidebar();
      if (willOpen) {
        this.submittedIPForm = true;
        const profileTab = this.theForm.get('ProfileTab');
        // Re-run validators that depend on sibling controls (e.g. the select-all
        // checkboxes) so unchecking "Select all" surfaces the Required inline errors.
        ['facilities', 'provider', 'specialty', 'services', 'providerGroups', 'numberOfComparisonYears'].forEach(
          (name) => profileTab?.get(name)?.updateValueAndValidity({ emitEvent: false })
        );
        if (!this.isProfileFormValid()) return;
        this.buildProfilePayloadForSchedule();
        this.profileScheduleBaseline = this.snapshotScheduleRelevant('ProfileTab');
        this.profileScheduleReportComponent?.resetState();
      }
      this.profileScheduleIntendedOpen.set(willOpen);
      this.sidebarService.setProfileScheduleSidebarStatus(willOpen);
    }

    this.sidebarService.setScheduleSidebarStatus(this.showGraphScheduleSidebar() || this.showProfileScheduleSidebar());
  }

  closeScheduleSidebar(): void {
    this.graphScheduleReportComponent?.resetState();
    this.profileScheduleReportComponent?.resetState();
    this.graphScheduleIntendedOpen.set(false);
    this.profileScheduleIntendedOpen.set(false);
    this.sidebarService.setGraphScheduleSidebarStatus(false);
    this.sidebarService.setProfileScheduleSidebarStatus(false);
    this.sidebarService.setScheduleSidebarStatus(false);
  }

  closeGraphScheduleSidebar(): void {
    this.graphScheduleReportComponent?.resetState();
    this.graphScheduleIntendedOpen.set(false);
    this.sidebarService.setGraphScheduleSidebarStatus(false);
    this.sidebarService.setScheduleSidebarStatus(this.showProfileScheduleSidebar());
  }

  closeProfileScheduleSidebar(): void {
    this.profileScheduleReportComponent?.resetState();
    this.profileScheduleIntendedOpen.set(false);
    this.sidebarService.setProfileScheduleSidebarStatus(false);
    this.sidebarService.setScheduleSidebarStatus(this.showGraphScheduleSidebar());
  }

  isProfileFormValid(): boolean {
    const profileTab = this.theForm.get('ProfileTab');
    if (!profileTab || (profileTab?.errors && Object.keys(profileTab.errors).length > 0)) {
      return false;
    }
    // Number of comparison years is optional but, when entered, must be 1-9. An invalid
    // value (e.g. 0) shows an inline error, so it must also block the schedule sidebar.
    if (profileTab.get('numberOfComparisonYears')?.invalid) {
      return false;
    }
    // Start/end month with an invalid value (e.g. bad syntax) shows an inline error,
    // so it must also block the schedule sidebar even though the field is non-empty.
    if (['startMonth', 'endMonth'].some((name) => profileTab.get(name)?.invalid)) {
      return false;
    }
    const startMonth = profileTab.get('startMonth')?.value as string | null | undefined;
    const endMonth = profileTab.get('endMonth')?.value as string | null | undefined;
    const trend = profileTab.get('trend')?.value as string | null | undefined;
    const profileType = profileTab.get('profileType')?.value as string | null | undefined;
    const profile = profileTab.get('profile')?.value as { OID?: number } | string | null | undefined;
    // Duplicate entries block the sidebar, but only for arrays shown for the current profile
    // type — a stale duplicate on a hidden array (e.g. services after switching to Total) must not.
    // Provider also shows the default specialty/services selectors, so include those too.
    const typeArrays =
      {
        Service: ['services'],
        Specialty: ['specialty'],
        Provider: ['provider', 'specialty', 'services'],
        'Provider Group': ['providerGroups'],
      }[profileType ?? ''] ?? [];
    if (['facilities', ...typeArrays].some((name) => profileTab.get(name)?.hasError('duplicates'))) {
      return false;
    }
    const facilities = profileTab.get('facilities')?.value as unknown[];
    const selectAllFacilities = profileTab.get('selectAllFacilitiesCheckBox')?.value as boolean;

    const hasStartMonth = !!startMonth;
    const hasEndMonth = !!endMonth;
    const hasTrend = !!trend;
    const hasProfileType = !!profileType;
    // A DVN hand-off hint has no confirmed IndicatorProfiles OID by design (see prefillProfile) -
    // the display-only name satisfies the Profile requirement in that case.
    const hasProfile = +((profile as { OID?: number })?.OID ?? 0) > 0 || this.isProfileReadOnly;
    const hasFacilities =
      Boolean(selectAllFacilities) ||
      (Array.isArray(facilities) && facilities.some((f: Record<string, { OID?: number }>) => f?.facility?.OID > 0));

    if (!(hasStartMonth && hasEndMonth && hasTrend && hasProfileType && hasProfile && hasFacilities)) {
      return false;
    }

    // Additional mandatory fields depending on profile type
    const hasArraySelection = (arrayName: string, key: string, allCheckboxName?: string) => {
      const allChecked = allCheckboxName ? !!profileTab.get(allCheckboxName)?.value : false;
      if (allChecked) return true;
      const arr = profileTab.get(arrayName)?.value as unknown[] | undefined;
      if (!Array.isArray(arr)) return false;
      return arr.some((item) => {
        const obj = item as Record<string, { OID?: number }> | undefined;
        return Boolean(obj && obj[key] && Number(obj[key].OID) > 0);
      });
    };

    switch (profileType) {
      case 'Service':
        // require at least one service (or select all services)
        return hasArraySelection('services', 'service', 'selectAllServicesCheckBox');
      case 'Specialty':
        // require at least one specialty (or select all specialties)
        return hasArraySelection('specialty', 'specialty', 'selectAllSpecialitiesCheckBox');
      case 'Provider':
        // require at least one provider (or include all providers)
        return hasArraySelection('provider', 'provider', 'includeAllProvidersCheckBox');
      case 'Provider Group':
        // require at least one provider group (or select all provider groups)
        return hasArraySelection('providerGroups', 'providerGroup', 'selectAllProviderGroupsCheckBox');
      case 'Total':
      default:
        // For Total (and unknown types), facilities are already validated above
        return true;
    }
  }

  isGraphFormValid(): boolean {
    const graphTab = this.theForm.get('GraphTab');
    if (!graphTab || (graphTab?.errors && Object.keys(graphTab.errors).length > 0)) {
      return false;
    }
    // Number of comparison years is optional but, when entered, must be 1-9. An invalid
    // value (e.g. 0) shows an inline error, so it must also block the schedule sidebar.
    if (graphTab.get('numberOfComparisonYears')?.invalid) {
      return false;
    }
    // Duplicate entries in any multiselect dictionary show an inline error and must also
    // block the schedule sidebar.
    if (['indicators', 'facilities'].some((name) => graphTab.get(name)?.hasError('duplicates'))) {
      return false;
    }
    // Start/end month with an invalid value (e.g. bad syntax) shows an inline error,
    // so it must also block the schedule sidebar even though the field is non-empty.
    if (['startMonth', 'endMonth'].some((name) => graphTab.get(name)?.invalid)) {
      return false;
    }

    const startMonth = graphTab.get('startMonth')?.value as string | null | undefined;
    const endMonth = graphTab.get('endMonth')?.value as string | null | undefined;
    const trend = graphTab.get('trend')?.value as string | null | undefined;
    const indicators = graphTab.get('indicators')?.value as unknown[];
    const facilities = graphTab.get('facilities')?.value as unknown[];
    const selectAllFacilities = graphTab.get('selectAllFacilitiesCheckBox')?.value as boolean;

    const hasStartMonth = !!startMonth;
    const hasEndMonth = !!endMonth;
    const hasTrend = !!trend;
    const hasIndicators =
      Array.isArray(indicators) && indicators.some((i: Record<string, { OID?: number }>) => i?.SmarTrackRules?.OID > 0);
    const hasFacilities =
      Boolean(selectAllFacilities) ||
      (Array.isArray(facilities) && facilities.some((f: Record<string, { OID?: number }>) => f?.facility?.OID > 0));

    return Boolean(hasStartMonth && hasEndMonth && hasTrend && hasIndicators && hasFacilities);
  }

  /**
   * Conditional validator for GraphTab facilities that allows empty array when "All Facilities" is checked
   */
  conditionalFacilityValidator(dictKey: string) {
    return (control: AbstractControl): ValidationErrors | null => {
      const parentForm = control.parent;

      // Check if "All Facilities" checkbox is checked
      const selectAllChecked = parentForm?.get('selectAllFacilitiesCheckBox')?.value === true;

      // If "All Facilities" is checked, validation passes regardless of facilities array
      if (selectAllChecked) {
        return null;
      }

      // Otherwise, require at least one facility
      const value = control.value;

      if (!Array.isArray(value)) {
        return { required: true };
      }

      const hasValidEntry = value.some((item) => item?.[dictKey]?.OID);

      return hasValidEntry ? null : { required: true };
    };
  }

  dictionaryRequiredValidator(dictKey: string) {
    return (control: AbstractControl): ValidationErrors | null => {
      // Get the parent form group (ProfileTab or GraphTab)
      // The FormArray is a direct child of the tab group, so use control.parent
      const parentForm = control.parent;

      const isProfileTab = parentForm?.get('profileType') !== null;

      if (isProfileTab && parentForm) {
        const checkboxMap: Record<string, string> = {
          facility: 'selectAllFacilitiesCheckBox',
          provider: 'includeAllProvidersCheckBox',
          specialty: 'selectAllSpecialitiesCheckBox',
          service: 'selectAllServicesCheckBox',
          providerGroup: 'selectAllProviderGroupsCheckBox',
        };

        const checkboxName = checkboxMap[dictKey];
        if (checkboxName) {
          const checkboxControl = parentForm.get(checkboxName);

          // If the checkbox is checked, skip validation
          if (checkboxControl?.value === true) {
            return null;
          }
        }

        if ((dictKey === 'specialty' || dictKey === 'service') && parentForm.get('profileType')?.value === 'Provider') {
          return null;
        }
      }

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
   * Handles profile type changes to save and restore service/specialty/provider states
   */
  onProfileTypeChange(event: { previousType: string; newType: string }): void {
    const { previousType, newType } = event;
    const profileTab = this.theForm.get('ProfileTab') as UntypedFormGroup;
    if (!profileTab) return;

    // Save current state
    const prevStorage = this.profileTypeStorage[previousType];
    if (prevStorage) {
      const getFormValue = (field: string): unknown[] =>
        ((profileTab.get(field) as FormArray)?.value as unknown[]) || [];
      const getCheckboxValue = (field: string): boolean => !!profileTab.get(field)?.value;
      const getPlaceholder = (field: 'service' | 'specialty' | 'provider' | 'providerGroup'): string =>
        this.placeholderSubjectMap.ProfileTab?.[field]?.getValue() || '';
      const getDisabled = (field: 'service' | 'specialty' | 'provider' | 'providerGroup'): boolean =>
        !!this.disableLookupMap.ProfileTab?.[field];

      if (previousType === 'Service') {
        Object.assign(prevStorage, {
          services: getFormValue('services'),
          selectAllServicesCheckBox: getCheckboxValue('selectAllServicesCheckBox'),
          servicePlaceholder: getPlaceholder('service'),
          serviceDisabled: getDisabled('service'),
        });
      } else if (previousType === 'Specialty') {
        Object.assign(prevStorage, {
          specialty: getFormValue('specialty'),
          selectAllSpecialitiesCheckBox: getCheckboxValue('selectAllSpecialitiesCheckBox'),
          specialtyPlaceholder: getPlaceholder('specialty'),
          specialtyDisabled: getDisabled('specialty'),
        });
      } else if (previousType === 'Provider') {
        Object.assign(prevStorage, {
          provider: getFormValue('provider'),
          services: getFormValue('services'),
          specialty: getFormValue('specialty'),
          includeAllProvidersCheckBox: getCheckboxValue('includeAllProvidersCheckBox'),
          selectAllServicesCheckBox: getCheckboxValue('selectAllServicesCheckBox'),
          selectAllSpecialitiesCheckBox: getCheckboxValue('selectAllSpecialitiesCheckBox'),
          providerPlaceholder: getPlaceholder('provider'),
          servicePlaceholder: getPlaceholder('service'),
          specialtyPlaceholder: getPlaceholder('specialty'),
          providerDisabled: getDisabled('provider'),
          serviceDisabled: getDisabled('service'),
          specialtyDisabled: getDisabled('specialty'),
        });
      } else if (previousType === 'Provider Group') {
        Object.assign(prevStorage, {
          providerGroups: getFormValue('providerGroups'),
          selectAllProviderGroupsCheckBox: getCheckboxValue('selectAllProviderGroupsCheckBox'),
          providerGroupPlaceholder: getPlaceholder('providerGroup'),
          providerGroupDisabled: getDisabled('providerGroup'),
        });
      }
    }

    // Clear all fields
    Object.assign(this.multiSelectData, { Services: [], specialties: [], provider: [], providerGroups: [] });
    [
      'selectAllServicesCheckBox',
      'selectAllSpecialitiesCheckBox',
      'includeAllProvidersCheckBox',
      'selectAllProviderGroupsCheckBox',
    ].forEach((ctrl) => profileTab.get(ctrl)?.setValue(false, { emitEvent: false }));
    ['service', 'specialty', 'provider', 'providerGroup'].forEach((field) => {
      this.placeholderSubjectMap.ProfileTab?.[field]?.next('');
      this.disableLookupMap.ProfileTab[field] = false;
    });

    // Restore state
    const newStorage = this.profileTypeStorage[newType];
    if (newStorage) {
      const setCheckbox = (field: string, value: boolean) =>
        profileTab.get(field)?.setValue(value, { emitEvent: false });
      const setPlaceholder = (field: 'service' | 'specialty' | 'provider' | 'providerGroup', value: string) =>
        this.placeholderSubjectMap.ProfileTab?.[field]?.next(value);

      if (newType === 'Service') {
        if (newStorage.services?.length) {
          this.multiSelectData.Services = newStorage.services;
        }
        setCheckbox('selectAllServicesCheckBox', newStorage.selectAllServicesCheckBox);
        setPlaceholder('service', newStorage.servicePlaceholder);
        this.disableLookupMap.ProfileTab.service = newStorage.serviceDisabled;
      } else if (newType === 'Specialty') {
        if (newStorage.specialty?.length) {
          this.multiSelectData.specialties = newStorage.specialty;
        }
        setCheckbox('selectAllSpecialitiesCheckBox', newStorage.selectAllSpecialitiesCheckBox);
        setPlaceholder('specialty', newStorage.specialtyPlaceholder);
        this.disableLookupMap.ProfileTab.specialty = newStorage.specialtyDisabled;
      } else if (newType === 'Provider') {
        if (newStorage.provider?.length || newStorage.services?.length || newStorage.specialty?.length) {
          Object.assign(this.multiSelectData, {
            provider: newStorage.provider || [],
            Services: newStorage.services || [],
            specialties: newStorage.specialty || [],
          });
        }
        setCheckbox('includeAllProvidersCheckBox', newStorage.includeAllProvidersCheckBox);
        setCheckbox('selectAllServicesCheckBox', newStorage.selectAllServicesCheckBox);
        setCheckbox('selectAllSpecialitiesCheckBox', newStorage.selectAllSpecialitiesCheckBox);
        setPlaceholder('provider', newStorage.providerPlaceholder);
        setPlaceholder('service', newStorage.servicePlaceholder);
        setPlaceholder('specialty', newStorage.specialtyPlaceholder);
        Object.assign(this.disableLookupMap.ProfileTab, {
          provider: newStorage.providerDisabled,
          service: newStorage.serviceDisabled,
          specialty: newStorage.specialtyDisabled,
        });
      } else if (newType === 'Provider Group') {
        if (newStorage.providerGroups?.length) {
          this.multiSelectData.providerGroups = newStorage.providerGroups;
        }
        setCheckbox('selectAllProviderGroupsCheckBox', newStorage.selectAllProviderGroupsCheckBox);
        setPlaceholder('providerGroup', newStorage.providerGroupPlaceholder);
        this.disableLookupMap.ProfileTab.providerGroup = newStorage.providerGroupDisabled;
      }
    }
    this.cd.markForCheck();
  }

  /**
   * Toggles the "Select All" state for a lookup filter within a tab.
   * Resets the corresponding FormArray, updates disable state, and manages placeholder text.
   * Fetches and caches total item count when selecting all.
   */
  onSelectAllToggle = (event: { checked: boolean; tab: TabKey; type?: DictItemType; enablefacility?: boolean }) => {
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

    /**
     * Handle facility lookup enable/disable state.
     * AB#1751606: Employee Health/Worker's Comp indicators force facility disabled.
     *
     * Legacy: IndicatorGraphs.vb EmployeeHealthCheck() line 945
     *
     * Rules:
     * - If enablefacility: false (Employee Health), force disable facility lookup
     * - If enablefacility: true (mixed/regular indicators), force enable facility lookup
     * - Otherwise, default GraphTab facility behavior: never disabled (allow both all AND specific)
     */

    if (event.enablefacility === false && type === 'facility') {
      // Employee Health case: Force disable facility lookup (AB#1751606)
      this.disableLookupMap[tab][type] = true;
    } else if (event.enablefacility === true && type === 'facility') {
      // Explicitly enable facility lookup (AB#1751606)
      this.disableLookupMap[tab][type] = false;
    } else {
      // Default behavior: GraphTab facility never disabled when "Select all" checked
      this.disableLookupMap[tab][type] =
        tab === 'GraphTab' && type === 'facility' ? false : checked;
    }
    /** End */

    if (!placeholder$) return;

    if (!checked) {
      placeholder$.next('');
      return;
    }

    if (type !== 'facility') {
      // Save any duplicate errors before resetting
      const duplicatesError = fa?.errors?.duplicates;
      this.resetFormArray(fa, type);
      // Restore duplicates error if it existed
      if (duplicatesError) {
        fa?.setErrors({ duplicates: true });
      }
    }

    placeholder$.next(`Selecting all ${label}...`);

    const cached = this.allCountCacheMap[tab][type];
    if (cached !== undefined) {
      if (type === 'facility' && (tab === 'ProfileTab' || tab === 'GraphTab')) {
        placeholder$.next('');
      } else {
        placeholder$.next(`All ${label} selected (${cached})`);
      }

      return;
    }

    this.fetchItemCount(tab, type)
      .then((count) => {
        this.allCountCacheMap[tab][type] = count;
        if (type === 'facility' && (tab === 'ProfileTab' || tab === 'GraphTab')) {
          placeholder$.next('');
        } else {
          placeholder$.next(`All ${label} selected (${count})`);
        }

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
      let sub;
      sub = this.dictionaryService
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
            sub?.unsubscribe();
          },
        });

      this.subSink.sink = sub;
    });
  }

  /**
   * Temporarily disables FormArrays that are irrelevant to the current profile type
   * or have "select all" checked, so validation skips them.
   */
  private disableIrrelevantFormArrays(profileTab: AbstractControl | null): AbstractControl[] {
    const selectAllMap = [
      { checkbox: 'selectAllFacilitiesCheckBox', formArray: 'facilities' },
      { checkbox: 'includeAllProvidersCheckBox', formArray: 'provider' },
      { checkbox: 'selectAllSpecialitiesCheckBox', formArray: 'specialty' },
      { checkbox: 'selectAllServicesCheckBox', formArray: 'services' },
      { checkbox: 'selectAllProviderGroupsCheckBox', formArray: 'providerGroups' },
    ];

    const relevantArraysByType: Record<string, string[]> = {
      Total: ['facilities'],
      Service: ['facilities', 'services'],
      Specialty: ['facilities', 'specialty'],
      Provider: ['facilities', 'provider'],
      'Provider Group': ['facilities', 'providerGroups'],
    };

    const selectedProfileType = profileTab?.get('profileType')?.value;
    const relevantArrays = relevantArraysByType[selectedProfileType] || ['facilities'];
    const allArrays = ['facilities', 'provider', 'specialty', 'services', 'providerGroups'];
    const disabled: AbstractControl[] = [];

    // Disable arrays not relevant to current profile type
    allArrays.forEach((name) => {
      const ctrl = profileTab?.get(name);
      if (!relevantArrays.includes(name) && ctrl && !ctrl.disabled) {
        ctrl.disable({ emitEvent: false });
        disabled.push(ctrl);
      }
    });

    // Disable relevant arrays when their "select all" checkbox is checked
    selectAllMap.forEach(({ checkbox, formArray }) => {
      const ctrl = profileTab?.get(formArray);
      if (profileTab?.get(checkbox)?.value === true && ctrl && !ctrl.disabled) {
        ctrl.disable({ emitEvent: false });
        disabled.push(ctrl);
      }
    });

    return disabled;
  }

  private reEnableControls(controls: AbstractControl[]): void {
    controls.forEach((ctrl) => ctrl.enable({ emitEvent: false }));
  }

  private extractFacilities(formFacilities: Array<{ facility: DictItem }>): DictItem[] {
    return (formFacilities ?? [])
      .filter((r): r is { facility: DictItem } => !!r?.facility?.OID)
      .map((r) => ({ OID: Number(r.facility.OID), Name: String(r.facility.Name), Code: String(r.facility.Code) }));
  }

  /** Extracts populated DictItem entries keyed by `key` from a FormArray's raw value - used for the
   * Provider profile type's optional specialty/service filter rows (mirrors extractFacilities). */
  private extractDictItems(arr: unknown[], key: string): DictItem[] {
    return ((arr ?? []) as Array<Record<string, DictItem>>)
      .filter((r) => !!r?.[key]?.OID)
      .map((r) => ({ OID: Number(r[key].OID), Name: String(r[key].Name), Code: String(r[key].Code) }));
  }

  /** "All Facilities" when the select-all checkbox is checked, the single facility's name when exactly
   * one is selected, or "{n} Facilities" for multiple - used in the DVN hand-off pill title. */
  private buildFacilityScopeLabel(allFacilities: boolean, facilities: DictItem[]): string {
    if (allFacilities) return 'All Facilities';
    if (facilities.length === 1) return facilities[0].Name || '';
    return `${facilities.length} Facilities`;
  }

  /**
   * Calls the intermediate API for the given profile type to validate data availability
   * and retrieve dropdown items. Returns null typeItems when no data is available.
   */
  private fetchProfileTypeData(
    profileType: string,
    profile: Record<string, unknown>,
    indicators: SmarTrackCompileIndicators,
    facilitiesPayload: { AllFacilities: boolean; Facilities: DictItem[] }
  ): Observable<{
    typeItems: DictItem[] | null | undefined;
    providerDefaults?: Record<number, { defaultService: string; defaultSpecialty: string }>;
    defaultService?: string;
    defaultSpecialty?: string;
  }> {
    const noResult = { typeItems: undefined };
    const dateAndIndicators = {
      StartDate: profile.startMonth as string,
      EndDate: profile.endMonth as string,
      objIndicators: indicators,
      objFacilities: facilitiesPayload,
    };

    if (profile.selectAllServicesCheckBox && profileType === 'Service') {
      return this.indicatorService.smarTrackCompileAllServicesGet(dateAndIndicators).pipe(
        map((res) => ({
          typeItems:
            res?.AllServices && !res?.Services?.length
              ? null
              : res?.Services?.map((s) => ({
                  OID: Number(s.Service?.OID),
                  Name: String(s.Service?.Name),
                  Code: String(s.ServiceCode || ''),
                })),
        }))
      );
    }

    if (profile.selectAllSpecialitiesCheckBox && profileType === 'Specialty') {
      return this.indicatorService.smarTrackCompileAllSpecialtiesGet(dateAndIndicators).pipe(
        map((res) => ({
          typeItems:
            res?.AllSpecialties && !res?.Specialties?.length
              ? null
              : res?.Specialties?.map((s) => ({
                  OID: Number(s.Specialty?.OID),
                  Name: String(s.Specialty?.Name),
                  Code: String(s.SpecialtyCode || ''),
                })),
        }))
      );
    }

    if (profileType === 'Provider') {
      const includeAll = !!profile.includeAllProvidersCheckBox;

      const mapProviderResponse = (source: Observable<SmarTrackCompileProviders>) =>
        source.pipe(
          map((res) => {
            if (!res?.Providers?.length) return { typeItems: null };

            const providerDefaults: Record<number, { defaultService: string; defaultSpecialty: string }> = {};
            res.Providers.forEach((p) => {
              providerDefaults[Number(p.Provider?.OID)] = {
                defaultService: p.ProviderService?.Name || '',
                defaultSpecialty: p.ProviderSpecialty?.Name || '',
              };
            });

            return {
              typeItems: res.Providers.map((p) => ({
                OID: Number(p.Provider?.OID),
                Name: String(p.Provider?.Name),
                Code: String(p.ProviderCode || ''),
              })),
              providerDefaults,
              defaultService: res.Providers[0]?.ProviderService?.Name || '',
              defaultSpecialty: res.Providers[0]?.ProviderSpecialty?.Name || '',
            };
          })
        );

      if (includeAll) {
        return mapProviderResponse(
          this.indicatorService.smarTrackCompileAllProvidersGet({
            StartDate: profile.startMonth as string,
            EndDate: profile.endMonth as string,
            objIndicators: indicators,
            objFacilities: facilitiesPayload,
          })
        );
      }

      return mapProviderResponse(
        this.indicatorService.smarTrackCompileProviderDataGet({
          StartDate: profile.startMonth as string,
          EndDate: profile.endMonth as string,
          objInds: indicators,
          objFacs: facilitiesPayload,
          objProvs: {
            AllProviders: false,
            Providers: this.extractDictItems(profile.provider as unknown[], 'provider').map((p) => ({ Provider: p })),
          },
          objSpecs: {
            AllSpecialties: false,
            Specialties: this.extractDictItems(profile.specialty as unknown[], 'specialty').map((s) => ({
              Specialty: s,
            })),
          },
          objServs: {
            AllServices: false,
            Services: this.extractDictItems(profile.services as unknown[], 'service').map((s) => ({
              Service: s,
              ServiceCount: 0,
            })),
          },
        })
      );
    }

    if (profile.selectAllProviderGroupsCheckBox && profileType === 'Provider Group') {
      return this.indicatorService.smarTrackCompileAllProGroupsGet(dateAndIndicators).pipe(
        map((res) => ({
          typeItems:
            res?.AllProviderGroups && !res?.ProviderGroups?.length
              ? null
              : res?.ProviderGroups?.map((g) => ({
                  OID: Number(g.ProviderGroup?.OID),
                  Name: String(g.ProviderGroup?.Name),
                  Code: String(g.ProviderGroupCode || ''),
                })),
        }))
      );
    }

    return of(noResult);
  }

  private extractDropdownItemsFromForm(profileType: string, profile: Record<string, unknown>): DictItem[] {
    const configMap: Record<string, { arrayName: string; itemKey: string }> = {
      Service: { arrayName: 'services', itemKey: 'service' },
      Specialty: { arrayName: 'specialty', itemKey: 'specialty' },
      Provider: { arrayName: 'provider', itemKey: 'provider' },
      'Provider Group': { arrayName: 'providerGroups', itemKey: 'providerGroup' },
    };

    const config = configMap[profileType];
    if (!config) return [];

    const items = (profile[config.arrayName] as Array<Record<string, DictItem>>) ?? [];
    return items
      .filter((r) => !!r?.[config.itemKey]?.OID)
      .map((r) => ({
        OID: Number(r[config.itemKey].OID),
        Name: String(r[config.itemKey].Name),
        Code: String(r[config.itemKey].Code),
      }));
  }

  /** Legacy GetIndicatorProfileData (IndicatorProfiles.vb, schedule-only path) always attaches
   * ServiceParam/SpecialityParam/ProviderParam/ProviderGrpParam alongside ProfileType so
   * InsertIndicatorProfileData can rebuild the profile selection on each scheduled run. viewProfile's
   * live payload omits these (the type selection is resolved immediately via typeItems instead). */
  private applyTypeParamToPayload(
    payload: SmarTrackCompileInput,
    profileType: string,
    profile: Record<string, unknown>,
    dropdownItems: DictItem[]
  ): void {
    const toDictTerm = (d: DictItem) => ({ OID: d.OID, Name: d.Name, Code: d.Code });
    switch (profileType) {
      case 'Service':
        payload.ServiceParam = {
          AllServices: profile.selectAllServicesCheckBox === true,
          Services: dropdownItems.map((d) => ({ Service: toDictTerm(d), ServiceCode: d.Code })),
        };
        break;
      case 'Specialty':
        payload.SpecialityParam = {
          AllSpecialties: profile.selectAllSpecialitiesCheckBox === true,
          Specialties: dropdownItems.map((d) => ({ Specialty: toDictTerm(d), SpecialtyCode: d.Code })),
        };
        break;
      case 'Provider':
        payload.ProviderParam = {
          AllProviders: profile.includeAllProvidersCheckBox === true,
          Providers: dropdownItems.map((d) => ({ Provider: toDictTerm(d), ProviderCode: d.Code })),
        };
        // Provider also carries its own optional specialty/service filter rows (non-mandatory -
        // see dictionaryRequiredValidator's Provider exemption), mirroring legacy GetTypeData Case 3.
        // "Include all providers" cascades to selectAllServices/SpecialitiesCheckBox (see
        // handleProviderSelection in profile-tab.component.ts), so those flags - not a hardcoded
        // false - must drive AllSpecialties/AllServices here.
        payload.SpecialityParam = {
          AllSpecialties: profile.selectAllSpecialitiesCheckBox === true,
          Specialties: this.extractDictItems(profile.specialty as unknown[], 'specialty').map((s) => ({
            Specialty: toDictTerm(s),
            SpecialtyCode: s.Code,
          })),
        };
        payload.ServiceParam = {
          AllServices: profile.selectAllServicesCheckBox === true,
          Services: this.extractDictItems(profile.services as unknown[], 'service').map((s) => ({
            Service: toDictTerm(s),
            ServiceCode: s.Code,
          })),
        };
        break;
      case 'Provider Group':
        payload.ProviderGrpParam = {
          AllProviderGroups: profile.selectAllProviderGroupsCheckBox === true,
          ProviderGroups: dropdownItems.map((d) => ({ ProviderGroup: toDictTerm(d), ProviderGroupCode: d.Code })),
        };
        break;
      default:
        break;
    }
  }

  // No-op: this form is not saved, so skip dirty state tracking from ModuleComponent
  ngDoCheck(): void {}

  closeForm(): void {
    // Check for unsaved Manual Entry changes regardless of which tab is active —
    // closing/navigating away from any tab must surface the warning.
    if (this.isManualEntryDirty()) {
      this.showCancelWarning();
      return;
    }
    this.performClose();
  }

  private isManualEntryDirty(): boolean {
    // Manual-Entry-specific signals only, so this can be checked from any tab
    // without false positives from Graph/Profile (which share the pill isDirty flag):
    //  - the ManualEntryTab header form group's own controls, and
    //  - the data-entry grids, via a snapshot comparison against the last clean
    //    baseline (open-but-untouched or saved sessions compare equal → not dirty,
    //    edits after a save compare unequal → dirty). This keeps the check correct
    //    regardless of the manualEntrySaved flag timing.
    const meTab = this.theForm.get('ManualEntryTab');
    const headerDirty = meTab?.dirty ?? false;

    // When the user returns from another module on a non-Manual-Entry tab the
    // ManualEntryTab child isn't instantiated yet (its @if block hasn't rendered),
    // so isDataEntryDirty() can't be queried. Fall back to the persisted pill
    // isDirty flag — in this module that flag is only raised by Manual Entry save
    // flows (Graph/Profile don't set it), so it's a safe proxy for unsaved
    // data-entry changes captured before navigating away.
    const gridsDirty = this.manualEntryTabComponent
      ? this.manualEntryTabComponent.isDataEntryDirty()
      : !this.manualEntrySaved && (this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean);

    return headerDirty || gridsDirty;
  }

  private showCancelWarning(): void {
    // Mirror ModuleComponent.cancelForm(): offer all three options — Cancel (stay on
    // the page), Discard Changes (drop edits and close), Save Changes (persist then
    // close). The Manual Entry tab is the only saveable surface here, so Save routes
    // through onManualEntrySave().
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before closing this page?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;

    const ref: BsModalRef<MessageComponent> = this.modalService.show(MessageComponent, modalOptions);

    const subscription = ref.onHidden?.subscribe(() => {
      const choice = ref?.content?.value;
      if (choice === 'Discard') {
        // Drop unsaved edits and leave the page.
        this.manualEntryTabComponent?.resetDataEntry(true);
        this.clearManualEntryForm();
        this.performClose();
      } else if (choice === 'Save') {
        // Persist the Manual Entry changes; onManualEntrySave surfaces its own
        // validation/errors and only closes the page on a successful save.
        this.selectManualEntryTab();
        this.onManualEntrySave(true);
      } else {
        // User cancelled — keep the page open and return the selection to the
        // Manual Entry tab where the unsaved changes live.
        this.selectManualEntryTab();
      }
      subscription?.unsubscribe();
    });
  }

  /** Makes the Manual Entry tab the active selection and restores any deferred state. */
  private selectManualEntryTab(): void {
    if (this.activeTab === 'ManualEntryTab') return;
    this.activeTab = 'ManualEntryTab';
    this.updateMyFooter({ description: this.getTabDescription('ManualEntryTab') });
    this.applyPendingManualEntryRestore();
    this.cd.detectChanges();
  }

  private performClose(): void {
    this.pageCleanup = true;
    this.cachedReportDataTransferState = undefined;
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  private captureReportDataTransferState(): void {
    if (this.reportDataTransferComponent && typeof this.reportDataTransferComponent.getStateForStorage === 'function') {
      this.cachedReportDataTransferState = this.reportDataTransferComponent.getStateForStorage();
    }
  }

  private applyReportDataTransferState(): void {
    if (this.pendingReportDataTransferRestoreTimer !== null) {
      clearTimeout(this.pendingReportDataTransferRestoreTimer);
      this.pendingReportDataTransferRestoreTimer = null;
    }
    this.pendingReportDataTransferRestoreTimer = setTimeout(() => {
      this.pendingReportDataTransferRestoreTimer = null;
      const child = this.reportDataTransferComponent;
      if (!child) return;

      if (this.pendingReportDataTransferReset) {
        // Fresh DataVision hand-off — reset the form; the child's ngOnInit already prefilled the indicator.
        this.pendingReportDataTransferReset = false;
        return;
      }
      if (this.cachedReportDataTransferState && typeof child.applyStoredState === 'function') {
        child.applyStoredState(this.cachedReportDataTransferState);
        this.cd.markForCheck();
      }
    });
  }

  ngOnDestroy(): void {
    // Complete all BehaviorSubjects to prevent memory leaks
    this.placeholderSubjectMap.GraphTab?.facility?.complete();
    this.placeholderSubjectMap.ProfileTab?.facility?.complete();
    this.placeholderSubjectMap.ProfileTab?.provider?.complete();
    this.placeholderSubjectMap.ProfileTab?.specialty?.complete();
    this.placeholderSubjectMap.ProfileTab?.service?.complete();
    this.placeholderSubjectMap.ProfileTab?.providerGroup?.complete();

    // Only clear crosstab service data if explicitly closing (not navigating)
    if (this.pageCleanup) {
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.sidebarService.setCrossTabSidebarStatus(false);
    }

    // Cancel any deferred timers so their callbacks can't fire after teardown
    if (this.afterViewInitTimer !== null) {
      clearTimeout(this.afterViewInitTimer);
      this.afterViewInitTimer = null;
    }
    if (this.pendingManualEntryRestoreTimer !== null) {
      clearTimeout(this.pendingManualEntryRestoreTimer);
      this.pendingManualEntryRestoreTimer = null;
    }
    if (this.pendingReportDataTransferRestoreTimer !== null) {
      clearTimeout(this.pendingReportDataTransferRestoreTimer);
      this.pendingReportDataTransferRestoreTimer = null;
    }

    if (this.reportDataTransferComponent && typeof this.reportDataTransferComponent.getStateForStorage === 'function') {
      this.cachedReportDataTransferState = this.reportDataTransferComponent.getStateForStorage();
    }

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

  /** Pre-fill the Graph tab's Indicator lookup from a DataVision Navigator node hand-off. */
  private prefillGraphIndicator(selectedNode: DatavisionNode): void {
    if (!selectedNode?.Indicator?.OID) return;

    const indicators = this.theForm.get('GraphTab.indicators') as FormArray;
    const dictItem: DictItem = {
      OID: selectedNode.Indicator.OID,
      Name: selectedNode.Indicator.Name || selectedNode.Description || '',
      Code: selectedNode.Indicator.Code || '',
    };
    indicators.at(0)?.patchValue({ SmarTrackRules: dictItem }, { emitEvent: false });
    Object.assign(this.multiSelectData, { indicators: [{ SmarTrackRules: dictItem }] });
  }

  /** Read the DVN hand-off indicator list from router state, tolerating older singular-field payloads. */
  private readHandOffIndicators(state: Record<string, unknown>): DictItem[] {
    const list = state?.indicators as DictItem[] | undefined;
    if (Array.isArray(list) && list.length) {
      return list.filter((i) => i?.OID).map((i) => ({ OID: i.OID, Code: i.Code, Name: i.Name }));
    }
    // Backward compatibility: fall back to the singular fields if an array wasn't provided
    const oid = state?.indicatorOID as number | undefined;
    return oid ? [{ OID: oid, Code: state?.indicatorCode as string, Name: state?.indicatorName as string }] : [];
  }

  /**
   * Pre-fill the Profile tab's Profile type from a DataVision Navigator node hand-off.
   * When the DVN node call already returned indicator details (the profile container's Rate
   * children, or a directly-selected indicator node), those details are known to be correct and are
   * used directly - the Profile field is populated as a display-only hint (via
   * ProfileTabComponent.setProfileNameHint) and the IndicatorProfiles dictionary lookup is skipped
   * entirely, since the DVN node's Indicator.OID belongs to the Indicator dictionary, not
   * IndicatorProfiles, and cannot be used to set the Profile control's value directly.
   * Only when no indicator data at all is available from the node (a plain container with no
   * resolvable Rate child) do we fall back to looking up the derived name against the
   * IndicatorProfiles dictionary to find a matching record's real OID.
   */
  private prefillProfile(
    selectedNode: DatavisionNode,
    derivedProfileName?: string,
    handOffIndicators?: DictItem[]
  ): void {
    if (!selectedNode) return;

    this.profileNameHint = undefined;
    // Prefer the indicators handed off explicitly (a Profile container's Rate children);
    // selectedNode.Indicator is undefined for container nodes, so this is the only source for them.
    const indicators = handOffIndicators?.length
      ? handOffIndicators
      : selectedNode.Indicator?.OID
      ? [selectedNode.Indicator]
      : [];
    this.dvnFallbackIndicators = indicators.length ? indicators : undefined;

    const profileType = this.deriveProfileTypeFromNode();
    this.theForm.get('ProfileTab.profileType')?.setValue(profileType, { emitEvent: false });

    const profileName = derivedProfileName || indicators[0]?.Name || selectedNode.Description;

    // ProfileTabComponent is only resolved once its pane has rendered (after this synchronous
    // ngOnInit pass), so defer setting its selection state and the Profile field's display text.
    setTimeout(() => {
      if (this.profileTabComponent) {
        this.profileTabComponent.selectedProfile = profileType;
        if (profileName) {
          this.profileTabComponent.setProfileNameHint(profileName);
        }
      }
    });

    if (!profileName) return;

    // Indicator details already came from the DVNavNodeGet node - skip the IndicatorProfiles
    // dictionary lookup, clear the Profile field's required validator (no confirmed OID exists),
    // and persist the hint so viewProfile()/buildProfilePayloadForSchedule() build the Indicators
    // payload directly from dvnFallbackIndicators instead of calling SmarTrackCompileIndicatorsGet.
    if (indicators.length) {
      const profileCtrl = this.theForm.get('ProfileTab.profile');
      profileCtrl?.clearValidators();
      profileCtrl?.updateValueAndValidity({ emitEvent: false });
      this.profileNameHint = profileName;
      return;
    }

    this.subSink.sink = this.dictionaryService
      .getDictionary(
        DictionaryEnum.IndicatorProfiles as Dictionary,
        { Input: profileName, SearchColumn: 'Description' },
        false
      )
      .subscribe({
        next: (response) => {
          const matches: DictItem[] = response?.Results?.Dict ?? [];
          const exactMatch = matches.find((m) => m?.Name?.trim().toLowerCase() === profileName.trim().toLowerCase());
          const resolved = exactMatch || (matches.length === 1 ? matches[0] : undefined);

          if (resolved?.OID) {
            this.theForm.get('ProfileTab.profile')?.setValue(resolved);
            if (this.profileTabComponent) {
              this.profileTabComponent.profileChange({ Code: resolved.Code, Name: resolved.Name, OID: resolved.OID });
            }
            this.toastService.genericToast(
              'Notice',
              `Profile "${resolved.Name}" was pre-filled from DataVision Navigator.`,
              'success'
            );
          } else {
            const profileCtrl = this.theForm.get('ProfileTab.profile');
            profileCtrl?.clearValidators();
            profileCtrl?.updateValueAndValidity({ emitEvent: false });
            // Persist the hint text itself (not just the OID-less form value) so it survives a pill switch.
            this.profileNameHint = profileName;
          }
        },
        error: () => {
          this.toastService.genericToast(
            'Notice',
            `Select "${profileName}" in the Profile field to complete the hand-off.`,
            'warning'
          );
        },
      });
  }

  /**
   * DataVision Navigator nodes do not carry a profile-type breakdown (Service/Specialty/etc.),
   * so the hand-off always lands on "Total" and lets the user refine from there.
   */
  private deriveProfileTypeFromNode(): string {
    return 'Total';
  }

  /** logButtonClick - fires an Access audit-log entry for View graph / View profile, independent of
   * subSink (both handlers navigate away right after, and subSink.unsubscribe() on destroy would
   * abort an in-flight request tracked there, surfacing as a spurious CORS/network error).
   * @param functionCode destination function code (GIND/RIND)
   * @param genericOID the current tab's own entity OID (selected indicator/profile), when known */
  private logButtonClick(functionCode: string, genericOID?: number): void {
    const buttonLog = this.accesslogService.setAccessLogAction(AccessLogAction.Access, undefined, GetDefaultAccessLog());
    const patientInfo = this.patientService.getPatient()?.Info;
    buttonLog.GenericID = genericOID ? String(genericOID) : '0';
    buttonLog.EncounterOID = patientInfo?.EncounterOID || 0;
    buttonLog.PatientOID = patientInfo?.PatientOID || 0;
    buttonLog.FunctionCode = functionCode as MidasFunctions;

    this.accesslogService.addAuditLog(buttonLog).subscribe();
  }

  onViewGraph(): void {
    const firstIndicatorOID = (this.theForm.get('GraphTab.indicators') as FormArray)?.value?.find(
      (r: { SmarTrackRules?: { OID?: number } }) => r?.SmarTrackRules?.OID
    )?.SmarTrackRules?.OID;
    this.logButtonClick('GIND', firstIndicatorOID);

    const graphTab = this.theForm.get('GraphTab');
    this.submittedIGForm = true;
    graphTab?.markAllAsTouched();
    if (graphTab.invalid) {
    return;
   }

    const selectAllChecked = graphTab?.get('selectAllFacilitiesCheckBox')?.value === true;
    const facilitiesCtrl = graphTab?.get('facilities');

    // AB#1751606: Check if Employee Health indicators selected (facilities disabled) and no facilities assigned
    const facilitiesDisabled = this.disableLookupMap.GraphTab?.facility === true;
    const facilitiesArray = facilitiesCtrl?.value ?? [];
    const hasValidFacilities = facilitiesArray.some(
      (f: { facility?: { OID?: number } }) => !!f?.facility?.OID
    );

    if (facilitiesDisabled && !hasValidFacilities) {
      // Show "No facilities assigned" modal
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: '',
          message: 'No facilities are assigned to you. Please contact your system administrator',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Ok', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }
          ]
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;
      this.modalService.show(MessageComponent, modalOptions);
      return;
    }

    facilitiesCtrl?.updateValueAndValidity({ emitEvent: false });
    graphTab?.updateValueAndValidity({ emitEvent: false });

    // Check if facilities has duplicate errors
    const facilitiesErrors = facilitiesCtrl?.errors;
    if (facilitiesErrors?.duplicates) {
      return;
    }



    graphTab?.updateValueAndValidity({ emitEvent: false });

    if (graphTab?.invalid) {
      // Re-enable facilities if validation fails
      if (selectAllChecked) {
        facilitiesCtrl?.enable({ emitEvent: false });
      }
      return;
    }

    // Re-enable facilities after successful validation
    if (selectAllChecked) {
      facilitiesCtrl?.enable({ emitEvent: false });
    }

    const graph = this.theForm.get('GraphTab')?.getRawValue();

    const indicators: DictItem[] = (graph.indicators ?? [])
      .filter((r): r is { SmarTrackRules: DictItem } => !!r?.SmarTrackRules?.OID)
      .map((r) => this.mapToDictItem(r.SmarTrackRules));

    const facilitiesSelected: DictItem[] = (graph.facilities ?? [])
      .filter((r): r is { facility: DictItem } => !!r?.facility?.OID)
      .map((r) => this.mapToDictItem(r.facility));
    /* eslint-disable @typescript-eslint/no-unsafe-return */
    const facilities$ = of(facilitiesSelected);

    facilities$.subscribe((facilities) => {
      // Allow proceeding if either "All Facilities" is checked OR individual facilities are selected
      if ((!facilities || facilities.length === 0) && !graph.selectAllFacilitiesCheckBox) {
        return;
      }

      // Close any open crosstab or provider pills before opening the new graph pill
      const crosstabPill = this.openItemsService.getItemByProp('componentKey', 'INDICATOR_GRAPH_CROSSTAB');
      if (crosstabPill && !crosstabPill.isHidden) {
        this.openItemsService.removeItem(crosstabPill.id);
      }

      const providerPill = this.openItemsService.getItemByProp('componentKey', 'INDICATOR_GRAPH_PROVIDER');
      if (providerPill && !providerPill.isHidden) {
        this.openItemsService.removeItem(providerPill.id);
      }

      const buildPayload = {
        Indicators: indicators,
        Facilities: {
          AllFacilities: graph.selectAllFacilitiesCheckBox || false,
          Facilities: facilities,
        },
        Trend: graph.trend,
        ByFiscalYear: graph.referenceByFiscalYear,
        CurrentTypeOID: 0,
        StartDate: graph.startMonth,
        EndDate: graph.endMonth,
        NoofComparisonPeriods: graph.numberOfComparisonYears,
        ProfileType: 'Provider',
        allFacilitiesSelected: graph.selectAllFacilitiesCheckBox,
      } as SmarTrackCompile;
      const pillParams: PillParameter = {
        Name: 'Graph',
        Description: indicators.length === 1 ? indicators[0].Name : '',
        Route: `/reporting/display-graph/${this.functionCode}`,
        componentKey: 'INDICATOR_GRAPH',
      };
      this.saveDataToSessionStorage();
      this.getOrInitializePill(pillParams);
      this.dashboardService.graphPayload$.next(buildPayload);
      this.router.navigate([pillParams.Route]);
    });
  }

  onManualEntrySave(closeAfterSave = false): void {
    this.submittedMEForm = true;
    const meTab = this.theForm.get('ManualEntryTab');
    if (!meTab) return;

    meTab.markAllAsTouched();
    meTab.updateValueAndValidity({ emitEvent: false });

    // Inline errors are surfaced via submittedMEForm on the tab; stop here so the
    // required-field messages render exactly like elsewhere in the application.
    if (!this.isManualEntryFormValid()) return;

    // The grids can only be saved after the user has clicked "Enter values".
    if (!this.manualEntryTabComponent?.showDataEntry) {
      this.toastService.genericToast(
        'Enter values required',
        'Please click "Enter values" and enter the indicator values before saving.',
        'warning'
      );
      return;
    }

    // Block save while any Service/Specialty/Provider dictionary has duplicate
    // entries — the inline "Duplicate entries found" message is surfaced on the tab.
    // Switch to the first sub-tab that has a duplicate so the error is visible even
    // when the user triggered the save from another sub-tab.
    if (this.hasManualEntryDuplicates()) {
      this.manualEntryTabComponent?.focusFirstDuplicateTab();
      return;
    }

    // Legacy parity: if provider values changed, offer to roll them up into the
    // Service/Specialty totals before saving (IndicatorManual.UpdateFromProviders).
    if (this.manualEntryTabComponent.hasProviderValueChanges()) {
      this.confirmUpdateFromProviders(closeAfterSave);
    } else {
      this.saveManualEntry(false, closeAfterSave);
    }
  }

  private confirmUpdateFromProviders(closeAfterSave = false): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Update Values',
        message:
          'Would you like to update the Service and Specialty values from the Provider values? ' +
          'This will replace the existing totals for Service and Specialty if you select Yes.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.save },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const ref: BsModalRef<MessageComponent> = this.modalService.show(MessageComponent, modalOptions);
    const subscription = ref.onHidden?.subscribe(() => {
      // Only proceed if user explicitly clicked a button (not outside click)
      const userResponse = ref?.content?.value;
      if (userResponse === 'Yes' || userResponse === 'No') {
        this.saveManualEntry(userResponse === 'Yes', closeAfterSave);
      }
      subscription?.unsubscribe();
    });
  }

  private saveManualEntry(updateFromProviders: boolean, closeAfterSave = false): void {
    const model: IndicatorManual = this.manualEntryTabComponent.getModel(updateFromProviders);

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.indicatorService.indicatorManualSet(model).subscribe({
      next: () => {
        this.spinner.hide();
        this.toastService.genericToast('Saved', 'Indicator values saved successfully.', 'success');
        const meTab = this.theForm.get('ManualEntryTab');
        meTab?.markAsPristine();
        meTab?.markAsUntouched();
        // Clean, saved state: no unsaved changes and no lingering inline errors.
        this.submittedMEForm = false;
        this.manualEntrySaved = true;
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
        // When the save was triggered from the close dialog's "Save Changes",
        // leave the page now that the changes are safely persisted.
        if (closeAfterSave) {
          this.performClose();
          return;
        }
        // Reload the latest persisted values (IndicatorManualGet) so the screen
        // reflects any server-side rollup from UpdateFromProviders. Legacy parity.
        // markPristineAfter keeps the reloaded data pristine/not-dirty.
        this.loadManualEntryData(true);
      },
      error: () => {
        this.spinner.hide();
        this.toastService.genericToast('Error', 'Failed to save data', 'error');
      },
    });
  }

  isManualEntryFormValid(): boolean {
    const meTab = this.theForm.get('ManualEntryTab');
    if (!meTab) return false;

    const indicator = meTab.get('indicator')?.value;
    const startMonth = meTab.get('startMonth')?.value;
    const allFacilities = meTab.get('selectAllFacilitiesCheckBox')?.value;
    const facility = meTab.get('facility')?.value;

    const hasIndicator = indicator?.OID > 0;
    const hasStartMonth = !!startMonth && !meTab.get('startMonth')?.invalid;
    const hasFacility = allFacilities || facility?.OID > 0;

    return hasIndicator && hasStartMonth && hasFacility;
  }

  /**
   * True when any of the Manual Entry category dictionaries (Service / Specialty /
   * Provider) contains duplicate selections. The noDuplicateValidator on each
   * FormArray drives the inline error; this gate keeps the save blocked.
   */
  private hasManualEntryDuplicates(): boolean {
    const meTab = this.theForm.get('ManualEntryTab');
    if (!meTab) return false;
    return ['Services', 'Specialties', 'Providers'].some((name) => meTab.get(name)?.hasError('duplicates') === true);
  }

  /**
   * Applies a Manual Entry state restore that was deferred because the child
   * ViewChild wasn't ready at ngAfterViewInit (e.g. returning with a different
   * active tab). Runs on the next tick so the tab's child has instantiated.
   */
  private applyPendingManualEntryRestore(): void {
    if (!this.pendingManualEntryRestore) return;
    this.pendingManualEntryRestoreTimer = setTimeout(() => {
      this.pendingManualEntryRestoreTimer = null;
      if (this.pendingManualEntryRestore && typeof this.manualEntryTabComponent?.applyStoredState === 'function') {
        this.manualEntryTabComponent.applyStoredState(this.pendingManualEntryRestore);
        this.pendingManualEntryRestore = null;
        this.cd.detectChanges();
      }
    }, 0);
  }

  onManualEntryEnterValues(): void {
    // Entering values opens a fresh, unsaved data-entry session.
    this.manualEntrySaved = false;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
    this.loadManualEntryData();
  }

  /**
   * Loads any existing manually-entered indicator values for the selected
   * indicator/start month/facility (IndicatorManualGet) and hands them to the
   * manual entry tab to populate the Totals/Service/Specialty/Provider grids.
   * Mirrors the legacy IndicatorFormDataLoad flow.
   */
  private loadManualEntryData(markPristineAfter = false): void {
    const meTab = this.theForm.get('ManualEntryTab');
    if (!meTab) return;

    const indicator = meTab.get('indicator')?.value as DictItem | null;
    const startMonth = meTab.get('startMonth')?.value as string;
    const allFacilities = meTab.get('selectAllFacilitiesCheckBox')?.value as boolean;
    const facility = meTab.get('facility')?.value as DictItem | null;

    const indOID = indicator?.OID ?? 0;
    const facOID = allFacilities ? 0 : facility?.OID ?? 0;
    if (!(indOID > 0) || !startMonth) return;

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.indicatorService.indicatorManualGet(indOID, startMonth, facOID).subscribe({
      next: (model: IndicatorManual) => {
        this.spinner.hide();
        this.manualEntryTabComponent?.applyLoadedData(model);
        // After a save-reload, re-assert the pristine/clean state once the multr
        // rebuild's async form-control changes settle, so the freshly loaded data
        // is not treated as unsaved. Later user edits re-dirty the form normally.
        if (markPristineAfter) {
          setTimeout(() => {
            meTab.markAsPristine();
            meTab.markAsUntouched();
            this.manualEntrySaved = true;
            this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
          });
        }
      },
      error: () => {
        this.spinner.hide();
      },
    });
  }

  onManualEntryDirty(): void {
    // Any change after a save re-arms the unsaved-changes / discard prompt.
    this.manualEntrySaved = false;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
  }

  clearManualEntryForm(): void {
    const meTab = this.theForm.get('ManualEntryTab');
    if (!meTab) return;

    this.submittedMEForm = false;
    this.manualEntryTabComponent?.resetDataEntry(true);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const defaultStartMonth = `${sixMonthsAgo.getMonth() + 1}/${sixMonthsAgo.getFullYear()}`;
    meTab.patchValue({
      indicator: '',
      startMonth: defaultStartMonth,
      selectAllFacilitiesCheckBox: false,
      facility: '',
    });
    meTab.markAsUntouched();
    meTab.markAsPristine();
    // Cleared back to defaults — nothing to discard.
    this.manualEntrySaved = true;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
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
          // Clear profile type storage
          this.profileTypeStorage = this.getInitialProfileTypeStorage();
          // Clear crosstab sidebar state
          this.sidebarService.setCrossTabSidebarStatus(false);
          this.sidebarService.setCrossTabDetails(null);
          this.sidebarService.crossTabCheckedCount.set(0);
          this.profileTabComponent?.resetCrosstabState();
          // Drop the DVN hand-off hint and restore the Profile field's normal validators/lookup
          // (cleared by prefillProfile when no confirmed IndicatorProfiles OID was found) so Clear
          // doesn't leave the field stuck read-only or unvalidated.
          this.profileNameHint = undefined;
          this.dvnFallbackIndicators = undefined;
          const profileCtrl = this.theForm.get('ProfileTab.profile');
          profileCtrl?.setValidators([Validators.required, this.customValidators.dictionaryRequiredValidator()]);
          profileCtrl?.updateValueAndValidity({ emitEvent: false });
          this.profileTabComponent?.setProfileNameHint('');
        },
      },
    };

    const config = tabConfig[this.activeTab];
    if (!config) return;

    if (this.activeTab === 'ProfileTab' && !this.disableAllFacilityCheck) {
      this.theForm.get(this.activeTab).get('selectAllFacilitiesCheckBox').enable();
    }
    this.theForm.get(this.activeTab)?.reset(config.resetValues, { emitEvent: false });

    config.formArrays.forEach(({ path, type }) => {
      this.resetFormArray(this.theForm.get(`${this.activeTab}.${path}`) as FormArray, type);
    });

    config.resetFlags();

    // Clear multiSelectData
    const clearFields =
      this.activeTab === 'ProfileTab'
        ? ['facilities', 'provider', 'specialties', 'Services', 'providerGroups']
        : ['indicators', 'graphFacilities'];
    clearFields.forEach((field) => (this.multiSelectData[field] = []));

    // Clear placeholders
    Object.values(this.placeholderSubjectMap[this.activeTab]).forEach((subj) => subj?.next(''));
    if (this.activeTab === 'ProfileTab' || this.activeTab === 'GraphTab') {
      this.updateFacilityControlls();
    }
    const tab = this.theForm.get(this.activeTab);
    tab?.markAsPristine();
    tab?.markAsUntouched();

    this.theForm.updateValueAndValidity({ emitEvent: true });
    this.cd.markForCheck();
  }

  updateFacilityControlls() {
    // Update Graph and Profile tabs
    if (this.restrictionData) {
      if (this.restrictionData.mbSingleFacility) {
        this.disableAllFacilityCheck = true;
        this.setAndDisableSelectAllFacilitiesGraphProfile();
      } else {
        this.disableAllFacilityCheck = !this.restrictionData.mbHasSecurityForAllFacilities;
      }
    }

    // Update Manual Entry tab (separate security check)
    if (this.restrictionDataManualEntry) {
      if (this.restrictionDataManualEntry.mbSingleFacility) {
        this.disableAllFacilityCheckManualEntry = true;
        this.setAndDisableSelectAllFacilitiesManualEntry();
      } else {
        this.disableAllFacilityCheckManualEntry = !this.restrictionDataManualEntry.mbHasSecurityForAllFacilities;
      }
    }
  }

  setAndDisableSelectAllFacilitiesGraphProfile(): void {
    const profileTab = this.theForm.get('ProfileTab');
    profileTab?.get('selectAllFacilitiesCheckBox')?.setValue(true, { emitEvent: false });
    profileTab?.get('selectAllFacilitiesCheckBox')?.disable({ emitEvent: false });
  }

  setAndDisableSelectAllFacilitiesManualEntry(): void {
    const manualEntryTab = this.theForm.get('ManualEntryTab');
    manualEntryTab?.get('selectAllFacilitiesCheckBox')?.setValue(true, { emitEvent: false });
    manualEntryTab?.get('selectAllFacilitiesCheckBox')?.disable({ emitEvent: false });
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

    // Capture latest crosstab sidebar UI state (form values, expansion, wasSidebarOpen)
    let crossTabComponentState: Record<string, unknown> | undefined;
    if (this.crosstabSidebarComponent?.isDataReady) {
      crossTabComponentState = this.crosstabSidebarComponent.getStateForStorage();
    } else {
      crossTabComponentState = crossTabDetails?.componentState ?? this.theData?.crossTabData?.componentState;
    }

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

        submittedIPForm: this.submittedIPForm,
      },
      crossTabData:
        crossTabDetails?.profileOID || this.theData?.crossTabData?.profileOID
          ? {
              crossTabs: crossTabDetails?.crossTabs || this.theData?.crossTabData?.crossTabs || [],
              profileOID: Number(crossTabDetails?.profileOID || this.theData?.crossTabData?.profileOID),
              profileName: crossTabDetails?.profileName || this.theData?.crossTabData?.profileName,
              checkedCount:
                (crossTabComponentState?.checkedCount as number) ??
                crossTabDetails?.checkedCount ??
                this.theData?.crossTabData?.checkedCount,
              formValues: crossTabDetails?.formValues || this.theData?.crossTabData?.formValues,
              componentState: crossTabComponentState,
            }
          : undefined,
      profileTypeStorage: {
        Service: { ...this.profileTypeStorage.Service },
        Specialty: { ...this.profileTypeStorage.Specialty },
        Provider: { ...this.profileTypeStorage.Provider },
        'Provider Group': { ...this.profileTypeStorage['Provider Group'] },
      },
      // Preserve the Manual Entry tab (header + data-entry grids) across tab/module
      // navigation. Prefer the live child's state; fall back to the last stored
      // snapshot when the child isn't currently instantiated. The parent-owned
      // submitted/saved flags are merged on top of the child snapshot.
      manualEntryData: this.manualEntryTabComponent
        ? {
            ...this.manualEntryTabComponent.getStateForStorage(),
            submittedMEForm: this.submittedMEForm,
            manualEntrySaved: this.manualEntrySaved,
          }
        : this.theData?.manualEntryData,
    };
  }

  protected getDataToStore(): IndicatorStorageEntity {
    this.buildDataForStore();
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      restrictionData: {
        mbSingleFacility: this.restrictionData.mbSingleFacility,
        mbHasSecurityForAllFacilities: this.restrictionData.mbHasSecurityForAllFacilities,
      },
      restrictionDataManualEntry: {
        mbSingleFacility: this.restrictionDataManualEntry.mbSingleFacility,
        mbHasSecurityForAllFacilities: this.restrictionDataManualEntry.mbHasSecurityForAllFacilities,
      },
      activeTab: this.activeTab,
      isSmartMenuCountUpdatedRIND: this.isSmartMenuCountUpdatedRIND,
      isSmartMenuCountUpdatedMIND: this.isSmartMenuCountUpdatedMIND,
      reportDataTransferNode: this.reportDataTransferNode,
      // Preserve the Report Data Transfer tab (form + UI flags) across tab/module navigation.
      // Prefer the live child's snapshot; fall back to the last cached snapshot when the child
      // isn't currently instantiated (returning to the module on a different active tab).
      reportDataTransferState: this.reportDataTransferComponent
        ? this.reportDataTransferComponent.getStateForStorage()
        : this.cachedReportDataTransferState,
      spHasValue: this.spHasValue,
      siteParametersLoaded: this.siteParametersLoaded,
      facilityRestrictionsLoaded: this.facilityRestrictionsLoaded,
      facilityRestrictionsLoadedManualEntry: this.facilityRestrictionsLoadedManualEntry,
      disableLookupMap: this.disableLookupMap,
      facilityCheckStatus: this.saveSelectAllFacilityStatusToStore(),
      graphScheduleSidebarOpen: this.graphScheduleIntendedOpen(),
      profileScheduleSidebarOpen: this.profileScheduleIntendedOpen(),
      graphSchedulePayload: this.scheduleGraphPayload,
      profileSchedulePayload: this.scheduleProfilePayload,
      graphScheduleComponentState: this.graphScheduleReportComponent?.getStateForStorage(),
      profileScheduleComponentState: this.profileScheduleReportComponent?.getStateForStorage(),
      profileNameHint: this.profileNameHint,
      dvnFallbackIndicators: this.dvnFallbackIndicators,
    };
  }
  saveSelectAllFacilityStatusToStore() {
    const control = this.theForm.get('ProfileTab.selectAllFacilitiesCheckBox');
    return {
      value: control.value,
      disabled: control.disabled,
    };
  }
  // Bypass ModuleComponent.getTheDataToStore() which appends fields irrelevant to this search form
  protected getTheDataToStore(): IndicatorStorageEntity {
    return this.getDataToStore();
  }

  private restoreFromStorageIfExists(restoreActiveTab = true, skipGraphIndicatorRestore = false): void {
    const stored = this.getStoredData();
    if (stored) {
      this.assignDataFromStorage(stored, restoreActiveTab, skipGraphIndicatorRestore);
    }
  }

  protected assignDataFromStorage(
    storedData: IndicatorStorageEntity,
    restoreActiveTab = true,
    skipGraphIndicatorRestore = false
  ): void {
    if (!storedData?.theData) return;

    this.theData = storedData.theData;
    if (restoreActiveTab) {
      this.activeTab = storedData.activeTab;
    }
    // Restore the DataVision node so the embedded Report Data Transfer tab keeps its pre-filled indicator.
    // Skip when a fresh router-state override is present (restoreActiveTab === false): the router node
    // is authoritative and already assigned in ngOnInit — otherwise the stale stored node clobbers it.
    if (restoreActiveTab && storedData.reportDataTransferNode) {
      this.reportDataTransferNode = storedData.reportDataTransferNode;
    }
   if (restoreActiveTab && storedData.reportDataTransferState) {
      this.cachedReportDataTransferState = storedData.reportDataTransferState;
      this.applyReportDataTransferState();
    } else if (this.pendingReportDataTransferReset) {
      this.cachedReportDataTransferState = undefined;
      this.applyReportDataTransferState();
    }
    // Restore the Profile field's display-only DVN hand-off hint (no confirmed OID match was found)
    // so it survives a pill switch instead of reverting to blank. ProfileTabComponent resolves only
    // after this synchronous pass, so defer like the initial prefill does.
    if (restoreActiveTab && storedData.profileNameHint) {
      this.profileNameHint = storedData.profileNameHint;
      this.dvnFallbackIndicators = storedData.dvnFallbackIndicators;
      const profileCtrl = this.theForm.get('ProfileTab.profile');
      profileCtrl?.clearValidators();
      profileCtrl?.updateValueAndValidity({ emitEvent: false });
      setTimeout(() => {
        this.profileTabComponent?.setProfileNameHint(storedData.profileNameHint);
      });
    }
    this.functionCode = storedData.functionCode;
    this.isSmartMenuCountUpdatedRIND = storedData.isSmartMenuCountUpdatedRIND ?? false;
    this.isSmartMenuCountUpdatedMIND = storedData.isSmartMenuCountUpdatedMIND ?? false;
    if (storedData.spHasValue !== undefined) {
      this.spHasValue = storedData.spHasValue;
      this.siteParametersLoaded = storedData.siteParametersLoaded ?? true;
    }

    if (storedData.facilityRestrictionsLoaded !== undefined) {
      this.facilityRestrictionsLoaded = storedData.facilityRestrictionsLoaded;
    }

    if (storedData.facilityRestrictionsLoadedManualEntry !== undefined) {
      this.facilityRestrictionsLoadedManualEntry = storedData.facilityRestrictionsLoadedManualEntry;
    }

    // Recalculate disableAllFacilityCheck from stored restriction data
    if (storedData.restrictionData) {
      this.restrictionData = storedData.restrictionData;
      if (this.restrictionData.mbSingleFacility) {
        this.disableAllFacilityCheck = true;
        this.setAndDisableSelectAllFacilitiesGraphProfile();
      } else {
        this.disableAllFacilityCheck = !this.restrictionData.mbHasSecurityForAllFacilities;
      }
    }

    // Also update Manual Entry restrictions from stored state
    if (storedData.restrictionDataManualEntry) {
      this.restrictionDataManualEntry = storedData.restrictionDataManualEntry;
      if (this.restrictionDataManualEntry.mbSingleFacility) {
        this.disableAllFacilityCheckManualEntry = true;
        this.setAndDisableSelectAllFacilitiesManualEntry();
      } else {
        this.disableAllFacilityCheckManualEntry = !this.restrictionDataManualEntry.mbHasSecurityForAllFacilities;
      }
    }

    if (this.activeTab) {
      this.updateMyFooter({ description: this.getTabDescription(this.activeTab) });
    }

    const graphData = this.theData.graphData;
    if (graphData && !skipGraphIndicatorRestore) {
      this.theForm.get('GraphTab')?.patchValue({ ...graphData }, { emitEvent: false });

      Object.assign(this.multiSelectData, {
        indicators: graphData.indicators,
        graphFacilities: graphData.facilities,
      });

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

        this.disableLookupMap.GraphTab.facility = true;
      }

      this.submittedIGForm = graphData.submittedIGForm ?? false;
    }

    const profileData = this.theData.profileData;
    if (profileData) {
      this.theForm.get('ProfileTab')?.patchValue({ ...profileData }, { emitEvent: false });

      Object.assign(this.multiSelectData, {
        facilities: profileData.facilities,
        provider: profileData.provider,
        specialties: profileData.specialty,
        Services: profileData.services,
        providerGroups: profileData.providerGroups,
      });

      const currentProfileType = profileData.profileType;

      const selectAllConfigs: Array<{
        checkbox: boolean | undefined;
        type: 'facility' | 'provider' | 'specialty' | 'service' | 'providerGroup';
      }> = [
        {
          checkbox: profileData.selectAllFacilitiesCheckBox,
          type: 'facility',
        },
        {
          checkbox: profileData.includeAllProvidersCheckBox,
          type: 'provider',
        },
        {
          checkbox:
            currentProfileType === 'Provider'
              ? profileData.includeAllProvidersCheckBox
              : profileData.selectAllSpecialitiesCheckBox,
          type: 'specialty',
        },
        {
          checkbox:
            currentProfileType === 'Provider'
              ? profileData.includeAllProvidersCheckBox
              : profileData.selectAllServicesCheckBox,
          type: 'service',
        },
        {
          checkbox: profileData.selectAllProviderGroupsCheckBox,
          type: 'providerGroup',
        },
      ];

      selectAllConfigs.forEach((config) => {
        if (config.checkbox) {
          this.onSelectAllToggle({
            checked: true,
            tab: 'ProfileTab',
            type: config.type,
          });

          this.disableLookupMap.ProfileTab[config.type] = true;
        } else {
          this.disableLookupMap.ProfileTab[config.type] = false;
        }
      });
      /**
       * Note: when restoring from storage, we want to set the disableLookupMap based on the stored value to ensure the correct enable/disable state of dropdowns, especially for facilities which can be disabled either by user selection or by profile type restrictions. This ensures that if a user had "select all facilities" checked or if the profile type dictates that facilities should be disabled, the form will reflect that state accurately upon restoration.
       */
      if (storedData.disableLookupMap) {
        this.disableLookupMap = storedData.disableLookupMap;
      }
      /**
       * Additionally, we need to restore the enabled/disabled state of the "select all facilities" checkbox itself based on the stored facilityCheckStatus. This is important because the checkbox can be disabled due to profile type restrictions or user selection, and we want to ensure that when restoring, the checkbox reflects the correct state (checked/unchecked and enabled/disabled) as it was when the data was stored.
       */
      if (storedData.facilityCheckStatus) {
        const facilityStatus = storedData.facilityCheckStatus;
        const facilityControl = this.theForm.get('ProfileTab.selectAllFacilitiesCheckBox');
        if (facilityControl) {
          facilityControl.enable({ emitEvent: false });
          facilityControl.setValue(facilityStatus.value, { emitEvent: false });
          setTimeout(() => {
            if (facilityStatus.disabled) {
              facilityControl.disable({ emitEvent: false });
            }
          }, 10);
          facilityControl.updateValueAndValidity({ emitEvent: false });
        }
      }
      this.submittedIPForm = profileData.submittedIPForm ?? false;
    }

    // Restore crosstab data if available (check for profileOID which indicates a profile was selected)
    const crossTabData = this.theData.crossTabData;

    if (crossTabData && crossTabData.profileOID) {
      // Restore the crosstab details to the service
      // The crosstab component will pick this up via its subscription and restore state
      this.sidebarService.setCrossTabDetails({
        crossTabs: crossTabData.crossTabs || [],
        profileOID: Number(crossTabData.profileOID),
        profileName: crossTabData.profileName,
        checkedCount: crossTabData.checkedCount,
        formValues: crossTabData.formValues,
        componentState: crossTabData.componentState,
      });

      // Set the checked count from stored data (prefer componentState value if available)
      const checkedCountToRestore = (crossTabData.componentState?.checkedCount as number) ?? crossTabData.checkedCount;
      if (typeof checkedCountToRestore === 'number') {
        this.sidebarService.crossTabCheckedCount.set(checkedCountToRestore);
      }

      // Reopen the sidebar if it was open when the user navigated away
      if (this.activeTab === 'ProfileTab' && crossTabData.componentState?.wasSidebarOpen) {
        this.sidebarService.setCrossTabSidebarStatus(true);
      }
    }

    // Restore profile type storage if available
    if (this.theData.profileTypeStorage) {
      Object.keys(this.profileTypeStorage).forEach((key) => {
        this.profileTypeStorage[key] = { ...this.profileTypeStorage[key], ...this.theData.profileTypeStorage[key] };
      });
    }

    if (storedData.graphScheduleSidebarOpen) {
      this.scheduleGraphPayload = storedData.graphSchedulePayload ?? null;
      this.graphScheduleRestoredState = storedData.graphScheduleComponentState ?? null;
      this.graphScheduleIntendedOpen.set(true);
      this.pendingGraphScheduleOpen = true;
    }
    if (storedData.profileScheduleSidebarOpen) {
      this.scheduleProfilePayload = storedData.profileSchedulePayload ?? null;
      this.profileScheduleRestoredState = storedData.profileScheduleComponentState ?? null;
      this.profileScheduleIntendedOpen.set(true);
      this.pendingProfileScheduleOpen = true;
    }

    this.cd.detectChanges();
  }

  public saveForm(): void {}

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    const helperText = this.helpDocumentMap[this.activeTab] ?? '';
    this.helpService.loadHelpDocument(helperText);
  }

  /**
     Update a user's SmartMenu count for a function.
     <param name="FuncCode">Function code (e.g. "BBE")</param>
     <returns>n/a</returns>
  */

  private SmartMenuUpdateCount(funCode: MidasFunctions): void {
    this.subSink.sink = this.indicatorService.smartMenuUpdateCount(funCode).subscribe({
      next: (res) => {
        if (funCode === 'MIND') {
          this.isSmartMenuCountUpdatedMIND = true;
        } else if (funCode === 'RIND') {
          this.isSmartMenuCountUpdatedRIND = true;
        }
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

  /**
   * Checks facility restrictions for all tabs with ONE shared API call
   * Makes a single call to indicatorsMaintainedForSingleFacility(), then applies
   * tab-specific security checks (Reporting for Graph/Profile, Entry for Manual Entry)
   */
  private checkAllFacilityRestrictions(): void {
    // Skip if already loaded (both Graph/Profile AND Manual Entry)
    if (this.facilityRestrictionsLoaded && this.facilityRestrictionsLoadedManualEntry) {
      return;
    }

    // Skip if no tabs need checking
    const needsGraphProfile = !this.facilityRestrictionsLoaded;
    const needsManualEntry = this.tabAccess.manualEntry && !this.facilityRestrictionsLoadedManualEntry;

    if (!needsGraphProfile && !needsManualEntry) {
      return;
    }

    // Make ONE API call to check single facility status
    this.subSink.sink = this.indicatorService
      .indicatorsMaintainedForSingleFacility()
      .pipe(
        switchMap((isSingleFacility) => {
          if (isSingleFacility) {
            // Single facility site: all tabs get same restrictions
            if (needsGraphProfile) {
              this.onSelectAllToggle({
                checked: true,
                tab: 'ProfileTab',
                type: 'facility',
                enablefacility: true,
              });
            }
            // Both tabs get same single-facility result
            return of({
              singleFacility: isSingleFacility,
              reportingSecurity: null,
              entrySecurity: null,
            });
          }

          // Multi-facility site: check tab-specific security in parallel
          const checks = [];

          if (needsGraphProfile) {
            checks.push(
              this.coreService.userHasSecurityForFacility('Reporting', 0).pipe(
                map((result) => ({ reportingSecurity: result })),
                catchError(() => of({ reportingSecurity: false }))
              )
            );
          }

          if (needsManualEntry) {
            checks.push(
              this.coreService.userHasSecurityForFacility('Entry', 0).pipe(
                map((result) => ({ entrySecurity: result })),
                catchError(() => of({ entrySecurity: false }))
              )
            );
          }

          // Run security checks in parallel, then merge results
          return forkJoin(checks).pipe(
            map((results) => {
              const merged: { singleFacility: boolean; reportingSecurity: boolean | null; entrySecurity: boolean | null } =
                { singleFacility: false, reportingSecurity: null, entrySecurity: null };
              results.forEach((r) => Object.assign(merged, r));
              return merged;
            })
          );
        }),
        catchError((err) => {
          console.error('Error in facility check:', err);
          return of({
            singleFacility: false,
            reportingSecurity: false,
            entrySecurity: false,
          });
        })
      )
      .subscribe((result) => {
        // Apply restrictions for Graph/Profile tabs
        if (needsGraphProfile) {
          if (result.singleFacility) {
            this.restrictionData.mbSingleFacility = true;
            this.disableAllFacilityCheck = true;
            this.setAndDisableSelectAllFacilitiesGraphProfile();
          } else {
            const reportingSecurity = result.reportingSecurity ?? false;
            this.disableAllFacilityCheck = !reportingSecurity;
            this.restrictionData.mbHasSecurityForAllFacilities = reportingSecurity;
          }
          this.facilityRestrictionsLoaded = true;
        }

        // Apply restrictions for Manual Entry tab
        if (needsManualEntry) {
          if (result.singleFacility) {
            this.restrictionDataManualEntry.mbSingleFacility = true;
            this.disableAllFacilityCheckManualEntry = true;
            const manualEntryTab = this.theForm.get('ManualEntryTab');
            if (manualEntryTab) {
              manualEntryTab.get('selectAllFacilitiesCheckBox')?.setValue(true, { emitEvent: false });
              manualEntryTab.get('selectAllFacilitiesCheckBox')?.disable({ emitEvent: false });
            }
          } else {
            const entrySecurity = result.entrySecurity ?? false;
            this.disableAllFacilityCheckManualEntry = !entrySecurity;
            this.restrictionDataManualEntry.mbHasSecurityForAllFacilities = entrySecurity;
          }
          this.facilityRestrictionsLoadedManualEntry = true;
        }
      });
  }

}
