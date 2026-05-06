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
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';
import { Navigation } from 'src/cm-core/classes/navigation';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';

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

  pagedNonPatientRows = computed(() =>
    this.nonPatients().map((np) => ({
      DisplayData: this.nonPatientFieldKeys.map((key) => ({ DisplayText: String(np[key] || '') })),
    }))
  );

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
  hasEncounters = computed(() => !!this.drillDownResults()?.Encounters?.length);
  hasNonPatients = computed(() => !!this.drillDownResults()?.NonPatients?.length);
  totalEncounterPages = computed(() => this.drillDownResults()?.PageCountEncounters || 0);
  totalNonPatientPages = computed(() => this.drillDownResults()?.PageCountNonPatients || 0);
  activeTotal = computed(() => {
    const pageCount = this.activeTab() === 'encounters' ? this.totalEncounterPages() : this.totalNonPatientPages();
    return pageCount * this.pageSize();
  });

  // Computed signal for available modules (cached)
  private availableModulesCache = computed(() => {
    const allowedFunctions = this.allowedModules();
    if (!allowedFunctions?.trim()) {
      return [];
    }
    const modules = this.getAvailableModulesForEncounter(allowedFunctions);
    return this.deduplicateEntryInquiry(modules);
  });

  payload: SmarTrackCompileDrillDownResults | null = null;
  ddi: SmarTrackCompileDrillDownInput | null = null;
  private drilldownContext: DrilldownContext | null = null;
  allowedModules = signal<string>('');

  private messageRef: BsModalRef;
  private readonly spinnerColor = 'var(--alloy-alias-color-graphic-brand)';
  private navigation: Navigation;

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
          this.drillDownResults.set(storedData.payload);
          this.nonPatients.set(storedData.nonPatients || []);
          this.encounterItems.set(storedData.encounterItems || []);
          this.encounterLabels.set(storedData.encounterLabels || []);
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
      allowedModules: this.allowedModules(),
    };
  }

  selectTab(tab: 'encounters' | 'nonPatient'): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
    this.sortField.set('');
    this.sortOrder.set(1);
  }

  private autoSelectTab(): void {
    if (this.hasEncounters()) {
      this.activeTab.set('encounters');
    } else if (this.hasNonPatients()) {
      this.activeTab.set('nonPatient');
    }
  }

  onOpenEncounter(encounter: SmarTrackCompileEncounterItem): void {
    if (!this.isValidEncounter(encounter)) {
      this.toastService.genericToast('Invalid encounter data', '', 'warning');
      return;
    }

    const modules = this.availableModulesCache();
    if (modules.length === 0) {
      this.toastService.genericToast('No modules available', '', 'warning');
      return;
    }

    this.openModule(modules[0], encounter);
  }

  hasAvailableModules(encounter: SmarTrackCompileEncounterItem): boolean {
    return this.isValidEncounter(encounter) && this.availableModulesCache().length > 0;
  }

  private isValidEncounter(encounter: SmarTrackCompileEncounterItem): boolean {
    return !!(encounter?.EncounterLFN && encounter?.PatientLFN);
  }

  onOpenNonPatient(): void {
    // TODO: Navigate to non-patient detail
    this.toastService.genericToast('Non-patient navigation not yet implemented', '', 'warning');
  }

  private getAvailableModulesForEncounter(allowedFunctions: string): CMFunction[] {
    if (!allowedFunctions?.trim()) {
      return [];
    }

    const modules: CMFunction[] = [];
    const functionCodes = allowedFunctions.split(',').map((f) => f.trim());

    for (const code of functionCodes) {
      this.addModuleIfAuthorized(code as MidasFunctions, modules);
      this.addRelatedModules(code as MidasFunctions, modules);
    }

    return modules;
  }

  private addModuleIfAuthorized(code: MidasFunctions, modules: CMFunction[]): void {
    const func = this.authenticationService.cmFunctions.getFavoriteListDataForItem(code);
    if (func && this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, true)) {
      modules.push(func);
    }
  }

  private addRelatedModules(code: MidasFunctions, modules: CMFunction[]): void {
    if (this.isEntryFunction(code)) {
      this.addInquiryModule(code, modules);
    } else {
      this.addEntryModules(code, modules);
    }
  }

  private addInquiryModule(entryCode: MidasFunctions, modules: CMFunction[]): void {
    const inquiryCode = this.authenticationService.cmFunctions.getViewFromEdit(entryCode);
    if (inquiryCode) {
      this.addModuleIfAuthorized(inquiryCode, modules);
    }
  }

  private addEntryModules(inquiryCode: MidasFunctions, modules: CMFunction[]): void {
    const entryCode = this.authenticationService.cmFunctions.getEditFromView(inquiryCode);
    if (entryCode) {
      const entryCodes = entryCode.split(',');
      entryCodes.forEach((eCode) => this.addModuleIfAuthorized(eCode as MidasFunctions, modules));
    }
  }

  private openModule(cmFunction: CMFunction, encounter: SmarTrackCompileEncounterItem): void {
    const encounterOID = encounter.EncounterLFN;
    const patientOID = encounter.PatientLFN;

    // Check facility and user security (includes payer restrictions)
    this.subSink.sink = this.coreService
      .userHasSecurityForEncounter(cmFunction.FunctionCode, encounterOID, '0')
      .subscribe({
        next: (securityResponse) => {
          if (securityResponse?.Message) {
            this.showSecurityWarning(securityResponse.Message);
          } else {
            this.checkAndNavigate(cmFunction, patientOID, encounterOID);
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

  private checkAndNavigate(cmFunction: CMFunction, patientOID: number, encounterOID: number): void {
    const moduleFunction = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(cmFunction.FunctionCode);

    if (!moduleFunction) {
      this.toastService.genericToast('Module not supported', '', 'warning');
      return;
    }

    // Handle episode-level modules
    if (moduleFunction.FeatureLevel === 'EPI') {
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
    // For episode-level modules, navigate and let the target module handle episode selection
    // The module itself will show the episode selector if needed
    this.navigateToModule(cmFunction, patientOID, encounterOID, 0);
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

  private navigateToModule(cmFunction: CMFunction, patientOID: number, encounterOID: number, episodeOID: number): void {
    this.navigation.navigate(
      cmFunction.FunctionCode,
      patientOID,
      encounterOID,
      episodeOID,
      '', // nonpatientName
      null, // messageRef
      null, // modalRef
      {}, // navParams
      0 // formOID
    );
  }

  private showSpinner(): void {
    this.spinner.show(undefined, { color: this.spinnerColor });
  }

  private hideSpinner(): void {
    this.spinner.hide();
  }

  exportToExcel(): void {
    // TODO: Implement export to excel
  }

  copyAsText(): void {
    // TODO: Implement copy as text
  }

  chooseIdTypes(): void {
    // TODO: Implement choose ID types modal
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
    const facilityName = this.ddi.EncFacility?.Name || '';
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
      trend: this.ddi.ProfileType || '',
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
    this.updateMyFooter({ description: this.summary().indicatorName });
    this.autoSelectTab();

    // Fetch the indicator definition to get the AllowFunction
    const indicatorOID = this.ddi?.EncIndicator?.OID;
    if (indicatorOID) {
      this.subSink.sink = this.drilldownService.getIndicatorDefinition(indicatorOID).subscribe({
        next: (indicatorDef) => {
          const allowFunction = indicatorDef?.DefaultFunction?.Code || '';
          this.allowedModules.set(allowFunction);
          this.loadEncountersIfAvailable();
        },
        error: () => {
          this.allowedModules.set('');
          this.loadEncountersIfAvailable();
        },
      });
    } else {
      this.allowedModules.set('');
      this.loadEncountersIfAvailable();
    }
  }

  private loadEncountersIfAvailable(): void {
    if (this.payload?.Encounters?.length) {
      this.loadEncounters(this.payload);
    } else {
      this.hideSpinner();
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
          this.loadEncounters(result);
        } else {
          this.hideSpinner();
        }
      },
      error: () => {
        this.hideSpinner();
      },
    });
  }

  private loadEncounters(payload: SmarTrackCompileDrillDownResults): void {
    this.subSink.sink = this.drilldownService
      .getEncounters({
        objDD: payload,
      })
      .subscribe({
        next: (encounterResults: SmarTrackCompileDrillDownEncounterItems) => {
          this.encounterItems.set(encounterResults?.EncounterItems || []);
          this.encounterLabels.set(encounterResults?.Labels || []);
          this.hideSpinner();
        },
        error: () => {
          this.hideSpinner();
        },
      });
  }

  private deduplicateEntryInquiry(modules: CMFunction[]): CMFunction[] {
    const moduleMap = new Map<string, CMFunction>();

    modules.forEach((mod) => {
      // Get base name without Entry/Inquiry suffix
      const baseName = this.getBaseModuleName(mod.DisplayName || mod.FunctionCode);

      if (!moduleMap.has(baseName)) {
        // First occurrence - add it
        moduleMap.set(baseName, mod);
      } else {
        // Check if current is Entry and existing is Inquiry
        const existing = moduleMap.get(baseName);
        const isCurrentEntry = this.isEntryFunction(mod.FunctionCode);
        const isExistingEntry = this.isEntryFunction(existing.FunctionCode);

        // Prefer Entry over Inquiry
        if (isCurrentEntry && !isExistingEntry) {
          moduleMap.set(baseName, mod);
        }
      }
    });

    return Array.from(moduleMap.values());
  }

  private getBaseModuleName(displayName: string): string {
    return displayName.replace(' Entry', '').replace(' Inquiry', '').trim();
  }

  private isEntryFunction(functionCode: MidasFunctions): boolean {
    return this.authenticationService.cmFunctions.editFunctions.includes(functionCode);
  }
}
