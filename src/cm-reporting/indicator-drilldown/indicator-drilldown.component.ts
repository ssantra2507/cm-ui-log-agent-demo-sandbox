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
import { take } from 'rxjs/operators';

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
    return this.userHasAnyAccessToFunction(functionCode);
  });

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
      let config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(code as MidasFunctions);

      // If no config found, try getting the entry code (module configs are registered with entry codes)
      if (!config) {
        const entryCode = this.authenticationService.cmFunctions.getEditFromView(code as MidasFunctions);
        if (entryCode) {
          const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
          config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
        }
      }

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
   * Attempts to get module for web-supported functions that aren't in cache
   * @returns Module if web-supported and configured, null if desktop-only or not configured
   */
  private getModuleForWebSupportedFunction(): { func: CMFunction; config: CMModuleFunction } | null {
    const allowedFunctions = this.allowedModules();
    const functionCodes = allowedFunctions?.split(',').map((f) => f.trim()) || [];

    if (functionCodes.length === 0) return null;

    const functionCode = functionCodes[0] as MidasFunctions;
    const isWebSupported = this.webSupportedFunctions.includes(functionCode) ||
                           this.authenticationService.isFunctionSupported(functionCode);

    if (!isWebSupported) {
      this.toastService.genericToast('Cannot Open. Only available on desktop app.', '', 'warning');
      return null;
    }

    // Get function and config directly for web-supported functions
    const func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(functionCode);
    let config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(functionCode);

    // If no config found for inquiry code, try getting via entry code
    if (!config) {
      const entryCode = this.authenticationService.cmFunctions.getEditFromView(functionCode);
      if (entryCode) {
        const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
        config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
      }
    }

    return (func && config) ? { func, config } : null;
  }

  /**
   * Checks if user has any access (exact, entry, or inquiry) to a function
   * @param funcCode The function code to check
   * @returns True if user has at least one type of access
   */
  private userHasAnyAccessToFunction(funcCode: MidasFunctions): boolean {
    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    if (!midasUser?.AuthFunctions) {
      return false;
    }

    const inquiryCode = this.authenticationService.cmFunctions.getViewFromEdit(funcCode);
    const entryCode = this.authenticationService.cmFunctions.getEditFromView(funcCode);

    const hasExactAccess = midasUser.AuthFunctions.some(f => f?.FuncCode === funcCode);
    const hasInquiryAccess = inquiryCode
      ? midasUser.AuthFunctions.some(f => f?.FuncCode === inquiryCode)
      : false;
    const hasEntryAccess = entryCode
      ? midasUser.AuthFunctions.some(f => f?.FuncCode === entryCode.split(',')[0])
      : false;

    return hasExactAccess || hasEntryAccess || hasInquiryAccess;
  }
  /**
   * Checks user's access level and adjusts function code based on permissions
   * Handles both downgrade (entry→inquiry) and upgrade (inquiry→entry rights)
   * @param funcCode The function code to check
   * @returns Object with navigationCode (mode to open) and securityCode (permission to validate)
   */
  private checkFunctionAccessAndDowngrade(funcCode: MidasFunctions): { navigationCode: MidasFunctions; securityCode: MidasFunctions } {
    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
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
      return { navigationCode: funcCode, securityCode: funcCode };
    }

    // If indicator requires inquiry but user has entry access, allow (entry includes inquiry rights)
    if (!hasRequestedAccess && entryFunctionCode && hasEntryAccess) {
      // Navigate in inquiry mode, validate security with entry code (the permission user actually has)
      return {
        navigationCode: funcCode,
        securityCode: entryFunctionCode.split(',')[0] as MidasFunctions
      };
    }

    // If indicator requires entry but user has entry access and inquiry code exists
    if (!hasRequestedAccess && hasEntryAccess && inquiryFunctionCode) {
      return {
        navigationCode: inquiryFunctionCode,
        securityCode: entryFunctionCode.split(',')[0] as MidasFunctions
      };
    }

    // If indicator requires entry but user only has inquiry access, downgrade to inquiry
    if (!hasRequestedAccess && hasInquiryAccess && inquiryFunctionCode) {
      return { navigationCode: inquiryFunctionCode, securityCode: inquiryFunctionCode };
    }

    // Return original code (will fail security check)
    return { navigationCode: funcCode, securityCode: funcCode };
  }

  onOpenEncounter(encounter: SmarTrackCompileEncounterItem): void {
    let modules = this.availableModulesCache();

    // If no modules in cache, try to get web-supported function
    if (modules.length === 0) {
      const module = this.getModuleForWebSupportedFunction();
      if (!module) return;
      modules = [module];
    }

    let { func, config } = modules[0];

    // Check if user needs downgrade to inquiry or access adjustment
    const { navigationCode, securityCode } = this.checkFunctionAccessAndDowngrade(func.FunctionCode);
    if (navigationCode !== func.FunctionCode) {
      // User needs different mode - get adjusted function
      func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(navigationCode);
      config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(navigationCode);

      // 🔑 FIX: If no config found for navigation code, try getting via entry code
      if (!config) {
        const entryCode = this.authenticationService.cmFunctions.getEditFromView(navigationCode);
        if (entryCode) {
          const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
          config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
        }
      }
    }

    this.openModule(func, config, encounter, securityCode);
  }

  onOpenNonPatient(nonPatient: SmarTrackCompileNonPatient): void {
    let modules = this.availableModulesCache();

    // If no modules in cache, try to get web-supported function
    if (modules.length === 0) {
      const module = this.getModuleForWebSupportedFunction();
      if (!module) return;
      modules = [module];
    }

    let { func, config } = modules[0];

    // Check if user needs downgrade to inquiry or access adjustment
    const { navigationCode } = this.checkFunctionAccessAndDowngrade(func.FunctionCode);
    if (navigationCode !== func.FunctionCode) {
      // User needs different mode - get adjusted function
      func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(navigationCode);
      config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(navigationCode);

      // 🔑 FIX: If no config found for navigation code, try getting via entry code
      if (!config) {
        const entryCode = this.authenticationService.cmFunctions.getEditFromView(navigationCode);
        if (entryCode) {
          const entryCodeSplit = entryCode.split(',')[0] as MidasFunctions;
          config = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(entryCodeSplit);
        }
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

    // Check facility and user security (includes payer restrictions)
    this.subSink.sink = this.coreService
      .userHasSecurityForEncounter(codeForSecurity, encounterOID, '0')
      .subscribe({
        next: (securityResponse) => {
          if (securityResponse?.Message) {
            this.showSecurityWarning(securityResponse.Message);
          } else {
            this.checkAndNavigate(cmFunction, moduleConfig, patientOID, encounterOID);
          }
        },
        error: () => {
          this.toastService.genericToast('Failed to check security', '', 'error');
        },
      });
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

  private checkAndNavigate(cmFunction: CMFunction, moduleConfig: CMModuleFunction, patientOID: number, encounterOID: number): void {
    if (!moduleConfig) {
      this.toastService.genericToast('Module not supported', '', 'warning');
      return;
    }

    // Handle episode-level modules
    if (moduleConfig.FeatureLevel === 'EPI') {
      this.handleEpisodeSelection(cmFunction, patientOID, encounterOID);
    } else if (cmFunction.FunctionCode === MidasFunctions.DC || cmFunction.FunctionCode === MidasFunctions.DI) {
      // Check if it's an outpatient encounter
      this.checkDischargeOutpatient(cmFunction, patientOID, encounterOID);
    } else {
      // Navigate directly
      this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
    }
  }

  private handleEpisodeSelection(cmFunction: CMFunction, patientOID: number, encounterOID: number): void {
    this.showSpinner();

    this.subSink.sink = this.coreService
      .getEpisodes(
        cmFunction.FunctionCode,
        encounterOID,
        patientOID,
        this.authenticationService.getUser().OID,
        0,
        false,
        {}
      )
      .subscribe({
        next: (response: EpisodeLUResults) => {
          this.spinner.hide();
          const enrichedResult = this.enrichEpisodesForIndicator(response);

          if (enrichedResult.Episodes?.length > 0) {
            // Show episode selection modal
            this.showEpisodeSelectionModal(enrichedResult, cmFunction, patientOID, encounterOID, '');
          } else {
            // No episodes - open with episodeOID = 0
            this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
          }
        },
        error: () => {
          this.spinner.hide();
          this.toastService.genericToast('Failed to fetch episodes', '', 'error');
        },
      });
  }

  private showEpisodeSelectionModal(
    episodeResult: EpisodeLUResults,
    cmFunction: CMFunction,
    patientOID: number,
    encounterOID: number,
    nonpatientName: string
  ): void {
    const isNonPatient = !!nonpatientName;

    // Construct patient and encounter objects from episodeResult data (similar to worklist pattern)
    // Use OIDs from episodeResult if available, otherwise fall back to parameters
    const patient = episodeResult.PatientOID || patientOID ? { OID: episodeResult.PatientOID || patientOID } : null;
    const encounter = episodeResult.EncounterOID || encounterOID ? { OID: episodeResult.EncounterOID || encounterOID } : null;

    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResult,
        encounter,
        patient,
        nonpatient: isNonPatient ? { NonPatientName: nonpatientName } : null,
        toggleformsflag: isNonPatient,
        isSearchyByQMNo: false,
        hideAddButton: true,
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

  private enrichEpisodesForIndicator(episodeResult: EpisodeLUResults): EpisodeLUResults {
    if (!episodeResult.Episodes?.length || !episodeResult.EncounterOID) {
      return episodeResult;
    }

    // Find encounter and extract episode OIDs in one pass
    const encounter = this.payload?.Encounters?.find((enc) => enc.EncounterLFN === episodeResult.EncounterOID);
    if (!encounter?.Episodes?.length) {
      return episodeResult;
    }

    // Use Set for O(1) lookup instead of Array.includes O(n)
    const indicatorOIDSet = new Set<number>(
      encounter.Episodes.map((ep) => ep.EpisodeLFN).filter((oid): oid is number => oid != null)
    );

    if (indicatorOIDSet.size === 0) {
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
    const facilityOid = this.ddi?.EncFacility?.OID;

    if (facilityOid === null || facilityOid === undefined) {
      console.error('Facility OID not available');
      return;
    }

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
    event.data.sort((a, b) => {
      const valA = (a.DisplayData?.[colIndex]?.DisplayText || '').toLowerCase();
      const valB = (b.DisplayData?.[colIndex]?.DisplayText || '').toLowerCase();
      return event.order * valA.localeCompare(valB);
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
          // Don't enable buttons yet - wait for encounter data to load
          this.loadEncountersIfAvailable();
        },
        error: () => {
          this.allowedModules.set('');
          this.isLoadingModules.set(false);
          this.loadEncountersIfAvailable();
        },
      });
    } else {
      this.allowedModules.set('');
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
