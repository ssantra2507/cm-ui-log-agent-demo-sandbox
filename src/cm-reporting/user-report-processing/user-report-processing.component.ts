import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplDropdownOption, ISymplRadioGroupOption, SymplRadioGroupCustomEvent } from '@symplr-ux/alloy-components';
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { FormlyBootstrapModule } from '@ngx-formly/bootstrap';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { switchMap, filter, tap, catchError, EMPTY, forkJoin, skip } from 'rxjs';
import {
  BaseFormField,
  DictTerm,
  DocumentGroupGetRequest,
  DocumentViewerService,
  GetDocumentRequest,
  MidasFunctions,
  ReportChosenPatient,
  ReporTrackDocument,
  ReporTrackDocumentFunction,
  ReporTrackGroupItem,
  ReporTrackReport,
  ReporTrackReportParameter,
  ReporTrackService,
  SchedReportParams,
  UserReportDefn,
  UserReportDefnUserQuestions,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CareManagementFunctions, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentListStorageEntity, DocumentListUtility } from 'src/cm-model/document-list-storage-entity';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { MidasUser } from 'src/cm-model/user';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ExtendedFormlyFieldConfig, RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReportService } from 'src/cm-services/reporting/report.service';
import { indicatorPromptValues } from 'src/cm-services/reporting/month-format';
import { ParameterProcessorService } from 'src/cm-services/reporting/parameter-processor.service';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { extReporTrackDocument } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { ScheduledReportTabComponent } from 'src/cm-reporting/scheduled-report-tab/scheduled-report-tab.component';
import { ScheduledReportsState } from 'src/cm-model/scheduled-reports';
import { ScheduleReportComponent } from 'src/cm-reporting/indicator-landing/schedule-report/schedule-report.component';
import {
  StandardReportCompilePayload,
  StandardReportTabComponent, StandardReportTabState,
} from 'src/cm-reporting/standard-report-tab/standard-report-tab.component';
import { StandardReportCompileRequest } from 'projects/cm-midas-api/model/standardReportCompileRequest';
import {
  GroupItemDefinition,
  isSameEpisode,
  SelectionCriteriaEpisode,
  SelectionCriteriaSnapshot,
  toSelectionCriteriaEpisode,
} from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import { episodeLabelFor, reportLookupFunction } from 'src/cm-services/reporting/report-lookup';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { CommonModule } from '@angular/common';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
enum ReportType {
  Tabular = 0,
  Worksheet = 1,
  WordDocument = 2,
  WordEnvelope = 3,
  WordLabels = 4,
  WordListing = 5,
}

type EpisodeEntry = SelectionCriteriaEpisode;

interface GroupItemData {
  item: ReporTrackGroupItem;
  document: ReporTrackDocument;
  report: ReporTrackReport | null;
  functions: ReporTrackDocumentFunction[];
  selectionCriteriaFields: FormlyFieldConfig[];
  selectionCriteriaModel: Record<string, unknown>;
  multiTextEntries: Record<string, string[]>;
  multiDictEntries: Record<string, DictTerm[]>;
  allFacilitiesMap: Record<string, boolean>;
  resolvedDictionaryKeys: Set<string>;
  cachedSelectionCriteriaFields: FormlyFieldConfig[] | null;
  currentParameters: ReporTrackReportParameter[];
  predefinedSelectionCriteria: ReporTrackReportParameter[];
  functionList: ISymplDropdownOption[];
  hasDocumentSelectionCriteria: boolean;
  selectedEpisodes: EpisodeEntry[];
  showSelectionCriteria: boolean;
  documentFunction: string;
  recordSelection: boolean;
  isDocumentType: boolean;
}

interface ReportCriteriaForm {
  report: FormControl<string>;
  reportType: FormControl<string>;
  output: FormControl<string>;
  delimiter: FormControl<string>;
  customDelimiter: FormControl<string>;
  recordSelection: FormControl<boolean>;
  episodeEntry: FormControl<unknown>;
  documentFunction: FormControl<string>;
}

interface UserReportForm {
  ReportCreteria: FormGroup<ReportCriteriaForm>;
}

interface ReportProcessingPillState {
  formValues: {
    report: string;
    reportType: string;
    output: string;
    delimiter: string;
    customDelimiter: string;
    recordSelection: boolean;
    documentFunction: string;
  };
  showDelimiterOptions: boolean;
  showCustomDelimiter: boolean;
  selectedEpisodes: EpisodeEntry[];
  selectedPatients: ReportChosenPatient[];
  selectionCriteriaModel: Record<string, unknown>;
  showSelectionCriteria: boolean;
  multiTextEntries: Record<string, string[]>;
  multiDictEntries: Record<string, DictTerm[]>;
  allFacilitiesMap: Record<string, boolean>;
  functionList: ISymplDropdownOption[];
  hasDocumentSelectionCriteria: boolean;
  outputList: ISymplDropdownOption[];
  groupItems: GroupItemData[];
  groupFunctionCode: string;
  groupHasFunction: boolean;
  groupRecordSelection: boolean;
  groupSelectedEpisodes: EpisodeEntry[];
  currentParameters: ReporTrackReportParameter[];
  currentQuestions: UserReportDefnUserQuestions[];
  predefinedSelectionCriteria: ReporTrackReportParameter[];
  currentReportTypeInfo: UserReportDefn | null;
  currentReportDefinition: ReporTrackReport | null;
  scheduledReports?: ScheduledReportsState | null;
  standardReportsState?: StandardReportTabState | null;
  activeTab?: string;
  scheduleSidebarOpen?: boolean;
  scheduleSnapshot?: SelectionCriteriaSnapshot | null;
  scheduleGroupDefinitions?: GroupItemDefinition[];
  scheduleComponentState?: ScheduleReportState;
}
const crystalTabs = new Map<number, Window>();

const OUTPUT_DEVICE_MAP: Record<string, string> = {
  gen: 'Standard Window',
  standard: 'Standard Window',
  excel: 'Excel',
  pdf: 'Printer',
  text: 'File',
};

const OUTPUT_OPTIONS_BY_TYPE: Record<string, string[]> = {
  'reportrack document': ['gen', 'pdf'],
  'reportrack group': ['gen'],
  'reportrack report': ['excel', 'pdf', 'text', 'standard'],
  crystal: ['standard'],
};

@Component({
  selector: 'cm-app-user-report-process',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    FormlyModule,
    FormlyBootstrapModule,
    NgxSpinnerModule,
    CmCoreModule,
    ScheduledReportTabComponent,
    ScheduleReportComponent,
    StandardReportTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-report-processing.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './user-report-processing.component.scss',
})
export class UserReportProcessComponent
  extends ModuleComponent<DocumentListUtility, DocumentListStorageEntity>
  implements OnInit, OnDestroy
{
  private midasUser: MidasUser;
  private readonly nonNullableFb = inject(FormBuilder).nonNullable;
  private location = inject(Location);
  private reportTrackService = inject(ReporTrackService);
  private documentViewerService = inject(DocumentViewerService);
  private destroyRef = inject(DestroyRef);
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);
  private reportService = inject(ReportService);
  private parameterProcessor = inject(ParameterProcessorService);
  protected modalRef = inject(BsModalRef);
  protected toastService = inject(ToastNotificationService);
  public cdRef = inject(ChangeDetectorRef);
  private sidebarService = inject(SidebarCommentsService);

  public userReportForm = this.nonNullableFb.group<UserReportForm>({
    ReportCreteria: this.nonNullableFb.group<ReportCriteriaForm>({
      report: this.nonNullableFb.control('', [Validators.required]),
      reportType: this.nonNullableFb.control('', [Validators.required]),
      output: this.nonNullableFb.control('', [Validators.required]),
      delimiter: this.nonNullableFb.control(''),
      customDelimiter: this.nonNullableFb.control(''),
      recordSelection: this.nonNullableFb.control(false),
      episodeEntry: new FormControl(null, [Validators.required]),
      documentFunction: this.nonNullableFb.control(''),
    }),
  });

  private readonly allOutputOptions: ISymplDropdownOption[] = [
    { key: 'gen', text: 'Generate Document' },
    { key: 'standard', text: 'Standard Window' },
    { key: 'excel', text: 'Export to excel' },
    { key: 'pdf', text: 'Save as PDF' },
    { key: 'text', text: 'Save as text file' },
  ];
  public outputList = signal<ISymplDropdownOption[]>([...this.allOutputOptions]);
  public reportList = signal<ISymplDropdownOption[]>([]);
  public delimiterOptions: ISymplRadioGroupOption[] = [
    { key: 'comma', text: 'Comma' },
    { key: 'tab', text: 'Tab' },
    { key: 'space', text: 'Space' },
    { key: 'other', text: 'Other' },
  ];
  public showDelimiterOptions = signal(false);
  public showCustomDelimiter = signal(false);

  public selectionCriteriaFields = signal<FormlyFieldConfig[]>([]);
  public selectionCriteriaModel: Record<string, unknown> = {};
  public showSelectionCriteria = signal(false);

  // Multi-text entries for InList/NotInList params without dictionary
  public multiTextEntries: Record<string, string[]> = {};

  // Multi-select dictionary entries for InList/NotInList params with dictionary
  public multiDictEntries: Record<string, DictTerm[]> = {};

  // All-facilities checkbox state for Indicator params (key → boolean)
  public allFacilitiesMap: Record<string, boolean> = {};

  // Track which params resolved as dictionary fields
  private resolvedDictionaryKeys = new Set<string>();
  private cachedSelectionCriteriaFields: FormlyFieldConfig[] | null = null;

  // Document functions for ReporTrack Document reports
  public functionList = signal<ISymplDropdownOption[]>([]);
  public hasDocumentSelectionCriteria = signal(false);

  // Group report items
  public groupItems = signal<GroupItemData[]>([]);
  public groupFunctionCode = signal<string>('');
  public groupHasFunction = signal<boolean>(false);
  public groupRecordSelection = signal<boolean>(false);
  public groupSelectedEpisodes = signal<EpisodeEntry[]>([]);
  public visibleGroupItems = computed(() =>
    this.groupItems().filter((groupItem) => groupItem.showSelectionCriteria || groupItem.hasDocumentSelectionCriteria)
  );

  // Episode selection (multi-select)
  public selectedEpisodes = signal<EpisodeEntry[]>([]);
  public compileAttempted = signal(false);

  // Report definition
  private currentParameters: ReporTrackReportParameter[] = [];
  private currentQuestions: UserReportDefnUserQuestions[] = [];
  private predefinedSelectionCriteria: ReporTrackReportParameter[] = [];
  public currentReportDefinition: ReporTrackReport | null = null;
  public currentReportTypeInfo: UserReportDefn | null = null;
  private currentDocumentFunctions: ReporTrackDocumentFunction[] = [];
  public currentDocumentResponses = signal<ReporTrackDocument[]>([]);

  private cmFunctions = new CareManagementFunctions();
  private restoringPillState = false;
  private lookupFieldActive: string | null = null;

  public copyright = toSignal(this.cptCopyright$ ?? EMPTY, { initialValue: '' });
  public selectedPatients: ReportChosenPatient[] = [];

  // Tab selection
  public activeTab = signal<string>('User reports');

  // Tab access control
  public hasUserReportsAccess = signal<boolean>(true);
  public hasScheduledReportsAccess = signal<boolean>(true);
  public hasStandardReportsAccess = signal<boolean>(true);
  /**
   * Cross-connection to User Report Definition (`RPD`), the screen that DEFINES the user reports this one
   * executes (CF-026, both directions).
   *
   * Gated on the **target's** function code, not this screen's: a user who can run reports may well not be
   * allowed to maintain their definitions, and an affordance that navigates into a screen the user cannot
   * open is the defect this guards against.
   */
  public hasDefinitionMaintenanceAccess = signal<boolean>(false);

  /**
   * Used only for the `RPD` cross-connection below. `MenuService.openDefaultRouteFunction` is the same
   * dispatcher the mega menu and the Favorites rail use, so the traverse goes through one code path
   * (pill reuse, `FeatureLevel.System` lock check, development-status gating) instead of a bare
   * `router.navigate` that would bypass all three.
   */
  private readonly menuService = inject(MenuService);

  // Schedule sidebar
  public showScheduleSidebar = signal<boolean>(false);
  public scheduleSnapshot = signal<SelectionCriteriaSnapshot | null>(null);
  public scheduleGroupDefinitions = signal<GroupItemDefinition[]>([]);
  /** Crystal only — the SchedReportParams row the schedule request must carry. */
  public crystalSchedParams = signal<SchedReportParams | null>(null);
  public crystalSchedQuestions = signal<UserReportDefnUserQuestions[]>([]);
  public scheduleRestoredState: ScheduleReportState | null = null;
  private tabSwitchSidebarState: {
    snapshot: SelectionCriteriaSnapshot | null;
    groupDefs: GroupItemDefinition[];
    componentState: ScheduleReportState | null;
  } | null = null;

  @ViewChild('scheduledReportTab') scheduledReportTab?: ScheduledReportTabComponent;
  @ViewChild('userScheduleReport') userScheduleReport?: ScheduleReportComponent;
  @ViewChild(StandardReportTabComponent) standardReportTab?: StandardReportTabComponent;

  private cachedScheduledReportsState: ScheduledReportsState | null = null;
  private cachedStandardReportsState: StandardReportTabState | null = null;

  onScheduledReportsStateChanged(state: ScheduledReportsState): void {
    this.cachedScheduledReportsState = state;
  }

  onStandardReportsStateChanged(state: StandardReportTabState): void {
    this.cachedStandardReportsState = state;
    if (this.activeTab() === 'Standard reports') {
      const reportName = state?.selectedReport
        ? (state.standardReportList ?? []).find((r) => r.key === state.selectedReport)?.text ?? ''
        : '';
      this.openItemsService.setItemDescription(this.footerItemIndex, reportName);
    }
  }
  public isScheduleButtonHidden = false;
  constructor(protected commonPropertiesService: CommonPropertiesService) {
    super(
      inject(AuthenticationService),
      inject(PatientService),
      inject(FormBuilder),
      inject(Router),
      inject(ActivatedRoute),
      inject(ToastrService),
      inject(BsModalService),
      inject(OpenitemsService),
      inject(CMValidators),
      inject(LockingService),
      inject(ChangeDetectorRef),
      inject(CoreService),
      inject(AccessLogService),
      inject(FieldRulesService),
      inject(LoaderService),
      inject(RulesService),
      inject(NgxSpinnerService),
      null,
      inject(HelpService),
      inject(ToastNotificationService)
    );
  }

  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.patientService.clearPatient();
    this.isScheduleButtonHidden = this.getUserAccess('RSMAI');
    this.watchCalendarPopups();

    this.setTabAccess();

    if (this.functionCode === ('RSPRE' as MidasFunctions)) {
      this.activeTab.set('Scheduled reports');
    } else if (this.functionCode === ('SR' as MidasFunctions)) {
      this.activeTab.set('Standard reports');
    }

    let restoringFromPill = false;
    if (this.midasUser?.SessionID) {
      restoringFromPill = this.initializePageTracking({ functionCode: this.functionCode });
    }

    this.loadReportList(restoringFromPill);
    this.setupFormSubscriptions();

    // Close schedule sidebar when requested (e.g. from favourites toggle)
    this.subSink.sink = this.sidebarService.scheduleCloseRequest$.subscribe(() => {
      this.closeScheduleSidebar();
    });

    this.openItemsService.pillTabSwitch
      .pipe(
        filter(
          (functionCode) =>
            functionCode === ('RSPRE' as MidasFunctions) ||
            functionCode === ('GRPT' as MidasFunctions) ||
            functionCode === ('SR' as MidasFunctions)
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((functionCode) => {
        if (functionCode === ('RSPRE' as MidasFunctions)) {
          this.onTabSelect('Scheduled reports');
        } else if (functionCode === ('SR' as MidasFunctions)) {
          this.onTabSelect('Standard reports');
        } else {
          this.onTabSelect('User reports');
        }
      });
  }

  /**
   * Traverse to User Report Definition (`RPD`) — the definition side of this screen (CF-026 direction 1 of 2;
   * the return leg is the `Reports` button on that screen's header).
   *
   * No save-before-traverse gate is needed here: this screen's own work is a report *run*, not an edit of
   * persisted data, and the pill it leaves behind restores its selection criteria. The definition screen
   * owns its own dirty guard for the other direction.
   */
  public openDefinitionMaintenance(): void {
    this.menuService.openDefaultRouteFunction({
      DisplayName: 'User Report Definition',
      FunctionCode: 'RPD' as MidasFunctions,
      ClickAction: 'openDefaultRouteFunction',
    });
  }

  private setTabAccess(): void {
    const userReportsAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'GRPT' as MidasFunctions,
      true,
      false,
      false,
      false
    );
    const scheduledReportsAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'RSPRE' as MidasFunctions,
      true,
      false,
      false,
      false
    );

    const standardReportsAccess = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'SR' as MidasFunctions,
      true,
      false,
      false,
      false
    );

    this.hasUserReportsAccess.set(userReportsAccess);
    this.hasScheduledReportsAccess.set(scheduledReportsAccess);
    this.hasStandardReportsAccess.set(standardReportsAccess);
    this.hasDefinitionMaintenanceAccess.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('RPD' as MidasFunctions, true, false, false, false)
    );

    // Default to the first visible tab
    if (userReportsAccess) {
      this.activeTab.set('User reports');
    } else if (scheduledReportsAccess) {
      this.activeTab.set('Scheduled reports');
    } else if (standardReportsAccess) {
      this.activeTab.set('Standard reports');
    }
  }

  ngOnDestroy() {
    super.ngOnDestroy();
  }

  /** AB#1807177: calendars render in <body> (bsDatepicker container), so clamp each one opened here to the card */
  private watchCalendarPopups(): void {
    const host = this.hostEl.nativeElement;
    const onClick = (event: Event): void => {
      const card = (event.target as HTMLElement)?.closest?.('cm-date')?.closest('.form-area');
      if (card) this.keepCalendarInCard(card, 20);
    };
    host.addEventListener('click', onClick, true);
    this.destroyRef.onDestroy(() => host.removeEventListener('click', onClick, true));
  }

  /** AB#1807177: re-clamp the open calendar inside the `.form-area` card for a few frames while it lays out */
  private keepCalendarInCard(card: Element, framesLeft: number): void {
    requestAnimationFrame(() => {
      const popup = document.querySelector<HTMLElement>('bs-datepicker-container');
      if (popup) {
        const cardRect = card.getBoundingClientRect();
        const popupRect = (popup.querySelector('.bs-datepicker') ?? popup).getBoundingClientRect();
        let shift = Math.min(0, cardRect.right - popupRect.right);
        if (popupRect.left + shift < cardRect.left) shift = cardRect.left - popupRect.left;
        if (shift) popup.style.marginLeft = `${(parseFloat(popup.style.marginLeft) || 0) + shift}px`;
      }
      if (framesLeft > 1) this.keepCalendarInCard(card, framesLeft - 1);
    });
  }

  onTabSelect(tab: string): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    const displayName =
      this.careManagementFunctions.getFavoriteListDataForItem(this.functionCode)?.DisplayName || 'Reports';
    if (tab === 'Scheduled reports') {
      if (this.showScheduleSidebar()) {
        this.tabSwitchSidebarState = {
          snapshot: this.userScheduleReport?.buildCriteriaSnapshot() ?? this.scheduleSnapshot(),
          groupDefs: this.scheduleGroupDefinitions(),
          componentState: this.userScheduleReport?.getStateForStorage() ?? null,
        };
        this.closeScheduleSidebar();
      }
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - Scheduled reports');
      this.openItemsService.setItemDescription(this.footerItemIndex, '');
      this.rewriteURL('RSPRE' as MidasFunctions);
      // Re-add the body class so the page content compresses around the
      // sidebar that's still open from before the tab switch.
      setTimeout(() => {
        if (this.scheduledReportTab?.isSidebarOpen()) {
          document.body.classList.add('timeline-sidebar-open');
        }
      });
    } else if (tab === 'Standard reports') {
      if (this.showScheduleSidebar()) {
        this.tabSwitchSidebarState = {
          snapshot: this.userScheduleReport?.buildCriteriaSnapshot() ?? this.scheduleSnapshot(),
          groupDefs: this.scheduleGroupDefinitions(),
          componentState: this.userScheduleReport?.getStateForStorage() ?? null,
        };
        this.closeScheduleSidebar();
      }
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - Standard reports');
      const stdState = this.standardReportTab?.getStateForStorage() ?? this.cachedStandardReportsState;
      const stdReportName = stdState?.selectedReport
        ? (stdState.standardReportList ?? []).find((r) => r.key === stdState.selectedReport)?.text ?? ''
        : '';
      this.openItemsService.setItemDescription(this.footerItemIndex, stdReportName);
      this.rewriteURL('SR' as MidasFunctions);
    } else {
      // Leaving Scheduled reports — strip the sidebar body class so the User
      // reports tab content gets the full page width back.
      document.body.classList.remove('timeline-sidebar-open');
      if (this.tabSwitchSidebarState) {
        const saved = this.tabSwitchSidebarState;
        this.tabSwitchSidebarState = null;
        this.scheduleSnapshot.set(saved.snapshot);
        this.scheduleGroupDefinitions.set(saved.groupDefs);
        this.scheduleRestoredState = saved.componentState;
        this.showScheduleSidebar.set(true);
        this.sidebarService.setScheduleSidebarStatus(true);
      }
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - User reports');
      const selectedReportKey = this.userReportForm.controls.ReportCreteria.controls.report.value;
      const reportOption = this.reportList().find((r) => r.key === selectedReportKey);
      this.openItemsService.setItemDescription(this.footerItemIndex, reportOption?.text || '');
      this.rewriteURL('GRPT' as MidasFunctions);
    }
  }

  private rewriteURL(newFunctionCode: MidasFunctions): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    segments[segments.length - 1].path = newFunctionCode;
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.location.go(newUrl);
  }

  initializePageTracking(parameters): boolean {
    const route = this.router.url;
    const displayName =
      this.careManagementFunctions.getFavoriteListDataForItem(this.functionCode)?.DisplayName || 'Reports';
    const pillParams = {
      Name: displayName + ' - User Reports',
      Description: '',
      Route: route,
      componentKey: 'UserReportProcessing|' + parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (this.functionCode === ('RSPRE' as MidasFunctions)) {
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - Scheduled reports');
      this.openItemsService.setItemDescription(this.footerItemIndex, '');
    } else if (this.functionCode === ('SR' as MidasFunctions)) {
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - Standard reports');
      this.openItemsService.setItemDescription(this.footerItemIndex, '');
    } else {
      this.openItemsService.setItemName(this.footerItemIndex, displayName + ' - User reports');
    }

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    return !!fromStorage;
  }

  closeForm() {
    this.patientService.patientLookupDetails.next(null);
    this.purgeClosedCrystalTabs();
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): DocumentListStorageEntity & { pillState: ReportProcessingPillState } {
    const controls = this.userReportForm.controls.ReportCreteria.controls;
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      pillState: {
        formValues: {
          report: controls.report.value,
          reportType: controls.reportType.value,
          output: controls.output.value,
          delimiter: controls.delimiter.value,
          customDelimiter: controls.customDelimiter.value,
          recordSelection: controls.recordSelection.value,
          documentFunction: controls.documentFunction.value,
        },
        showDelimiterOptions: this.showDelimiterOptions(),
        showCustomDelimiter: this.showCustomDelimiter(),
        selectedEpisodes: this.selectedEpisodes(),
        selectedPatients: this.selectedPatients,
        selectionCriteriaModel: this.selectionCriteriaModel,
        showSelectionCriteria: this.showSelectionCriteria(),
        multiTextEntries: this.multiTextEntries,
        multiDictEntries: this.multiDictEntries,
        allFacilitiesMap: this.allFacilitiesMap,
        functionList: this.functionList(),
        hasDocumentSelectionCriteria: this.hasDocumentSelectionCriteria(),
        outputList: this.outputList(),
        groupItems: this.groupItems(),
        groupFunctionCode: this.groupFunctionCode(),
        groupHasFunction: this.groupHasFunction(),
        groupRecordSelection: this.groupRecordSelection(),
        groupSelectedEpisodes: this.groupSelectedEpisodes(),
        currentParameters: this.currentParameters,
        currentQuestions: this.currentQuestions,
        predefinedSelectionCriteria: this.predefinedSelectionCriteria,
        currentReportTypeInfo: this.currentReportTypeInfo,
        currentReportDefinition: this.currentReportDefinition,
        scheduledReports: this.scheduledReportTab?.getStateForStorage() ?? this.cachedScheduledReportsState,
        standardReportsState: this.standardReportTab?.getStateForStorage() ?? this.cachedStandardReportsState,
        activeTab: this.activeTab(),
        scheduleSidebarOpen: this.showScheduleSidebar(),
        scheduleSnapshot: this.userScheduleReport?.buildCriteriaSnapshot() ?? this.scheduleSnapshot(),
        scheduleGroupDefinitions: this.scheduleGroupDefinitions(),
        scheduleComponentState: this.userScheduleReport?.getStateForStorage() ?? this.scheduleRestoredState,
      },
    };
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: null };
  }

  protected assignDataFromStorage(
    storedData: DocumentListStorageEntity & { pillState?: ReportProcessingPillState }
  ): void {
    if (!storedData?.pillState) {
      return;
    }
    this.restoringPillState = true;
    const pillState = storedData.pillState;
    const controls = this.userReportForm.controls.ReportCreteria.controls;

    this.showDelimiterOptions.set(pillState.showDelimiterOptions);
    this.showCustomDelimiter.set(pillState.showCustomDelimiter);
    this.selectedEpisodes.set(pillState.selectedEpisodes);
    this.selectedPatients = pillState.selectedPatients;
    this.selectionCriteriaModel = pillState.selectionCriteriaModel;
    this.showSelectionCriteria.set(pillState.showSelectionCriteria);
    this.multiTextEntries = pillState.multiTextEntries;
    this.multiDictEntries = pillState.multiDictEntries;
    this.allFacilitiesMap = pillState.allFacilitiesMap || {};
    this.functionList.set(pillState.functionList);
    this.hasDocumentSelectionCriteria.set(pillState.hasDocumentSelectionCriteria);
    this.outputList.set(pillState.outputList);
    this.groupItems.set(pillState.groupItems);
    this.groupFunctionCode.set(pillState.groupFunctionCode);
    this.groupHasFunction.set(pillState.groupHasFunction);
    this.groupRecordSelection.set(pillState.groupRecordSelection);
    this.groupSelectedEpisodes.set(pillState.groupSelectedEpisodes);
    this.currentReportTypeInfo = pillState.currentReportTypeInfo;
    this.currentReportDefinition = pillState.currentReportDefinition;
    this.currentParameters = pillState.currentParameters;
    this.currentQuestions = pillState.currentQuestions;
    this.predefinedSelectionCriteria = pillState.predefinedSelectionCriteria;

    controls.reportType.setValue(pillState.formValues.reportType, { emitEvent: false });
    controls.recordSelection.setValue(pillState.formValues.recordSelection, { emitEvent: false });
    controls.delimiter.setValue(pillState.formValues.delimiter, { emitEvent: false });
    controls.customDelimiter.setValue(pillState.formValues.customDelimiter, { emitEvent: false });

    // Restore episodeEntry state and validators
    if (pillState.selectedEpisodes?.length) {
      controls.episodeEntry.setValue(pillState.selectedEpisodes, { emitEvent: false });
    }
    if (pillState.functionList?.length > 0 && !pillState.formValues.recordSelection) {
      controls.episodeEntry.setValidators([Validators.required]);
    } else {
      controls.episodeEntry.clearValidators();
    }
    controls.episodeEntry.updateValueAndValidity({ emitEvent: false });

    // Restore delimiter validators
    if (pillState.showDelimiterOptions) {
      controls.delimiter.setValidators([Validators.required]);
      controls.delimiter.updateValueAndValidity({ emitEvent: false });
    }
    if (pillState.showCustomDelimiter) {
      controls.customDelimiter.setValidators([Validators.required]);
      controls.customDelimiter.updateValueAndValidity({ emitEvent: false });
    }

    if (pillState.currentParameters?.length && pillState.showSelectionCriteria) {
      this.parameterProcessor
        .processParameters(pillState.currentParameters)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (fields) => {
            this.cachedSelectionCriteriaFields = fields;
            this.selectionCriteriaFields.set(fields);
            this.applyMinDateValidatorsToRangeFields(fields);
            this.resolvedDictionaryKeys = new Set(
              fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
            );
            fields
              .filter((f) => f.type === 'cm-formly-dictionary')
              .forEach((f) => {
                const existingOnInit = f.hooks?.onInit;
                const isMulti = f.props?.multiple || (f as ExtendedFormlyFieldConfig).templateOptions?.multiple;
                f.hooks = {
                  ...f.hooks,
                  onInit: (field) => {
                    existingOnInit?.(field);
                    field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                      if (val?.OID || val?.Name) {
                        if (isMulti) {
                          this.addDictEntryFromField(field);
                        } else {
                          this.selectionCriteriaModel[field.key.toString()] = val;
                        }
                      }
                    });
                  },
                };
              });
            fields.filter((f) => this.isIndicatorField(f)).forEach((f) => {
              const key = f.key?.toString();
              if (key && this.allFacilitiesMap[key] && f.props) {
                f.props.disabled = true;
              }
            });
            this.addSelectionCriteriaControls();
            this.restoreLookupControlValues(fields);
          },
        });
    }

    // Update pill description with the report name (skip if on Scheduled reports tab)
    if (this.activeTab() !== 'Scheduled reports') {
      const reportOption = this.reportList().find((r) => r.key === pillState.formValues.report);
      if (reportOption) {
        this.updateMyFooter({ description: reportOption.text });
      }
    }

    // Phase 1: Set report value so @if(controls.report.value) renders the gated content
    controls.report.setValue(pillState.formValues.report, { emitEvent: false });
    this.cdRef.detectChanges();

    // Phase 2: After DOM renders the gated section (output dropdown, function dropdown),
    // set their values in the next macrotask
    setTimeout(() => {
      controls.output.setValue(pillState.formValues.output, { emitEvent: false });
      controls.documentFunction.setValue(pillState.formValues.documentFunction, { emitEvent: false });
      this.cdRef.detectChanges();

      // Turn off restore guard after another tick so sympl-dropdown events settle
      setTimeout(() => {
        this.restoringPillState = false;
      });
    });

    // Restore active tab and Scheduled Reports child state
    if (pillState.activeTab) {
      this.activeTab.set(pillState.activeTab);
    }
    if (pillState.scheduledReports) {
      this.cachedScheduledReportsState = pillState.scheduledReports;
      setTimeout(() => {
        this.scheduledReportTab?.restoreState(pillState.scheduledReports);
        this.cdRef.detectChanges();
      }, 0);
    }
    if (pillState.standardReportsState) {
      this.cachedStandardReportsState = pillState.standardReportsState;
      setTimeout(() => {
        this.standardReportTab?.restoreState(pillState.standardReportsState);
        this.cdRef.detectChanges();
      }, 0);
    }
    if (this.functionCode === ('RSPRE' as MidasFunctions)) {
      this.activeTab.set('Scheduled reports');
    } else if (this.functionCode === ('SR' as MidasFunctions)) {
      this.activeTab.set('Standard reports');
    } else {
      this.activeTab.set('User reports');
    }

    if (pillState.scheduleSidebarOpen && this.functionCode !== ('RSPRE' as MidasFunctions)) {
      this.scheduleSnapshot.set(pillState.scheduleSnapshot ?? null);
      this.scheduleGroupDefinitions.set(pillState.scheduleGroupDefinitions ?? []);
      this.scheduleRestoredState = pillState.scheduleComponentState ?? null;
      if (this.currentReportTypeInfo?.ReportType === 'Crystal') {
        this.crystalSchedQuestions.set(this.currentQuestions ?? []);
        this.crystalSchedParams.set(this.buildCrystalSchedParams(pillState.scheduleSnapshot ?? null));
      }
      this.showScheduleSidebar.set(true);
      this.sidebarService.setScheduleSidebarStatus(true);
    }
  }

  protected cleanUpForm(): void {
    const controls = this.userReportForm.controls.ReportCreteria.controls;
    controls.report.setValue('');
    controls.reportType.setValue('');
    controls.output.setValue('');
    controls.delimiter.setValue('');
    controls.customDelimiter.setValue('');
    controls.recordSelection.setValue(false);
    controls.episodeEntry.setValue(null);
    controls.documentFunction.setValue('');

    this.showDelimiterOptions.set(false);
    this.showCustomDelimiter.set(false);
    this.selectedEpisodes.set([]);
    this.selectedPatients = [];
    this.compileAttempted.set(false);

    this.selectionCriteriaFields.set([]);
    this.selectionCriteriaModel = {};
    this.showSelectionCriteria.set(false);
    this.multiTextEntries = {};
    this.multiDictEntries = {};
    this.allFacilitiesMap = {};
    this.resolvedDictionaryKeys.clear();

    this.groupItems.set([]);

    this.currentReportTypeInfo = null;
    this.currentReportDefinition = null;
    this.currentDocumentResponses.set([]);
    this.currentParameters = [];
    this.currentQuestions = [];
    this.predefinedSelectionCriteria = [];
    this.functionList.set([]);
    this.hasDocumentSelectionCriteria.set(false);
    this.outputList.set([...this.allOutputOptions]);
    this.openItemsService.setItemDescription(this.footerItemIndex, '');
  }

  public async saveForm() {}

  private loadReportList(restoreFromPill = false): void {
    if (restoreFromPill) {
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    }
    this.subSink.sink = this.reportService.getReportList().subscribe({
      next: (reportListData) => {
        if (reportListData?.Reports) {
          this.reportList.set(
            reportListData.Reports.map((report) => ({
              key: report.OID?.toString(),
              text: report.Name || 'Unknown Report',
            }))
          );
        }
        if (restoreFromPill) {
          const storedData = this.getStoredData();
          if (storedData) {
            this.assignDataFromStorage(storedData);
          }
          this.spinner.hide();
        }
      },
      error: (error) => {
        console.error('Failed to load report list:', error);
        this.toastService.ErrorToast('Failed to load available reports');
      },
    });
  }

  private setupFormSubscriptions(): void {
    const criteria = this.userReportForm.controls.ReportCreteria.controls;

    this.subSink.sink = criteria.report.valueChanges
      .pipe(
        filter(() => !this.restoringPillState),
        tap((reportKey) => {
          // Switching reports invalidates the captured selection-criteria snapshot the
          // sidebar is bound to. Close it so it reopens with the new report's snapshot.
          if (this.showScheduleSidebar()) {
            this.closeScheduleSidebar();
          }
          if (!reportKey) {
            this.clearSelectionCriteria();
            criteria.reportType.setValue('');
          }
        }),
        filter((reportKey) => !!reportKey),
        tap(() => {
          this.clearSelectionCriteria();
          this.compileAttempted.set(false);
          criteria.output.setValue('');
          criteria.delimiter.setValue('');
          criteria.customDelimiter.setValue('');
          this.showDelimiterOptions.set(false);
          this.showCustomDelimiter.set(false);
          this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        }),
        switchMap((reportKey) => {
          return this.reportService.getReportTypeDefinition(reportKey);
        }),
        switchMap((typeInfo) => {
          this.currentReportTypeInfo = typeInfo;
          if (!typeInfo?.ReporTrackName) {
            this.spinner.hide();
            this.clearSelectionCriteria();
            criteria.reportType.setValue(typeInfo?.ReportType || '');
            this.filterOutputOptions(typeInfo?.ReportType);
            if (typeInfo?.ReportType === 'Crystal') {
              this.loadUserReportSelectionCriteria(typeInfo);
            }
            return EMPTY;
          }

          if (typeInfo.ReportType === 'ReporTrack Group') {
            const groupRequest: DocumentGroupGetRequest = {
              GroupName: typeInfo.ReporTrackName,
              ReturnFriendly: false,
              BWordDocumentsOnly: false,
            };
            return this.documentViewerService.documentGroupGet(groupRequest).pipe(
              switchMap((groupResult) => {
                const items = groupResult?.Items || [];
                const sharedFunctionCode = items[0]?.FunctionCode?.toString() || '';
                this.groupFunctionCode.set(sharedFunctionCode);
                this.groupHasFunction.set(!!sharedFunctionCode);
                this.groupRecordSelection.set(false);
                this.groupSelectedEpisodes.set([]);
                criteria.episodeEntry.clearValidators();
                criteria.episodeEntry.setValue(null, { emitModelToViewChange: false });
                criteria.episodeEntry.updateValueAndValidity();
                if (!items.length) {
                  criteria.reportType.setValue(typeInfo.ReportType);
                  this.filterOutputOptions(typeInfo.ReportType);
                  this.spinner.hide();
                  return EMPTY;
                }
                const docRequests = items.map((item) =>
                  this.documentViewerService.getDocument({
                    Name: item.ReportName,
                    InquiryMode: false,
                    IncludeReport: true,
                    ReportDisplayed: false,
                  })
                );
                return forkJoin(docRequests).pipe(
                  tap((documents) => {
                    // Store all document responses in the signal for group reports
                    this.currentDocumentResponses.set(documents);

                    const groupItemData: GroupItemData[] = items.map((item, i) => {
                      const doc = documents[i];
                      const report = doc?.Report || null;
                      const functions = doc?.Functions || [];
                      const functionList = functions
                        .filter(
                          (f) =>
                            f.FunctionName &&
                            f.FunctionCode &&
                            this.cmFunctions.getFunctionFromFunctionCode(f.FunctionCode as MidasFunctions)
                        )
                        .map((f) => ({ key: f.FunctionCode?.toString() || f.FunctionName, text: f.FunctionName }));
                      const hasParams = !!report?.Parameters?.some((p) => p.PromptForValues);
                      const reportStyle = report?.ReportStyle ?? -1;
                      const isDocumentType = reportStyle >= ReportType.WordDocument;
                      return {
                        item,
                        document: doc,
                        report,
                        functions,
                        selectionCriteriaFields: [],
                        selectionCriteriaModel: {},
                        multiTextEntries: {},
                        multiDictEntries: {},
                        allFacilitiesMap: {},
                        resolvedDictionaryKeys: new Set<string>(),
                        cachedSelectionCriteriaFields: null,
                        currentParameters: report?.Parameters?.filter((p) => p.PromptForValues) || [],
                        predefinedSelectionCriteria: (report?.Parameters || []).filter(
                          (p) => !p.PromptForValues && p.PredicateValues?.length > 0
                        ),
                        functionList,
                        hasDocumentSelectionCriteria: hasParams,
                        selectedEpisodes: [],
                        showSelectionCriteria: false,
                        documentFunction: functionList.length === 1 ? (functionList[0].key as string) : '',
                        recordSelection: false,
                        isDocumentType,
                      };
                    });
                    this.groupItems.set(groupItemData);
                    criteria.reportType.setValue(typeInfo.ReportType);
                    this.filterOutputOptions(typeInfo.ReportType);

                    groupItemData.forEach((gItem) => {
                      if (gItem.report) {
                        this.loadGroupItemSelectionCriteria(gItem);
                      }
                    });

                    this.spinner.hide();
                  }),
                  switchMap(() => EMPTY)
                );
              })
            );
          }

          const request: GetDocumentRequest = {
            Name: typeInfo.ReporTrackName,
            InquiryMode: false,
            IncludeReport: true,
            ReportDisplayed: false,
          };
          return this.documentViewerService.getDocument(request);
        }),
        catchError((error) => {
          this.spinner.hide();
          this.toastService.ErrorToast('Failed to load report definition');
          console.error('Report definition error:', error);
          this.currentReportTypeInfo = null;
          return EMPTY;
        })
      )
      .subscribe({
        next: (document) => {
          const reportTypeName = this.currentReportTypeInfo?.ReportType || '';
          const definition = document?.Report;
          criteria.reportType.setValue(reportTypeName);
          this.filterOutputOptions(reportTypeName);

          // Store the document response as a signal (single document as array)
          this.currentDocumentResponses.set(document ? [document] : []);

          if (reportTypeName === 'ReporTrack Document') {
            const functions = document?.Functions || [];
            this.currentDocumentFunctions = functions;
            const fnOptions = functions
              .filter(
                (f) =>
                  f.FunctionName &&
                  f.FunctionCode &&
                  this.cmFunctions.getFunctionFromFunctionCode(f.FunctionCode as MidasFunctions)
              )
              .map((f) => ({ key: f.FunctionCode?.toString() || f.FunctionName, text: f.FunctionName }));
            this.functionList.set(fnOptions);

            if (fnOptions.length === 1) {
              criteria.documentFunction.setValue(fnOptions[0].key as string);
            }

            const hasParams = !!definition?.Parameters?.some((p) => p.PromptForValues);
            this.hasDocumentSelectionCriteria.set(hasParams);

            if (fnOptions.length > 0) {
              criteria.episodeEntry.setValidators([Validators.required]);
            } else {
              criteria.episodeEntry.clearValidators();
            }
          } else {
            criteria.episodeEntry.clearValidators();
            criteria.episodeEntry.setValue(null, { emitModelToViewChange: false });
          }
          criteria.episodeEntry.updateValueAndValidity();

          if (definition) {
            this.currentReportDefinition = definition;
            this.predefinedSelectionCriteria = (definition.Parameters || []).filter(
              (param) => !param.PromptForValues && param.PredicateValues?.length > 0
            );
            if (reportTypeName !== 'ReporTrack Document') {
              this.loadSelectionCriteria(definition);
            } else if (this.functionList().length === 0 && this.hasDocumentSelectionCriteria()) {
              this.loadSelectionCriteria(definition);
            } else {
              this.spinner.hide();
            }
          } else {
            this.spinner.hide();
            this.clearSelectionCriteria();
          }
        },
      });

    this.subSink.sink = criteria.output.valueChanges.subscribe((value) => {
      if (this.restoringPillState) return;
      this.showDelimiterOptions.set(value === 'text');

      if (value === 'text') {
        criteria.delimiter.setValidators([Validators.required]);
        criteria.delimiter.markAsUntouched();
      } else {
        criteria.delimiter.clearValidators();
        criteria.delimiter.setValue('');
        this.showCustomDelimiter.set(false);
        criteria.customDelimiter.clearValidators();
        criteria.customDelimiter.setValue('');
      }
      criteria.delimiter.updateValueAndValidity();
      criteria.customDelimiter.updateValueAndValidity();
    });

    this.subSink.sink = criteria.delimiter.valueChanges.subscribe((value) => {
      if (this.restoringPillState) return;
      this.showCustomDelimiter.set(value === 'other');

      if (value === 'other') {
        criteria.customDelimiter.setValidators([Validators.required]);
      } else {
        criteria.customDelimiter.clearValidators();
        criteria.customDelimiter.setValue('');
      }
      criteria.customDelimiter.updateValueAndValidity();
    });

    criteria.documentFunction.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.restoringPillState) return;
      this.selectedEpisodes.set([]);
      criteria.episodeEntry.setValue(null);
    });

    criteria.recordSelection.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((checked) => {
      if (this.restoringPillState) return;
      if (checked && this.currentReportDefinition) {
        criteria.episodeEntry.clearValidators();
        criteria.episodeEntry.updateValueAndValidity();
        if (this.cachedSelectionCriteriaFields) {
          this.showSelectionCriteria.set(true);
          this.selectionCriteriaFields.set(this.cachedSelectionCriteriaFields);
          this.addSelectionCriteriaControls();
        } else {
          this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
          this.loadSelectionCriteria(this.currentReportDefinition);
        }
      }
      if (!checked) {
        if (this.currentReportTypeInfo?.ReportType === 'ReporTrack Document') {
          criteria.episodeEntry.setValidators([Validators.required]);
          criteria.episodeEntry.updateValueAndValidity();
        }
        this.showSelectionCriteria.set(false);
      }
    });

    this.patientService.patientLookupDetails.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((details) => {
      if (!details?.OID && !details?.Name) {
        return;
      }
      if (this.lookupFieldActive) {
        return;
      }
      if (this.showScheduleSidebar()) {
        return;
      }
      const entry = toSelectionCriteriaEpisode(details);
      const isDuplicate = this.selectedEpisodes().some((e) => isSameEpisode(e, entry));
      if (!isDuplicate) {
        this.selectedEpisodes.update((list) => [...list, entry]);
      }
      criteria.episodeEntry.setValue(this.selectedEpisodes());
    });
  }

  public onOutputChange(
    value: string,
    formControlName: 'report' | 'output' | 'delimiter' | 'customDelimiter' | 'documentFunction'
  ): void {
    if (this.restoringPillState) return;
    this.userReportForm.controls.ReportCreteria.controls[formControlName].setValue(value);
    if (formControlName === 'report') {
      const reportOption = this.reportList().find((r) => r.key === value);
      this.openItemsService.setItemDescription(this.footerItemIndex, reportOption?.text || '');
      this.closeScheduleSidebar();
    }
  }

  public onDelimiterChange(event: SymplRadioGroupCustomEvent<string>): void {
    if (this.restoringPillState) return;
    this.userReportForm.controls.ReportCreteria.controls.delimiter.setValue(event.detail);
  }

  public openEpisodeLookup(): void {
    const selectedFunction = this.userReportForm.controls.ReportCreteria.controls.documentFunction.value;
    const functionCode = (selectedFunction || 'CMDL') as MidasFunctions;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(functionCode)?.FeatureLevel;
    const isEpisodeLevel = featureLevel === FeatureLevel.Episode;
    const isPatientLevel = featureLevel === FeatureLevel.Patient;
    const cmFunction = reportLookupFunction({
      functionCode,
      isEpisodeLevel,
      isPatientLevel,
      host: 'User Report Processing',
      allowNonPatient: true,
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.lookupFieldActive = '__episode__';
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    // Resets the guard once the modal we opened (not any other lookup's modal) closes,
    // covering both the value and cancel paths. modalRef.onHidden is this modal's own
    // event emitter, distinct from the service-wide modalService.onHidden that every
    // open lookup shares - so there's no cross-talk between concurrent lookups.
    const hideSub = modalRef.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    let sub: { unsubscribe(): void } | null = null;
    sub = this.patientService.patientLookupDetails
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        if (this.lookupFieldActive !== '__episode__') return;
        sub?.unsubscribe();
        this.lookupFieldActive = null;
        const entry = toSelectionCriteriaEpisode(details);
        const criteria = this.userReportForm.controls.ReportCreteria.controls;
        const isDuplicate = this.selectedEpisodes().some((e) => isSameEpisode(e, entry));
        if (!isDuplicate) {
          this.selectedEpisodes.update((list) => [...list, entry]);
        }
        criteria.episodeEntry.setValue(this.selectedEpisodes());
      });
  }

  /** Legacy "Choose <function> Episodes" label for the chosen document function (`LetterEpisodes.vb:196`, `:1260`). */
  public episodeLabel(): string {
    const code =
      this.userReportForm.controls.ReportCreteria.controls.documentFunction.value ||
      this.functionList()[0]?.key?.toString() ||
      '';
    return episodeLabelFor(code, this.functionList(), this.currentDocumentFunctions);
  }

  public groupEpisodeLabel(): string {
    return episodeLabelFor(this.groupFunctionCode());
  }

  removeEpisode(index: number): void {
    this.selectedEpisodes.update((list) => list.filter((_, i) => i !== index));
    const criteria = this.userReportForm.controls.ReportCreteria.controls;
    const episodes = this.selectedEpisodes();
    criteria.episodeEntry.setValue(episodes.length ? episodes : null);
  }

  public openDocumentDetail(): void {
    if (!this.currentReportDefinition) {
      this.toastService.ErrorToast('No report selected');
      return;
    }

    const reportTypeName =
      this.currentReportTypeInfo?.ReportType || this.getReportTypeName(this.currentReportDefinition.ReportStyle);

    const documentDetails: extReporTrackDocument = {
      Report: this.currentReportDefinition,
      Functions: this.currentDocumentFunctions,
      ReportType: reportTypeName,
    };

    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'User Report',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: false,
        functionCode: this.functionCode,
        patientOID: '',
        encounterOID: '',
        episodeOID: '',
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  public loadHelpDocument(): void {
    const tab = this.activeTab();
    let helpArg: string;
    if (tab === 'Scheduled reports') {
      helpArg = 'Scheduled_reports';
    } else if (tab === 'Standard reports') {
      helpArg = this.standardReportTab?.helpTopic() ?? 'Standard_reports';
    } else {
      helpArg = 'User_Reports';
    }
    this.helpService.loadHelpDocument(helpArg);
  }

  public openScheduleSidebar(): void {
    if (this.currentReportTypeInfo?.ReportType === 'ReporTrack Group') {
      if (this.groupItems().length === 0) {
        this.toastService.ErrorToast('No group items available to schedule');
        this.showScheduleSidebar.set(false);
        return;
      }

      const invalidGroup = this.groupItems().find((g) => g.report?.Message !== '');

      if (invalidGroup) {
        this.subSink.sink = this.reportService
          .reporTrackReportGetByName(invalidGroup.item.ReportName, true, false)
          .subscribe({
            next: (report) => {
              this.toastService.ErrorToast(
                report?.Message || 'One or more group items are invalid and cannot be scheduled'
              );
              this.showScheduleSidebar.set(false);
              return;
            },
          });
        return;
      }
    }
    const willOpen = !this.showScheduleSidebar();
    if (willOpen && !this.userReportForm.controls.ReportCreteria.controls.report.value) {
      this.compileAttempted.set(true);
      return;
    }
    // Crystal criteria are asked for in the sidebar like every other report type: the questions
    // go in as `crystalQuestions`, prefilled from this screen via the selection snapshot, and the
    // schedule row is rebuilt from the answers the user leaves there (onScheduleCriteriaCaptured).
    const isCrystal = this.currentReportTypeInfo?.ReportType === 'Crystal';
    if (willOpen) {
      this.scheduleGroupDefinitions.set(this.captureGroupDefinitions());
      this.scheduleSnapshot.set(this.captureSelectionSnapshot());
      this.crystalSchedQuestions.set(isCrystal ? this.currentQuestions ?? [] : []);
      this.crystalSchedParams.set(isCrystal ? this.buildCrystalSchedParams() : null);
    } else {
      this.scheduleSnapshot.set(null);
      this.scheduleGroupDefinitions.set([]);
      this.crystalSchedQuestions.set([]);
      this.crystalSchedParams.set(null);
    }
    this.showScheduleSidebar.set(willOpen);
    this.sidebarService.setScheduleSidebarStatus(this.showScheduleSidebar());
  }

  /** Crystal: re-freeze the schedule row from the answers given in the sidebar's criteria step. */
  public onScheduleCriteriaCaptured(snapshot: SelectionCriteriaSnapshot): void {
    this.crystalSchedParams.set(this.buildCrystalSchedParams(snapshot));
  }

  public closeScheduleSidebar(): void {
    this.showScheduleSidebar.set(false);
    this.scheduleSnapshot.set(null);
    this.scheduleGroupDefinitions.set([]);
    this.crystalSchedQuestions.set([]);
    this.crystalSchedParams.set(null);
    this.scheduleRestoredState = null;
    this.sidebarService.setScheduleSidebarStatus(false);
  }

  private captureGroupDefinitions(): GroupItemDefinition[] {
    return this.groupItems().map((g) => ({
      reportOID: g.item.ReportOID,
      reportName: g.item.ReportName,
      functionCode: this.groupFunctionCode() || g.item.FunctionCode?.toString() || '',
      parameters: g.report?.Parameters ? [...g.report.Parameters] : [],
      reportDefinition: g.report ? { ...g.report } : undefined,
    }));
  }

  private captureSelectionSnapshot(): SelectionCriteriaSnapshot {
    return {
      documentFunction: this.userReportForm.controls.ReportCreteria.controls.documentFunction.value,
      recordSelection: this.userReportForm.controls.ReportCreteria.controls.recordSelection.value,
      selectedEpisodes: this.selectedEpisodes().map((e) => ({ ...e })),
      selectionCriteriaModel: { ...this.selectionCriteriaModel },
      multiTextEntries: Object.fromEntries(Object.entries(this.multiTextEntries).map(([k, v]) => [k, [...v]])),
      multiDictEntries: Object.fromEntries(
        Object.entries(this.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))])
      ),
      groupRecordSelection: this.groupRecordSelection(),
      groupSelectedEpisodes: this.groupSelectedEpisodes().map((e) => ({ ...e })),
      groupFunctionCode: this.groupFunctionCode(),
      groupItems: this.groupItems().map((g) => ({
        reportOID: g.item.ReportOID,
        selectionCriteriaModel: { ...g.selectionCriteriaModel },
        multiTextEntries: Object.fromEntries(Object.entries(g.multiTextEntries).map(([k, v]) => [k, [...v]])),
        multiDictEntries: Object.fromEntries(
          Object.entries(g.multiDictEntries).map(([k, v]) => [k, v.map((d) => ({ ...d }))])
        ),
      })),
    };
  }

  public compileReport(): void {
    this.compileAttempted.set(true);
    this.markRangeFieldsRequiredErrors(this.selectionCriteriaFields(), this.selectionCriteriaModel);
    for (const gItem of this.groupItems()) {
      this.markRangeFieldsRequiredErrors(gItem.selectionCriteriaFields, gItem.selectionCriteriaModel);
    }

    const reportInfoType = this.currentReportTypeInfo.ReportType;

    if (reportInfoType === 'Crystal') {
      // Same mandatory-criteria gate as the schedule path — the Crystal branch returns before the
      // ReporTrack checks below, so without this an empty required panel renders anyway.
      if (!this.userReportForm.controls.ReportCreteria.controls.report.value || !this.validateCrystalCriteria()) {
        return;
      }
      // Launch Report Viewer
      const criteriaFields = this.cachedSelectionCriteriaFields?.map((field) => ({ key: field.key, type: field.type }));
      const reports = this.currentReportTypeInfo.CrystalReportNames ?? [];
      const commonPayload = {
        OID: this.currentReportTypeInfo.OID,
        sessionID: this.midasUser?.SessionID?.toString() || '',
        version: require('../../../package.json').version,
        user: this.midasUser.Code,
        reportSQLType: this.currentReportTypeInfo.ReportSQLType?.toString() || '',
        questions: this.currentQuestions,
        selectionCriteria: this.buildCrystalSelectionCriteria(),
        criteriaFields,
        functionCode: this.functionCode,
      };

      if (reports.length === 0) {
        this.toastService.ErrorToast(
          'No Crystal report names are defined for this report type. Please contact your system administrator.'
        );
        return;
      }

      // Each Crystal report opens in its own browser tab, matching the other report viewers.
      // The viewer tabs queue among themselves so only one compiles at a time.
      for (const rpt of reports) {
        this.openCrystalViewerTab({ ...commonPayload, name: rpt.Name });
      }

      return;
    }

    const criteria = this.userReportForm.controls.ReportCreteria.controls;
    const baseControlsInvalid =
      !criteria.report.value ||
      !criteria.output.value ||
      criteria.episodeEntry.invalid ||
      criteria.delimiter.invalid ||
      criteria.customDelimiter.invalid;
    if (baseControlsInvalid) {
      this.toastService.ErrorToast('Please fill all required fields');
      this.userReportForm.markAllAsTouched();
      return;
    }

    if (this.hasEmptyRequiredSelectionCriteria()) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    if (!this.currentReportTypeInfo?.ReporTrackName) {
      this.toastService.ErrorToast('No ReporTrack report name available for this report');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-shadow
    let ReportType = this.currentReportTypeInfo?.ReportType?.trim().toLowerCase();
    if (ReportType === 'reportrack group') {
      this.compileGroupReport();
      return;
    }

    const { output, delimiter, customDelimiter, documentFunction } =
      this.userReportForm.controls.ReportCreteria.getRawValue();
    const outputDevice = OUTPUT_DEVICE_MAP[output];
    if (!outputDevice) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }

    const reportName = this.currentReportTypeInfo.ReporTrackName;
    const reportType = this.currentReportTypeInfo.ReportType;
    const selectionCriteria = this.buildSelectionCriteriaPayload();
    const episodes = this.selectedEpisodes();
    this.selectedPatients = episodes.map((ep) => ({
      PatientOID: ep.patientOID,
      EncounterOID: ep.encounterOID,
      EpisodeOID: ep.episodeOID,
      ...(ep.isNonPatient && { IsNonPatient: true, NonPatientName: ep.nonPatientName }),
    }));

    if (reportType === 'ReporTrack Report') {
      const allReportParameters = [...selectionCriteria.Parameters, ...this.predefinedSelectionCriteria];
      const compileData = {
        ReportName: reportName,
        OutputDevice: outputDevice,
        ...(allReportParameters.length > 0 && { SelectionCriteria: { Parameters: allReportParameters } }),
        sessionID: this.midasUser?.SessionID,
        UserName: this.midasUser?.Name || '',
        ...(output === 'text' && delimiter && (delimiter !== 'other' || customDelimiter)
          ? { delimiter: this.getDelimiterValue(delimiter, customDelimiter) }
          : {}),
        ...(documentFunction && { FunctionCode: documentFunction }),
        UserReportName: this.currentReportTypeInfo?.Name || reportName,
      };

      const storageKey = `report-compile-data-${reportName}-${Date.now()}`;
      localStorage.setItem(storageKey, JSON.stringify(compileData));

      const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
      const params = new URLSearchParams({
        name: reportName,
        output,
        userId: this.midasUser?.OID?.toString() || '',
        sessionID: this.midasUser?.SessionID?.toString() || '',
        storageKey,
      });
      window.open(`${baseHref}#/report-compile-viewer?${params.toString()}`, '_blank');
    } else {
      // ReporTrack Document or Group
      const { recordSelection } = this.userReportForm.controls.ReportCreteria.getRawValue();
      const hasNoLinkedFunction = this.functionList().length === 0;
      const includeSelectionCriteria = recordSelection || hasNoLinkedFunction;
      const allParameters = [
        ...(includeSelectionCriteria ? selectionCriteria.Parameters : []),
        ...(includeSelectionCriteria ? this.predefinedSelectionCriteria : []),
      ];
      const documentCompileData: Record<string, unknown> = {
        documentName: reportName,
        functionCode: documentFunction,
        outputOption: output,
        ...(!recordSelection && !hasNoLinkedFunction && { selectedPatients: this.selectedPatients }),
        userId: this.midasUser?.OID?.toString() || '',
        sessionID: this.midasUser?.SessionID?.toString() || '',
        type: reportType,
        userName: this.midasUser?.Name || '',
        ...(allParameters.length > 0 && { selectionCriteria: allParameters }),
        UserReportName: this.currentReportTypeInfo?.Name || reportName,
      };

      localStorage.setItem('document-compile-data', JSON.stringify(documentCompileData));

      const documentViewerUrl = this.generateDocumentViewerURL(documentFunction, output);
      window.open(documentViewerUrl, '_blank');
    }
  }

  // Frees the payload of viewer tabs the user closed. Open tabs are untouched: sessionStorage is
  // cloned into them at open time, so only this tab's copy goes away.
  private purgeClosedCrystalTabs(): void {
    crystalTabs.forEach((tab, instance) => {
      if (tab.closed) {
        crystalTabs.delete(instance);
        this.sessionStorage.removeItem(`user-report-parameters|${instance}`);
      }
    });
  }

  private nextCrystalInstance(): number {
    let instance = 1;
    while (!crystalTabs.get(instance)?.closed) {
      if (!crystalTabs.has(instance)) {
        return instance;
      }
      instance++;
    }
    return instance;
  }

  /**
   * Stores the Crystal payload under a fresh instance id and opens the viewer in a new browser tab.
   * sessionStorage is shared with tabs opened from this one, so the viewer (and the Web Forms page
   * it iframes) can read the payload back by instance.
   */
  private openCrystalViewerTab(payload: Record<string, unknown>): void {
    this.purgeClosedCrystalTabs();
    const instance = this.nextCrystalInstance();
    this.sessionStorage.setItem(`user-report-parameters|${instance}`, JSON.stringify(payload));
    const baseHref = window.location.href.split('#')[0];
    const tab = window.open(`${baseHref}#/crystal-viewer?instance=${instance}`, '_blank');
    if (tab) {
      crystalTabs.set(instance, tab);
    } else {
      crystalTabs.delete(instance);
      this.sessionStorage.removeItem(`user-report-parameters|${instance}`);
    }
  }
  /**
   * Compile a Standard Report (M/MUMPS text → PDF). Emitted by the Standard reports tab with a
   * fully-built StdReport payload. Serializes the compile request and opens the shared compile
   * viewer with `kind=standard` so the viewer routes it through the StandardReport WebAPI
   * pipeline. This is the ONLY path that sets kind=standard — ReporTrack reports (including those
   * that use the "Standard Window" output device, i.e. output=standard) never come through here.
   */
  public onStandardCompile(payload: StandardReportCompilePayload): void {
    if (payload.stdReport?.ReportType === 'Crystal') {
      this.compileCrystalStandardReport(payload);
      return;
    }

    const compileData: StandardReportCompileRequest = {
      StdReport: payload.stdReport,
      ReportName: payload.reportName,
      UserReportName: payload.userReportName,
      OutputDevice: payload.stdReport?.OutputDevice ?? 'Standard Window',
      userId: this.midasUser?.OID,
      sessionID: this.midasUser?.SessionID,
      userName: this.midasUser?.Name || '',
    };

    const storageKey = `report-compile-data-${payload.reportName}-${Date.now()}`;
    localStorage.setItem(storageKey, JSON.stringify(compileData));

    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      name: payload.reportName,
      output: payload.output,
      kind: 'standard',
      userId: this.midasUser?.OID?.toString() || '',
      sessionID: this.midasUser?.SessionID?.toString() || '',
      storageKey,
    });
    window.open(`${baseHref}#/report-compile-viewer?${params.toString()}`, '_blank');
  }

  /**
   * Compile a Crystal-type Standard Report through the ASP.NET Crystal viewer.
   */
  private compileCrystalStandardReport(payload: StandardReportCompilePayload): void {
    const std = payload.stdReport;
    const reportName = payload.focusStdRpt?.CrystalReportName || std.CrystalReportNames?.[0]?.CrystalReportName;
    if (!reportName) {
      this.toastService.ErrorToast('No Crystal report name available for this report');
      return;
    }

    this.openCrystalViewerTab({
      name: reportName,
      OID: std.OID,
      sessionID: this.midasUser?.SessionID?.toString() || '',
      version: require('../../../package.json').version,
      user: this.midasUser.Code,
      reportSQLType: std.ReportSQLType?.toString() || '',
      kind: 'standard',
      reportDisplayName: std.Name ?? '',
      userId: this.midasUser?.OID,
      fields: std.Fields ?? [],
      focusStdRpt: payload.focusStdRpt,
      functionCode: 'SR' as MidasFunctions,
    });
  }

  private compileGroupReport(): void {
    const { output } = this.userReportForm.controls.ReportCreteria.getRawValue();
    if (!OUTPUT_DEVICE_MAP[output]) {
      this.toastService.ErrorToast('Please fill all required fields');
      return;
    }
    const recordSelection = this.groupRecordSelection();

    if (recordSelection || !this.groupHasFunction()) {
      if (this.hasEmptyGroupItemSelectionCriteria()) {
        this.toastService.ErrorToast('Please fill all required fields');
        return;
      }
    }

    const groupName = this.currentReportTypeInfo?.Name || '';
    const entryLog = GetDefaultAccessLog();
    entryLog.EntryLog = true;
    entryLog.DataSaved = false;
    entryLog.FunctionCode = 'GRPT';
    entryLog.ReportName = groupName;
    this.accesslogService.addAuditLog(entryLog).subscribe((accessLogId) => {
      if (accessLogId && accessLogId > 0) {
        const exitLog = GetDefaultAccessLog();
        exitLog.EntryLog = false;
        exitLog.DataSaved = true;
        exitLog.FunctionCode = 'GRPT';
        exitLog.ReportName = groupName;
        exitLog.OID = accessLogId;
        this.accesslogService.addAuditLog(exitLog).subscribe();
      }
    });

    const hasFunction = this.groupHasFunction();
    const skipPatients = recordSelection || !hasFunction;

    if (!skipPatients) {
      this.selectedPatients = this.groupSelectedEpisodes().map((episode) => ({
        PatientOID: episode.patientOID,
        EncounterOID: episode.encounterOID,
        EpisodeOID: episode.episodeOID,
        ...(episode.isNonPatient && { IsNonPatient: true, NonPatientName: episode.nonPatientName }),
      }));
    }

    for (const gItem of this.groupItems()) {
      const itemCriteria = this.buildGroupItemSelectionCriteriaPayload(gItem);
      const includeSelectionCriteria = recordSelection || !hasFunction;
      const userEnteredParams =
        includeSelectionCriteria && itemCriteria.Parameters.length > 0 ? itemCriteria.Parameters : [];
      const allParameters = [
        ...userEnteredParams,
        ...(includeSelectionCriteria ? gItem.predefinedSelectionCriteria : []),
      ];
      const mergedCriteria = allParameters.length > 0 ? { Parameters: allParameters } : null;

      if (gItem.isDocumentType) {
        this.compileDocumentInNewTab(
          gItem.item.ReportName,
          this.groupFunctionCode() || gItem.item.FunctionCode?.toString() || '',
          output,
          skipPatients,
          mergedCriteria
        );
      } else {
        this.compileReportInNewTab(gItem.item.ReportName, output, mergedCriteria, []);
      }
    }
  }

  private compileReportInNewTab(
    reportName: string,
    output: string,
    selectionCriteria: { Parameters: ReporTrackReportParameter[] } | null,
    hiddenPredicateParams: ReporTrackReportParameter[] = []
  ): void {
    const outputDevice = OUTPUT_DEVICE_MAP[output] || 'Standard Window';
    const allParams = [...(selectionCriteria?.Parameters || []), ...hiddenPredicateParams];

    const compileData = {
      ReportName: reportName,
      OutputDevice: outputDevice,
      ...(allParams.length > 0 && { SelectionCriteria: { Parameters: allParams } }),
      sessionID: this.midasUser?.SessionID,
      UserName: this.midasUser?.Name || '',
      UserReportName: this.currentReportTypeInfo?.Name || reportName,
      IsGroupItem: true,
    };

    const storageKey = `report-compile-data-${reportName}-${Date.now()}`;
    localStorage.setItem(storageKey, JSON.stringify(compileData));

    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      name: reportName,
      output,
      userId: this.midasUser?.OID?.toString() || '',
      sessionID: this.midasUser?.SessionID?.toString() || '',
      storageKey,
    });
    window.open(`${baseHref}#/report-compile-viewer?${params.toString()}`, '_blank');
  }

  private compileDocumentInNewTab(
    reportName: string,
    functionCode: string,
    output: string,
    recordSelection: boolean,
    selectionCriteria: { Parameters: ReporTrackReportParameter[] } | null = null
  ): void {
    const storageKey = `document-compile-data-${reportName}-${Date.now()}`;
    const documentCompileData: Record<string, unknown> = {
      documentName: reportName,
      functionCode,
      outputOption: output,
      ...(!recordSelection && { selectedPatients: this.selectedPatients }),
      userId: this.midasUser?.OID?.toString() || '',
      sessionID: this.midasUser?.SessionID?.toString() || '',
      type: 'ReporTrack Document',
      userName: this.midasUser?.Name || '',
      UserReportName: this.currentReportTypeInfo?.Name || reportName,
      IsGroupItem: true,
      ...(selectionCriteria &&
        selectionCriteria.Parameters.length > 0 && { selectionCriteria: selectionCriteria.Parameters }),
    };

    localStorage.setItem(storageKey, JSON.stringify(documentCompileData));

    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      name: reportName,
      functionCode,
      userId: this.midasUser?.OID?.toString() || '',
      sessionID: this.midasUser?.SessionID?.toString() || '',
      type: 'ReporTrack Document',
      outputOption: output,
      storageKey,
    });
    window.open(`${baseHref}#/document-viewer?${params.toString()}`, '_blank');
  }

  /**
   * Generate URL for document-viewer component
   */
  private generateDocumentViewerURL(functionCode: string, outputOption: string): string {
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const userId = this.midasUser?.OID?.toString() || '';
    const sessionID = this.authenticationService.getSessionId()?.toString() || '';
    const reportName = this.currentReportTypeInfo?.ReporTrackName || '';
    const reportType = this.currentReportTypeInfo?.ReportType || 'ReportTrack Document';

    const params = new URLSearchParams({
      name: reportName,
      functionCode,
      userId,
      sessionID,
      type: reportType,
      outputOption,
    });

    return `${baseHref}#/document-viewer?${params.toString()}`;
  }

  private getDelimiterValue(delimiter: string, customDelimiter: string): string {
    switch (delimiter) {
      case 'comma':
        return ',';
      case 'tab':
        return '\t';
      case 'space':
        return ' ';
      case 'other':
        return customDelimiter;
      default:
        return '\t';
    }
  }

  private hasEmptyRequiredSelectionCriteria(): boolean {
    // Check indicator params — range and facilities both required
    for (const param of this.currentParameters.filter(p => this.parameterProcessor.isIndicatorParam(p))) {
      const paramKey = param.OID?.toString() || param.DisplayName;
      const startVal = this.selectionCriteriaModel[`${paramKey}_start`];
      const endVal = this.selectionCriteriaModel[`${paramKey}_end`];
      if (!startVal || !endVal) return true;
      const allFacilities = !!this.allFacilitiesMap[paramKey];
      if (!allFacilities && (!this.multiDictEntries[paramKey] || this.multiDictEntries[paramKey].length === 0)) return true;
    }

    // Check required date fields (Moment fields are optional)
    const dateParams = this.currentParameters.filter(p => p.DataType === 'Date');
    for (const param of dateParams) {
      const paramKey = param.OID?.toString() || param.DisplayName;
      if (param.Operator === 'Between' || param.Operator === 'NotBetween') {
        const startVal = this.selectionCriteriaModel[`${paramKey}_start`];
        const endVal = this.selectionCriteriaModel[`${paramKey}_end`];
        if (!startVal || !endVal) return true;
      } else {
        const val = this.selectionCriteriaModel[paramKey];
        if (!val) return true;
      }
    }

    // Check required text fields
    for (const field of this.selectionCriteriaFields()) {
      if (this.isTextFieldEmpty(field)) return true;
    }

    // Check required dictionary fields (skip indicator params — already checked above)
    for (const field of this.selectionCriteriaFields()) {
      if (field.type === 'cm-formly-dictionary' && field.props?.mandatory && !field.props?.indicatorParam) {
        const key = field.key?.toString();
        const isMulti = field.props?.multiple;
        if (isMulti) {
          const entries = this.multiDictEntries[key];
          if (!entries || entries.length === 0) return true;
        } else {
          if (!this.selectionCriteriaModel[key]) return true;
        }
      }
    }

    // Check date range end-before-start
    for (const field of this.selectionCriteriaFields()) {
      if (this.isDateRangeField(field) && this.isDateRangeEndBeforeStart(field)) return true;
    }

    // Check minimum/maximum date
    for (const field of this.selectionCriteriaFields()) {
      if ((this.isDateField(field) || this.isDateRangeField(field)) && (this.isDateBeforeMinimum(field) || this.isDateAfterMaximum(field))) return true;
    }

    // Check indicator Start/End month errors set by the month hooks (Invalid date, Must be before 2700, order)
    for (const field of this.selectionCriteriaFields()) {
      if (this.isIndicatorField(field) && this.isIndicatorRangeHasErrors(field)) return true;
    }

    return false;
  }

  /**
   * Mandatory-criteria check for Crystal. hasEmptyRequiredSelectionCriteria() drives its date and
   * indicator checks off currentParameters (ReporTrack), which a Crystal report never has — so it
   * returns false however empty the panel is. Walk the rendered fields instead, the same way the
   * group-item check does.
   */
  private validateCrystalCriteria(): boolean {
    this.compileAttempted.set(true);
    this.markRangeFieldsRequiredErrors(this.selectionCriteriaFields(), this.selectionCriteriaModel);
    const invalid = this.selectionCriteriaFields().some((field) => {
      if (this.isTextFieldEmpty(field)) return true;
      if (this.isDateField(field) || this.isDateRangeField(field)) {
        if (this.isDateFieldEmpty(field)) return true;
        if (this.isDateBeforeMinimum(field) || this.isDateAfterMaximum(field)) return true;
      }
      if (this.isDateRangeField(field) && this.isDateRangeEndBeforeStart(field)) return true;
      if (field.type === 'cm-formly-dictionary' && field.props?.mandatory && !field.props?.indicatorParam) {
        const key = field.key?.toString();
        return field.props?.multiple ? !this.multiDictEntries[key]?.length : !this.selectionCriteriaModel[key];
      }
      return false;
    });
    if (invalid) {
      this.toastService.ErrorToast('Please fill all required fields');
      this.cdRef.markForCheck();
      return false;
    }
    return true;
  }

  private hasEmptyGroupItemSelectionCriteria(): boolean {
    for (const gItem of this.groupItems()) {
      if (!gItem.showSelectionCriteria) continue;
      for (const param of gItem.currentParameters.filter(p => this.parameterProcessor.isIndicatorParam(p))) {
        const paramKey = param.OID?.toString() || param.DisplayName;
        const startVal = gItem.selectionCriteriaModel[`${paramKey}_start`];
        const endVal = gItem.selectionCriteriaModel[`${paramKey}_end`];
        if (!startVal || !endVal) return true;
        const allFacilities = !!(gItem.allFacilitiesMap || {})[paramKey];
        if (!allFacilities && (!gItem.multiDictEntries[paramKey] || gItem.multiDictEntries[paramKey].length === 0)) return true;
      }
      for (const field of gItem.selectionCriteriaFields) {
        if (this.isIndicatorField(field) && this.isIndicatorRangeHasErrors(field)) return true;
        if (this.isTextFieldEmpty(field, gItem.selectionCriteriaModel)) return true;
        if (this.isDateField(field) || this.isDateRangeField(field)) {
          if (this.isDateFieldEmpty(field, gItem.selectionCriteriaModel)) return true;
        }
        if (field.type === 'cm-formly-dictionary' && field.props?.mandatory && !field.props?.indicatorParam) {
          const key = field.key?.toString();
          const isMulti = field.props?.multiple;
          if (isMulti) {
            const entries = gItem.multiDictEntries[key];
            if (!entries || entries.length === 0) return true;
          } else {
            if (!gItem.selectionCriteriaModel[key]) return true;
          }
        }
        if (this.isDateRangeField(field) && this.isDateRangeEndBeforeStart(field, gItem.selectionCriteriaModel)) return true;
        if ((this.isDateField(field) || this.isDateRangeField(field)) && (this.isDateBeforeMinimum(field, gItem.selectionCriteriaModel) || this.isDateAfterMaximum(field, gItem.selectionCriteriaModel))) return true;
      }
    }
    return false;
  }

  private buildSelectionCriteriaPayload(): { Parameters: ReporTrackReportParameter[] } {
    const parameters = this.currentParameters
      .map((param) => {
        const paramKey = param.OID?.toString() || param.DisplayName;
        const { PredicateValues, ...rest } = param;

        // Indicator — Start/End month (legacy M/yyyy) and the facility scope, never the facilities as values.
        if (this.parameterProcessor.isIndicatorParam(param)) {
          return {
            ...rest,
            ...indicatorPromptValues(
              param,
              this.selectionCriteriaModel,
              this.multiDictEntries[paramKey],
              !!(this.allFacilitiesMap || {})[paramKey]
            ),
          };
        }

        if (this.resolvedDictionaryKeys.has(paramKey)) {
          const multiEntries = this.multiDictEntries[paramKey];
          if (multiEntries?.length) {
            return {
              ...rest,
              PredicateValues: multiEntries.map((v) => ({
                OID: v.OID ?? 0,
                Name: v.Name ?? '',
                Code: v.Code ?? '',
              })),
            };
          }
          const dictValue = this.selectionCriteriaModel[paramKey];
          if (!dictValue) return null;
          const dictValues = Array.isArray(dictValue) ? dictValue : [dictValue];
          const predicateValues: DictTerm[] = dictValues.map((v: DictTerm) => ({
            OID: v.OID ?? 0,
            Name: v.Name ?? '',
            Code: v.Code ?? '',
          }));
          return { ...rest, PredicateValues: predicateValues };
        }

        if (param.Operator === 'Between' || param.Operator === 'NotBetween') {
          const startVal = (this.selectionCriteriaModel[`${paramKey}_start`] as string) || '';
          const endVal = (this.selectionCriteriaModel[`${paramKey}_end`] as string) || '';
          if (!startVal && !endVal) return null;
          return {
            ...rest,
            PredicateValues: [
              { OID: 0, Name: startVal },
              { OID: 0, Name: endVal },
            ],
          };
        }

        if ((param.Operator === 'InList' || param.Operator === 'NotInList') && PredicateValues?.length) {
          const selectValue = this.selectionCriteriaModel[paramKey];
          if (!selectValue) return null;
          const selectedOIDs: number[] = Array.isArray(selectValue) ? selectValue : [selectValue];
          const predicateValues: DictTerm[] = selectedOIDs.map((oid) => {
            const match = PredicateValues.find((pv) => pv.OID === oid);
            return { OID: match?.OID ?? oid, Name: match?.Name ?? '' };
          });
          return { ...rest, PredicateValues: predicateValues };
        }

        if (this.parameterProcessor.isMultiTextParam(param)) {
          const entries = this.multiTextEntries[paramKey] || [];
          if (!entries.length) return null;
          return {
            ...rest,
            PredicateValues: entries.map((entry) => ({ OID: 0, Name: entry })),
          };
        }

        const modelValue = this.selectionCriteriaModel[paramKey];
        if (!modelValue) return null;

        if (typeof modelValue === 'object' && 'id' in (modelValue as object)) {
          const lookupVal = modelValue as { id: number; displayName: string; encounterOID?: number };
          if (!lookupVal.id) return null;
          return {
            ...rest,
            PredicateValues: [{ OID: 0, Name: lookupVal.displayName || '' }],
            ChosenPatients: [{ PatientOID: lookupVal.id, EncounterOID: lookupVal.encounterOID || 0, EpisodeOID: 0 }],
          };
        }

        return {
          ...rest,
          PredicateValues: [{ OID: 0, Name: String(modelValue) }],
        };
      })
      .filter(Boolean) as ReporTrackReportParameter[];

    return { Parameters: parameters };
  }

  private buildGroupItemSelectionCriteriaPayload(gItem: GroupItemData): { Parameters: ReporTrackReportParameter[] } {
    const parameters = gItem.currentParameters
      .map((param) => {
        const paramKey = param.OID?.toString() || param.DisplayName;
        const { PredicateValues, ...rest } = param;

        // Indicator — Start/End month (legacy M/yyyy) and the facility scope, never the facilities as values.
        if (this.parameterProcessor.isIndicatorParam(param)) {
          return {
            ...rest,
            ...indicatorPromptValues(
              param,
              gItem.selectionCriteriaModel,
              gItem.multiDictEntries[paramKey],
              !!(gItem.allFacilitiesMap || {})[paramKey]
            ),
          };
        }

        if (gItem.resolvedDictionaryKeys.has(paramKey)) {
          const multiEntries = gItem.multiDictEntries[paramKey];
          if (multiEntries?.length) {
            return {
              ...rest,
              PredicateValues: multiEntries.map((v) => ({
                OID: v.OID ?? 0,
                Name: v.Name ?? '',
                Code: v.Code ?? '',
              })),
            };
          }
          const dictValue = gItem.selectionCriteriaModel[paramKey];
          if (!dictValue) return null;
          const dictValues = Array.isArray(dictValue) ? dictValue : [dictValue];
          const predicateValues: DictTerm[] = dictValues.map((v: DictTerm) => ({
            OID: v.OID ?? 0,
            Name: v.Name ?? '',
            Code: v.Code ?? '',
          }));
          return { ...rest, PredicateValues: predicateValues };
        }

        if (param.Operator === 'Between' || param.Operator === 'NotBetween') {
          const startVal = (gItem.selectionCriteriaModel[`${paramKey}_start`] as string) || '';
          const endVal = (gItem.selectionCriteriaModel[`${paramKey}_end`] as string) || '';
          if (!startVal && !endVal) return null;
          return {
            ...rest,
            PredicateValues: [
              { OID: 0, Name: startVal },
              { OID: 0, Name: endVal },
            ],
          };
        }

        if ((param.Operator === 'InList' || param.Operator === 'NotInList') && PredicateValues?.length) {
          const selectValue = gItem.selectionCriteriaModel[paramKey];
          if (!selectValue) return null;
          const selectedOIDs: number[] = Array.isArray(selectValue) ? selectValue : [selectValue];
          const predicateValues: DictTerm[] = selectedOIDs.map((oid) => {
            const match = PredicateValues.find((pv) => pv.OID === oid);
            return { OID: match?.OID ?? oid, Name: match?.Name ?? '' };
          });
          return { ...rest, PredicateValues: predicateValues };
        }

        if (this.parameterProcessor.isMultiTextParam(param)) {
          const entries = gItem.multiTextEntries[paramKey] || [];
          if (!entries.length) return null;
          return {
            ...rest,
            PredicateValues: entries.map((entry) => ({ OID: 0, Name: entry })),
          };
        }

        const modelValue = gItem.selectionCriteriaModel[paramKey];
        if (!modelValue) return null;

        if (typeof modelValue === 'object' && 'id' in (modelValue as object)) {
          const lookupVal = modelValue as { id: number; displayName: string; encounterOID?: number };
          if (!lookupVal.id) return null;
          return {
            ...rest,
            PredicateValues: [{ OID: 0, Name: lookupVal.displayName || '' }],
            ChosenPatients: [{ PatientOID: lookupVal.id, EncounterOID: lookupVal.encounterOID || 0, EpisodeOID: 0 }],
          };
        }

        return {
          ...rest,
          PredicateValues: [{ OID: 0, Name: String(modelValue) }],
        };
      })
      .filter(Boolean) as ReporTrackReportParameter[];

    return { Parameters: parameters };
  }

  private buildQuestionsSelectionCriteriaPayload(): { Parameters: UserReportDefnUserQuestions[] } {
    const parameters = this.currentQuestions
      .map((param) => {
        const paramKey = param.Prompt.replace(' ', '');

        if (this.resolvedDictionaryKeys.has(paramKey)) {
          const dictValue = this.selectionCriteriaModel[paramKey];
          if (!dictValue) return null;
          const dictValues = Array.isArray(dictValue) ? dictValue : [dictValue];
          const predicateValues: DictTerm[] = dictValues.map((v: DictTerm) => ({
            OID: v.OID ?? 0,
            Name: v.Name ?? '',
            Code: v.Code ?? '',
          }));
          return { ...param, PredicateValues: predicateValues };
        }

        const modelValue = this.selectionCriteriaModel[paramKey];
        if (!modelValue) return null;
        return {
          ...param,
          PredicateValues: [{ OID: 0, Name: String(modelValue) }],
        };
      })
      .filter(Boolean) as UserReportDefnUserQuestions[];

    return { Parameters: parameters };
  }

  private loadSelectionCriteria(reportDef: ReporTrackReport): void {
    const parameters = reportDef.Parameters?.filter((param) => !!param.PromptForValues) || [];

    this.predefinedSelectionCriteria = (reportDef.Parameters || []).filter(
      (param) => !param.PromptForValues && param.PredicateValues?.length > 0
    );

    if (!parameters.length) {
      this.spinner.hide();
      this.clearSelectionCriteria();
      return;
    }

    this.currentParameters = parameters;

    this.parameterProcessor
      .processParameters(parameters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          this.spinner.hide();
          this.cachedSelectionCriteriaFields = fields;
          this.showSelectionCriteria.set(true);
          this.selectionCriteriaFields.set(fields);
          this.applyMinDateValidatorsToRangeFields(fields);
          this.selectionCriteriaModel = {};
          this.resolvedDictionaryKeys = new Set(
            fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
          );
          fields
            .filter((f) => f.type === 'cm-formly-dictionary')
            .forEach((f) => {
              const isMulti = f.props?.multiple || (f as ExtendedFormlyFieldConfig).templateOptions?.multiple;
              f.hooks = {
                onInit: (field) => {
                  field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                    if (val?.OID || val?.Name) {
                      if (isMulti) {
                        this.addDictEntryFromField(field);
                      } else {
                        this.selectionCriteriaModel[field.key.toString()] = val;
                      }
                    }
                  });
                },
              };
            });
          this.addSelectionCriteriaControls();
        },
        error: (error) => {
          this.spinner.hide();
          console.error('Failed to process selection criteria:', error);
          this.clearSelectionCriteria();
        },
      });
  }

  private clearSelectionCriteria(): void {
    this.showSelectionCriteria.set(false);
    this.selectionCriteriaFields.set([]);
    this.selectionCriteriaModel = {};
    this.multiTextEntries = {};
    this.multiDictEntries = {};
    this.allFacilitiesMap = {};
    this.currentParameters = [];
    this.currentQuestions = [];
    this.predefinedSelectionCriteria = [];
    this.resolvedDictionaryKeys.clear();
    this.cachedSelectionCriteriaFields = null;
    this.functionList.set([]);
    this.currentDocumentFunctions = [];
    this.currentDocumentResponses.set([]);
    this.hasDocumentSelectionCriteria.set(false);
    this.selectedEpisodes.set([]);
    this.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('', {
      emitModelToViewChange: false,
    });
    this.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, {
      emitModelToViewChange: false,
    });
    this.groupItems.set([]);
    this.removeSelectionCriteriaControls();
  }

  private addSelectionCriteriaControls(): void {
    this.removeSelectionCriteriaControls();

    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;

    const addControl = (field: FormlyFieldConfig) => {
      if (field.key) {
        const isRequired = field.props?.required || field.templateOptions?.required;
        criteriaGroup.addControl(field.key.toString(), new FormControl(null, isRequired ? [Validators.required] : []));
      }
      if (field.fieldGroup?.length) {
        field.fieldGroup.forEach((child) => addControl(child));
      }
    };

    this.selectionCriteriaFields().forEach((field) => addControl(field));
  }

  private restoreLookupControlValues(fields: FormlyFieldConfig[]): void {
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    for (const field of fields) {
      if (!this.isLookupField(field)) continue;
      const key = field.key?.toString();
      if (!key) continue;
      const modelVal = this.selectionCriteriaModel[key] as { id: number; displayName: string } | null;
      if (modelVal?.id) {
        criteriaGroup
          .get(key)
          ?.setValue({ OID: modelVal.id, Name: modelVal.displayName, Code: '' }, { emitEvent: false });
      }
    }
  }

  private removeSelectionCriteriaControls(): void {
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    const baseControls: (keyof ReportCriteriaForm)[] = [
      'report',
      'reportType',
      'output',
      'delimiter',
      'customDelimiter',
      'recordSelection',
      'episodeEntry',
      'documentFunction',
    ];

    Object.keys(criteriaGroup.controls).forEach((key) => {
      if (!baseControls.includes(key as keyof ReportCriteriaForm)) {
        criteriaGroup.removeControl(key);
      }
    });
  }

  isMultiTextField(field: FormlyFieldConfig): boolean {
    return (field as FormlyFieldConfig & { data?: { fieldType?: string } }).data?.fieldType === 'MultiText';
  }

  addMultiTextEntry(fieldKey: string): void {
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    const control = criteriaGroup.get(fieldKey);
    const value = control?.value?.trim();
    if (!value) return;

    if (!this.multiTextEntries[fieldKey]) {
      this.multiTextEntries[fieldKey] = [];
    }

    if (this.multiTextEntries[fieldKey].includes(value)) return;

    this.multiTextEntries[fieldKey] = [...this.multiTextEntries[fieldKey], value];
    control.setValue('');
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
  }

  removeMultiTextEntry(fieldKey: string, index: number): void {
    this.multiTextEntries[fieldKey] = this.multiTextEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiTextEntries[fieldKey];
  }

  isDictionaryField(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-dictionary';
  }

  isLookupField(field: FormlyFieldConfig): boolean {
    return (field as ExtendedFormlyFieldConfig).data?.fieldType === 'LookupField';
  }

  getLookupDisplayValue(fieldKey: string): string {
    const model = this.selectionCriteriaModel;
    const val = model[fieldKey];
    if (!val) return '';
    if (typeof val === 'object' && (val as Record<string, unknown>).displayName) {
      return (val as Record<string, unknown>).displayName as string;
    }
    return val?.toString() || '';
  }

  openSelectionCriteriaLookup(field: FormlyFieldConfig): void {
    if (this.lookupFieldActive) return;
    const lookupType = (field as ExtendedFormlyFieldConfig).data?.lookupType as string;
    const fieldKey = field.key?.toString();
    if (!fieldKey || !lookupType) return;

    if (lookupType === 'Patient' || lookupType === 'Encounter') {
      this.lookupFieldActive = fieldKey;
      const isEncounterLookup = lookupType === 'Encounter';
      const cmFunction = reportLookupFunction({
        functionCode: 'CMDL' as MidasFunctions,
        isEpisodeLevel: false,
        isPatientLevel: !isEncounterLookup,
        host: 'User Report Processing',
      });
      const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
      this.modalService.show(PatientlookupComponent, modalOptions);

      const hideSub = this.modalService.onHide.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        hideSub.unsubscribe();
        this.lookupFieldActive = null;
      });

      let sub: { unsubscribe(): void } | null = null;
      sub = this.patientService.patientLookupDetails
        .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((details) => {
          if (!details?.OID && !details?.Name) return;
          sub?.unsubscribe();
          this.selectionCriteriaModel = {
            ...this.selectionCriteriaModel,
            [fieldKey]: {
              id: details.OID,
              displayName: details.Name,
              encounterOID: isEncounterLookup ? details.SelectedEncounter?.OID || 0 : 0,
            },
          };
          const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
          criteriaGroup.get(fieldKey)?.setValue({ OID: details.OID, Name: details.Name, Code: '' });
        });
    }
  }

  clearLookupField(fieldKey: string): void {
    this.selectionCriteriaModel = { ...this.selectionCriteriaModel, [fieldKey]: null };
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    criteriaGroup.get(fieldKey)?.setValue(null);
  }

  isIndicatorRangeEmpty(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    const key = field.key?.toString();
    const m = model || this.selectionCriteriaModel;
    return !m[`${key}_start`] || !m[`${key}_end`];
  }

  isIndicatorRangeHasErrors(field: FormlyFieldConfig): boolean {
    const rangeConfig = (field as ExtendedFormlyFieldConfig).data?.rangeConfig as FormlyFieldConfig;
    if (!rangeConfig?.fieldGroup) return false;
    return rangeConfig.fieldGroup.some(sub => sub.formControl?.status === 'INVALID');
  }

  isIndicatorFacilitiesEmpty(field: FormlyFieldConfig, allFacilitiesMap?: Record<string, boolean>, multiDictEntries?: Record<string, DictTerm[]>): boolean {
    const key = field.key?.toString();
    const afMap = allFacilitiesMap || this.allFacilitiesMap;
    const entries = multiDictEntries || this.multiDictEntries;
    if (afMap[key]) return false;
    return !entries[key] || entries[key].length === 0;
  }

  isIndicatorField(field: FormlyFieldConfig): boolean {
    return (field as ExtendedFormlyFieldConfig).data?.fieldType === 'IndicatorFacilities';
  }

  getIndicatorRangeConfig(field: FormlyFieldConfig): FormlyFieldConfig | null {
    return (field as ExtendedFormlyFieldConfig).data?.rangeConfig || null;
  }

  getIndicatorName(field: FormlyFieldConfig): string {
    return (field as ExtendedFormlyFieldConfig).data?.indicatorName || field.props?.label as string || '';
  }

  toggleAllFacilities(fieldKey: string, checked: boolean, field: FormlyFieldConfig): void {
    this.allFacilitiesMap = { ...this.allFacilitiesMap, [fieldKey]: checked };
    if (field.props) {
      field.props.disabled = checked;
    }
    if (checked) {
      this.multiDictEntries[fieldKey] = [];
      this.selectionCriteriaModel[fieldKey] = [];
      const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.get(fieldKey)?.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    }
  }

  toggleGroupItemAllFacilities(gItem: GroupItemData, fieldKey: string, checked: boolean, field: FormlyFieldConfig): void {
    if (field.props) {
      field.props.disabled = checked;
    }
    this.groupItems.update((items) =>
      items.map((item) =>
        item === gItem
          ? {
              ...item,
              allFacilitiesMap: { ...item.allFacilitiesMap, [fieldKey]: checked },
              multiDictEntries: checked ? { ...item.multiDictEntries, [fieldKey]: [] } : item.multiDictEntries,
              selectionCriteriaModel: checked ? { ...item.selectionCriteriaModel, [fieldKey]: [] } : item.selectionCriteriaModel,
            }
          : item
      )
    );
  }

  getDictEntryDisplay(field: FormlyFieldConfig, entry: DictTerm): string {
    const displayFields: string[] = (field as ExtendedFormlyFieldConfig).props?.displayFields as string[];
    if (displayFields?.includes('Code') && entry.Code) return entry.Code;
    return entry.Name ?? '';
  }

  isDictFieldEmpty(field: FormlyFieldConfig, entries?: Record<string, DictTerm[]>, model?: Record<string, unknown>): boolean {
    if (!field.props?.mandatory) return false;
    const key = field.key?.toString();
    const isMulti = field.props?.multiple;
    if (isMulti) {
      const dict = entries || this.multiDictEntries;
      return !dict[key] || dict[key].length === 0;
    }
    const m = model || this.selectionCriteriaModel;
    const val = m[key] as DictTerm | undefined;
    return !val?.OID && !val?.Name;
  }

  isTextField(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-text';
  }

  isTextFieldEmpty(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    if (!this.isTextField(field)) return false;
    if (!field.props?.mandatory) return false;
    const m = model || this.selectionCriteriaModel;
    const val = m[field.key?.toString()] as string;
    return !val || val.toString().trim() === '';
  }

  isDateField(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-date';
  }

  isDateRangeField(field: FormlyFieldConfig): boolean {
    return field.fieldGroup?.some((f) => f.type === 'cm-formly-date') || false;
  }

  getDateFieldLabel(field: FormlyFieldConfig): string {
    let label = '';
    if (field.type === 'cm-formly-date') {
      label = (field.props?.label || field.templateOptions?.label || '') as string;
    } else if (field.fieldGroup) {
      const labelField = field.fieldGroup.find((f) => f.template);
      if (labelField?.template) {
        const match = labelField.template.match(/>([^<]+)</);
        label = match?.[1]?.trim() || '';
      }
    }
    return label.replace(
      /\s+is\s+(Between|NotBetween|EqualTo|NotEqualTo|GreaterThan|NotGreaterThan|LessThan|NotLessThan|IsLike|IsNotLike|InList|NotInList)$/i,
      ''
    );
  }

  private readonly MIN_DATE = new Date(1800, 0, 1);
  private readonly MAX_DATE = new Date(2700, 0, 1);

  private readonly dateSyntax = this.customValidators.dateSyntaxValidator();

  /** Full-date fields checked against the bounds/syntax. Moment is checked like Date when filled (legacy
   *  `ParameterAsk.vb:348-372`); month pickers (MM/YYYY) are not full dates. */
  private isBoundsCheckedDate(field: FormlyFieldConfig): boolean {
    return field.type === 'cm-formly-date' && field.props?.dpConfig?.minMode !== 'month';
  }

  /** "Invalid date": unparseable, before 1800, or an impossible M/D/YYYY (02/30/2021, 13/45/2021) that new Date would roll over. */
  private isInvalidOrBeforeMinimum(val: string): boolean {
    const isMdy = typeof val === 'string' && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(val);
    if (isMdy && 'dateSyntax' in (this.dateSyntax(new FormControl(val)) ?? {})) return true;
    const d = new Date(val);
    // NaN compares false either way, so an unparseable value would otherwise pass
    return isNaN(d.getTime()) || d < this.MIN_DATE;
  }

  isDateBeforeMinimum(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    const m = model || this.selectionCriteriaModel;
    if (field.type === 'cm-formly-date') {
      if (!this.isBoundsCheckedDate(field)) return false;
      const val = m[field.key?.toString()] as string;
      if (!val) return false;
      return this.isInvalidOrBeforeMinimum(val);
    }
    if (field.fieldGroup) {
      return field.fieldGroup
        .filter(f => this.isBoundsCheckedDate(f))
        .some(f => {
          const val = m[f.key?.toString()] as string;
          if (!val) return false;
          return this.isInvalidOrBeforeMinimum(val);
        });
    }
    return false;
  }

  isDateAfterMaximum(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    const m = model || this.selectionCriteriaModel;
    if (field.type === 'cm-formly-date') {
      if (!this.isBoundsCheckedDate(field)) return false;
      const val = m[field.key?.toString()] as string;
      if (!val) return false;
      const d = new Date(val);
      return d >= this.MAX_DATE;
    }
    if (field.fieldGroup) {
      return field.fieldGroup
        .filter(f => this.isBoundsCheckedDate(f))
        .some(f => {
          const val = m[f.key?.toString()] as string;
          if (!val) return false;
          const d = new Date(val);
          return d >= this.MAX_DATE;
        });
    }
    return false;
  }

  private markRangeFieldsRequiredErrors(fields: FormlyFieldConfig[], model: Record<string, unknown>): void {
    for (const field of fields) {
      if (!field.fieldGroup) continue;
      for (const sub of field.fieldGroup) {
        if (sub.type !== 'cm-formly-date' || (sub as ExtendedFormlyFieldConfig).data?.isMoment) continue;
        if (!model[sub.key?.toString()]) {
          const errs = { ...sub.formControl?.errors, message: 'Required' };
          sub.formControl?.setErrors(errs);
        }
      }
    }

    // Indicator month range fields
    for (const field of fields) {
      const rangeConfig = (field as ExtendedFormlyFieldConfig).data?.rangeConfig as FormlyFieldConfig;
      if (!rangeConfig?.fieldGroup) continue;
      for (const sub of rangeConfig.fieldGroup) {
        if (sub.type !== 'cm-formly-date') continue;
        if (!model[sub.key?.toString()]) {
          const errs = { ...sub.formControl?.errors, message: 'Required' };
          sub.formControl?.setErrors(errs);
        }
      }
    }
  }

  private parseMonthDate(val: string): Date | null {
    if (!val) return null;
    const parts = val.split('/');
    if (parts.length === 2) {
      const month = parseInt(parts[0], 10) - 1;
      const year = parseInt(parts[1], 10);
      // new Date would roll 13/2026 over to 01/2027
      if (month < 0 || month > 11) return null;
      if (!isNaN(month) && !isNaN(year)) return new Date(year, month, 1);
    }
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  }

  private applyMinDateValidatorsToRangeFields(fields: FormlyFieldConfig[]): void {
    const minDate = this.MIN_DATE;
    const maxDate = this.MAX_DATE;
    for (const field of fields) {
      if (!field.fieldGroup) continue;
      const startSub = field.fieldGroup.find(
        f => this.isBoundsCheckedDate(f) && f.key?.toString().endsWith('_start')
      );
      const endSub = field.fieldGroup.find(
        f => this.isBoundsCheckedDate(f) && f.key?.toString().endsWith('_end')
      );

      const getDateError = (d: Date, text: string): string | null => {
        if (this.isInvalidOrBeforeMinimum(text)) return 'Invalid date';
        if (d >= maxDate) return 'Invalid date';
        return null;
      };

      const hookSub = (sub: FormlyFieldConfig, isStart: boolean, sibling: FormlyFieldConfig) => {
        const existing = sub.hooks?.onInit;
        sub.hooks = {
          ...sub.hooks,
          onInit: (f) => {
            existing?.(f);
            f.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val: string) => {
              const sibVal = sibling?.formControl?.value as string;

              const errs: Record<string, unknown> = { ...f.formControl.errors };
              delete errs.message;
              if (!val) {
                // keep required error if already set, will be re-evaluated on compile
              } else {
                const cur = new Date(val);
                const dateErr = getDateError(cur, val);
                if (dateErr) {
                  errs.message = dateErr;
                } else if (sibVal) {
                  const sib = new Date(sibVal);
                  if (isStart && cur > sib) errs.message = 'Start cannot be after End';
                  if (!isStart && cur < sib) errs.message = 'End cannot be before Start';
                }
              }
              f.formControl.setErrors(Object.keys(errs).length ? errs : null);

              // Update sibling's cross-field error when this value changes
              if (sibling?.formControl && sibVal) {
                const sibErrs: Record<string, unknown> = { ...sibling.formControl.errors };
                delete sibErrs.message;
                const sibDate = new Date(sibVal);
                const sibDateErr = getDateError(sibDate, sibVal);
                if (sibDateErr) {
                  sibErrs.message = sibDateErr;
                } else if (val && !getDateError(new Date(val), val)) {
                  const cur = new Date(val);
                  if (!isStart && sibDate > cur) sibErrs.message = 'Start cannot be after End';
                  if (isStart && sibDate < cur) sibErrs.message = 'End cannot be before Start';
                }
                sibling.formControl.setErrors(Object.keys(sibErrs).length ? sibErrs : null);
              }
            });
          },
        };
      };

      if (startSub && endSub) {
        hookSub(startSub, true, endSub);
        hookSub(endSub, false, startSub);
      }
    }

    // Indicator month range fields — month-aware parsing, minDate + maxDate + cross-field validation
    for (const field of fields) {
      const rangeConfig = (field as ExtendedFormlyFieldConfig).data?.rangeConfig as FormlyFieldConfig;
      if (!rangeConfig?.fieldGroup) continue;
      const startSub = rangeConfig.fieldGroup.find(f => f.type === 'cm-formly-date' && f.key?.toString().endsWith('_start'));
      const endSub = rangeConfig.fieldGroup.find(f => f.type === 'cm-formly-date' && f.key?.toString().endsWith('_end'));

      const getMonthDateError = (d: Date): string | null => {
        if (d < minDate || d >= maxDate) return 'Invalid date';
        return null;
      };

      const hookMonthSub = (sub: FormlyFieldConfig, isStart: boolean, sibling: FormlyFieldConfig) => {
        const existing = sub.hooks?.onInit;
        sub.hooks = {
          ...sub.hooks,
          onInit: (f) => {
            existing?.(f);
            f.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val: string) => {
              const sibVal = sibling?.formControl?.value as string;
              const errs: Record<string, unknown> = { ...f.formControl.errors };
              delete errs.message;
              if (val) {
                const cur = this.parseMonthDate(val);
                const dateErr = cur ? getMonthDateError(cur) : 'Invalid date';
                if (dateErr) {
                  errs.message = dateErr;
                } else if (sibVal) {
                  const sib = this.parseMonthDate(sibVal);
                  if (sib && !getMonthDateError(sib)) {
                    if (isStart && cur > sib) errs.message = 'Start cannot be after End';
                    if (!isStart && cur < sib) errs.message = 'End cannot be before Start';
                  }
                }
              }
              f.formControl.setErrors(Object.keys(errs).length ? errs : null);

              // Update sibling's cross-field error when this value changes
              if (sibling?.formControl && sibVal) {
                const sibErrs: Record<string, unknown> = { ...sibling.formControl.errors };
                delete sibErrs.message;
                const sib = this.parseMonthDate(sibVal);
                const sibDateErr = sib ? getMonthDateError(sib) : 'Invalid date';
                if (sibDateErr) {
                  sibErrs.message = sibDateErr;
                } else if (val) {
                  const cur = this.parseMonthDate(val);
                  if (cur && !getMonthDateError(cur)) {
                    if (!isStart && sib > cur) sibErrs.message = 'Start cannot be after End';
                    if (isStart && sib < cur) sibErrs.message = 'End cannot be before Start';
                  }
                }
                sibling.formControl.setErrors(Object.keys(sibErrs).length ? sibErrs : null);
              }
            });
          },
        };
      };

      if (startSub && endSub) {
        hookMonthSub(startSub, true, endSub);
        hookMonthSub(endSub, false, startSub);
      }
    }
  }

  isDateRangeEndBeforeStart(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    if (!this.isDateRangeField(field)) return false;
    const m = model || this.selectionCriteriaModel;
    const startKey = field.fieldGroup?.find(f => f.key?.toString().endsWith('_start'))?.key?.toString();
    const endKey = field.fieldGroup?.find(f => f.key?.toString().endsWith('_end'))?.key?.toString();
    if (!startKey || !endKey) return false;
    const start = m[startKey] as string;
    const end = m[endKey] as string;
    if (!start || !end) return false;
    return new Date(end) < new Date(start);
  }

  getDateRangeStartFormatted(field: FormlyFieldConfig, model?: Record<string, unknown>): string {
    const m = model || this.selectionCriteriaModel;
    const startKey = field.fieldGroup?.find(f => f.key?.toString().endsWith('_start'))?.key?.toString();
    if (!startKey) return '';
    const val = m[startKey] as string;
    if (!val) return '';
    const d = new Date(val);
    return isNaN(d.getTime()) ? val : d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  }

  isDateFieldEmpty(field: FormlyFieldConfig, model?: Record<string, unknown>): boolean {
    const m = model || this.selectionCriteriaModel;
    if (field.type === 'cm-formly-date') {
      if ((field as ExtendedFormlyFieldConfig).data?.isMoment) return false;
      const key = field.key?.toString();
      return !m[key];
    }
    if (field.fieldGroup) {
      return field.fieldGroup
        .filter(f => f.type === 'cm-formly-date' && !(f as ExtendedFormlyFieldConfig).data?.isMoment)
        .some(f => !m[f.key?.toString()]);
    }
    return false;
  }

  /**
   * Builds Crystal selection criteria using multi-select entries over the form model.
   * `snapshot` overrides the on-screen model with the answers given in the schedule sidebar.
   */
  private buildCrystalSelectionCriteria(snapshot?: SelectionCriteriaSnapshot | null): Record<string, unknown> {
    const merged: Record<string, unknown> = { ...(snapshot?.selectionCriteriaModel ?? this.selectionCriteriaModel) };
    for (const [key, entries] of Object.entries(snapshot?.multiDictEntries ?? this.multiDictEntries)) {
      if (entries?.length) {
        merged[key] = entries.map((v) => ({ OID: v.OID ?? 0, Name: v.Name ?? '', Code: v.Code ?? '' }));
      }
    }
    for (const [key, entries] of Object.entries(snapshot?.multiTextEntries ?? this.multiTextEntries)) {
      if (entries?.length) {
        merged[key] = entries.map((t) => ({ OID: 0, Name: t }));
      }
    }
    return merged;
  }

  /**
   * Port of legacy Report_Crystal.SaveReportParams (11.1-legacy/Reporting/Report_Crystal.vb:2496),
   * called from the GRPT schedule path at UserRptProcessing.vb:1976.
   *
   * The scheduled row is rendered unattended by the legacy SchedReportsService, which
   * rebuilds a StdReport from these Answers in RunningSchedReport.GetReportParams
   * (11.1-legacy/StandardReporting/RunningSchedReport.vb:206). So the FieldID
   * discriminators, the row ordering and the FieldOID alignment between the FieldID 1
   * rows (answers) and the FieldID 8 rows (questions) are a fixed contract — the
   * criteria builder pairs Answers(i) with Questions(i) strictly by position
   * (Report_Crystal.vb:1281-1291).
   */
  private buildCrystalSchedParams(snapshot?: SelectionCriteriaSnapshot | null): SchedReportParams | null {
    const defn = this.currentReportTypeInfo;
    if (!defn) {
      return null;
    }
    const questions = this.currentQuestions ?? [];
    const criteria = this.buildCrystalSelectionCriteria(snapshot);
    const answers: BaseFormField[] = [];

    // FieldID 1 — one row per question, in question order. An unanswered question keeps
    // its slot with no Values; that empty Values array is exactly how the criteria
    // builder skips it (Report_Crystal.vb:1294) while FieldOID stays aligned below.
    questions.forEach((q, i) => {
      const prompt = q.Prompt ?? '';
      answers.push({
        FieldID: 1,
        FieldOID: i,
        FieldType: this.crystalFieldType(q),
        Label: prompt,
        NewLine: q.NewLine !== 'Same Line',
        SQLColumn: q.SQLColumnName ?? '',
        SQLTableOrView: q.SQLViewName ?? '',
        // ponytail: absolute dates only. Relative dates need the wizard's date-settings
        // UI, which never renders for Crystal (its questions are not ReporTrack
        // Parameters, so hasDateParameters() is false). Set these from
        // dateSettingsMap/lastDaysMap once that panel is wired up for Crystal —
        // until then every occurrence renders the same frozen date window.
        DatesRelative: false,
        Monthly: false,
        // The formly key is Prompt.replace('...', ' ') — parameter-processor.service.ts:758.
        Values: this.toDictTerms(criteria[prompt.replace('...', ' ')]),
      });
    });

    // FieldID 4 — one row per .rpt. Label must be exactly 'CrystalReportName': M counts
    // these into ReportGroupIdentifier "<Code>~<N>" and creates a SINGLE schedule row,
    // so do not fan out one recurrence per report.
    (defn.CrystalReportNames ?? []).forEach((rpt, i) => {
      answers.push({
        FieldID: 4,
        FieldOID: i,
        Label: 'CrystalReportName',
        Values: [{ OID: 0, Name: rpt.Name ?? '' }],
      });
    });

    // FieldID 7 — legacy forces the output device to 'File' at schedule time
    // (UserRptProcessing.vb:1897), regardless of the device picked for a live compile.
    answers.push({
      FieldID: 7,
      FieldOID: answers.length,
      Label: 'OutputDevice',
      Values: [{ OID: 0, Name: 'File' }],
    });

    // FieldID 8 — the questions. Values are positional: 0 = PromptType, 1 = NewLine,
    // 2 = DataType (read back at RunningSchedReport.vb:518-526).
    questions.forEach((q, i) => {
      answers.push({
        FieldID: 8,
        FieldOID: i,
        Label: q.Prompt ?? '',
        SQLColumn: q.SQLColumnName ?? '',
        SQLTableOrView: q.SQLViewName ?? '',
        Values: [
          { OID: q.PromptType?.OID ?? 0, Name: q.PromptType?.Name ?? '' },
          { OID: 0, Name: q.NewLine ?? '' },
          { OID: 0, Name: q.DataType ?? '' },
        ],
      });
    });

    return {
      // M overwrites the recurrence's report name with this one (mmRecurrencePattern.MAC:105).
      ReportName: defn.Name ?? '',
      Code: defn.Code ?? '',
      OID: defn.OID ?? 0,
      ProductAccess: '',
      ReportType: 'Crystal',
      ReportSQLType: defn.ReportSQLType?.toString() ?? '',
      SubOID: 0,
      SessionID: this.midasUser?.SessionID ?? 0,
      UserOID: this.midasUser?.OID ?? 0,
      PatientOID: 0,
      EncounterOID: 0,
      EpisodeOID: 0,
      // GetReportParams switches on FuncCode to pick the user-report Crystal render path.
      FuncCode: 'GRPT' as MidasFunctions,
      Answers: answers,
    };
  }

  /**
   * DataType/PromptType -> ServerClasses.BaseFieldTypes ordinal (Globals/ServerClasses.vb:11689),
   * mirroring UserRptProcessing.vb:2235-2318 (same rules as the viewer's InferFieldType,
   * CrystalReportViewer.aspx.cs:939).
   *
   * Mandatory: RunningSchedReport.vb:299 casts this straight onto BaseField.FieldType and
   * Report_Crystal.ProcessFields switches on it. Omitting it lands every answer on
   * Categorical (0), which matches no case, so the occurrence renders with no criteria at all.
   */
  private crystalFieldType(q: UserReportDefnUserQuestions): number {
    const dataType = q.DataType ?? '';
    const promptType = q.PromptType?.OID ?? 0;
    if (dataType === 'DATE') return 5; // DateField
    if (dataType.indexOf('MDICT\\') > -1) return 32; // SelectMultipleFromLookup
    if (dataType.indexOf('DICT\\') > -1) return 34; // SelectSingleFromLookup
    if (dataType === 'ENC') return promptType === 3 ? 10 : 30; // Encounter / SingleEncounter
    if (dataType === 'PAT') return promptType === 3 ? 24 : 28; // Patient / SinglePatient
    if (dataType === 'CRED') return promptType === 3 ? 20 : 29; // MultipleProviders / SingleProvider
    if (dataType === 'UP') return 38; // TextSingle
    if (promptType === 2) return 17; // Literal
    if (promptType === 1) return 43; // YesNo
    return 38; // TextSingle
  }

  /** Normalizes one selection-criteria answer into the DictTerm list a BaseField carries. */
  private toDictTerms(raw: unknown): DictTerm[] {
    if (raw === null || raw === undefined || raw === '') {
      return [];
    }
    const list = Array.isArray(raw) ? raw : [raw];
    return list.map((v) => this.toDictTerm(v)).filter((d) => d.Name !== '' || d.OID !== 0);
  }

  private toDictTerm(value: unknown): DictTerm {
    if (value instanceof Date) {
      return { OID: 0, Name: value.toLocaleDateString('en-US'), Code: '' };
    }
    if (value && typeof value === 'object') {
      const term = value as DictTerm;
      return { OID: term.OID ?? 0, Name: term.Name ?? term.Code ?? '', Code: term.Code ?? '' };
    }
    if (typeof value === 'boolean') {
      return { OID: value ? 1 : 0, Name: value ? '1' : '0', Code: '' };
    }
    return { OID: 0, Name: String(value), Code: '' };
  }

  addDictEntryFromField(field: FormlyFieldConfig): void {
    const fieldKey = field.key.toString();
    const value: DictTerm = field.formControl.value;
    if (!value?.OID && !value?.Name) return;

    if (!this.multiDictEntries[fieldKey]) {
      this.multiDictEntries[fieldKey] = [];
    }

    if (this.multiDictEntries[fieldKey].some((e) => e.OID === value.OID)) return;

    this.multiDictEntries[fieldKey] = [...this.multiDictEntries[fieldKey], value];
    field.formControl.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    this.selectionCriteriaModel[fieldKey] = this.multiDictEntries[fieldKey];
  }

  removeDictEntry(fieldKey: string, index: number): void {
    this.multiDictEntries[fieldKey] = this.multiDictEntries[fieldKey].filter((_, i) => i !== index);
    this.selectionCriteriaModel[fieldKey] = this.multiDictEntries[fieldKey];
  }

  private filterOutputOptions(reportType: string | undefined): void {
    if (!reportType) {
      this.outputList.set([...this.allOutputOptions]);
      return;
    }

    const normalizedType = reportType.trim().toLowerCase();

    let allowedKeys = OUTPUT_OPTIONS_BY_TYPE[normalizedType];

    if (!allowedKeys) {
      for (const key in OUTPUT_OPTIONS_BY_TYPE) {
        if (normalizedType.includes(key) || key.includes(normalizedType)) {
          allowedKeys = OUTPUT_OPTIONS_BY_TYPE[key];
          break;
        }
      }
    }

    if (allowedKeys) {
      this.outputList.set(this.allOutputOptions.filter((option) => allowedKeys.includes(option.key as string)));
    } else {
      this.outputList.set([...this.allOutputOptions]);
    }

    const currentOutput = this.userReportForm.controls.ReportCreteria.controls.output.value;
    if (currentOutput && !this.outputList().some((opt) => opt.key === currentOutput)) {
      this.userReportForm.controls.ReportCreteria.controls.output.setValue('');
    }
  }

  private loadGroupItemSelectionCriteria(gItem: GroupItemData): void {
    const parameters = gItem.currentParameters;
    if (!parameters.length) return;

    this.parameterProcessor
      .processParameters(parameters)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          this.applyMinDateValidatorsToRangeFields(fields);
          const resolvedDictionaryKeys = new Set(
            fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
          );
          fields
            .filter((f) => f.type === 'cm-formly-dictionary')
            .forEach((f) => {
              const isMulti = f.props?.multiple || f.templateOptions?.multiple;
              f.hooks = {
                onInit: (field) => {
                  field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                    if (val?.OID || val?.Name) {
                      if (isMulti) {
                        this.addGroupItemDictEntry(gItem, field);
                      } else {
                        this.groupItems.update((items) =>
                          items.map((item) =>
                            item === gItem
                              ? { ...item, selectionCriteriaModel: { ...item.selectionCriteriaModel, [field.key.toString()]: val } }
                              : item
                          )
                        );
                      }
                    }
                  });
                },
              };
            });
          this.groupItems.update((items) =>
            items.map((item) =>
              item === gItem
                ? {
                    ...item,
                    cachedSelectionCriteriaFields: fields,
                    showSelectionCriteria: true,
                    selectionCriteriaFields: fields,
                    selectionCriteriaModel: {},
                    resolvedDictionaryKeys,
                  }
                : item
            )
          );
          const updated = this.groupItems().find((groupItem) => groupItem.item === gItem.item);
          if (updated) this.addGroupItemSelectionCriteriaControls(updated);
        },
        error: (error) => {
          console.error('Failed to process group item selection criteria:', error);
        },
      });
  }

  private addGroupItemSelectionCriteriaControls(gItem: GroupItemData): void {
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    const prefix = `group_${gItem.item.ReportOID}_`;

    gItem.selectionCriteriaFields.forEach((field) => {
      if (field.key) {
        const controlKey = prefix + field.key.toString();
        const isRequired = field.props?.required || field.templateOptions?.required;
        if (!criteriaGroup.contains(controlKey)) {
          criteriaGroup.addControl(controlKey, new FormControl(null, isRequired ? [Validators.required] : []));
        }
      }
    });
  }

  private loadUserReportSelectionCriteria(userReport: UserReportDefn): void {
    if (!userReport.UserQuestions?.length) {
      this.spinner.hide();
      this.clearSelectionCriteria();
      return;
    }

    this.currentQuestions = userReport.UserQuestions;
    this.parameterProcessor
      .processQuestions(userReport.UserQuestions)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          this.spinner.hide();
          this.cachedSelectionCriteriaFields = fields;
          this.showSelectionCriteria.set(true);
          this.selectionCriteriaFields.set(fields);
          this.selectionCriteriaModel = {};
          this.resolvedDictionaryKeys = new Set(
            fields.filter((f) => f.type === 'cm-formly-dictionary').map((f) => f.key as string)
          );
          fields
            .filter((f) => f.type === 'cm-formly-dictionary')
            .forEach((f) => {
              if (f.props?.multiple || f.templateOptions?.multiple) {
                f.hooks = {
                  onInit: (field) => {
                    field.formControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
                      if (val?.OID || val?.Name) {
                        this.addDictEntryFromField(field);
                      }
                    });
                  },
                };
              }
            });
          this.addSelectionCriteriaControls();
        },
        error: (error) => {
          this.spinner.hide();
          console.error('Failed to process selection criteria:', error);
          this.clearSelectionCriteria();
        },
      });
  }

  openGroupItemEpisodeLookup(gItem: GroupItemData): void {
    const functionCode = (gItem.documentFunction || gItem.item.FunctionCode?.toString() || 'CMDL') as MidasFunctions;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(functionCode)?.FeatureLevel;
    const isEpisodeLevel = featureLevel === FeatureLevel.Episode;
    const isPatientLevel = featureLevel === FeatureLevel.Patient;
    const cmFunction = reportLookupFunction({
      functionCode,
      isEpisodeLevel,
      isPatientLevel,
      host: 'User Report Processing',
      allowNonPatient: true,
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');

    this.lookupFieldActive = '__group_item__';
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    const hideSub = modalRef.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    let sub: { unsubscribe(): void } | null = null;
    sub = this.patientService.patientLookupDetails
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        if (this.lookupFieldActive !== '__group_item__') return;
        sub?.unsubscribe();
        this.lookupFieldActive = null;
        const entry = toSelectionCriteriaEpisode(details);
        const isDuplicate = gItem.selectedEpisodes.some((e) => isSameEpisode(e, entry));
        if (!isDuplicate) {
          gItem.selectedEpisodes = [...gItem.selectedEpisodes, entry];
          this.groupItems.update((items) => items.map((item) => (item === gItem ? { ...item } : item)));
        }
      });
  }

  removeGroupItemEpisode(gItem: GroupItemData, index: number): void {
    this.groupItems.update((items) =>
      items.map((item) =>
        item === gItem ? { ...item, selectedEpisodes: item.selectedEpisodes.filter((_, i) => i !== index) } : item
      )
    );
  }

  openGroupEpisodeLookup(): void {
    const functionCode = (this.groupFunctionCode() || 'CMDL') as MidasFunctions;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(functionCode)?.FeatureLevel;
    const isEpisodeLevel = featureLevel === FeatureLevel.Episode;
    const isPatientLevel = featureLevel === FeatureLevel.Patient;
    const cmFunction = reportLookupFunction({
      functionCode,
      isEpisodeLevel,
      isPatientLevel,
      host: 'User Report Processing',
      allowNonPatient: true,
    });
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');

    this.lookupFieldActive = '__group__';
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    // Resets the guard once the modal we opened (not any other lookup's modal) closes.
    // modalRef.onHidden is this modal's own event emitter, distinct from the service-wide
    // modalService.onHidden that every open lookup shares - so there's no cross-talk.
    const hideSub = modalRef.onHidden.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      hideSub.unsubscribe();
      this.lookupFieldActive = null;
    });

    let sub: { unsubscribe(): void } | null = null;
    sub = this.patientService.patientLookupDetails
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((details) => {
        if (!details?.OID && !details?.Name) return;
        if (this.lookupFieldActive !== '__group__') return;
        sub?.unsubscribe();
        const entry = toSelectionCriteriaEpisode(details);
        const isDuplicate = this.groupSelectedEpisodes().some((e) => isSameEpisode(e, entry));
        if (!isDuplicate) {
          this.groupSelectedEpisodes.update((episodes) => [...episodes, entry]);
        }
      });
  }

  removeGroupEpisode(index: number): void {
    this.groupSelectedEpisodes.update((episodes) => episodes.filter((_, idx) => idx !== index));
  }

  onGroupRecordSelectionChange(checked: boolean): void {
    this.groupRecordSelection.set(checked);
    if (checked) {
      this.groupItems().forEach((gItem) => {
        if (gItem.cachedSelectionCriteriaFields) {
          this.groupItems.update((items) =>
            items.map((item) =>
              item === gItem
                ? {
                    ...item,
                    showSelectionCriteria: true,
                    selectionCriteriaFields: item.cachedSelectionCriteriaFields || [],
                  }
                : item
            )
          );
          const updated = this.groupItems().find((groupItem) => groupItem.item === gItem.item);
          if (updated) this.addGroupItemSelectionCriteriaControls(updated);
        } else if (gItem.currentParameters.length) {
          this.loadGroupItemSelectionCriteria(gItem);
        }
      });
    } else {
      this.groupItems.update((items) => items.map((item) => ({ ...item, showSelectionCriteria: false })));
    }
  }

  onGroupItemFunctionChange(gItem: GroupItemData, value: string): void {
    this.groupItems.update((items) =>
      items.map((item) => (item === gItem ? { ...item, documentFunction: value, selectedEpisodes: [] } : item))
    );
  }

  onGroupItemRecordSelectionChange(gItem: GroupItemData, checked: boolean): void {
    let updatedProps: Partial<GroupItemData> = { recordSelection: checked };
    if (checked && gItem.report) {
      if (gItem.cachedSelectionCriteriaFields) {
        updatedProps = {
          ...updatedProps,
          showSelectionCriteria: true,
          selectionCriteriaFields: gItem.cachedSelectionCriteriaFields,
        };
      } else if (gItem.currentParameters.length) {
        this.loadGroupItemSelectionCriteria(gItem);
      }
    }
    if (!checked) {
      updatedProps.showSelectionCriteria = false;
    }
    this.groupItems.update((items) => items.map((item) => (item === gItem ? { ...item, ...updatedProps } : item)));
    if (checked && gItem.cachedSelectionCriteriaFields) {
      const updated = this.groupItems().find((groupItem) => groupItem.item === gItem.item);
      if (updated) this.addGroupItemSelectionCriteriaControls(updated);
    }
  }

  addGroupItemMultiTextEntry(gItem: GroupItemData, fieldKey: string): void {
    const prefix = `group_${gItem.item.ReportOID}_`;
    const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
    const control = criteriaGroup.get(prefix + fieldKey);
    const value = control?.value?.trim();
    if (!value) return;

    const existing = gItem.multiTextEntries[fieldKey] || [];
    if (existing.includes(value)) return;

    const updatedEntries = [...existing, value];
    control.setValue('');
    this.groupItems.update((items) =>
      items.map((item) =>
        item === gItem
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updatedEntries },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updatedEntries },
            }
          : item
      )
    );
  }

  removeGroupItemMultiTextEntry(gItem: GroupItemData, fieldKey: string, index: number): void {
    const updatedEntries = gItem.multiTextEntries[fieldKey].filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item === gItem
          ? {
              ...item,
              multiTextEntries: { ...item.multiTextEntries, [fieldKey]: updatedEntries },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updatedEntries },
            }
          : item
      )
    );
  }

  private addGroupItemDictEntry(gItem: GroupItemData, field: FormlyFieldConfig): void {
    const fieldKey = field.key.toString();
    const value: DictTerm = field.formControl.value;
    if (!value?.OID && !value?.Name) return;

    const reportOID = gItem.item.ReportOID;
    const currentItem = this.groupItems().find((item) => item.item.ReportOID === reportOID);
    if (!currentItem) return;

    const existing = currentItem.multiDictEntries[fieldKey] || [];
    if (existing.some((e) => e.OID === value.OID)) return;

    const updatedEntries = [...existing, value];
    field.formControl.setValue({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    this.groupItems.update((items) =>
      items.map((item) =>
        item.item.ReportOID === reportOID
          ? {
              ...item,
              multiDictEntries: { ...item.multiDictEntries, [fieldKey]: updatedEntries },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updatedEntries },
            }
          : item
      )
    );
  }

  removeGroupItemDictEntry(gItem: GroupItemData, fieldKey: string, index: number): void {
    const updatedEntries = gItem.multiDictEntries[fieldKey].filter((_, i) => i !== index);
    this.groupItems.update((items) =>
      items.map((item) =>
        item === gItem
          ? {
              ...item,
              multiDictEntries: { ...item.multiDictEntries, [fieldKey]: updatedEntries },
              selectionCriteriaModel: { ...item.selectionCriteriaModel, [fieldKey]: updatedEntries },
            }
          : item
      )
    );
  }

  getGroupItemLookupDisplayValue(gItem: GroupItemData, fieldKey: string): string {
    const val = gItem.selectionCriteriaModel[fieldKey];
    if (!val) return '';
    if (typeof val === 'object' && (val as Record<string, unknown>).displayName) {
      return (val as Record<string, unknown>).displayName as string;
    }
    return '';
  }

  openGroupItemSelectionCriteriaLookup(gItem: GroupItemData, field: FormlyFieldConfig): void {
    if (this.lookupFieldActive) return;
    const lookupType = (field as ExtendedFormlyFieldConfig).data?.lookupType as string;
    const fieldKey = field.key?.toString();
    if (!fieldKey || !lookupType) return;

    if (lookupType === 'Patient' || lookupType === 'Encounter') {
      this.lookupFieldActive = fieldKey;
      const isEncounterLookup = lookupType === 'Encounter';
      const cmFunction = reportLookupFunction({
        functionCode: 'CMDL' as MidasFunctions,
        isEpisodeLevel: false,
        isPatientLevel: !isEncounterLookup,
        host: 'User Report Processing',
      });
      const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
      this.modalService.show(PatientlookupComponent, modalOptions);

      const hideSub = this.modalService.onHide.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        hideSub.unsubscribe();
        this.lookupFieldActive = null;
      });

      let sub: { unsubscribe(): void } | null = null;
      sub = this.patientService.patientLookupDetails
        .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((details) => {
          if (!details?.OID && !details?.Name) return;
          sub?.unsubscribe();
          this.groupItems.update((items) =>
            items.map((item) =>
              item === gItem
                ? {
                    ...item,
                    selectionCriteriaModel: {
                      ...item.selectionCriteriaModel,
                      [fieldKey]: {
                        id: details.OID,
                        displayName: details.Name,
                        encounterOID: isEncounterLookup ? details.SelectedEncounter?.OID || 0 : 0,
                      },
                    },
                  }
                : item
            )
          );
          const prefix = `group_${gItem.item.ReportOID}_`;
          const criteriaGroup = this.userReportForm.controls.ReportCreteria as FormGroup;
          criteriaGroup.get(prefix + fieldKey)?.setValue({ OID: details.OID, Name: details.Name, Code: '' });
        });
    }
  }

  private getReportTypeName(reportType: number): string {
    switch (reportType) {
      case ReportType.Tabular:
        return 'Tabular';
      case ReportType.Worksheet:
        return 'Work Sheet';
      case ReportType.WordDocument:
        return 'Word Document';
      case ReportType.WordEnvelope:
        return 'Word Envelope';
      case ReportType.WordLabels:
        return 'Word Labels';
      case ReportType.WordListing:
        return 'Word Listing';
      default:
        return 'ReportTrack Document';
    }
  }

  protected getUserAccess(funCode: string): boolean {
    return (this.commonPropertiesService.getMidasUser()?.AuthFunctionsObj?.[funCode] ?? -1) >= 0;
  }
}
