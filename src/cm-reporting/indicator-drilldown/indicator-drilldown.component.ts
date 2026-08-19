import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { SortEvent } from 'primeng/api';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import {
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncounterItem,
  SmarTrackCompileDrillDownEncounterItems,
  SmarTrackCompileLabels,
  SmarTrackCompileNonPatient,
  SmarTrackCompileProfileType,
  MidasFunctions,
  SmarTrackCompileIDTypes,
  DictTerm,
  DictLookupResults,
  EpisodeLUResults,
  FocusDefnType,
  FunctionLevel,
  HCMService,
  HCMSupportHCMExtendSupportScreen,
  HCMSupportPatientSupportServices,
  PatLUParams,
  PatLUResultsPatient,
  PatLUResultsEncounter,
} from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  EncounterService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  DrilldownContext,
  DrilldownSummary,
  DrilldownSummaryItem,
  IndicatorDrilldownStorageEntity,
} from 'src/cm-model/indicator-drilldown';
import { MidasUser } from 'src/cm-model/user';
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';
import { Navigation } from 'src/cm-core/classes/navigation';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMFunction, CMModuleFunction } from 'src/cm-model/classes/care-management-functions';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { SelectfocusComponent } from 'src/cm-core/modal/selectfocus/selectfocus.component';
import { SupportSiteEpisodeselectComponent } from 'src/cm-core/modal/support-site-episode/supportSiteEpisode.component';
import { Observable, of } from 'rxjs';
import { switchMap, take } from 'rxjs/operators';
import { IndicatorDrilldownTestIds } from './indicator-drilldown.testids';

@Component({
  selector: 'cm-app-indicator-drilldown',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-drilldown.component.html',
  styleUrl: './indicator-drilldown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndicatorDrilldownComponent
  extends OpenComponent<IndicatorDrilldownStorageEntity>
  implements OnInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = IndicatorDrilldownTestIds;


  activeTab = signal<'encounters' | 'nonPatient'>('encounters');

  // Pagination & sort
  pageSize = signal(7);
  currentPage = signal(1);
  sortField = signal('');
  sortOrder = signal(1);

  encounterLabels = signal<SmarTrackCompileLabels[]>([]);
  encounterColumns = computed(() =>
    this.encounterLabels().map((label, index) => ({
      field: String(index),
      header: label.Label || '',
      width: label.Width,
    }))
  );

  nonPatientLabelsSignal = signal<SmarTrackCompileLabels[]>([
    { Label: 'Non-Patient ID' },
    { Label: 'Name' },
    { Label: 'Event date' },
    { Label: 'Date of birth' },
    { Label: 'Age' },
    { Label: 'Sex' },
    { Label: 'Home phone' },
  ]);
  nonPatientColumns = computed(() =>
    this.nonPatientLabelsSignal().map((label, index) => ({
      field: String(index),
      header: label.Label || '',
      width: label.Width,
    }))
  );

  private readonly truncateColumns: Record<string, number> = {
    MRN: 18,
    Name: 18,
    Facility: 25,
  };

  // Known web-supported HCM functions
  private readonly webSupportedFunctions = [
    MidasFunctions.URSH, // Support Service History
    MidasFunctions.URH,  // Concurrent Review History
  ];

  getTruncateLimit(header: string): number {
    return this.truncateColumns[header] || 0;
  }

  summary = signal<DrilldownSummary>({
    indicatorName: '',
    startMonth: '',
    endMonth: '',
    trend: '',
    facilities: [],
    profileDetails: [],
  });

  drillDownResults = signal<SmarTrackCompileDrillDownResults>({});
  encounterItems = signal<SmarTrackCompileEncounterItem[]>([]);

  nonPatients = signal<SmarTrackCompileNonPatient[]>([]);
  selectedIdTypes = signal<DictTerm[]>([]);
  isLoadingIdTypes = signal(false);

  private readonly nonPatientFieldKeys: (keyof SmarTrackCompileNonPatient)[] = [
    'NonPatientID',
    'Name',
    'EventDate',
    'DateOfBirth',
    'Age',
    'Sex',
    'HomePhone',
  ];

  private drilldownService = inject(IndicatorDrilldownService);
  private spinner = inject(NgxSpinnerService);
  private authenticationService = inject(AuthenticationService);
  private coreService = inject(CoreService);
  private lockingService = inject(LockingService);
  private encounterService = inject(EncounterService);
  private toastr = inject(ToastrService);
  private toastService = inject(ToastNotificationService);
  private hcmService = inject(HCMService);

  facilitiesDisplay = computed(() => this.summary().facilities.join(', '));
  showEncountersTab = signal(false);
  showNonPatientTab = signal(false);
  hasEncounters = computed(() => this.showEncountersTab());
  hasNonPatients = computed(() => this.showNonPatientTab());
  isLoadingModules = signal(true); // Start as true to disable buttons on initial render
  hasAvailableModules = computed(() => !this.isLoadingModules() && this.availableModulesCache().length > 0);
  // Enable buttons if modules are configured (even if not web-supported) so toast can display
  hasConfiguredModules = computed(() => {
    if (this.isLoadingModules() || !this.allowedModules()?.trim()) {
      return false;
    }
    const functionCode = this.allowedModules().split(',')[0].trim() as MidasFunctions;

    if (!this.isModuleWebSupported(functionCode)) {
      return true;
    }
    // Check if user has any access to the function
    if (!this.userHasAnyAccessToFunction(functionCode)) {
      return false;
    }

    // For History indicators, check access matrix rules
    const isHistoryIndicator = functionCode === MidasFunctions.URSH || functionCode === MidasFunctions.URH;

    if (isHistoryIndicator) {
      const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
      const hasHistoryAccess = midasUser?.AuthFunctions?.some(f => f?.FuncCode === functionCode) ?? false;
      // If user has History access, check for combined access (disable button)
      if (hasHistoryAccess) {
        const entryCode = functionCode === MidasFunctions.URSH ? MidasFunctions.URSE : MidasFunctions.URE;
        const inquiryCode = functionCode === MidasFunctions.URSH ? MidasFunctions.URSI : MidasFunctions.URI;
        const hasEntryAccess = midasUser?.AuthFunctions?.some(f => f?.FuncCode === entryCode) ?? false;
        const hasInquiryAccess = midasUser?.AuthFunctions?.some(f => f?.FuncCode === inquiryCode) ?? false;
        // Disable if user has History + (Entry or Inquiry) = All Access
        if (hasEntryAccess || hasInquiryAccess) {
          return false;
        }
        // Disable if user has History-only access
        return false;
      }
      // User doesn't have History access - enable if they have Entry or Inquiry
      return true;
    }

    return true;
  });

  hasFunctionAccess = signal<boolean>(false);

  totalEncounterPages = computed(() => this.drillDownResults()?.PageCountEncounters || 0);
  totalNonPatientPages = computed(() => this.drillDownResults()?.PageCountNonPatients || 0);
  activeTotal = computed(() => {
    const pageCount = this.activeTab() === 'encounters' ? this.totalEncounterPages() : this.totalNonPatientPages();
    return pageCount * this.pageSize();
  });

  // Computed signal for available modules with config (cached)
  private availableModulesCache = computed<Array<{ func: CMFunction; config: CMModuleFunction }>>(() => {
    const allowedFunctions = this.allowedModules();
    if (!allowedFunctions?.trim()) {
      return [];
    }

    const modules: Array<{ func: CMFunction; config: CMModuleFunction }> = [];
    const functionCodes = allowedFunctions.split(',').map((f) => f.trim());

    for (const code of functionCodes) {
      if (!this.userHasAnyAccessToFunction(code as MidasFunctions)) {
        continue; // User has no access to this function
      }

      // Try to get config with the indicator's code first
      const config = this.getModuleConfig(code as MidasFunctions);

      if (!config) {
        continue;
      }

      // Create a CMFunction object with the indicator's configured function code
      // This ensures navigation logic uses the correct mode (indicator's requirement, not user's access)
      const func: CMFunction = {
        FunctionCode: code as MidasFunctions,
      };

      modules.push({ func, config });
    }

    return modules;
  });

  payload: SmarTrackCompileDrillDownResults | null = null;
  ddi: SmarTrackCompileDrillDownInput | null = null;
  private drilldownContext: DrilldownContext | null = null;
  allowedModules = signal<string>('');

  private messageRef: BsModalRef;
  private readonly spinnerColor = 'var(--alloy-alias-color-graphic-brand)';
  private navigation: Navigation;
  private modalRef: BsModalRef;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    private route: ActivatedRoute,
    public patientService: PatientService,
    protected helpService: HelpService = null
  ) {
    super(openItemsService, modalService, router);

    this.payload = history.state?.payload ?? null;
    this.ddi = history.state?.ddi ?? null;
    this.drilldownContext = history.state?.drilldownContext ?? null;
  }

  ngOnInit(): void {
    this.patientService.clearPatient();
    this.initializeNavigation();
    const restoredFromStorage = this.initializePageTracking();
    if (!restoredFromStorage) {
      this.loadDrillDownData();
    }
  }

  private initializeNavigation(): void {
    this.navigation = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected initializePageTracking(): boolean {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') || 'CMID';
    const indicatorOID = this.route?.snapshot?.paramMap?.get('IndicatorOID') || '0';
    const profileType = this.route?.snapshot?.paramMap?.get('ProfileType') || 'Total';
    const dates = this.route?.snapshot?.paramMap?.get('Dates') || '';
    const crossTabOID = this.route?.snapshot?.paramMap?.get('CrossTabOID') || '0';

    const componentKey = `${functionCode}|${indicatorOID}|${profileType}|${dates}|${crossTabOID}`;
    const route = `/reporting/indicator-drilldown/${functionCode}/${indicatorOID}/${profileType}/${dates}/${crossTabOID}`;

    const pillParams = {
      Name: 'Indicator Drilldown',
      Description: '',
      Route: route,
      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);
    let restored = false;

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.activeTab.set(storedData.activeTab || 'encounters');
        this.currentPage.set(storedData.currentPage || 1);
        this.pageSize.set(storedData.pageSize || 7);

        if (storedData.payload) {
          this.payload = storedData.payload;
          this.ddi = storedData.ddi || null;
          this.drilldownContext = storedData.drilldownContext || null;
          this.allowedModules.set(storedData.allowedModules || '');
          this.hasFunctionAccess.set(this.checkEntryOrInquiryAccess(storedData.allowedModules || ''));
          this.isLoadingModules.set(false);
          this.drillDownResults.set(storedData.payload);
          this.nonPatients.set(storedData.nonPatients || []);
          this.encounterItems.set(storedData.encounterItems || []);
          this.encounterLabels.set(storedData.encounterLabels || []);
          this.showEncountersTab.set(storedData.showEncountersTab ?? !!storedData.payload?.Encounters?.length);
          this.showNonPatientTab.set(storedData.showNonPatientTab ?? !!storedData.payload?.NonPatients?.length);
          if (storedData.selectedIdTypes) {
            this.selectedIdTypes.set(storedData.selectedIdTypes);
          }
          if (storedData.summary) {
            this.summary.set(storedData.summary);
          }
          this.updateMyFooter({ description: this.summary().indicatorName });
          restored = true;
        }
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });

    return restored;
  }

  protected getDataToStore(): IndicatorDrilldownStorageEntity {
    return {
      activeTab: this.activeTab(),
      currentPage: this.currentPage(),
      pageSize: this.pageSize(),
      payload: this.payload,
      ddi: this.ddi,
      drilldownContext: this.drilldownContext,
      summary: this.summary(),
      encounterItems: this.encounterItems(),
      encounterLabels: this.encounterLabels(),
      nonPatients: this.nonPatients(),
      showEncountersTab: this.showEncountersTab(),
      showNonPatientTab: this.showNonPatientTab(),
      allowedModules: this.allowedModules(),
      selectedIdTypes: this.selectedIdTypes(),
    };
  }

  selectTab(tab: 'encounters' | 'nonPatient'): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
    this.sortField.set('');
    this.sortOrder.set(1);
    this.loadPageData();
  }

  private autoSelectTab(): void {
    if (this.hasEncounters()) {
      this.activeTab.set('encounters');
    } else if (this.hasNonPatients()) {
      this.activeTab.set('nonPatient');
    }
  }

  getNonPatientFieldValue(nonPatient: SmarTrackCompileNonPatient, fieldIndex: number): string {
    const fieldKey = this.nonPatientFieldKeys[fieldIndex];
    return String(nonPatient[fieldKey] || '—');
  }


  /**
   * Gets module configuration for a function code, with fallback to entry code lookup
   * @param functionCode The function code to get config for
   * @returns Module config or null if not found
   */
  private getModuleConfig(functionCode: MidasFunctions): CMModuleFunction | null {
    // Try direct lookup first
    let config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(functionCode);

    // If no config found, try getting via entry code
    if (!config) {
      const entryCode = this.authenticationService.cmFunctions.getEditFromView(functionCode);
      if (entryCode) {
        const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
        config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
      }
    }

    return config || null;
  }

  /**
   * Checks if a module is supported in the web application
   * @param funcCode The function code to check
   * @returns True if module is web-supported, false if desktop-only
   */
  private isModuleWebSupported(funcCode: MidasFunctions): boolean {
    return this.webSupportedFunctions.includes(funcCode) ||
           this.authenticationService.isFunctionSupported(funcCode);
  }

  /**
   * Checks if user has access to a function using worklist pattern
   * Matches the worklist implementation with fallback logic
   * @param funcCode The function code to check
   * @returns The function code user has access to, or null if no access
   */
  private getFunctionCodeWithAccess(funcCode: MidasFunctions): MidasFunctions | null {
    // Pattern from worklist: Check exact function, then view, then edit
    if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(funcCode, true, true)) {
      return funcCode;
    }

    const viewFunc = this.authenticationService.cmFunctions.getViewFromEdit(funcCode);
    if (viewFunc && this.authenticationService.hasFunctionOrWorklistFunctionSecurity(viewFunc as MidasFunctions, true, true)) {
      return viewFunc as MidasFunctions;
    }

    const editFunc = this.authenticationService.cmFunctions.getEditFromView(funcCode);
    if (editFunc) {
      const editFuncSplit = editFunc.split(',')[0] as MidasFunctions;
      if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(editFuncSplit, true, true)) {
        return editFuncSplit;
      }
    }

    return null;
  }

  /**
   * Checks if user has any access to a function (exact, entry, or inquiry)
   * For History indicators, also checks Entry/Inquiry access
   * @param funcCode The function code to check
   * @returns True if user has at least one type of access
   */
  private checkEntryOrInquiryAccess(allowFunction: string): boolean {
    const { hasEntryAccess, hasInquiryAccess } = this.getEntryAndInquiryAccess(allowFunction);
    return hasEntryAccess || hasInquiryAccess;
  }

  private getEntryAndInquiryAccess(allowFunction: string): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
    entryCode: MidasFunctions | null;
    inquiryCode: MidasFunctions | null;
  } {
    if (!allowFunction?.trim()) {
      return { hasEntryAccess: false, hasInquiryAccess: false, entryCode: null, inquiryCode: null };
    }
    const funcCode = allowFunction.split(',')[0].trim() as MidasFunctions;
    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;

    // If funcCode ends with 'I', it's an inquiry code - derive the entry code from it
    const entryCode = funcCode.endsWith('I')
      ? this.authenticationService.cmFunctions.getEditFromView(funcCode)?.split(',')[0]?.trim() as MidasFunctions
      : funcCode;

    const hasEntryAccess = entryCode
      ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === entryCode) ?? false
      : false;

    const inquiryCode = entryCode
      ? this.authenticationService.cmFunctions.getViewFromEdit(entryCode) as MidasFunctions
      : funcCode;
    const hasInquiryAccess = inquiryCode
      ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === inquiryCode) ?? false
      : false;
    return { hasEntryAccess, hasInquiryAccess, entryCode, inquiryCode };
  }

  private userHasAnyAccessToFunction(funcCode: MidasFunctions): boolean {
    // Try standard access check first
    if (this.getFunctionCodeWithAccess(funcCode) !== null) {
      return true;
    }

    // Special handling for History indicators - check if user has Entry/Inquiry access
    const isHistoryIndicator = funcCode === MidasFunctions.URSH || funcCode === MidasFunctions.URH;

    if (isHistoryIndicator) {
      // Check Entry version (URSH → URSE, URH → URE)
      const entryCode = funcCode === MidasFunctions.URSH ? MidasFunctions.URSE : MidasFunctions.URE;
      if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(entryCode, true, true)) {
        return true;
      }

      // Check Inquiry version (URSH → URSI, URH → URI)
      const inquiryCode = funcCode === MidasFunctions.URSH ? MidasFunctions.URSI : MidasFunctions.URI;
      if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(inquiryCode, true, true)) {
        return true;
      }
    }

    return false;
  }
  /**
   * Checks user's access level and adjusts function code based on permissions
   * Handles both downgrade (entry→inquiry) and upgrade (inquiry→entry rights)
   * Special handling for History indicators per access matrix requirements
   * @param originalFuncCode The original function code from the indicator
   * @param accessibleFuncCode The function code the user actually has access to (from getFunctionCodeWithAccess)
   * @returns Object with navigationCode (mode to open), securityCode (permission to validate), canOpen flag, and optional reason
   */
  private checkFunctionAccessAndDowngrade(
    originalFuncCode: MidasFunctions,
    accessibleFuncCode: MidasFunctions
  ): {
    navigationCode: MidasFunctions;
    securityCode: MidasFunctions;
    canOpen: boolean;
    reason?: string
  } {
    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;

    // Special handling for History indicators (URSH, URH)
    const isHistoryIndicator = originalFuncCode === MidasFunctions.URSH || originalFuncCode === MidasFunctions.URH;

    if (isHistoryIndicator) {
      const hasHistoryAccess = midasUser?.AuthFunctions?.some(f => f?.FuncCode === originalFuncCode) ?? false;

      // If user has History access, check if button should be disabled
      if (hasHistoryAccess) {
        const historyInquiryCode = this.authenticationService.cmFunctions.getViewFromEdit(originalFuncCode);
        const historyEntryCode = this.authenticationService.cmFunctions.getEditFromView(originalFuncCode);

        const hasHistoryInquiry = historyInquiryCode
          ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === historyInquiryCode) ?? false
          : false;
        const hasHistoryEntry = historyEntryCode
          ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === historyEntryCode.split(',')[0]) ?? false
          : false;

        // Disable if user has All Access (History + Entry or Inquiry)
        if (hasHistoryEntry || hasHistoryInquiry) {
          return {
            navigationCode: originalFuncCode,
            securityCode: originalFuncCode,
            canOpen: false,
            reason: 'History indicators cannot be opened when user has all access levels'
          };
        }

        // Disable if user has History-only access
        return {
          navigationCode: originalFuncCode,
          securityCode: originalFuncCode,
          canOpen: false,
          reason: 'History indicators cannot be opened with History-only access'
        };
      }

      // User doesn't have History access - proceed with their Entry/Inquiry access normally
      // Fall through to standard logic below
    }

    // Standard logic for non-History indicators (or History indicator with no History access)
    // For Focus modules, validate that original and accessible are the same Focus type
    const originalFocusType = this.authenticationService.isAFocusRule(originalFuncCode);
    const accessibleFocusType = this.authenticationService.isAFocusRule(accessibleFuncCode);

    if (originalFocusType && accessibleFocusType && originalFocusType !== accessibleFocusType) {
      return {
        navigationCode: originalFuncCode,
        securityCode: accessibleFuncCode,
        canOpen: false,
        reason: 'You do not have security to open this encounter.'
      };
    }

    const funcCode = accessibleFuncCode;
    const inquiryFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(funcCode);
    const entryFunctionCode = this.authenticationService.cmFunctions.getEditFromView(funcCode);

    const hasRequestedAccess = midasUser?.AuthFunctions?.some(f => f?.FuncCode === funcCode) ?? false;
    const hasInquiryAccess = inquiryFunctionCode
      ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === inquiryFunctionCode) ?? false
      : false;
    const hasEntryAccess = entryFunctionCode
      ? midasUser?.AuthFunctions?.some(f => f?.FuncCode === entryFunctionCode.split(',')[0]) ?? false
      : false;

    // If user has the exact access requested, use it
    if (hasRequestedAccess) {
      return { navigationCode: funcCode, securityCode: funcCode, canOpen: true };
    }

    // If indicator requires inquiry but user has entry access, allow (entry includes inquiry rights)
    if (!hasRequestedAccess && entryFunctionCode && hasEntryAccess) {
      return {
        navigationCode: funcCode,
        securityCode: entryFunctionCode.split(',')[0] as MidasFunctions,
        canOpen: true
      };
    }

    // If user has entry access, use entry mode (don't pre-downgrade to inquiry)
    // Facility-level restrictions will be handled in openModule's inquiry fallback
    if (hasEntryAccess) {
      const entryCode = entryFunctionCode ? entryFunctionCode.split(',')[0] as MidasFunctions : funcCode;
      return {
        navigationCode: entryCode,
        securityCode: entryCode,
        canOpen: true
      };
    }

    // If indicator requires entry but user only has inquiry access, downgrade to inquiry
    if (!hasRequestedAccess && hasInquiryAccess && inquiryFunctionCode) {
      return { navigationCode: inquiryFunctionCode, securityCode: inquiryFunctionCode, canOpen: true };
    }

    // Return original code (will fail security check)
    return { navigationCode: funcCode, securityCode: funcCode, canOpen: true };
  }

  onOpenEncounter(encounter: SmarTrackCompileEncounterItem): void {
    // Validate encounter data
    if (!encounter?.EncounterLFN || !encounter?.PatientLFN) {
      this.showSecurityWarning('You do not have security to open this encounter.');
      return;
    }

    // Get the original function code from allowedModules (the indicator's code)
    const originalFuncCode = this.allowedModules()?.split(',')[0].trim() as MidasFunctions;

    // Desktop-only check: show toast and exit early
    if (!this.isModuleWebSupported(originalFuncCode)) {
      this.toastService.genericToast('Cannot Open. Only available on desktop app.', '', 'warning');
      return;
    }
    const isHistoryIndicator = originalFuncCode === MidasFunctions.URSH || originalFuncCode === MidasFunctions.URH;
    let accessibleFuncCode = this.getFunctionCodeWithAccess(originalFuncCode);

    // If History indicator and no direct access, check Entry/Inquiry versions
    if (isHistoryIndicator && !accessibleFuncCode) {
      const entryCode = originalFuncCode === MidasFunctions.URSH ? MidasFunctions.URSE : MidasFunctions.URE;
      const inquiryCode = originalFuncCode === MidasFunctions.URSH ? MidasFunctions.URSI : MidasFunctions.URI;
      if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(entryCode, true, true)) {
        accessibleFuncCode = entryCode;
      } else if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(inquiryCode, true, true)) {
        accessibleFuncCode = inquiryCode;
      }
    }

    if (!accessibleFuncCode) {
      this.showSecurityWarning('You do not have security to open this encounter.');
      return;
    }

    // Get modules using the accessible function code (not the original History code)
    const funcCodeForModules = isHistoryIndicator ? accessibleFuncCode : originalFuncCode;

    // Get function and config using the accessible code
    let func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(funcCodeForModules);
    let config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(funcCodeForModules);

    // Fallback if not found
    if (!func) {
      func = { FunctionCode: funcCodeForModules } as CMFunction;
    }

    if (!config) {
      const entryCode = this.authenticationService.cmFunctions.getEditFromView(funcCodeForModules);
      if (entryCode) {
        const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
        config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
      }
    }

    // Check if user needs downgrade to inquiry or access adjustment
    // Pass both original indicator function code and what user has access to
    const { navigationCode, securityCode, canOpen, reason } = this.checkFunctionAccessAndDowngrade(originalFuncCode, accessibleFuncCode);

    // Check if opening is allowed (History indicator access matrix logic)
    if (!canOpen) {
      this.showSecurityWarning(reason || 'You do not have the required access to open this indicator.');
      return;
    }

    // Ensure func has the correct FunctionCode
    if (func.FunctionCode !== navigationCode) {
      // Update function to use the navigation code
      func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(navigationCode);
      if (!func || func.FunctionCode !== navigationCode) {
        func = { FunctionCode: navigationCode } as CMFunction;
      }

      // Get config for navigation code if needed
      if (!config || navigationCode !== accessibleFuncCode) {
        config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(navigationCode);

        if (!config) {
          const entryCode = this.authenticationService.cmFunctions.getEditFromView(navigationCode);
          if (entryCode) {
            const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
            config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
          }
        }
      }
    }

    // Pass the resolved function code (securityCode) to security validation and navigation
    this.openModule(func, config, encounter, securityCode);
  }

  onOpenNonPatient(nonPatient: SmarTrackCompileNonPatient): void {
    // 🔑 Get the original function code from allowedModules (the indicator's code)
    const originalFuncCode = this.allowedModules()?.split(',')[0].trim() as MidasFunctions;

    // Desktop-only check: show toast and exit early
    if (!this.isModuleWebSupported(originalFuncCode)) {
      this.toastService.genericToast('Cannot Open. Only available on desktop app.', '', 'warning');
      return;
    }

    // 🔑 Special handling for History indicators - determine accessible code
    const isHistoryIndicator = originalFuncCode === MidasFunctions.URSH || originalFuncCode === MidasFunctions.URH;
    let accessibleFuncCode = this.getFunctionCodeWithAccess(originalFuncCode);

    // If History indicator and no direct access, check Entry/Inquiry versions
    if (isHistoryIndicator && !accessibleFuncCode) {
      const entryCode = originalFuncCode === MidasFunctions.URSH ? MidasFunctions.URSE : MidasFunctions.URE;
      if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(entryCode, true, true)) {
        accessibleFuncCode = entryCode;
      } else {
        const inquiryCode = originalFuncCode === MidasFunctions.URSH ? MidasFunctions.URSI : MidasFunctions.URI;
        if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(inquiryCode, true, true)) {
          accessibleFuncCode = inquiryCode;
        }
      }
    }

    if (!accessibleFuncCode) {
      this.showSecurityWarning('You do not have security to open this non-patient record.');
      return;
    }
    const funcCodeForModules = isHistoryIndicator ? accessibleFuncCode : originalFuncCode;
    let func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(funcCodeForModules);
    let config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(funcCodeForModules);

    if (!func) {
      func = { FunctionCode: funcCodeForModules } as CMFunction;
    }

    if (!config) {
      const entryCode = this.authenticationService.cmFunctions.getEditFromView(funcCodeForModules);
      if (entryCode) {
        const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
        config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
      }
    }
    const { navigationCode, canOpen, reason } = this.checkFunctionAccessAndDowngrade(originalFuncCode, accessibleFuncCode);
    if (!canOpen) {
      this.showSecurityWarning(reason || 'You do not have the required access to open this indicator.');
      return;
    }

    if (navigationCode !== func.FunctionCode) {
      // User needs different mode - get adjusted function
      func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(navigationCode);
      config = this.getModuleConfig(navigationCode);
      if (!func || func.FunctionCode !== navigationCode) {
        func = { FunctionCode: navigationCode } as CMFunction;
      }
    }

    this.openNonPatientModule(func, config, nonPatient);
  }

  private openNonPatientModule(cmFunction: CMFunction, moduleConfig: CMModuleFunction, nonPatient: SmarTrackCompileNonPatient): void {
    const episodeOID = nonPatient.ModuleLFN || 0;
    const nonPatientName = nonPatient.Name || '';

    // Skip security check for non-patients (same pattern as worklist)
    // Non-patient records don't have encounter-level restrictions
    // Function-level security already validated via access matrix logic
    this.checkAndNavigateNonPatient(cmFunction, moduleConfig, episodeOID, nonPatientName);
  }

  private checkAndNavigateNonPatient(cmFunction: CMFunction, moduleConfig: CMModuleFunction, episodeOID: number, nonPatientName: string): void {
    if (!moduleConfig) {
      this.toastService.genericToast('Module not supported', '', 'warning');
      return;
    }

    // Navigate directly - non-patient navigation doesn't need episode selection complexity
    this.navigateToModule(cmFunction, 0, 0, episodeOID, nonPatientName);
  }

  private openModule(cmFunction: CMFunction, moduleConfig: CMModuleFunction, encounter: SmarTrackCompileEncounterItem, securityCode?: MidasFunctions): void {
    const encounterOID = encounter.EncounterLFN;
    const patientOID = encounter.PatientLFN;

    // Use securityCode for validation (the permission user actually has) or fallback to navigation code
    const codeForSecurity = securityCode || cmFunction.FunctionCode;
    this.openWithPayerCheck(cmFunction, moduleConfig, codeForSecurity, patientOID, encounterOID, securityCode);
  }

  private openWithPayerCheck(
    cmFunction: CMFunction,
    moduleConfig: CMModuleFunction,
    codeForSecurity: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    securityCode?: MidasFunctions
  ): void {
    // For concurrent review: first check patient-level payer restriction, then encounter security
    // Determine if codeForSecurity is already inquiry (ends with 'I') or entry
    const isAlreadyInquiry = (codeForSecurity as string).endsWith('I');
    const entryCode = isAlreadyInquiry
      ? this.authenticationService.cmFunctions.getEditFromView(codeForSecurity)?.split(',')[0] as MidasFunctions
      : codeForSecurity;
    const inquiryCode = isAlreadyInquiry
      ? codeForSecurity
      : this.authenticationService.cmFunctions.getViewFromEdit(codeForSecurity) as MidasFunctions;

    // Determine if this is a Focus module - affects payer restriction handling
    const isFocusModule = this.authenticationService.isAFocusRule(codeForSecurity) !== null;

    // For Focus modules with only entry access (no inquiry), we cannot fall back to inquiry
    const { hasEntryAccess, hasInquiryAccess } = this.getEntryAndInquiryAccess(codeForSecurity);
    const hasOnlyEntryAccess = hasEntryAccess && !hasInquiryAccess;

    // Check patient security: try entry first, then inquiry fallback
    const patientCheck$ = entryCode
      ? this.coreService.userHasSecurityForPatient(entryCode, patientOID).pipe(
          switchMap((entryMessage) => {
            if (!entryMessage) {
              // Entry patient check passed
              return of({ passed: true, useCode: entryCode });
            }else if(entryMessage && isFocusModule && hasOnlyEntryAccess){
              this.showSecurityWarning(entryMessage);
              return of({ passed: false, useCode: null });
            }
            // Entry failed - try inquiry
            if (inquiryCode && this.authenticationService.hasFunctionOrWorklistFunctionSecurity(inquiryCode as MidasFunctions, true, true)) {
              return this.coreService.userHasSecurityForPatient(inquiryCode, patientOID).pipe(
                switchMap((inquiryMessage) => {
                  if (!inquiryMessage) {
                    // Inquiry patient check passed - track which code passed for Focus modules
                    return of({ passed: true, useCode: inquiryCode });
                  }
                  this.showSecurityWarning(inquiryMessage);
                  return of({ passed: false, useCode: null });
                })
              );
            }
            this.showSecurityWarning(entryMessage);
            return of({ passed: false, useCode: null });
          })
        )
      : this.coreService.userHasSecurityForPatient(inquiryCode, patientOID).pipe(
          switchMap((inquiryMessage) => {
            if (!inquiryMessage) {
              return of({ passed: true, useCode: inquiryCode });
            }
            this.showSecurityWarning(inquiryMessage);
            return of({ passed: false, useCode: null });
          })
        );

    this.subSink.sink = patientCheck$
      .subscribe({
        next: (result) => {
          if (!result.passed) return;

          // For Focus modules: use the code that passed patient security for encounter check
          // For other modules: use original behavior (always use original function code)
          if (isFocusModule && result.useCode === inquiryCode) {
            // Focus module: patient-level only passed for Inquiry, use Inquiry for encounter check
            const inquiryFunc = this.authenticationService.cmFunctions.getFavoriteListDataForItem(inquiryCode)
              || { FunctionCode: inquiryCode } as CMFunction;
            this.checkEncounterSecurityWithInquiryFallback(inquiryCode, encounterOID, inquiryFunc, moduleConfig, patientOID, inquiryCode);
          } else {
            // Non-Focus modules OR Focus Entry passed: use original function code for encounter check
            const encounterCode = (securityCode || cmFunction.FunctionCode) as MidasFunctions;
            this.checkEncounterSecurityWithInquiryFallback(encounterCode, encounterOID, cmFunction, moduleConfig, patientOID, securityCode);
          }
        },
        error: () => {
          this.toastService.genericToast('Failed to check security', '', 'error');
        },
      });
  }

  private checkEncounterSecurityWithInquiryFallback(
    codeForSecurity: MidasFunctions,
    encounterOID: number,
    cmFunction: CMFunction,
    moduleConfig: CMModuleFunction,
    patientOID: number,
    securityCode?: MidasFunctions
  ): void {
    this.subSink.sink = this.getEncounterSecurityCheck$(codeForSecurity, encounterOID)
      .subscribe({
        next: (inquiryResponse) => {
          if (!inquiryResponse) return;
          if (inquiryResponse.Message) {
            this.showSecurityWarning(inquiryResponse.Message);
          } else if (inquiryResponse.isInquiry) {
            const inquiryCode = codeForSecurity.endsWith('I') ? codeForSecurity : this.authenticationService.cmFunctions.getViewFromEdit(codeForSecurity) as MidasFunctions;
            const inquiryFunc = this.authenticationService.cmFunctions.getFavoriteListDataForItem(inquiryCode)
              || { FunctionCode: inquiryCode } as CMFunction;
            this.checkAndNavigate(inquiryFunc, moduleConfig, patientOID, encounterOID, inquiryCode);
          } else {
            this.checkAndNavigate(cmFunction, moduleConfig, patientOID, encounterOID, securityCode);
          }
        },
        error: () => {
          this.toastService.genericToast('Failed to check security', '', 'error');
        },
      });
  }

  private getEncounterSecurityCheck$(
    codeForSecurity: MidasFunctions,
    encounterOID: number
  ): Observable<{ Message?: string; isInquiry?: boolean }> {
    // Determine if user has entry, inquiry, or both access for Discharge (DC/DI)
    const isDischargeEntry = codeForSecurity === MidasFunctions.DC;
    const isDischargeInquiry = codeForSecurity === MidasFunctions.DI;
    const isEncounterEntry = codeForSecurity === MidasFunctions.EE;
    const isEncounterInquiry = codeForSecurity === MidasFunctions.EI;

    if (isDischargeEntry || isDischargeInquiry) {
      // For discharge: reuse checkEntryOrInquiryAccess logic to determine access mix.
      // If the user has BOTH entry and inquiry access, fall back to inquiry when entry fails.
      // Otherwise, check only the specific code with no fallback.
      const { hasEntryAccess, hasInquiryAccess, entryCode, inquiryCode } =
        this.getEntryAndInquiryAccess(codeForSecurity);

      if (hasEntryAccess && hasInquiryAccess && entryCode && inquiryCode) {
        return this.coreService.userHasSecurityForEncounter(entryCode, encounterOID, '0').pipe(
          switchMap((entryResponse) => {
            if (!entryResponse?.Message) {
              return of({ isInquiry: false });
            }
            return this.coreService.userHasSecurityForEncounter(inquiryCode, encounterOID, '0').pipe(
              switchMap((inquiryResponse) => {
                if (!inquiryResponse?.Message) {
                  return of({ isInquiry: true });
                }
                return of({ Message: inquiryResponse.Message });
              })
            );
          })
        );
      }

      return this.coreService.userHasSecurityForEncounter(codeForSecurity, encounterOID, '1').pipe(
        switchMap((securityResponse) => {
          if (!securityResponse?.Message) {
            return of({ isInquiry: false });
          }
          return of({ Message: securityResponse.Message });
        })
      );
    }

  if (isEncounterEntry || isEncounterInquiry) {
      // Only entry or only inquiry: check only that specific function code, no fallback
      return this.coreService.userHasSecurityForEncounter(codeForSecurity, encounterOID, '1').pipe(
        switchMap((securityResponse) => {
          if (!securityResponse?.Message) {
            return of({ isInquiry: false });
          }
          return of({ Message: securityResponse.Message });
        })
      );
    }

    // Non-discharge functions: existing behavior
    return this.coreService
      .userHasSecurityForEncounter(codeForSecurity, encounterOID, '0')
      .pipe(
        switchMap((securityResponse) => {
          if (!securityResponse?.Message) {
            return of({ isInquiry: false });
          }

          // Entry check failed - try inquiry fallback
          const inquiryCode = this.authenticationService.cmFunctions.getViewFromEdit(codeForSecurity);
          if (inquiryCode && this.authenticationService.hasFunctionOrWorklistFunctionSecurity(inquiryCode as MidasFunctions, true, true)) {
            return this.coreService.userHasSecurityForEncounter(inquiryCode, encounterOID, '0').pipe(
              switchMap((inquiryResponse) => {
                if (!inquiryResponse?.Message) {
                  return of({ isInquiry: true });
                }
                return of({ Message: inquiryResponse.Message });
              })
            );
          }

          return of({ Message: securityResponse.Message });
        })
      );
  }

  private showSecurityWarning(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: '',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
  }

  private checkAndNavigate(cmFunction: CMFunction, moduleConfig: CMModuleFunction, patientOID: number, encounterOID: number, wlFuncCode?: MidasFunctions): void {
    if (!moduleConfig) {
      this.toastService.genericToast('Module not supported', '', 'warning');
      return;
    }

    // Handle focus study modules
    const isFocusStudy = this.authenticationService.isAFocusRule(cmFunction.FunctionCode as MidasFunctions);
    if (isFocusStudy && moduleConfig.GlobalReference?.includes('MIDFOC')) {
      const functionCode = cmFunction.FunctionCode as MidasFunctions;
      if (functionCode === MidasFunctions.FPRI) {
        return;
      }
      this.openFocusStudy(functionCode, patientOID, encounterOID);
      return;
    }

    // Handle episode-level modules
    if (moduleConfig.FeatureLevel === 'EPI') {
      // Pass the resolved function code (wlFuncCode) for episode operations
      this.handleEpisodeSelection(cmFunction, patientOID, encounterOID, wlFuncCode);
    } else if (cmFunction.FunctionCode === MidasFunctions.DC || cmFunction.FunctionCode === MidasFunctions.DI) {
      // Check if it's an outpatient encounter
      this.checkDischargeOutpatient(cmFunction, patientOID, encounterOID);
    } else {
      // Navigate directly
      this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
    }
  }

  private openFocusStudy(functionCode: MidasFunctions, patientOID: number, encounterOID: number): void {
    const userOID = this.authenticationService.getUser().OID;
    const isInquiry = functionCode === MidasFunctions.FCI || functionCode === MidasFunctions.FPRI;

    const focusType = this.authenticationService.isAFocusRule(functionCode);
    const focusToLevelMap: Record<string, FunctionLevel> = {
      [FocusDefnType.Process]: FunctionLevel.Process,
      [FocusDefnType.Encounter]: FunctionLevel.Encounter,
      [FocusDefnType.Patient]: FunctionLevel.Patient,
    };

    const addlParams = {
      MatchString: '',
      Level: focusToLevelMap[focusType] ?? FunctionLevel.None,
      InquiryMode: isInquiry,
    };

    this.showSpinner();

    const patLookupPayload = {
      FunctionCode: functionCode,
      MaxToReturn: 100,
      PatientOID: patientOID,
      UserOID: userOID,
    };

    this.subSink.sink = this.patientService.lookUp(patLookupPayload).subscribe({
      next: (patResponse) => {
        const selectedPatient = patResponse?.Patients?.[0];
        const selectedEncounter = selectedPatient?.Encounters?.find((enc) => enc.OID === encounterOID) || null;

        this.subSink.sink = this.coreService
          .getEpisodes(functionCode, encounterOID, patientOID, userOID, 0, false, addlParams)
          .subscribe({
            next: (response: EpisodeLUResults) => {
              this.spinner.hide();
              const firstEpisodeFocusOID = response.Episodes?.[0]?.FocusOID || 0;
              const focusDefn: DictTerm = { OID: firstEpisodeFocusOID, Name: '' };

              const modalOptions = Utilities.getModalOptions<SelectfocusComponent>(
                {
                  functioncode: functionCode,
                  focusDefn,
                  focusResults: response,
                  selectedPatient,
                  selectedEncounter: functionCode === MidasFunctions.FEE ? selectedEncounter : null,
                },
                'select-focus-modal'
              );
              this.modalRef = this.modalService.show(SelectfocusComponent, modalOptions);

              const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
                finishedSubscriber.unsubscribe();
                if (this.modalRef?.content?.formResult && this.modalRef.content.formResult !== 'locked') {
                  const episodeOID = this.modalRef.content.formResult.initParams?.EpisodeOID || 0;
                  this.loadFeature(
                    patientOID,
                    encounterOID,
                    episodeOID,
                    focusDefn,
                    functionCode,
                    this.modalRef.content.formResult
                  );
                }
              });
            },
            error: () => {
              this.spinner.hide();
            },
          });
      },
      error: () => {
        this.spinner.hide();
      },
    });
  }

  private loadFeature(
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    focusDefn: DictTerm,
    functionCode: MidasFunctions,
    initializedFocusForm: Record<string, unknown>
  ): void {
    this.navigation.navigate(
      functionCode,
      patientOID,
      encounterOID,
      episodeOID,
      '',
      null,
      null,
      initializedFocusForm,
      focusDefn?.OID || 0
    );
  }

  private handleEpisodeSelection(cmFunction: CMFunction, patientOID: number, encounterOID: number, wlFuncCode?: MidasFunctions): void {
    const funcCodeForEpisodes = wlFuncCode || cmFunction.FunctionCode;
    const isSupportService =
      funcCodeForEpisodes === MidasFunctions.URSE ||
      funcCodeForEpisodes === MidasFunctions.URSI ||
      funcCodeForEpisodes === MidasFunctions.URSH;

    if (isSupportService) {
      this.handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      return;
    }

    const isConcurrentReview =
      funcCodeForEpisodes === MidasFunctions.URE ||
      funcCodeForEpisodes === MidasFunctions.URI ||
      funcCodeForEpisodes === MidasFunctions.CDIE ||
      funcCodeForEpisodes === MidasFunctions.CDII;

    this.showSpinner();

    this.subSink.sink = this.coreService
      .getEpisodes(
        funcCodeForEpisodes,
        encounterOID,
        patientOID,
        this.authenticationService.getUser().OID,
        0,
        false,
        {}
      )
      .subscribe({
        next: (response: EpisodeLUResults) => {
          const enrichedResult = this.enrichEpisodesForIndicator(response, isConcurrentReview ? 'SubLFN1' : 'EpisodeLFN');

          if (enrichedResult.Episodes?.length > 0) {
            // Fetch patient/encounter data for modal (matching worklist pattern)
            const payload: PatLUParams = {
              FunctionCode: funcCodeForEpisodes,
              MaxToReturn: 100,
              PatientOID: patientOID,
              UserOID: this.authenticationService.getUser().OID,
            };

            this.subSink.sink = this.patientService.lookUp(payload).subscribe({
              next: (patientResponse) => {
                this.spinner.hide();
                const patient = patientResponse.Patients?.[0] ?? null;
                const encounter = patient?.Encounters?.find((enc) => enc.OID === encounterOID) ?? null;

                // Override episodeResult.FunctionCode to match the resolved function code
                const episodeResultWithCorrectCode = { ...enrichedResult, FunctionCode: cmFunction.FunctionCode };

                // Show episode selection modal with full patient and encounter objects
                this.showEpisodeSelectionModal(episodeResultWithCorrectCode, cmFunction, patientOID, encounterOID, '', patient, encounter);
              },
              error: () => {
                this.spinner.hide();
                this.toastService.genericToast('Failed to fetch patient data', '', 'error');
              },
            });
          } else {
            // No episodes - open with episodeOID = 0
            this.spinner.hide();
            this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
          }
        },
        error: () => {
          this.spinner.hide();
          this.toastService.genericToast('Failed to fetch episodes', '', 'error');
        },
      });
  }

  private handleSupportServiceEpisodeSelection(cmFunction: CMFunction, patientOID: number, encounterOID: number): void {
    this.showSpinner();

    // Fetch HCM Support Services for this encounter in inquiry mode to avoid acquiring a lock
    // The navigation will acquire its own lock when actually opening the form
    this.subSink.sink = this.hcmService
      .getHCMSupport(encounterOID, 0, true)
      .subscribe({
        next: (response: HCMSupportHCMExtendSupportScreen) => {
          if (response?.Data?.PatientSupportServices && response.Data.PatientSupportServices.length > 0) {
            // Filter support services based on indicator's episode list
            const filteredSupportServices = this.enrichSupportServicesForIndicator(
              response.Data.PatientSupportServices,
              encounterOID
            );

            if (filteredSupportServices.length > 0) {
              // Has existing support services - fetch patient/encounter for modal, then show selection
              const payload: PatLUParams = {
                FunctionCode: cmFunction.FunctionCode,
                MaxToReturn: 100,
                PatientOID: patientOID,
                UserOID: this.authenticationService.getUser().OID,
              };

              this.subSink.sink = this.patientService.lookUp(payload).subscribe({
                next: (patientResponse) => {
                  this.spinner.hide();
                  const patient = patientResponse.Patients?.[0] ?? null;
                  const encounter = patient?.Encounters?.find((enc) => enc.OID === encounterOID) ?? null;
                  // Show Support Services episode selection modal with filtered episodes
                  const modalOptions = Utilities.getModalOptions<SupportSiteEpisodeselectComponent>(
                    {
                      functionCode: cmFunction.FunctionCode,
                      episoderesult: filteredSupportServices,
                      patient,
                      encounter,
                    },
                    'indicator-support-service-modal'
                  );

                const episodeSelectRef = this.modalService.show(SupportSiteEpisodeselectComponent, modalOptions);
                const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
                  finishedSubscriber.unsubscribe();

                  if (episodeSelectRef?.content?.formResult) {
                    if (episodeSelectRef.content.formResult === 'NEW') {
                      // User clicked "New" button - navigate without navParams (matching worklist)
                      this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
                    } else if (typeof episodeSelectRef.content.formResult !== 'string') {
                      // User selected an existing support service entry - pass episodeOID in navParams
                      const selectedEpisodeOID = episodeSelectRef.content.formResult?.OID ?? 0;
                      this.navigateToSupportServiceModule(cmFunction, patientOID, encounterOID, selectedEpisodeOID);
                    }
                  }
                });
              }
            });
            } else {
              // No matching support services for this indicator - open directly to create new
              this.spinner.hide();
              this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
            }
          } else {
            // No existing support services - open directly without navParams (matching worklist)
            this.spinner.hide();
            this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
          }
        }
      });
  }

  private showEpisodeSelectionModal(
    episodeResult: EpisodeLUResults,
    cmFunction: CMFunction,
    patientOID: number,
    encounterOID: number,
    nonpatientName: string,
    patient?: PatLUResultsPatient,
    encounter?: PatLUResultsEncounter
  ): void {
    const isNonPatient = !!nonpatientName;

    // From indicator drilldown: Add button disabled except for Concurrent Review Entry mode
    // Use full patient and encounter objects fetched from API (worklist pattern)
    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResult,
        encounter: encounter ?? null,
        patient: patient ?? null,
        nonpatient: isNonPatient ? { NonPatientName: nonpatientName } : null,
        toggleformsflag: isNonPatient,
        isSearchyByQMNo: false,
      },
      'episode-search-form'
    );

    // Set inquiry mode based on function code (same pattern as patientlookup)
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    cmFunction.FunctionCode.endsWith('I')
      ? this.patientService.InquiryValue.next(true)
      : this.patientService.InquiryValue.next(false);

    const episodeModal = this.modalService.show(EpisodeselectComponent, modalOptions);

    // Extract nonPatientName from modal content (same pattern as patientlookup)
    let extractedNonPatientName = nonpatientName || '0';
    if (episodeModal.content.nonpatient && episodeModal.content.nonpatient.NonPatientName) {
      extractedNonPatientName = episodeModal.content.nonpatient.NonPatientName;
    }

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();

      if (episodeModal.content.formResult) {
        if (episodeModal.content.formResult === 'NEW') {
          // User clicked "New" button
          this.navigateToModule(cmFunction, patientOID, encounterOID, 0, extractedNonPatientName);
        } else {
          // User selected an existing episode
          const episodeOID =
            typeof episodeModal.content.formResult !== 'string' ? episodeModal.content.formResult?.OID ?? 0 : 0;
          this.navigateToModule(cmFunction, patientOID, encounterOID, episodeOID, extractedNonPatientName);
        }
      }
      // User cancelled - do nothing
    });
  }

  /**
   * Generic method to filter items based on indicator's episode list
   * @param encounterOID The encounter OID to match against indicator data
   * @param indicatorFieldKey The field key to extract from indicator episodes ('EpisodeLFN' or 'SubLFN1')
   * @returns Set of episode OIDs from the indicator payload
   */
  private getIndicatorEpisodeOIDSet(encounterOID: number, indicatorFieldKey: 'EpisodeLFN' | 'SubLFN1'): Set<number> | null {
    const encounter = this.payload?.Encounters?.find((enc) => enc.EncounterLFN === encounterOID);
    if (!encounter?.Episodes?.length) {
      return null;
    }

    const indicatorOIDSet = new Set<number>(
      encounter.Episodes.map((ep) => ep[indicatorFieldKey]).filter((oid): oid is number => oid != null && oid !== 0)
    );

    return indicatorOIDSet.size > 0 ? indicatorOIDSet : null;
  }

  private enrichEpisodesForIndicator(episodeResult: EpisodeLUResults, indicatorFieldKey: 'EpisodeLFN' | 'SubLFN1' = 'EpisodeLFN'): EpisodeLUResults {
    if (!episodeResult.Episodes?.length || !episodeResult.EncounterOID) {
      return episodeResult;
    }

    const indicatorOIDSet = this.getIndicatorEpisodeOIDSet(episodeResult.EncounterOID, indicatorFieldKey);
    if (!indicatorOIDSet) {
      return episodeResult;
    }

    // Filter with Set lookup - O(n) instead of O(n*m)
    const filteredEpisodes = episodeResult.Episodes.filter((ep) => indicatorOIDSet.has(ep.OID));

    // Only create new object if episodes were actually filtered
    if (filteredEpisodes.length === episodeResult.Episodes.length) {
      return episodeResult;
    }

    return { ...episodeResult, Episodes: filteredEpisodes };
  }

  /**
   * Filters Support Services episodes based on indicator's episode list
   * Support Services store episode OID in SubLFN1 field of the indicator payload
   * @param supportServices Array of support service episodes from HCM API
   * @param encounterOID The encounter OID to match against indicator data
   * @returns Filtered array of support services that match the indicator's episodes
   */
  private enrichSupportServicesForIndicator(supportServices: HCMSupportPatientSupportServices[], encounterOID: number): HCMSupportPatientSupportServices[] {
    if (!supportServices?.length || !encounterOID) {
      return supportServices || [];
    }

    const indicatorOIDSet = this.getIndicatorEpisodeOIDSet(encounterOID, 'SubLFN1');
    if (!indicatorOIDSet) {
      return supportServices;
    }

    // Filter support services to only those matching indicator's episode list
    return supportServices.filter((service) => service?.OID && indicatorOIDSet.has(service.OID));
  }

  private checkDischargeOutpatient(cmFunction: CMFunction, patientOID: number, encounterOID: number): void {
    this.subSink.sink = this.encounterService.isDischargeTypeOutpatient(encounterOID).subscribe({
      next: (isOutpatient) => {
        if (isOutpatient) {
          this.showSecurityWarning('You cannot use the Discharge function with an outpatient encounter type.');
        } else {
          this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
        }
      },
      error: () => {
        this.toastService.genericToast('Failed to check encounter type', '', 'error');
      },
    });
  }

  private navigateToModule(
    cmFunction: CMFunction,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    nonpatientName = ''
  ): void {
    this.navigation.navigate(
      cmFunction.FunctionCode,
      patientOID,
      encounterOID,
      episodeOID,
      nonpatientName,
      null, // messageRef
      null, // modalRef
      {}, // navParams
      0 // formOID
    );
  }

  private navigateToSupportServiceModule(
    cmFunction: CMFunction,
    patientOID: number,
    encounterOID: number,
    episodeOID: number
  ): void {
    // For Support Services (URSE), pass episodeOID in navParams (matching worklist pattern)
    const navParams = episodeOID ? { episodeOID } : {};
    this.navigation.navigate(
      cmFunction.FunctionCode,
      patientOID,
      encounterOID,
      0, // episodeOID parameter is 0 for URSE
      '', // nonpatientName
      null, // messageRef
      null, // modalRef
      navParams,
      0 // formOID
    );
  }

  private showSpinner(): void {
    this.spinner.show(undefined, { color: this.spinnerColor });
  }

  exportToExcel(): void {
    if (this.activeTab() === 'encounters') {
      this.exportEncountersToExcel();
    } else {
      this.exportNonPatientsToExcel();
    }
  }

  private fetchAllEncounters(): Promise<SmarTrackCompileEncounterItem[]> {
    if (!this.payload) {
      return Promise.resolve<SmarTrackCompileEncounterItem[]>([]);
    }

    const totalPages = this.totalEncounterPages();

    // If only 1 page, return current data
    if (totalPages <= 1) {
      return Promise.resolve(this.encounterItems());
    }

    // Fetch all pages
    return new Promise((resolve) => {
      const allEncounters: SmarTrackCompileEncounterItem[] = [];
      let pagesLoaded = 0;

      for (let page = 1; page <= totalPages; page++) {
        const ddiWithPage: SmarTrackCompileDrillDownInput = {
          ...this.ddi,
          CurPage: page,
          PageSize: this.pageSize(),
        };

        this.subSink.sink = this.drilldownService.getDrillDownResults(ddiWithPage).subscribe({
          next: (result: SmarTrackCompileDrillDownResults) => {
            if (result?.Encounters?.length) {
              const objIDs = this.selectedIdTypes().length > 0
                ? { Types: this.selectedIdTypes() }
                : undefined;

              const payload = objIDs
                ? { objDD: result, objIDs }
                : { objDD: result };

              this.subSink.sink = this.drilldownService.getEncounters(payload).subscribe({
                next: (encounterResults) => {
                  allEncounters.push(...(encounterResults?.EncounterItems || []));
                  pagesLoaded++;
                  if (pagesLoaded === totalPages) {
                    resolve(allEncounters);
                  }
                },
              });
            } else {
              pagesLoaded++;
              if (pagesLoaded === totalPages) {
                resolve(allEncounters);
              }
            }
          },
        });
      }
    });
  }

  private fetchAllNonPatients(): Promise<SmarTrackCompileNonPatient[]> {
    if (!this.payload) {
      return Promise.resolve<SmarTrackCompileNonPatient[]>([]);
    }

    const totalPages = this.totalNonPatientPages();

    // If only 1 page, return current data
    if (totalPages <= 1) {
      return Promise.resolve(this.nonPatients());
    }

    return new Promise((resolve) => {
      const allNonPatients: SmarTrackCompileNonPatient[] = [];
      let pagesLoaded = 0;

      for (let page = 1; page <= totalPages; page++) {
        const ddiWithPage: SmarTrackCompileDrillDownInput = {
          ...this.ddi,
          CurPage: page,
          PageSize: this.pageSize(),
        };

        this.subSink.sink = this.drilldownService.getDrillDownResults(ddiWithPage).subscribe({
          next: (result) => {
            allNonPatients.push(...(result?.NonPatients || []));
            pagesLoaded++;
            if (pagesLoaded === totalPages) {
              resolve(allNonPatients);
            }
          },
        });
      }
    });
  }

  private exportEncountersToExcel(): void {
    this.fetchAllEncounters().then((allEncounters) => {
      if (!allEncounters.length) return;

      // Build CSV with headers
      const headers = this.encounterColumns().map((col) => col.header);
      const csvRows: string[] = [headers.join(',')];

      // Add data rows using ALL encounters
      allEncounters.forEach((encounter) => {
        const displayData = encounter.DisplayData || [];
        const values = displayData.map((data) => {
          const value = data.DisplayText || '';
          return this.escapeCsvValue(value);
        });
        csvRows.push(values.join(','));
      });

      const csv = csvRows.join('\r\n');
      const fileName = `${this.summary().indicatorName}_Encounters` || 'Indicator_Drilldown_Encounters';
      this.downloadCsv(csv, fileName);
    });
  }

  private exportNonPatientsToExcel(): void {
    this.fetchAllNonPatients().then((allNonPatients) => {
      if (!allNonPatients.length) return;

      // Build CSV with headers
      const headers = this.nonPatientColumns().map((col) => col.header);
      const csvRows: string[] = [headers.join(',')];

      // Add data rows using ALL non-patients
      allNonPatients.forEach((nonPatient) => {
        const values = this.nonPatientFieldKeys.map((key) => {
          const value = String(nonPatient[key] || '');
          return this.escapeCsvValue(value);
        });
        csvRows.push(values.join(','));
      });

      const csv = csvRows.join('\r\n');
      const fileName = `${this.summary().indicatorName}_Non_Patients` || 'Indicator_Drilldown_Non_Patients';
      this.downloadCsv(csv, fileName);
    });
  }

  private escapeCsvValue(value: string): string {
    // Escape values containing commas, quotes, or newlines
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return '"' + value.replace(/"/g, '""') + '"';
    }
    return value;
  }

  private downloadCsv(csv: string, fileName: string): void {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', fileName + '.csv');
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  }

  copyAsText(): void {
    if (this.activeTab() === 'encounters') {
      this.copyEncountersAsText();
    } else {
      this.copyNonPatientsAsText();
    }
  }

  private copyEncountersAsText(): void {
    this.fetchAllEncounters().then((allEncounters) => {
      if (!allEncounters.length) return;

      const summaryData = this.summary();

      // Build summary section
      const summaryLines = [
        `Indicator: ${summaryData.indicatorName}`,
        `Start Month: ${summaryData.startMonth}`,
        `End Month: ${summaryData.endMonth}`,
        `Trend: ${summaryData.trend}`,
        `Facilities: ${this.facilitiesDisplay()}`,
        `Total Records: ${allEncounters.length}`,
        '', // Empty line separator
      ];

      // Build table header
      const headerParts = this.encounterColumns().map((col) => col.header);
      const header = headerParts.join('\t');

      // Build table data rows dynamically using column definitions
      const dataRows = allEncounters.map((encounter) => {
        const displayData = encounter.DisplayData || [];
        const parts = displayData.map((data) => data.DisplayText || '');
        return parts.join('\t');
      });

      // Combine summary and table
      const text = [...summaryLines, header, ...dataRows].join('\n');
      navigator.clipboard.writeText(text).then(
        () => {
          this.toastService.genericToast('Data copied as text', 'You can now paste it anywhere you need.', 'success');
        },
        (err) => {
          console.error('Failed to copy data:', err);
          this.toastService.genericToast('Failed to copy data as text', 'Please try again.', 'error');
        }
      );
    });
  }

  private copyNonPatientsAsText(): void {
    this.fetchAllNonPatients().then((allNonPatients) => {
      if (!allNonPatients.length) return;

      const summaryData = this.summary();

      // Build summary section
      const summaryLines = [
        `Indicator: ${summaryData.indicatorName}`,
        `Start Month: ${summaryData.startMonth}`,
        `End Month: ${summaryData.endMonth}`,
        `Trend: ${summaryData.trend}`,
        `Facilities: ${this.facilitiesDisplay()}`,
        `Total Records: ${allNonPatients.length}`,
        '', // Empty line separator
      ];

      // Build table header
      const headerParts = this.nonPatientColumns().map((col) => col.header);
      const header = headerParts.join('\t');

      // Build table data rows dynamically using column definitions
      const dataRows = allNonPatients.map((nonPatient) => {
        const parts = this.nonPatientFieldKeys.map((key) => String(nonPatient[key] || ''));
        return parts.join('\t');
      });

      // Combine summary and table
      const text = [...summaryLines, header, ...dataRows].join('\n');
      navigator.clipboard.writeText(text).then(
        () => {
          this.toastService.genericToast('Data copied to clipboard', '', 'success');
        },
        (err) => {
          console.error('Failed to copy data:', err);
          this.toastService.genericToast('Failed to copy data', '', 'error');
        }
      );
    });
  }

  chooseIdTypes(): void {
    if (!this.ddi) {
      return;
    }
    const facilityOid = this.ddi.EncFacility?.OID ?? 0;

    this.isLoadingIdTypes.set(true);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.drilldownService.getIdTypes(facilityOid).subscribe({
      next: (response: SmarTrackCompileIDTypes) => {
        this.isLoadingIdTypes.set(false);
        this.spinner.hide();

        if (response?.Types && response.Types.length > 0) {
          this.openIdTypesModal(response.Types);
        } else {
          console.warn('No ID types available');
        }
      },
      error: (error) => {
        this.isLoadingIdTypes.set(false);
        this.spinner.hide();
        console.error('Error fetching ID types:', error);
      }
    });
  }

  private openIdTypesModal(idTypes: DictTerm[]): void {
    const lookupData: DictLookupResults = {
      Title: 'ID Type',
      ColumnHeaders: ['Code', 'Description'],
      ColumnWidths: [150, 300],
      Results: idTypes,
      PageCount: 0,
      NumResults: idTypes.length,
      CurrentPage: 1,
      WorkID: null
    };

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        title: 'Select ID Type',
        fieldLabelText: 'Choose ID Types to Display',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        localDataSearch: true,
        data: lookupData,
        ignoreList: []  // Don't use ignoreList - it makes items unchangeable
      },
      'dictionary-lookup-modal',
      false
    );

    this.modalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    // Pre-select currently selected ID types AFTER modal opens
    setTimeout(() => {
      if (this.modalRef?.content) {
        const modalContent = this.modalRef.content;
        const currentSelections = this.selectedIdTypes();

        // Populate the modal's allPageSelections Map with current selections
        currentSelections.forEach(idType => {
          const matchingItem = idTypes.find(t => t.OID === idType.OID);
          if (matchingItem) {
            modalContent.allPageSelections.set(matchingItem.OID, { ...matchingItem, selected: true });
          }
        });

        // Restore selections to update checkbox states
        if (modalContent.restorePageSelections) {
          modalContent.restorePageSelections();
        }
      }
    }, 0);

    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (this.modalRef?.content?.selectedData && !this.modalRef.content.isClosedByXButton) {
        const newSelections = this.modalRef.content.selectedData as DictTerm[];
        this.applyIdTypeSelection(newSelections);
      }
    });
  }

  private applyIdTypeSelection(selectedTypes: DictTerm[]): void {
    if (!this.payload) {
      console.error('Payload not available');
      return;
    }

    this.selectedIdTypes.set(selectedTypes);

    const objIDs: SmarTrackCompileIDTypes = {
      Types: selectedTypes
    };

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.subSink.sink = this.drilldownService.getEncounters({
      objDD: this.payload,
      objIDs
    }).subscribe({
      next: (encounterResults: SmarTrackCompileDrillDownEncounterItems) => {
        this.encounterItems.set(encounterResults?.EncounterItems || []);
        this.encounterLabels.set(encounterResults?.Labels || []);
        // Update stored ID types from API response
        if (encounterResults?.IDTypes?.Types) {
          this.selectedIdTypes.set(encounterResults.IDTypes.Types);
        }
        this.spinner.hide();
        this.currentPage.set(1); // Reset to first page
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error loading encounters with ID types:', error);
      }
    });
  }

  loadHelpDocument(): void {
    const helpTopic =
      this.drilldownContext?.source === 'graph'
        ? 'Drilling_Down_to_Encounter_or_Non-patient_Data_graphs'
        : 'Drilling_Down_to_Encounter_or_Non-patient_Data_profiles';
    this.helpService.loadHelpDocument(helpTopic);
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
    this.pageSize.set(event.detail.pageSize);
    this.loadPageData();
  }

  onCustomSort(event: SortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    const colIndex = Number(event.field);
    const isNonPatient = this.activeTab() === 'nonPatient';
    const isDateString = (val: string): boolean => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val.trim());
    const fieldKey = isNonPatient ? this.nonPatientFieldKeys[colIndex] : null;
    const getValue = (row: SmarTrackCompileEncounterItem | SmarTrackCompileNonPatient): string => isNonPatient
      ? String((row as SmarTrackCompileNonPatient)[fieldKey as keyof SmarTrackCompileNonPatient] || '')
      : ((row as SmarTrackCompileEncounterItem).DisplayData?.[colIndex]?.DisplayText || '');
    const isDate = event.data.some(row => isDateString(getValue(row)));

    event.data.sort((a, b) => {
      const valA = getValue(a);
      const valB = getValue(b);
      if (isDate) {
        const dateA = new Date(valA).getTime();
        const dateB = new Date(valB).getTime();
        if (!isNaN(dateA) && !isNaN(dateB)) {
          return event.order * (dateA - dateB);
        }
      }
      return event.order * valA.toLowerCase().localeCompare(valB.toLowerCase());
    });
  }

  private readonly profileTypeDisplayNames: Record<string, string> = {
    [SmarTrackCompileProfileType.Provider]: 'Provider',
    [SmarTrackCompileProfileType.ProviderGroup]: 'Provider group',
    [SmarTrackCompileProfileType.Specialty]: 'Specialty',
    [SmarTrackCompileProfileType.Service]: 'Service',
    [SmarTrackCompileProfileType.Crosstab]: 'Crosstab',
  };

  private buildSummaryFromDdi(): void {
    if (!this.ddi) return;

    const indicatorName = this.ddi.EncIndicator?.Name || '';
    const facilityName = this.ddi.EncFacility?.Name || this.drilldownContext?.facilityName || '';
    const profileType = this.ddi.ProfileType;
    const profileDetails: DrilldownSummaryItem[] = [];

    if (profileType && profileType !== SmarTrackCompileProfileType.Total) {
      const label = this.profileTypeDisplayNames[profileType] || profileType;

      if (profileType === SmarTrackCompileProfileType.Crosstab) {
        const crosstabName = this.ddi.EncCrossTab?.CrossTabVar?.Name || this.ddi.EncCrossTab?.CrossTabDict?.Name || '';
        profileDetails.push({ label, value: crosstabName });
      } else {
        profileDetails.push({ label, value: this.drilldownContext?.selectedDropdownLabel || '' });
      }

      if (this.drilldownContext?.defaultService) {
        profileDetails.push({ label: 'Default service', value: this.drilldownContext.defaultService });
      }
      if (this.drilldownContext?.defaultSpecialty) {
        profileDetails.push({ label: 'Default specialty', value: this.drilldownContext.defaultSpecialty });
      }
    }

    this.summary.set({
      indicatorName,
      startMonth: this.ddi.StartDate || '',
      endMonth: this.ddi.EndDate || '',
      trend: this.drilldownContext?.trend || '',
      facilities: facilityName ? [facilityName] : [],
      profileDetails,
    });
  }

  private loadDrillDownData(): void {
    if (!this.payload) {
      return;
    }

    this.showSpinner();
    this.buildSummaryFromDdi();
    this.drillDownResults.set(this.payload);
    this.nonPatients.set(this.payload?.NonPatients || []);
    this.showEncountersTab.set(!!(this.payload?.Encounters?.length));
    this.showNonPatientTab.set(!!(this.payload?.NonPatients?.length));
    this.updateMyFooter({ description: this.summary().indicatorName });
    this.autoSelectTab();

    // Fetch the indicator definition to get the AllowFunction
    const indicatorOID = this.ddi?.EncIndicator?.OID;
    if (indicatorOID) {
      this.isLoadingModules.set(true);
      this.subSink.sink = this.drilldownService.getIndicatorDefinition(indicatorOID).subscribe({
        next: (indicatorDef) => {
          const allowFunction = indicatorDef?.DefaultFunction?.Code || '';
          this.allowedModules.set(allowFunction);
          this.hasFunctionAccess.set(this.checkEntryOrInquiryAccess(allowFunction));
          // Don't enable buttons yet - wait for encounter data to load
          this.loadEncountersIfAvailable();
        },
        error: () => {
          this.allowedModules.set('');
          this.hasFunctionAccess.set(false);
          this.isLoadingModules.set(false);
          this.loadEncountersIfAvailable();
        },
      });
    } else {
      this.allowedModules.set('');
      this.hasFunctionAccess.set(false);
      this.isLoadingModules.set(false);
      this.loadEncountersIfAvailable();
    }
  }

  private loadEncountersIfAvailable(): void {
    if (this.payload?.Encounters?.length) {
      // Pass selected ID types if available from session storage
      const objIDs = this.selectedIdTypes().length > 0
        ? { Types: this.selectedIdTypes() }
        : undefined;
      this.loadEncounters(this.payload, objIDs);
    } else {
      this.isLoadingModules.set(false);
      this.spinner.hide();
    }
  }

  private loadPageData(): void {
    if (!this.ddi) {
      return;
    }

    this.showSpinner();
    const ddiWithPage: SmarTrackCompileDrillDownInput = {
      ...this.ddi,
      CurPage: this.currentPage(),
      PageSize: this.pageSize(),
    };

    this.subSink.sink = this.drilldownService.getDrillDownResults(ddiWithPage).subscribe({
      next: (result: SmarTrackCompileDrillDownResults) => {
        this.payload = result;
        this.drillDownResults.set(result);
        this.nonPatients.set(result?.NonPatients || []);
        if (result?.Encounters?.length) {
          // Pass selected ID types if user has chosen custom columns
          const objIDs = this.selectedIdTypes().length > 0
            ? { Types: this.selectedIdTypes() }
            : undefined;
          this.loadEncounters(result, objIDs);
        } else {
         this.spinner.hide();
        }
      },
      error: () => {
         this.spinner.hide();
      },
    });
  }

  private loadEncounters(payload: SmarTrackCompileDrillDownResults, objIDs?: SmarTrackCompileIDTypes): void {
    const apiPayload = objIDs
      ? { objDD: payload, objIDs }
      : { objDD: payload };

    this.subSink.sink = this.drilldownService.getEncounters(apiPayload).subscribe({
      next: (encounterResults: SmarTrackCompileDrillDownEncounterItems) => {
        this.encounterItems.set(encounterResults?.EncounterItems || []);
        this.encounterLabels.set(encounterResults?.Labels || []);
        // Store currently loaded ID types
        if (encounterResults?.IDTypes?.Types) {
          this.selectedIdTypes.set(encounterResults.IDTypes.Types);
        }
        this.isLoadingModules.set(false);
        this.spinner.hide();
      },
      error: () => {
        this.isLoadingModules.set(false);
        this.spinner.hide();
      },
    });
  }
}
