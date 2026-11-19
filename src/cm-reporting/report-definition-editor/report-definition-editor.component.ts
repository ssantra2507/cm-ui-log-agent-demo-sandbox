import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, Observable, of, take } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { AccessLogAction } from 'projects/cm-midas-api/model/accessLogAction';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent, FormFooterTestIds } from 'src/cm-core/layout/form-footer/form-footer.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/public-api';
import { closePillEventData } from 'src/cm-services/app/openitems.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  ReportDefinitionCompileRequest,
  ReportDefinitionSaveResult,
  ReportingService,
  SqlccCollection,
  SqlccCollSummary,
} from 'src/cm-services/reporting/reporting.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { saveAs } from 'file-saver';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { SelectionCriteriaSnapshot } from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import {
  normalizeReportDocumentName,
  REPORT_DEFINITION_NAME_MAX_LENGTH,
  stripTrailingUnderscores,
} from '../report-document-definition/report-document-name';
import { ScheduleReportComponent } from '../indicator-landing/schedule-report/schedule-report.component';
import {
  MoreReportDataModalComponent,
  MoreReportDataValues,
} from './components/more-report-data-modal/more-report-data-modal.component';
import { SaveAsModalComponent } from './components/save-as-modal/save-as-modal.component';
import {
  LayoutSettingsModalComponent,
  LayoutSettingsResult,
} from './components/layout-settings-modal/layout-settings-modal.component';
import { DataSourcesPanelComponent } from './components/data-sources-panel/data-sources-panel.component';
import {
  DataSourceLookupModalComponent,
  DataSourceLookupResult,
} from './components/data-source-lookup-modal/data-source-lookup-modal.component';
import {
  DataSourceLinksModalComponent,
  DataSourceLinksResult,
} from './components/data-source-links-modal/data-source-links-modal.component';
import {
  addDataSource,
  collectionNamesReferenced,
  FormulaSourceMap,
  formulaOidsReferenced,
  removalBlocker,
  removeDataSource,
  schemaTableOf,
  toggleJoin,
} from './services/data-source-rules';
import { findInTrees } from './services/link-rules';
import { fieldKey, flattenFields, pickDisplayName } from './services/field-tree';
import {
  ConditionRequest,
  CriterionMove,
  RecordSelectionPanelComponent,
} from './components/record-selection-panel/record-selection-panel.component';
import { CanvasChange, ReportCanvasComponent } from './components/report-canvas/report-canvas.component';
import { OrderByModalComponent } from './components/report-canvas/components/order-by-modal/order-by-modal.component';
import { adjustTabularDetails, ensureItemIdentity, FieldToPlace, placeField, sectionsOf, sqlDataTypeFromName } from './services/canvas-rules';
import {
  FormulaLibraryKind,
  FormulaLibraryPanelComponent,
} from './components/formula-library-panel/formula-library-panel.component';
import { CollectionModalComponent } from './components/formula-library-panel/components/collection-modal/collection-modal.component';
import { FormulaBuilderModalComponent } from './components/formula-library-panel/components/formula-builder-modal/formula-builder-modal.component';
import { collectionDeleteMessage } from './services/collection-rules';
import { FORMULA_DELETE_FAILED_MESSAGE, FORMULA_LOCKED_MESSAGE } from './services/formula-rules';
import { ExportFileModalComponent } from './components/export-file-modal/export-file-modal.component';
import { PreviewCountModalComponent } from './components/preview-count-modal/preview-count-modal.component';
import { RuntimeCriteriaModalComponent } from './components/runtime-criteria-modal/runtime-criteria-modal.component';
import { FacilityEnforcementService } from './services/facility-enforcement.service';
import {
  autoViewBlockReason,
  autoViewMessage,
  base64ToBytes,
  COMPILE_OUTPUT_DEVICE,
  CompileOutput,
  definitionFileName,
  hasDetailField,
  hasSelectionCriteria,
  NO_CRITERIA_WARNING,
} from './services/compile-rules';
import {
  CriterionKind,
  CriterionModalComponent,
  CriterionModalResult,
} from './components/record-selection-panel/components/criterion-modal/criterion-modal.component';
import { IndicatorCriterionModalComponent } from './components/record-selection-panel/components/indicator-criterion-modal/indicator-criterion-modal.component';
import {
  buildCriteriaTree,
  flattenCriteriaTree,
  isIndicator,
  levelJoin,
  moveCriterion,
  newGroup,
  recordSelectionCacheError,
  removeCriterion,
  removeGroup,
  setLevelJoin,
} from './services/criteria-tree';
import { isReportStyle, newReportSkeleton, ReportItemType, SectionName } from './services/report-canvas-data';
import { ReportDefinitionEditorService, SurfacedReportFields } from './services/report-definition-editor.service';
import { ReportDefinitionEditorTestIds } from './report-definition-editor.testids';

/**
 * Legacy's hard-coded secure-comment id for the definition's Comments — `SecureCommentFieldName =
 * "ReporTrackReport.Comments"` on `wpComments` (`SQLReporting/TracerAndComments.vb:151`). A literal in the designer
 * WINS over the reflection-derived `<ServerClasses class>.<field>` (secure-comments-pattern §1), so this is NOT
 * `REPORTRACK_REPORT.COMMENTS`. Upper-cased to match the codebase convention (the Cache lookup is case-insensitive).
 */
export const REPORT_COMMENTS_SECURE_ID = 'REPORTRACKREPORT.COMMENTS';

/** No tabset — one pseudo-section so `processInvalidSave` can route and toast (`getTabReferences`). */
export enum ReportDefinitionEditorSections {
  Definition = 0,
}

/** The right-rail panels — mutually exclusive, and together one rail occupant (common-layout-pattern §3b). */
export type EditorRailPanel = 'dataSources' | 'recordSelection' | 'formulas' | 'schedule';

/** What the pill restores on re-open (launch path 6). `extends PillEntity` is required (TS2559 otherwise). */
export interface ReportDefinitionEditorPillState extends PillEntity {
  report: ReporTrackReport;
  confirmed: boolean;
  formValues: SurfacedReportFields;
  inquiry: boolean;
  includeModules?: boolean;
  includeDictionaries?: boolean;
  criteriaEdited?: boolean;
  /** The saved name a pending Report-details rename replaces; run by the next Save. */
  renameFrom?: string;
  /**
   * Which right-rail panel (if any) was open — the same per-pill sidebar-state convention other
   * ModuleComponent forms use for `commentSidebarState` (e.g. `certification.component.ts`,
   * `encounter.component.ts`), applied to this form's own rail panels since it doesn't use the global
   * comment sidebar. Without this, reopening a pill always lands with the rail closed even if the user
   * left Data Sources/Record Selection/Formulas/Schedule open.
   */
  activePanel?: EditorRailPanel | null;
  /** Per-pill persistence of the canvas "Add field" drawer open state */
  addFieldOpen?: boolean;
  /** Per-pill persistence of the schedule drawer state (dates, recipients, recurrence, etc.) */
  scheduleState?: ScheduleReportState | null;
  /** Per-pill persistence of the schedule's selection criteria snapshot (Name is EqualTo, Start/End dates, etc.) */
  scheduleSelectionSnapshot?: SelectionCriteriaSnapshot | null;
  /** Per-pill cache of formula library data to avoid redundant API calls on pill switch */
  cachedFormulas?: ReporTrackFormula[];
  cachedCollections?: SqlccCollSummary[];
  cachedFormulaKey?: string;
  cachedFormulaKind?: FormulaLibraryKind;
}

/**
 * Report Definition editor — the ReporTrack REPORT definition surface (17.16 write spine + 17.17 shell),
 * legacy `SQLReporting/ReporTrack.vb` (function `RPTRK`).
 *
 * **Runs under `RPTRK`, not `RTKR`.** The landing and this editor are ONE legacy form: legacy opens, saves and
 * compiles under `MidasObj.CurrentFunction.Code` = `RPTRK`, and reads `RTKR` only as `mbReportRename`
 * (`ReporTrack.vb:8896`) — the Rename utility. Every E-endpoint is gated `RPTRK` for the same reason.
 *
 * **Reached only from the 17.13 landing** (not menu-launched, §2 check 11), as a sub-page of the same function:
 * `getOrInitializePill` + route, the in-module precedent `indicator-landing` → `profile-details`.
 *
 * `extends ModuleComponent` — it holds a record and a lock (§5.1 item 6). `beforeOnInit()` is deliberately NOT
 * used: it fetches patient demographics and a function definition keyed on patient/encounter OIDs this
 * system-level surface does not have.
 *
 * `ChangeDetectionStrategy.Default`, deliberately (§5.1 item 7, CF-032): the canvas and grid children that later
 * phases mount under this host publish rows off timers; an `OnPush` host would strand them.
 *
 * This slice (Phase 2) is the shell: name gate, the 8-item action bar, Report details, Save / Save as /
 * Save & close, the lock, the access log and pill restore. Every other action-bar item is a stated stub until its
 * phase lands — a toast naming it, never a silent no-op.
 */
@Component({
  selector: 'cm-app-report-definition-editor',
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    FormHeaderComponent,
    FormFooterComponent,
    DataSourcesPanelComponent,
    RecordSelectionPanelComponent,
    ReportCanvasComponent,
    FormulaLibraryPanelComponent,
    ScheduleReportComponent,
  ],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-definition-editor.component.html',
  styleUrl: './report-definition-editor.component.scss',
})
export class ReportDefinitionEditorComponent
  extends ModuleComponent<ReporTrackReport, ReportDefinitionEditorPillState>
  implements OnInit, OnDestroy
{
  private editorService = inject(ReportDefinitionEditorService);
  private reportingService = inject(ReportingService);
  private menuService = inject(MenuService);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);
  private facilityEnforcementService = inject(FacilityEnforcementService);

  /**
   * Sentinel prefix for an unsaved "New Report" draft's URL/pill-key segment. Real report names are always
   * uppercase+underscore (the title-formatting rule in `onNameChanged`), so a lowercase, hyphenated prefix can
   * never collide with one. Fixes the bug where every "New Report" launch shared one hardcoded URL and
   * componentKey (`RPTRK|NEW`), so a second "New Report" always resolved to the already-open draft pill
   * (`getOrInitializePill` matches on Route before componentKey — both must be unique per draft).
   */
  private static readonly NEW_REPORT_DRAFT_PREFIX = 'draft-';

  readonly testIds = ReportDefinitionEditorTestIds;
  readonly nameMaxLength = REPORT_DEFINITION_NAME_MAX_LENGTH;
  readonly footerTestIds: FormFooterTestIds = {
    cancel: ReportDefinitionEditorTestIds.footerCancel,
    save: ReportDefinitionEditorTestIds.footerSave,
    saveClose: ReportDefinitionEditorTestIds.footerSaveClose,
    close: ReportDefinitionEditorTestIds.footerClose,
  };

  // ---- State
  /** The two ordering gates are STATE, not validators (§6 Phase 2): no body until the name is confirmed. */
  readonly confirmed = signal(false);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly loadFailedMessage = signal('');
  readonly saving = signal(false);
  readonly reportName = signal('');
  readonly titleChip = signal('');
  readonly tracerChip = signal('');
  /** `GetRptType(Report.Name)`: `null` until fetched, `''` = CSQL, else KBSQL. */
  readonly sqlType = signal<string | null>(null);
  readonly sqlTypeChip = computed(() => {
    const type = this.sqlType();
    return type === null ? '' : type ? 'KBSQL' : 'CSQL';
  });
  readonly dataSourceNames = signal<string[]>([]);
  readonly detailFieldCount = signal(0);
  readonly hasSources = computed(() => this.dataSourceNames().length > 0);
  /** Mirrors `isInquiryMode` for the signal-driven parts of the template. */
  readonly readOnly = signal(false);

  // ---- Name gate
  readonly nameValue = signal('');
  readonly nameGateError = signal('');
  readonly checkingName = signal(false);
  readonly nameRemaining = computed(() => REPORT_DEFINITION_NAME_MAX_LENGTH - this.nameValue().length);

  // ---- Right rail (§3b / CF-033) and data sources (Phase 3/4)
  readonly activePanel = signal<EditorRailPanel | null>(null);
  /** Canvas "Add field" drawer open state - persisted per-pill for independent state across pills */
  readonly addFieldOpen = signal(false);
  /** Reference to canvas component for direct state control (avoids signal race conditions) */
  private readonly reportCanvas = viewChild<ReportCanvasComponent>('reportCanvas');
  /** Reference to schedule report component for state persistence across pill switches */
  private readonly scheduleReportRef = viewChild<ScheduleReportComponent>('scheduleReport');
  /** Pending schedule state to restore when the schedule component mounts */
  private pendingScheduleState: ScheduleReportState | null = null;
  /** Pending schedule selection criteria snapshot to restore when the schedule component mounts */
  private pendingScheduleSelectionSnapshot: SelectionCriteriaSnapshot | null = null;
  /** The definition the schedule drawer schedules — the in-memory payload, captured when the drawer opens. */
  readonly scheduleDefinition = signal<ReporTrackReport | null>(null);
  /** `Report.DataSources` as a signal for the panel; `theData.DataSources` stays the payload's truth. */
  readonly sources = signal<ReporTrackDataSource[]>([]);
  /** The loaded source trees (with `Fields` and recursive `ChildDataSources`), keyed `SCHEMA.TABLE`. */
  readonly sourceTrees = signal<ReadonlyMap<string, ReporTrackDataSource>>(new Map());
  readonly linkCount = signal(0);
  /** The whole definition as a signal, for the canvas (the payload's truth stays `theData`). */
  readonly canvasReport = signal<ReporTrackReport>({});
  readonly sourceTreeList = computed(() => [...this.sourceTrees().values()]);
  /** Temporary-identity factory handed to the canvas (new items get unique negative OIDs). */
  readonly tempOidFactory = (): number => this.nextTempOid();
  /** `Report.Parameters` for the Record selection panel. */
  readonly parameters = signal<ReporTrackReportParameter[]>([]);
  /** Only present while the Record selection panel's tab is active (`@case ('recordSelection')`). */
  private readonly recordSelectionPanel = viewChild(RecordSelectionPanelComponent);
  /** Legacy's Modules / Dictionaries checkboxes (defaults `ReporTrack.vb:1996-2012`). */
  private includeModules = true;
  private includeDictionaries = false;
  /** Legacy `mbParamGridDirty` — criteria were edited in this session (Phase 5 sets it). */
  protected criteriaEdited = false;
  /** Saved name awaiting rename (`RTKR`); empty when the name is unchanged or the report was never saved. */
  private renameFrom = '';
  /** Set between the validated rename and its save (`renameThenSave` → `afterSave`). */
  private pendingRename: { oldName: string; newName: string; confirmedViewDrop: boolean } | null = null;
  /** Temporary identity for new items / criteria until the server renumbers them (`RenumberReportItems`). */
  private tempOid = 0;
  /** Formula OID → the SCHEMA.TABLEs it reads, for the remove check. */
  private formulaSources = new Map<number, readonly string[]>();

  // ---- Formula library (Phase 10)
  readonly formulaKind = signal<FormulaLibraryKind>('Detail');
  readonly libraryFormulas = signal<ReporTrackFormula[]>([]);
  /** Column collections for the same sources — the other half of legacy's combined library list. */
  readonly libraryCollections = signal<SqlccCollSummary[]>([]);
  readonly libraryLoading = signal(false);
  /** Formula OIDs this definition references (cards and criteria) — the library's delete gate. */
  readonly usedFormulaOids = computed<ReadonlySet<number>>(() => new Set(formulaOidsReferenced(this.canvasReport())));
  /** Collection names this definition references — the same delete gate for a collection row. */
  readonly usedCollectionNames = computed<ReadonlySet<string>>(() => new Set(collectionNamesReferenced(this.canvasReport())));

  // ---- Permissions (target code, never the source's — CF-026)
  readonly canOpenFileStructureExplorer = signal(false);
  /** Legacy `mbReportRename = HasFunctionSecurity("RTKR")` (`ReporTrack.vb:8896`) — the Report-details name is editable. */
  readonly canRename = signal(false);

  readonly formulasDisabled = computed(() => !this.hasSources());
  readonly recordSelectionDisabled = computed(() => !(this.confirmed() && this.hasSources()));
  /**
   * Nothing to schedule until there is a source to compile against (prototype: `!confirmed || !hasSources`),
   * AND the report has been saved at least once — legacy's Schedule button only enables after a successful
   * Save (`ReporTrack.vb`), unlike Compile/Preview, which only need a confirmed name and a source. A plain
   * method, not `computed()`: `theData.OID` is a plain field, not a signal, so a `computed()` would never see
   * it change and would cache the pre-save `false` forever.
   */
  scheduleDisabled(): boolean {
    return !(this.confirmed() && this.hasSources() && (this.theData?.OID ?? 0) > 0);
  }

  /**
   * `sympl-split-button` forbids `secondaryText` on menu items (§5.2, D-35), so Auto view's disabled reason rides on a
   * tooltip (`exportMenu()` / `autoViewReason()`). Auto view gates on `RPTRK` via E8 — `SQLVC` is unused (D-19).
   */
  readonly exportMenuItems: ISymplMenuItem[] = [
    { key: 'excel', text: 'To Excel', icon: 'si-file-spreadsheet' },
    { key: 'file', text: 'To file', icon: 'si-file-text' },
    { key: 'autoView', text: 'Auto view', icon: 'si-table' },
  ];

  /** Open state of the Export ▾ / Compile ▾ tertiary menus (each a `sympl-contextual-menu` targeting its button). */
  readonly exportMenuOpen = signal(false);
  readonly compileMenuOpen = signal(false);

  readonly compileMenuItems: ISymplMenuItem[] = [
    { key: 'report', text: 'Report', icon: 'si-play' },
    { key: 'preview', text: 'Preview', icon: 'si-eye' },
    { key: 'basic', text: 'Basic definition', icon: 'si-file-text' },
    { key: 'extended', text: 'Extended definition', icon: 'si-file-text' },
  ];

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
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
    toastService: ToastNotificationService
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
      CMFunctionsTree.ReporTrack,
      helpService,
      toastService
    );
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------------------------------------------------

  ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) || MidasFunctions.RPTRK;

    // CF-030 — BOTH clears: a system-level definition has no patient or non-patient context.
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();

    this.canOpenFileStructureExplorer.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.FSE, true, false, false, false)
    );
    this.canRename.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.RTKR, true, false, false, false)
    );

    this.theForm.controls.Name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => this.onNameChanged(value));

    // CF-005 — the footer only EMITS pill-close; this runs the same close path as Cancel (lock release included).
    this.openItemsService.pillCloseEvent
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: closePillEventData) => {
        if (event?.id === this.footerItemIndex) {
          this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
        }
      });

    // CF-033 part 3 — the Favorites star asks a rail-taking panel to yield; answer it or the star goes dead.
    this.sidebarCommentService.scheduleCloseRequest$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.closePanel());

    // Subscribe to route param changes to handle switching between different reports
    // Defensive check - route.paramMap may be undefined in test environments
    if (this.route?.paramMap) {
      this.route.paramMap
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((params) => {
          const routeParam = (params.get('name') ?? '').trim();
          this.loadReportFromRoute(routeParam);
        });
    } else {
      // Fallback for test environment - use snapshot
      const routeParam = (this.route?.snapshot?.paramMap?.get('name') ?? '').trim();
      this.loadReportFromRoute(routeParam);
    }
  }

  /** Loads a report based on route parameter - handles both initial load and route changes */
  private loadReportFromRoute(routeParam: string): void {
    // Capture current panel state before switching so it persists for this pill.
    // ALL panel data (schedule state, formula library cache, add field drawer) must be saved
    // BEFORE pill switch so the next time this pill is restored, data is available.
    if (this.activePanel() === 'schedule') {
      this.captureScheduleState();
    }
    // Always save - captures formula library cache and other per-pill state regardless of active panel
    if (this.theData?.Name) {
      this.saveDataToSessionStorage();
    }

    if (!routeParam) {
      // A fresh "New Report" launch with no draft marker yet — redirect once to a unique draft URL so this
      // draft's pill never collides with another already-open draft. See NEW_REPORT_DRAFT_PREFIX above.
      this.router.navigate(
        [
          '/reporting/report-definition-editor',
          this.functionCode,
          `${ReportDefinitionEditorComponent.NEW_REPORT_DRAFT_PREFIX}${crypto.randomUUID()}`,
        ],
        { replaceUrl: true }
      );
      return;
    }

    const isNewReportDraft = routeParam.startsWith(ReportDefinitionEditorComponent.NEW_REPORT_DRAFT_PREFIX);
    const routeName = isNewReportDraft ? '' : routeParam;

    const fromStorage = this.initializePill(routeParam, isNewReportDraft ? 'New report' : routeName);

    // Check if we're switching pills based on stored vs current report
    const stored = fromStorage ? this.getStoredData() : null;
    const currentReportName = this.theData?.Name ?? '';
    const storedReportName = stored?.report?.Name ?? '';
    const isDifferentPill = currentReportName && storedReportName && currentReportName !== storedReportName;

    // When switching to a DIFFERENT pill, we must force the schedule panel to unmount/remount
    // so its internal state (FormControls like Start date/time, recipients, etc.) doesn't bleed
    // between pills. The @switch block only recreates children when the signal VALUE changes,
    // so same-panel-across-pills requires us to toggle it off first.
    const needsScheduleRecreate = isDifferentPill && this.activePanel() === 'schedule';
    if (needsScheduleRecreate) {
      // Clear schedule panel to force child component destruction
      this.activePanel.set(null);
      this.scheduleDefinition.set(null);
    } else if (isDifferentPill && !stored?.activePanel) {
      // Different pill with no stored panel - close current panel
      this.closePanel();
    }

    // When switching away from an open schedule panel, load on next tick so Angular tears down
    // the old schedule component first. Otherwise, load synchronously (tests depend on sync behavior).
    if (needsScheduleRecreate) {
      setTimeout(() => {
        this.loadReportDataFromRoute(stored, routeName);
      }, 0);
    } else {
      this.loadReportDataFromRoute(stored, routeName);
    }
  }

  /** Helper method to load report data after cleanup is complete */
  private loadReportDataFromRoute(
    stored: ReportDefinitionEditorPillState | null,
    routeName: string
  ): void {
    if (stored?.report) {
      // Verify that stored data matches current route to prevent pill state bleed — but ONLY when the
      // route actually names a saved report. `routeName` is forced to '' for every "New Report" draft
      // (`isNewReportDraft` above collapses it, even though `initializePill`/`getStoredData` already
      // matched THIS specific draft via its own unique `routeParam` UUID) — it never gains a real name
      // until Save (`updateIdentity`). So a draft whose name WAS confirmed locally (`storedName` non-empty)
      // against a route that never carries one (`routeName` empty) used to fail this check and fall
      // through to a fresh load, discarding the confirmed draft's canvas state on every pill switch back
      // to it. `!routeName` alone is safe here: the draft's own uniqueness was already settled upstream by
      // its UUID-keyed pill lookup, not by this name comparison.
      const storedName = stored.report.Name || '';
      const currentRouteName = routeName.toUpperCase();
      const storedRouteName = storedName.toUpperCase();

      if (!routeName || storedRouteName === currentRouteName) {
        // Launch path 6 — restore from the pill, REUSING the held lock id. A re-fetch here would take a second
        // lock on a record this session already holds.
        this.restoreFromStorage(stored);
        return;
      }
      // Stored data doesn't match current route - treat as new load
      this.closePanel();
    } else {
      // No stored data found - ensure panel is explicitly closed for new/first-time pills
      this.closePanel();
    }

    // For fresh loads (no stored state), ensure "Add field" drawer starts closed
    this.addFieldOpen.set(false);
    this.applyAddFieldStateToCanvas(false);
    // Clear schedule state for fresh pills
    this.pendingScheduleState = null;
    this.pendingScheduleSelectionSnapshot = null;

    this.getSecureComments();
    if (routeName) {
      this.loadDefinition(routeName, false);
    } else {
      this.startNewDefinition();
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // ModuleComponent contract
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * Only the fields this slice surfaces are controls. Everything else on `ReporTrack_Report` lives on `theData`
   * untouched and is echoed on save (§4.2). Runs from the base constructor — only `this.fb` / `this.customValidators`
   * exist yet.
   *
   * `Name`: legacy's gate (`ReportName.vb:111`, 25) plus `Validators.required` (D-8) and
   * `noInvalidCacheCharacters()` (D-7) — both `Codebase standard` rows; the shared normalizer already strips every
   * character the latter rejects, so it can never fire on a normalized name.
   */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      Name: [
        '',
        [
          Validators.required,
          Validators.maxLength(REPORT_DEFINITION_NAME_MAX_LENGTH),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      FriendlyName: [''],
      Tracer: [''],
      Comments: [''],
    });
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        Name: ReportDefinitionEditorSections.Definition,
        FriendlyName: ReportDefinitionEditorSections.Definition,
        Tracer: ReportDefinitionEditorSections.Definition,
        Comments: ReportDefinitionEditorSections.Definition,
      },
    };
  }

  protected cleanUpForm(): void {
    // Nothing to clean: the payload is built from `theData` + the surfaced controls, never from `theForm.value`.
  }

  protected getDataToStore(): ReportDefinitionEditorPillState {
    // Capture latest schedule state if the panel is open so it persists on save
    if (this.activePanel() === 'schedule') {
      this.captureScheduleState();
    }
    return {
      report: this.theData,
      confirmed: this.confirmed(),
      formValues: this.theForm.getRawValue() as SurfacedReportFields,
      inquiry: this.isInquiryMode,
      includeModules: this.includeModules,
      includeDictionaries: this.includeDictionaries,
      criteriaEdited: this.criteriaEdited,
      renameFrom: this.renameFrom,
      activePanel: this.activePanel(),
      addFieldOpen: this.addFieldOpen(),
      scheduleState: this.pendingScheduleState,
      scheduleSelectionSnapshot: this.pendingScheduleSelectionSnapshot,
      // Save formula library cache per-pill so switching back doesn't trigger an API reload
      cachedFormulas: this.libraryFormulas(),
      cachedCollections: this.libraryCollections(),
      cachedFormulaKey: this.formulaLibraryCacheKey,
      cachedFormulaKind: this.formulaKind(),
    };
  }

  /** Called when canvas emits add field drawer state change - persist to pill state */
  onAddFieldOpenChanged(open: boolean): void {
    this.addFieldOpen.set(open);
    if (open) {
      // The drawer's Formulas node reads the same `libraryFormulas` the sidebar panel does (`formulas`
      // input on the canvas) — load it here too, so opening "+ Add field" works even if the Formula
      // Library sidebar was never opened this session.
      this.loadFormulaLibrary();
    }
    this.saveDataToSessionStorage();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Load / new / restore
  // ---------------------------------------------------------------------------------------------------------------

  private initializePill(pillKeySuffix: string, description: string): boolean {
    const found = this.getOrInitializePill({
      Name: 'Report Definition',
      Description: description,
      Route: this.router.url,
      componentKey: `${this.functionCode}|${pillKeySuffix}`,
    });
    if (found) {
      this.openItemsService.setItemRoute(this.footerItemIndex, this.router.url);
    }
    return found;
  }

  /** CF-006 — the flag for legacy's literal id, plus the `ESCM` override, fetched once on a fresh open. */
  private getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.ESCM,
      true,
      false,
      true,
      false
    );
    this.coreService
      .getSecureComment(REPORT_COMMENTS_SECURE_ID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => (this.secureComments = !!info?.Secured),
        // Fail CLOSED: an unknown secured state renders the comment as secured, never as open.
        error: () => (this.secureComments = true),
      });
  }

  /**
   * Load for editing. `inquiryMode = false` takes the MIDAS+ lock in the same call (`Get^mmReporTrack`) and returns
   * it on `LockID`, with any contention on `LockMessage` — the payload-lock contract legacy uses. `reacquire` is the
   * re-load after a plain Save: `Set^mmReporTrack` released the lock, so staying open must take it again, and must
   * not write a second entry access log (legacy's double-log guard, `ReporTrack.vb:6086`, `:6098`).
   */
  private loadDefinition(name: string, reacquire: boolean): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.editorService
      .load(name, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (report) => {
          this.loading.set(false);
          this.spinner.hide();
          if (!report) {
            this.failLoad(`${name} could not be found.`);
            return;
          }
          if (!isReportStyle(report.ReportStyle)) {
            // A Document definition reached by a hand-typed URL — the Document editor is out of scope (§1).
            if (report.LockID) {
              this.lockingService.removeLock(report.LockID);
            }
            this.failLoad(`${name} is a document definition. Documents are not available in this release.`);
            return;
          }
          this.theData = ensureItemIdentity(report, this.tempOidFactory);
          this.resyncTempOid(this.theData);
          this.applyLoadedDefinition(reacquire);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.spinner.hide();
          this.failLoad(ReportDefinitionEditorComponent.serverText(error, `Unable to open ${name}.`));
        },
      });
  }

  private failLoad(message: string): void {
    this.loadFailed.set(true);
    this.loadFailedMessage.set(message);
    this.confirmed.set(false);
    this.theForm.disable({ emitEvent: false });
    this.toastService.ErrorToast('Unable to open the report definition', message);
  }

  private applyLoadedDefinition(reacquire: boolean): void {
    const report = this.theData;
    this.confirmed.set(true);

    // Explicitly clear form first, then apply loaded values to prevent data bleed
    this.theForm.reset({
      Name: '',
      FriendlyName: '',
      Tracer: '',
      Comments: '',
    }, { emitEvent: false });

    this.theForm.patchValue(
      {
        Name: report.Name ?? '',
        FriendlyName: report.FriendlyName ?? '',
        Tracer: report.Tracer ?? '',
        Comments: report.Comments ?? '',
      },
      { emitEvent: false }
    );
    this.refreshDerivedState();
    this.loadSqlType(report.Name ?? '');

    // Clear data source tree cache to force reload for this report
    this.sourceTrees.set(new Map());
    this.loadSourceTrees();

    // A Save that stays open reacquires THIS SAME report's lock (`reacquire`) — nothing about its formulas or
    // collections changed just by saving, so the already-loaded library is left alone (same as the Document
    // editor, which never touches it on save). `loadFormulaLibrary`'s own cache key (sources + kind) already
    // refetches on its own next time it runs if sources genuinely changed. A different report opening into
    // this instance (`!reacquire`, e.g. another pill) must not show over the previous report's stale list —
    // only that path forces the clear.
    if (!reacquire) {
      this.formulaLibraryCacheKey = '';
      this.libraryFormulas.set([]);
      this.libraryCollections.set([]);
    }
    if (report.Message) {
      // `WellBabyCheck^mmReporTrack` messages (e.g. a data source that no longer exists) — shown verbatim.
      this.toastService.genericToast(report.Message, '', 'warning');
    }

    // Lock contention (CF-024): `setInquiryMode` forces read-only from `LockID === 0` and — since the
    // `showRecordLockedOnLoadMessage` hook — surfaces `LockMessage` with Cancel / Open as Read-Only. The footer
    // name is passed explicitly because `RPTRK` has no inquiry code for the base to derive one from.
    this.setInquiryMode(report, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm,
      'Report Definition - Read-Only');
    this.readOnly.set(this.isInquiryMode);

    if (!reacquire && !this.AccessLogID) {
      // Entry log on open (legacy `ReporTrack.vb:6089-6098`), once per open.
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, report);
    }
    this.theForm.markAsPristine();
    this.theForm.markAsUntouched();
    this.saveDataToSessionStorage();
  }

  /** Create ▾ → Report definition: legacy `btnAddNew_Click` with a new `ReporTrackReport` (client defaults). */
  private startNewDefinition(): void {
    this.theData = ensureItemIdentity(newReportSkeleton(''), this.tempOidFactory);
    this.confirmed.set(false);
    this.isInquiryMode = false;
    this.readOnly.set(false);
    // A brand-new report must never inherit a prior pill's "Confirm was clicked while invalid" state —
    // the pill component instance is reused (`initializePill`), so the flag and the control's own touched
    // state need an explicit reset here. `isDirty` too: ModuleComponent.ngAfterViewInit → setFormStatus()
    // runs AFTER this and calls theForm.markAsTouched() whenever isDirty is true, which would otherwise
    // silently re-touch the form a moment after this reset.
    this.submittedInvalid = false;
    this.isDirty = false;
    // Explicitly reset form values to prevent data bleed from previous reports
    this.theForm.patchValue(
      {
        Name: '',
        FriendlyName: '',
        Tracer: '',
        Comments: '',
      },
      { emitEvent: false }
    );
    this.theForm.markAsUntouched();
    this.theForm.enable({ emitEvent: false });
    this.refreshDerivedState();
  }

  private restoreFromStorage(stored: ReportDefinitionEditorPillState): void {
    this.AccessLogID = stored.accessLogID;
    // The "New report" pill is keyed statically (`initializePill`), so reopening it can restore a PRIOR attempt's
    // state. A still-unconfirmed draft (state 1, the name gate) must come back clean — only a confirmed draft that
    // was mid-edit keeps its dirty/submitted-invalid state. `isDirty` matters here too: ModuleComponent's
    // ngAfterViewInit → setFormStatus() runs AFTER this and calls theForm.markAsTouched() whenever isDirty is
    // true, which would otherwise silently re-touch the form a moment after the markAsUntouched() below.
    this.isDirty = !!stored.confirmed && !!stored.isDirty;
    this.submittedInvalid = !!stored.confirmed && !!stored.submittedInvalid;
    this.secureComments = !!stored.secureComments;
    this.secureOverride = !!stored.secureOverride;
    this.theData = ensureItemIdentity(stored.report, this.tempOidFactory);
    this.resyncTempOid(this.theData);
    this.includeModules = stored.includeModules ?? true;
    this.includeDictionaries = !!stored.includeDictionaries;
    this.criteriaEdited = !!stored.criteriaEdited;
    this.renameFrom = stored.renameFrom ?? '';
    this.confirmed.set(!!stored.confirmed);

    // Explicitly clear form first, then apply stored values to prevent data bleed
    this.theForm.reset({
      Name: '',
      FriendlyName: '',
      Tracer: '',
      Comments: '',
    }, { emitEvent: false });

    this.theForm.patchValue(stored.formValues ?? {}, { emitEvent: false });
    if (!stored.confirmed) {
      this.theForm.markAsUntouched();
    }
    this.nameValue.set(stored.formValues?.Name ?? '');
    // Re-apply read-only WITHOUT re-announcing: the lock message was already shown on the original open.
    this.isInquiryMode = !!stored.inquiry;
    this.readOnly.set(this.isInquiryMode);
    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
    } else {
      this.theForm.enable({ emitEvent: false });
    }
    this.refreshDerivedState();

    // Clear data source tree cache to force reload for this pill
    // This ensures each pill shows its own data sources, not cached data from another pill
    this.sourceTrees.set(new Map());
    this.loadSourceTrees();

    // Restore formula library cache from pill state - prevents redundant API calls on pill switch.
    // The cache key check in loadFormulaLibrary will handle invalidation if sources change later.
    if (stored.cachedFormulas && stored.cachedFormulaKey) {
      this.libraryFormulas.set(stored.cachedFormulas);
      this.libraryCollections.set(stored.cachedCollections ?? []);
      this.formulaLibraryCacheKey = stored.cachedFormulaKey;
      if (stored.cachedFormulaKind) {
        this.formulaKind.set(stored.cachedFormulaKind);
      }
    } else {
      // No cached data for this pill - clear so next open triggers fresh load
      this.formulaLibraryCacheKey = '';
      this.libraryFormulas.set([]);
      this.libraryCollections.set([]);
    }

    // Restore the per-pill schedule state so inputs/dates/recipients persist across pill switches
    this.pendingScheduleState = stored.scheduleState ?? null;
    this.pendingScheduleSelectionSnapshot = stored.scheduleSelectionSnapshot ?? null;

    // Restore the rail panel for this specific pill
    const targetPanel = stored.activePanel ?? null;
    if (targetPanel) {
      this.restorePanelDirectly(targetPanel);
    } else {
      // No panel should be open - close any currently open panel
      this.activePanel.set(null);
      this.scheduleDefinition.set(null);
      this.sidebarCommentService.setScheduleSidebarStatus(false);
    }

    // Restore the per-pill "Add field" drawer state via direct canvas method call
    const shouldOpenAddField = !!stored.addFieldOpen;
    this.addFieldOpen.set(shouldOpenAddField);
    this.applyAddFieldStateToCanvas(shouldOpenAddField);
  }

  /** Restore panel state directly without flicker - no null intermediate state */
  private restorePanelDirectly(panel: EditorRailPanel): void {
    // Set state immediately to prevent flicker
    if (panel === 'schedule') {
      if (!this.scheduleDisabled()) {
        this.scheduleDefinition.set(this.compilePayload());
        this.activePanel.set('schedule');
        this.sidebarCommentService.setScheduleSidebarStatus(true);
      }
    } else {
      this.activePanel.set(panel);
      this.sidebarCommentService.setScheduleSidebarStatus(true);
      if (panel === 'formulas') {
        this.loadFormulaLibrary();
      }
    }

    // Verify after cross-component navigation settles (handles RD <-> DD race condition)
    setTimeout(() => {
      if (this.activePanel() !== panel) {
        if (panel === 'schedule' && !this.scheduleDisabled()) {
          this.scheduleDefinition.set(this.compilePayload());
          this.activePanel.set('schedule');
          this.sidebarCommentService.setScheduleSidebarStatus(true);
        } else if (panel !== 'schedule') {
          this.activePanel.set(panel);
          this.sidebarCommentService.setScheduleSidebarStatus(true);
        }
      }
    }, 100);
  }

  /** Apply the desired "Add field" state to the canvas with retry logic for mount timing */
  private applyAddFieldStateToCanvas(shouldOpen: boolean, retries = 10): void {
    const canvas = this.reportCanvas();
    if (canvas) {
      canvas.setAddFieldOpen(shouldOpen);
      if (shouldOpen) {
        this.loadFormulaLibrary();
      }
    } else if (retries > 0) {
      setTimeout(() => this.applyAddFieldStateToCanvas(shouldOpen, retries - 1), 50);
    }
  }

  private loadSqlType(reportName: string): void {
    this.sqlType.set(null);
    this.reportingService
      .getReportSqlType(reportName)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((type) => this.sqlType.set(type ?? ''));
  }

  /** Keeps the signal-driven header/body in step with `theData` + the surfaced controls. */
  private refreshDerivedState(): void {
    const report = this.theData;
    const values = this.theForm.getRawValue() as SurfacedReportFields;
    this.reportName.set(report?.Name ?? '');
    this.titleChip.set(values.FriendlyName ?? '');
    this.tracerChip.set(values.Tracer ?? '');
    this.sources.set([...(report?.DataSources ?? [])]);
    this.linkCount.set((report?.LinkInfo ?? []).length);
    this.parameters.set([...(report?.Parameters ?? [])]);
    this.canvasReport.set(report ?? {});
    this.dataSourceNames.set(
      (report?.DataSources ?? []).map((ds) => ds?.DisplayName || `${ds?.SQLSchema ?? ''}.${ds?.SQLTableName ?? ''}`)
    );
    this.detailFieldCount.set((report?.ReportItems ?? []).filter((item) => item?.Type !== ReportItemType.Section).length);
    if (report?.Name) {
      this.updateMyFooter({ description: report.Name });
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // State 1 — the name gate (legacy `ReportName` dialog, `Mode = AddNew`)
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * Legacy's `KeyPress` / `CheckReport` substitution, live (`ReportName.vb:315-336`, `:791-834`) — skipped while
   * the raw value holds a Cache-invalid character (`~^\`) so `noInvalidCacheCharacters()` (already on the
   * `Name` control in `getReactiveForm()`) can flag it via `nameFieldError()` instead of the substitution
   * silently stripping it before the validator ever sees it. Same fix as the Document Definition name gate
   * (AB#1786994) and `more-report-data-modal.component.ts`'s Title/Tracer fields (CF-001).
   */
  private onNameChanged(value: string): void {
    const raw = value ?? '';
    if (/[~^\\]/.test(raw)) {
      this.nameValue.set(raw);
      this.nameGateError.set('');
      return;
    }
    const normalized = normalizeReportDocumentName(raw, REPORT_DEFINITION_NAME_MAX_LENGTH);
    if (normalized !== raw) {
      this.theForm.controls.Name.setValue(normalized, { emitEvent: false });
    }
    this.nameValue.set(normalized);
    this.nameGateError.set('');
  }

  /**
   * Name-field error text (CF-001: rendered, not just wired). Gated on the control's own `touched` state, not the
   * sticky `submittedInvalid` flag — the "New report" pill is a reused component instance (`initializePill`), so a
   * boolean field would carry a prior attempt's state forward; `touched` is reset explicitly per draft instead.
   */
  nameFieldError(): string {
    if (this.nameGateError()) {
      return this.nameGateError();
    }
    const control = this.theForm.controls.Name;
    // Shown as soon as it fires, unlike the `touched`-gated fallback below (AB#1786994 parity).
    if (control.hasError('invalidCacheCharacters')) {
      return CMValidators.noInvalidCacheCharactersErrMsg(control.errors.invalidCacheCharacters);
    }
    const message = Utilities.validationError(control, '', control.touched);
    return control.touched && typeof message === 'string' ? message : '';
  }

  /**
   * Confirm — legacy `CheckReport` in its own order: strip trailing underscores, uniqueness with the NEW-report
   * caption (`ReportName.vb:337`, `NewOrSaveAs = "New Report"`, report OID 0), then the empty check. On success the
   * editor body appears and the add-new entry access log is written (`btnAddNew_Click`, `ReporTrack.vb:6146-6169`).
   */
  confirmName(): void {
    if (this.checkingName() || this.confirmed() || this.theForm.controls.Name.hasError('invalidCacheCharacters')) {
      return;
    }
    const name = stripTrailingUnderscores(this.nameValue());
    this.theForm.controls.Name.setValue(name, { emitEvent: false });
    this.nameValue.set(name);
    if (!name) {
      this.nameGateError.set('Enter a valid report name.');
      return;
    }
    this.checkingName.set(true);
    this.editorService
      .isNameUnique(name, 0, 'New Report')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (isUnique) => {
          this.checkingName.set(false);
          if (!isUnique) {
            this.nameGateError.set(`${name} already exists.  Enter a different name.`);
            return;
          }
          this.theData = { ...this.theData, Name: name };
          this.confirmed.set(true);
          this.theForm.markAsDirty();
          this.refreshDerivedState();
          this.togglePanel('dataSources');
          if (!this.AccessLogID) {
            this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
          }
          this.saveDataToSessionStorage();
        },
        error: () => {
          this.checkingName.set(false);
          this.nameGateError.set('Unable to verify the report name. Please try again.');
        },
      });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Action bar
  // ---------------------------------------------------------------------------------------------------------------

  /** Report details (legacy "More Report Data", `TracerAndComments.vb`) — applies in memory, marks dirty. */
  openReportDetails(): void {
    const values = this.theForm.getRawValue() as SurfacedReportFields;
    const modalOptions = Utilities.getModalOptions<MoreReportDataModalComponent>(
      {
        reportName: this.theData?.Name ?? '',
        canRename: this.canRename(),
        reportOid: this.theData?.OID ?? 0,
        friendlyName: values.FriendlyName ?? '',
        tracer: values.Tracer ?? '',
        comments: values.Comments ?? '',
        secureComments: this.secureComments,
        secureOverride: this.secureOverride,
        readOnly: this.isInquiryMode,
      },
      'modal-lg modal-dialog-centered more-report-data-dialog'
    );
    const modalRef = this.modalService.show(MoreReportDataModalComponent, modalOptions);
    modalRef.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((applied: MoreReportDataValues) => this.applyReportDetails(applied));
  }

  private applyReportDetails(applied: MoreReportDataValues): void {
    const name = applied.Name || this.theData?.Name || '';
    if (name !== this.theData?.Name) {
      // A saved report is renamed on the server by Save; an unsaved one just carries the new name.
      if ((this.theData?.OID ?? 0) > 0 && !this.renameFrom) {
        this.renameFrom = this.theData.Name ?? '';
      }
      if (name === this.renameFrom) {
        this.renameFrom = '';
      }
      this.theData = { ...this.theData, Name: name };
      this.theForm.controls.Name.setValue(name, { emitEvent: false });
      this.nameValue.set(name);
    }
    const { FriendlyName, Tracer, Comments } = this.theForm.controls;
    FriendlyName.setValue(applied.FriendlyName);
    Tracer.setValue(applied.Tracer);
    Comments.setValue(applied.Comments);
    FriendlyName.markAsDirty();
    Tracer.markAsDirty();
    Comments.markAsDirty();
    this.theForm.markAsDirty();
    this.refreshDerivedState();
    this.saveDataToSessionStorage();
  }

  /** Cross-connection to File Structure Explorer (legacy `btnFSE`) — CF-026: the TARGET's code, shared dispatcher. */
  openFileStructureExplorer(): void {
    this.markTraversal();
    this.menuService.openDefaultRouteFunction({
      DisplayName: 'File Structure Explorer',
      FunctionCode: MidasFunctions.FSE,
      ClickAction: 'openDefaultRouteFunction',
    });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Right rail (common-layout-pattern §3b, CF-033) — one panel at a time, brokered through the schedule channel
  // ---------------------------------------------------------------------------------------------------------------

  /** Open a rail panel (or close it when it is already the open one), claiming the shared rail. */
  togglePanel(panel: EditorRailPanel): void {
    if (this.activePanel() === panel) {
      this.closePanel();
      return;
    }
    // Switching directly to another rail panel bypasses `closePanel()` (the drawer stays mounted, just under a
    // different panel), so the schedule drawer's own state capture needs to run here too — otherwise it is lost
    // when the next panel's `@switch` arm destroys the `<schedule-report>` instance.
    this.captureScheduleState();
    this.activePanel.set(panel);
    // Part 1 — claim; this is what closes an open Favorites rail.
    this.sidebarCommentService.setScheduleSidebarStatus(true);
    if (panel === 'formulas') {
      this.loadFormulaLibrary();
    }
    // Save panel state immediately so it persists across pill switches
    this.saveDataToSessionStorage();
  }

  /** Part 2 — release on every close path (own Close, close request, destroy). A redundant `false` is a no-op. */
  closePanel(): void {
    // Capture schedule state before closing so it persists per pill
    this.captureScheduleState();

    if (this.activePanel() !== null) {
      this.activePanel.set(null);
      // Save panel state immediately so it persists across pill switches
      this.saveDataToSessionStorage();
    }
    this.scheduleDefinition.set(null);
    this.sidebarCommentService.setScheduleSidebarStatus(false);
  }

  /** Captures the schedule drawer's current state (dates, recipients, recurrence, etc.) into pendingScheduleState */
  private captureScheduleState(): void {
    const ref = this.scheduleReportRef();
    if (ref && this.activePanel() === 'schedule') {
      try {
        this.pendingScheduleState = ref.getStateForStorage();
        // Also capture selection criteria snapshot (Name is EqualTo, Start/End dates, etc.)
        this.pendingScheduleSelectionSnapshot = ref.buildCriteriaSnapshot();
      } catch {
        // State capture failed - keep existing pending state as fallback
      }
    }
  }

  /** Called when the schedule drawer closes - saves state and runs closePanel */
  onScheduleClose(): void {
    this.closePanel();
  }

  /** Template-friendly accessor for the pending schedule state to restore on mount */
  pendingScheduleStateForTemplate(): ScheduleReportState | null {
    return this.pendingScheduleState;
  }

  /** Template-friendly accessor for the pending schedule selection criteria snapshot */
  pendingScheduleSelectionSnapshotForTemplate(): SelectionCriteriaSnapshot | null {
    return this.pendingScheduleSelectionSnapshot;
  }

  /**
   * Schedule — opens the shared schedule drawer in the rail (toggle). It schedules the definition as it stands now,
   * unsaved edits included, exactly what Compile would run; the snapshot is taken here so later edits don't re-seed
   * a half-filled drawer.
   */
  openSchedule(): void {
    if (this.activePanel() === 'schedule') {
      this.closePanel();
      return;
    }
    if (this.scheduleDisabled()) {
      return;
    }
    // Same field guard as `requestCompile`/`requestPreview` — without it, a report with no detail field
    // schedules and runs fine, silently producing an empty rendered report every cycle.
    const fieldError = this.scheduleFieldError();
    if (fieldError) {
      this.toastService.ErrorToast('Unable to schedule', fieldError);
      return;
    }
    this.scheduleDefinition.set(this.compilePayload());
    this.togglePanel('schedule');
    // Note: togglePanel already calls saveDataToSessionStorage, so no need to call it again here
  }

  /**
   * Null when the report still has a detail field, else the field-guard message. Shared by `openSchedule`
   * (gates opening the drawer) and `scheduleFieldsValidator` (re-run by the drawer's OWN "Schedule report"
   * button — `openSchedule`'s check is a stale snapshot the instant the drawer stays open and the user
   * clears the canvas afterward).
   */
  private scheduleFieldError(): string | null {
    return hasDetailField(this.theData) ? null : 'The report must contain at least one field. Operation aborted.';
  }

  /** Passed to `<schedule-report>` as `validateFieldsBeforeSubmit` — an arrow field so `this` stays bound
   *  when the drawer calls it as a plain function reference. Wrapped in a resolved Promise: the drawer's
   *  input type is shared with the document editor, whose own check is genuinely async. */
  readonly scheduleFieldsValidator = (): Promise<string | null> => Promise.resolve(this.scheduleFieldError());

  override ngOnDestroy(): void {
    // IMPORTANT: Do NOT clear activePanel before super.ngOnDestroy() - the base class
    // calls saveDataToSessionStorage() which reads getDataToStore() including activePanel.
    // Setting it to null here would save null state, breaking pill restoration.
    // Just notify the shared sidebar service that this component is leaving.
    this.sidebarCommentService.setScheduleSidebarStatus(false);
    // Own BsModalService instance (CmCoreModule forRoot) — logout's root hide() misses it (AB#1788120).
    this.modalService.hide();
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 10 — formula library + builder (legacy FormulaLibrary.vb / FormulaBuilder.vb)
  // ---------------------------------------------------------------------------------------------------------------

  /** `SCHEMA.TABLE` of every report source — what `ReporTrackAvailableFormulasGet` filters on. */
  private reportSchemaTables(): string[] {
    return (this.theData?.DataSources ?? []).map(schemaTableOf);
  }

  /**
   * The library's contents — formulas AND column collections, for the sources of this report.
   *
   * Legacy's `GetFormulasAndCollections` (`FormulaLibrary.vb:857-879`) makes BOTH calls and merges the results
   * into one alphabetically sorted list (`:593-635 BuildListBox`, `lstFormula.Sorted = True`):
   *   mCollOfFormulas    = ReporTrackAvailableFormulasGet(sources, Not mbGrouped)
   *   mCollOfCollections = CollumnCollectionsGet(sources)        -> SQLCCCollectionsGet
   * Fetching only the formulas left half the list missing. `forkJoin` so one slow call does not stagger the
   * list in two paints.
   *
   * Only the formulas are filtered by detail/group — collections have no such axis, so they appear in both
   * modes, exactly as legacy's unconditional second call does. Legacy refuses the library without sources
   * (`:873`); the Formulas button is already disabled then.
   */
  /** Cache key for formula library data to prevent redundant API calls on panel re-open */
  private formulaLibraryCacheKey = '';

  loadFormulaLibrary(forceRefresh = false): void {
    const sources = this.reportSchemaTables();
    if (!sources.length) {
      this.libraryFormulas.set([]);
      this.libraryCollections.set([]);
      this.formulaLibraryCacheKey = '';
      return;
    }

    // Build cache key from sources + formula kind to detect data changes
    const cacheKey = `${sources.sort().join(',')}:${this.formulaKind()}`;

    // Skip loading if cache is still valid for this report + kind
    if (!forceRefresh && this.formulaLibraryCacheKey === cacheKey && this.libraryFormulas().length > 0) {
      return;
    }

    this.libraryLoading.set(true);
    forkJoin([
      this.reportingService.getAvailableFormulas(sources, this.formulaKind() === 'Detail'),
      // A collections failure must not blank the formulas: the two halves are independent in legacy too.
      this.reportingService.getColumnCollections(sources).pipe(catchError(() => of([] as SqlccCollSummary[]))),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([formulas, collections]) => {
          this.libraryLoading.set(false);
          this.libraryFormulas.set(formulas ?? []);
          this.libraryCollections.set(collections ?? []);
          this.formulaLibraryCacheKey = cacheKey;
          // Save the loaded data to pill state immediately so it survives pill switches
          this.saveDataToSessionStorage();
        },
        error: (error: unknown) => {
          this.libraryLoading.set(false);
          this.libraryFormulas.set([]);
          this.libraryCollections.set([]);
          this.formulaLibraryCacheKey = '';
          this.toastService.ErrorToast('Unable to load formulas', ReportDefinitionEditorComponent.serverText(error, ''));
        },
      });
  }

  /**
   * Delete a column collection — legacy `bDelete_Click`'s collection branch (`FormulaLibrary.vb:1327-1348`):
   * OK / Cancel defaulting to Cancel, then `SQLCCCollectionDelete`, then the list is rebuilt.
   *
   * Legacy applies no "used by" guard and discards the Boolean; the Boolean is surfaced here so a server
   * refusal is reported rather than looking like a successful delete.
   */
  onDeleteCollection(collection: SqlccCollSummary): void {
    if (this.isInquiryMode || !collection?.CollectionOID) {
      return;
    }
    this.showEditorMessage(
      collectionDeleteMessage(collection.CollectionName ?? ''),
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value) => {
        // CF-008 — only the affirmative value deletes.
        if (value !== 'OK') {
          return;
        }
        this.reportingService
          .deleteColumnCollection(collection.CollectionOID ?? 0)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (deleted) => {
              if (!deleted) {
                this.showEditorMessage(`${collection.CollectionName ?? ''} could not be deleted.`, [
                  { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
                ]);
                return;
              }
              // Drop the row locally; a full reload flashes "Loading formulas…".
              this.libraryCollections.update((list) => list.filter((c) => c.CollectionOID !== collection.CollectionOID));
              this.saveDataToSessionStorage();
            },
            error: (error: unknown) =>
              this.toastService.ErrorToast(
                'Unable to delete the collection',
                ReportDefinitionEditorComponent.serverText(error, '')
              ),
          });
      }
    );
  }

  /**
   * The formula library's mode follows the band being worked in — detail formulas for `Details`, group
   * formulas for every other band (legacy `ShowFormulaLibrary`, `ReporTrack.vb:8781-8786`). This replaces
   * the Detail/Group radio: legacy never offered that choice, it derived the mode from the selection.
   */
  onActiveSectionChanged(sectionName: string): void {
    const kind: FormulaLibraryKind = sectionName === SectionName.Details ? 'Detail' : 'Group';
    if (kind === this.formulaKind()) {
      return;
    }
    this.formulaKind.set(kind);
    // Only refetch when something is actually showing a Detail/Group-scoped formula list: the sidebar
    // panel, or the canvas's own "+ Add field" drawer (its Formulas node reads this same `libraryFormulas`).
    if (this.activePanel() === 'formulas' || this.addFieldOpen()) {
      this.loadFormulaLibrary();
    }
  }

  /**
   * Places a field/formula on the canvas's active band directly against `theData` — the mutation
   * `ReportCanvasComponent.place()` performs for "+ Add field", but run here against the editor's own
   * authoritative state rather than asking the mounted canvas to act on its `report` input.
   *
   * The sidebar's `+` (unlike "+ Add field", which fires from an event the CANVAS itself raises) calls this
   * component's own methods directly. The canvas's `report` is a template-bound input — it only catches up
   * with the last edit once Angular next re-evaluates `[report]="canvasReport()"` — so nothing guarantees it
   * reflects `theData` at the moment a second sidebar `+` lands. Building the placement here instead, and
   * merging it into `theData` the same way `onCanvasChanged` does, removes that dependency entirely.
   */
  private placeOnActiveBand(field: FieldToPlace, sourcePath?: ReporTrackDataSource[]): void {
    if (this.isInquiryMode) {
      return;
    }
    const canvas = this.reportCanvas();
    if (!canvas) {
      return;
    }
    const sections = sectionsOf(this.theData);
    const section =
      sections.find((s) => s.item.OID === canvas.activeSectionOid()) ??
      sections.find((s) => s.name === SectionName.Details) ??
      sections[0] ??
      null;
    if (!section) {
      return;
    }
    const placed = placeField(this.theData, section, field, this.tempOidFactory);
    let sources = placed.report.DataSources ?? [];
    (sourcePath ?? []).forEach((ds) => (sources = addDataSource(sources, ds)));
    this.theData = { ...placed.report, DataSources: sources };
    this.markDefinitionChanged();
    // Same UX as "+ Add field": the new item is selected on the canvas.
    canvas.selectedOid.set(placed.dataOid);
  }

  /**
   * The library's `+` row action — legacy `lstFormula_DoubleClick` → `UseFormula()` → `UseFormulaLibraryData`
   * (`FormulaLibrary.vb:1571-1634`, `:1267-1295`): places the formula on the canvas's active band, same as
   * "+ Add field"'s own formula picker (`report-canvas.component.ts` `place()`, `kind: 'formula'`). A no-op
   * without an active band to drop it on, same as "+ Add field".
   */
  onAddFormulaToCanvas(formula: ReporTrackFormula): void {
    this.placeOnActiveBand({
      sourceData: [],
      displayName: formula.DisplayName ?? '',
      lastField: null,
      hasMethod: false,
      formulaOid: formula.OID,
      formulaResultType: sqlDataTypeFromName(formula.ResultDataType ?? 'Numeric'),
    });
  }

  /**
   * The library's `+` row action for a collection — legacy's `UseFormulaLibraryData` overload for a
   * `SQLCC_CollSummary` (`ReporTrack.vb:4387-4389`, `:4445-4467`): placed as a `_COL` data field, the same
   * item picking it from the Fields tree produces. `getColumnCollections` already scopes the library's
   * collections to the report's current sources (`loadFormulaLibrary`), so the matching field is expected
   * to already be in the loaded source tree — resolved by name rather than rebuilding legacy's own
   * schema/table parsing of `ParentSourceData`, which only legacy's multi-level traversal actually needs.
   */
  onAddCollectionToCanvas(collection: SqlccCollSummary): void {
    if (this.isInquiryMode) {
      return;
    }
    const name = (collection.CollectionName ?? '').toUpperCase();
    const match = flattenFields(this.sourceTreeList()).find((result) => (result.field.DisplayName ?? '').toUpperCase() === name);
    if (!match) {
      this.toastService.ErrorToast('Unable to add collection', `${collection.CollectionName ?? ''} was not found in this report's data sources.`);
      return;
    }
    this.placeOnActiveBand(
      {
        sourceData: [fieldKey(match.field)],
        displayName: pickDisplayName({ source: match.source, sourcePath: match.sourcePath, fields: [match.field] }),
        lastField: match.field,
        hasMethod: !!match.field.HasMethod,
      },
      match.sourcePath
    );
  }

  /**
   * New (`formula === null`) or Edit. Edit re-reads the formula WITH the lock (`bEdit_Click`,
   * `FormulaLibrary.vb:1367-1380`) and refuses when the lock was not granted (`LockID` not > 1).
   */
  openFormulaBuilder(formula: ReporTrackFormula | null): void {
    if (this.isInquiryMode) {
      return;
    }
    const sqlType$ = this.reportingService.getReportSqlType(this.theData?.Name ?? '');
    if (!formula) {
      sqlType$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe((type) => this.showFormulaBuilder(null, type));
      return;
    }
    forkJoin([this.reportingService.getFormulaForEdit(formula.OID ?? 0), sqlType$])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([locked, type]) => {
          if (!locked || (locked.LockID ?? 0) <= 1) {
            const detail = locked?.LockMessage ? `\n${locked.LockMessage}` : '';
            this.showEditorMessage(`${FORMULA_LOCKED_MESSAGE}${detail}`, [
              { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]);
            return;
          }
          this.showFormulaBuilder(locked, type);
        },
        error: (error: unknown) =>
          this.toastService.ErrorToast('Unable to open the formula', ReportDefinitionEditorComponent.serverText(error, '')),
      });
  }

  private showFormulaBuilder(formula: ReporTrackFormula | null, reportSqlType: string): void {
    const ref = this.modalService.show(
      FormulaBuilderModalComponent,
      Utilities.getModalOptions<FormulaBuilderModalComponent>(
        {
          formula,
          grouped: this.formulaKind() === 'Group',
          reportSqlType: reportSqlType ?? '',
          trees: this.sourceTreeList(),
          reportHasSources: this.reportSchemaTables().length > 0,
        },
        // Back to `modal-lg`: `xl` made the dialog read as oversized next to the design. The three panes
        // fit at lg now that the search box is gone.
        'modal-lg modal-dialog-centered rde-formula-builder-dialog'
      )
    );
    ref.content?.saved?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((oid: number) => {
      // Its sources may have changed — the remove check must re-read them.
      this.formulaSources.delete(oid);
      this.loadFormulaLibrary(true); // Force refresh after mutation
      this.toastService.successToast('Save Success!', 'Formula Saved Successfully');
    });
  }

  /** Delete — legacy `bDelete_Click` (`FormulaLibrary.vb:1302-1360`): OK / Cancel, then `ReporTrackFormulaDelete`. */
  onDeleteFormula(formula: ReporTrackFormula): void {
    if (this.isInquiryMode || !formula?.OID) {
      return;
    }
    this.showEditorMessage(
      `${formula.DisplayName ?? ''} will be deleted.`,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value) => {
        // CF-008 — only the affirmative value deletes.
        if (value !== 'OK') {
          return;
        }
        this.reportingService
          .deleteFormula(formula.OID)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (deleted) => {
              if (!deleted) {
                this.showEditorMessage(FORMULA_DELETE_FAILED_MESSAGE, [
                  { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
                ]);
                return;
              }
              this.formulaSources.delete(formula.OID);
              // Drop the row locally; a full reload flashes "Loading formulas…".
              this.libraryFormulas.update((list) => list.filter((f) => f.OID !== formula.OID));
              this.saveDataToSessionStorage();
            },
            error: () =>
              this.showEditorMessage(FORMULA_DELETE_FAILED_MESSAGE, [
                { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
              ]),
          });
      }
    );
  }

  /**
   * `+ Collection` — legacy's New -> "Create new Column Collection" branch (`FormulaLibrary.vb:1437-1460`).
   * The dialog needs the report's sources: they are what the Parent Table lookup is primed from.
   */
  onCreateCollection(): void {
    if (this.isInquiryMode) {
      return;
    }
    // `ReportSQLType` decides the link-column marker and how the child lookup is primed, so it has to be
    // known before the dialog opens — same pre-fetch the formula builder does.
    this.reportingService
      .getReportSqlType(this.theData?.Name ?? '')
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((type) => this.showCollectionModal(null, null, type ?? ''));
  }

  /**
   * Edit a collection — legacy `bEdit_Click`'s collection branch (`FormulaLibrary.vb:1380-1419`), which loads it
   * through `SQLCCCollectionGet` with `InquiryMode` false and so takes the lock.
   *
   * Deliberately NOT the formula gate: a formula refuses to open when `LockID` is not > 1, but a collection
   * opens regardless and converts to read-only on contention (`ColumnCollections.vb:752-754` ignores the
   * result). The modal handles that from `LockMessage`.
   */
  onEditCollection(collection: SqlccCollSummary): void {
    if (this.isInquiryMode || !collection?.CollectionOID) {
      return;
    }
    forkJoin([
      this.reportingService.getColumnCollectionForEdit(collection.CollectionOID),
      this.reportingService.getReportSqlType(this.theData?.Name ?? ''),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([locked, type]) => this.showCollectionModal(locked ?? null, collection, type ?? ''),
        error: (error: unknown) =>
          this.toastService.ErrorToast(
            'Unable to open the collection',
            ReportDefinitionEditorComponent.serverText(error, '')
          ),
      });
  }

  private showCollectionModal(
    collection: SqlccCollection | null,
    summary: SqlccCollSummary | null,
    reportSqlType: string
  ): void {
    const ref = this.modalService.show(
      CollectionModalComponent,
      Utilities.getModalOptions<CollectionModalComponent>(
        {
          collection,
          summary,
          schemaTables: this.reportSchemaTables(),
          reportSqlType,
        },
        'modal-lg modal-dialog-centered rde-collection-dialog'
      )
    );
    ref.content?.saved?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe(() => {
      // A new/edited collection is a field on an ALREADY-loaded tree, so `loadSourceTrees`'s "missing" filter
      // would skip it; clearing the cache first forces a re-fetch that picks up the collection (`ReporTrack.vb:4532`
      // re-reads the tree on every open — legacy never caches it across a collection save).
      this.sourceTrees.set(new Map());
      this.loadSourceTrees();
      this.loadFormulaLibrary(true);
      this.toastService.successToast('Save Success!', 'Collection Saved Successfully');
    });
  }

  /** A fresh, unique, non-zero temporary identity (negative, so it can never collide with a saved OID). */
  nextTempOid(): number {
    this.tempOid -= 1;
    return this.tempOid;
  }

  /**
   * Re-seeds the temp-OID counter below every identifier already present in `report` — load / restore's
   * missing half of `ensureItemIdentity`. `tempOid` is a plain instance field, never part of
   * `getDataToStore()` (it is purely a this-session minting counter, not persisted state); a pill that still
   * carries unsaved items (negative OIDs minted before the pill was switched away from) restores those OIDs
   * verbatim via `ensureItemIdentity` (it only fills in an OID that is 0 — never re-seeds the counter from
   * what is already there). On a component instance whose `tempOid` is still at its initial 0 (a fresh
   * instance, or simply one that minted nothing yet this session), the very next `nextTempOid()` call then
   * mints an OID that COLLIDES with one already in `ReportItems` — two items end up sharing one OID, and
   * `tabularColumns`'/`itemsIn`'s identity lookups (plain `Array.find`/`filter` by OID) silently resolve to
   * whichever of the two comes first in the array, pairing a label with a stale, unrelated item's data
   * (`ReportDefinitionEditorPillState` doc comment, `theData` assignment sites below).
   */
  private resyncTempOid(report: ReporTrackReport): void {
    const ids: number[] = [0];
    (report?.ReportItems ?? []).forEach((item) => {
      ids.push(item?.OID ?? 0, item?.AssociatedReportItemOID ?? 0, item?.ContainerReportItemOID ?? 0);
    });
    (report?.Parameters ?? []).forEach((param) => {
      ids.push(param?.OID ?? 0, param?.ContainerParameterOID ?? 0);
    });
    this.tempOid = Math.min(this.tempOid, ...ids);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 3 — data sources
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * Rebuild the field trees for the saved sources — legacy calls `ReporTrackDataSourceGet(schema, table, True, True)`
   * per saved source on open (`ReporTrack.vb:4532`). A tree that fails to load is left out (the source still echoes).
   */
  private loadSourceTrees(): void {
    const sources = this.theData?.DataSources ?? [];
    const missing = sources.filter((ds) => !this.sourceTrees().has(schemaTableOf(ds)));
    if (!missing.length) {
      return;
    }
    forkJoin(
      missing.map((ds) =>
        this.reportingService.getDataSourceTree(ds.SQLSchema, ds.SQLTableName).pipe(catchError(() => of(null)))
      )
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((trees) => {
        const next = new Map(this.sourceTrees());
        trees.forEach((tree, i) => {
          if (tree?.SQLTableName) {
            next.set(schemaTableOf(missing[i]), tree);
          }
        });
        this.sourceTrees.set(next);
      });
  }

  /** Every loaded tree, for recursive lookups. */
  treeList(): ReporTrackDataSource[] {
    return [...this.sourceTrees().values()];
  }

  /** Add data source — the lookup dialog, then legacy `AddUnique` (duplicates dropped silently). */
  openDataSourceLookup(): void {
    if (this.isInquiryMode) {
      return;
    }
    const modalRef = this.modalService.show(
      DataSourceLookupModalComponent,
      Utilities.getModalOptions<DataSourceLookupModalComponent>(
        {
          includeModules: this.includeModules,
          includeDictionaries: this.includeDictionaries,
          reportName: this.theData?.Name ?? '',
        },
        'modal-lg modal-dialog-centered rde-data-source-lookup-dialog'
      )
    );
    modalRef.content?.added
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((result: DataSourceLookupResult) => this.onDataSourceChosen(result));
  }

  private onDataSourceChosen(result: DataSourceLookupResult): void {
    this.includeModules = result.includeModules;
    this.includeDictionaries = result.includeDictionaries;
    const ds = result.dataSource;
    const before = this.theData.DataSources ?? [];
    const after = addDataSource(before, ds);
    const trees = new Map(this.sourceTrees());
    trees.set(schemaTableOf(ds), ds);
    this.sourceTrees.set(trees);
    if (after === before) {
      return;
    }
    this.theData = { ...this.theData, DataSources: after };
    this.markDefinitionChanged();
    this.addFieldOpen.set(true);
    this.applyAddFieldStateToCanvas(true);
    this.saveDataToSessionStorage();
  }

  /** Inner ⇄ outer; at most one outer (`ReporTrack.vb:5345-5381`). */
  onJoinToggled(index: number): void {
    if (this.isInquiryMode) {
      return;
    }
    this.theData = { ...this.theData, DataSources: toggleJoin(this.theData.DataSources ?? [], index) };
    this.markDefinitionChanged();
  }

  /**
   * Remove — legacy `btnRemove_Click` (`ReporTrack.vb:5383-5467`): the last source with criteria edited this session
   * closes the report without saving (after OK/Cancel); otherwise listed children, then `DSOKToRemove`, block with
   * legacy's message; otherwise the source and its links go.
   */
  onRemoveDataSource(index: number): void {
    const ds = (this.theData?.DataSources ?? [])[index];
    if (!ds || this.isInquiryMode) {
      return;
    }
    if ((this.theData.DataSources ?? []).length === 1 && this.criteriaEdited) {
      this.showEditorMessage(
        'This operation requires ReporTrack to close the report without saving it.\nDo you wish to continue?',
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
        (value) => {
          if (value === 'OK') {
            this.cancelForm(this.theForm, this.theData, this.accessLog, true);
          }
        }
      );
      return;
    }
    this.resolveFormulaSources().subscribe((formulas) => {
      const tree = findInTrees(this.treeList(), ds.SQLSchema, ds.SQLTableName);
      const blocker = removalBlocker(this.theData, ds, tree?.ChildDataSources ?? [], formulas);
      if (blocker) {
        this.showEditorMessage(blocker, [
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]);
        return;
      }
      this.theData = removeDataSource(this.theData, ds);
      this.markDefinitionChanged();
    });
  }

  /** Formula OID → sources, fetched once per OID (`ReporTrack_Formula.DataSources`). A failed read resolves to none. */
  resolveFormulaSources(): Observable<FormulaSourceMap> {
    const missing = formulaOidsReferenced(this.theData).filter((oid) => !this.formulaSources.has(oid));
    if (!missing.length) {
      return of(this.formulaSources);
    }
    return forkJoin(
      missing.map((oid) =>
        this.reportingService.getFormula(oid).pipe(
          map((formula) => formula?.DataSources ?? []),
          catchError(() => of([] as string[]))
        )
      )
    ).pipe(
      map((lists) => {
        lists.forEach((list, i) => this.formulaSources.set(missing[i], list));
        return this.formulaSources;
      }),
      takeUntilDestroyed(this.destroyRef)
    );
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 4 — links
  // ---------------------------------------------------------------------------------------------------------------

  openLinks(): void {
    if ((this.theData?.DataSources ?? []).length < 2) {
      return;
    }
    const modalRef = this.modalService.show(
      DataSourceLinksModalComponent,
      Utilities.getModalOptions<DataSourceLinksModalComponent>(
        {
          sources: this.theData.DataSources ?? [],
          trees: this.treeList(),
          initialLinks: this.theData.LinkInfo ?? [],
          initialPreserve: !!this.theData.PreserveManualLinking,
          readOnly: this.isInquiryMode,
        },
        'modal-lg modal-dialog-centered rde-links-dialog'
      )
    );
    modalRef.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((result: DataSourceLinksResult) => {
        this.theData = { ...this.theData, LinkInfo: result.links, PreserveManualLinking: result.preserveManualLinking };
        this.markDefinitionChanged();
      });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 7 — canvas / Phase 8 — order by
  // ---------------------------------------------------------------------------------------------------------------

  /**
   * A canvas edit. A subtable field's source — and each ancestor, root first — joins `Report.DataSources`
   * (`ReporTrack.vb:4349-4366`).
   */
  onCanvasChanged(change: CanvasChange): void {
    if (this.isInquiryMode) {
      return;
    }
    let sources = change.report.DataSources ?? [];
    (change.sourcePath ?? []).forEach((ds) => (sources = addDataSource(sources, ds)));
    this.theData = { ...change.report, DataSources: sources };
    this.markDefinitionChanged();
  }

  /** Order by — the Details section's order / group-band dialog (legacy `SQLReporting/OrderBy.vb`). */
  openOrderBy(): void {
    const ref = this.modalService.show(
      OrderByModalComponent,
      Utilities.getModalOptions<OrderByModalComponent>(
        { report: this.theData, trees: this.sourceTreeList(), readOnly: this.isInquiryMode, tempOid: this.tempOidFactory },
        'modal-lg modal-dialog-centered rde-order-by-dialog'
      )
    );
    ref.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((report: ReporTrackReport) => {
        this.theData = report;
        this.markDefinitionChanged();
      });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 11 — layout settings (legacy PageLayout.vb)
  // ---------------------------------------------------------------------------------------------------------------

  openLayoutSettings(): void {
    const ref = this.modalService.show(
      LayoutSettingsModalComponent,
      Utilities.getModalOptions<LayoutSettingsModalComponent>(
        { report: this.theData ?? {}, readOnly: this.isInquiryMode },
        'modal-lg modal-dialog-centered rde-layout-settings-dialog'
      )
    );
    ref.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((result: LayoutSettingsResult) => this.applyLayoutSettings(result));
  }

  /**
   * Legacy `FormDataSave` (`PageLayout.vb:1281-1343`): the report-level members, then "Apply To Existing Fields" —
   * data font onto every item except Label / FreeText / Section, label font onto Label and FreeText items. The item
   * gets the whole font (family, size, style) and the colour.
   */
  private applyLayoutSettings(result: LayoutSettingsResult): void {
    const items = (this.theData?.ReportItems ?? []).map((item) => {
      const isLabelLike = item.Type === ReportItemType.Label || item.Type === ReportItemType.FreeText;
      const font = isLabelLike ? result.label : item.Type === ReportItemType.Section ? null : result.data;
      if (!font?.applyToExisting) {
        return item;
      }
      return { ...item, Font: font.family, FontSize: font.size, FontStyle: font.style, FontColor: font.color };
    });
    this.theData = adjustTabularDetails({ ...this.theData, ...result.report, ReportItems: items });
    this.markDefinitionChanged();
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 5 — record selection (legacy nested groups, C-3 / D-28)
  // ---------------------------------------------------------------------------------------------------------------

  private setParameters(list: ReporTrackReportParameter[]): void {
    this.theData = { ...this.theData, Parameters: list };
    this.criteriaEdited = true;
    this.markDefinitionChanged();
  }

  /** The join a new criterion takes: its level's operator (one per level, `ParameterGrouping.vb:544-563`). */
  private joinForNew(containerOid: number): string {
    return levelJoin(this.theData?.Parameters ?? [], containerOid);
  }

  /** Add condition ▾ (toolbar) or a group's "Add condition". */
  onAddCondition(request: ConditionRequest): void {
    this.openCriterion(null, request.containerOid, request.kind);
  }

  /**
   * Add / edit a criterion. The dialog also offers the DETAIL formulas available to the report's sources — legacy
   * opens the Formula library without `GroupFormulaMode` from Selection Criteria (`SelectionCriteria.vb:1020-1030`).
   * A failed formula read still opens the dialog (fields only).
   */
  openCriterion(parameter: ReporTrackReportParameter | null, containerOid = 0, kind: CriterionKind | null = null): void {
    const sources = this.reportSchemaTables();
    const formulas$ = sources.length
      ? this.reportingService.getAvailableFormulas(sources, true).pipe(catchError(() => of([] as ReporTrackFormula[])))
      : of([] as ReporTrackFormula[]);
    formulas$
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((formulas) => this.showCriterionModal(parameter, containerOid, formulas, kind));
  }

  private showCriterionModal(
    parameter: ReporTrackReportParameter | null,
    containerOid: number,
    formulas: ReporTrackFormula[],
    kind: CriterionKind | null
  ): void {
    const ref = this.modalService.show(
      CriterionModalComponent,
      Utilities.getModalOptions<CriterionModalComponent>(
        {
          trees: this.treeList(),
          formulas,
          parameter,
          tempOid: this.nextTempOid(),
          logicalJoin: this.joinForNew(containerOid),
          containerOid,
          readOnly: this.isInquiryMode,
          kind,
        },
        'modal-lg modal-dialog-centered rde-criterion-dialog'
      )
    );
    ref.content?.saved
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((result: CriterionModalResult) => this.onCriterionSaved(parameter, result));
  }

  private onCriterionSaved(original: ReporTrackReportParameter | null, result: CriterionModalResult): void {
    // A subtable field needs its source — and each ancestor, root first — listed (`ReporTrack.vb:4349-4366`).
    let sources = this.theData.DataSources ?? [];
    (result.sourcePath ?? []).forEach((ds) => (sources = addDataSource(sources, ds)));
    this.theData = { ...this.theData, DataSources: sources };
    this.upsertParameter(original, result.parameter);
  }

  private upsertParameter(original: ReporTrackReportParameter | null, updated: ReporTrackReportParameter): void {
    const list = this.theData?.Parameters ?? [];
    const next = original ? list.map((p) => (p === original ? updated : p)) : [...list, updated];
    this.setParameters(flattenCriteriaTree(buildCriteriaTree(next)));
  }

  openIndicator(parameter: ReporTrackReportParameter | null = null): void {
    const ref = this.modalService.show(
      IndicatorCriterionModalComponent,
      Utilities.getModalOptions<IndicatorCriterionModalComponent>(
        {
          parameter,
          tempOid: this.nextTempOid(),
          logicalJoin: this.joinForNew(0),
          containerOid: 0,
          readOnly: this.isInquiryMode,
        },
        'modal-lg modal-dialog-centered rde-indicator-criterion-dialog'
      )
    );
    ref.content?.saved
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((updated: ReporTrackReportParameter) => this.upsertParameter(parameter, updated));
  }

  onEditCriterion(parameter: ReporTrackReportParameter): void {
    if (isIndicator(parameter)) {
      this.openIndicator(parameter);
    } else {
      this.openCriterion(parameter, parameter.ContainerParameterOID ?? 0);
    }
  }

  onAddGroup(containerOid: number): void {
    const list = this.theData?.Parameters ?? [];
    this.setParameters(flattenCriteriaTree(buildCriteriaTree([...list, newGroup(list, containerOid, this.nextTempOid())])));
  }

  onLevelJoinChanged(change: { containerOid: number; join: 'AND' | 'OR' }): void {
    this.setParameters(setLevelJoin(this.theData?.Parameters ?? [], change.containerOid, change.join));
  }

  onRemoveCriterion(parameter: ReporTrackReportParameter): void {
    this.setParameters(removeCriterion(this.theData?.Parameters ?? [], parameter));
  }

  onUngroup(group: ReporTrackReportParameter): void {
    this.setParameters(removeGroup(this.theData?.Parameters ?? [], group));
  }

  onMoveCriterion(move: CriterionMove): void {
    this.setParameters(moveCriterion(this.theData?.Parameters ?? [], move.parameter, move.containerOid, move.before));
  }

  onRenameGroup(change: { group: ReporTrackReportParameter; name: string }): void {
    this.setParameters((this.theData?.Parameters ?? []).map((p) => (p === change.group ? { ...p, DisplayName: change.name } : p)));
  }

  /** Any in-memory definition change: dirty, derived state, pill state. */
  markDefinitionChanged(): void {
    this.theForm.markAsDirty();
    this.refreshDerivedState();
    this.saveDataToSessionStorage();
  }

  /** A message box; `onClose` receives the clicked value (`undefined` on a dismiss — CF-008). */
  showEditorMessage(
    message: string,
    buttons: { text: string; value: string; buttonType: MessageButtonType; action: MessageAction }[],
    onClose?: (value: string) => void
  ): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        { title: 'Midas', message, icon: MessageIcon.warning, responseButtons: buttons },
        'modal-dialog-centered message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => onClose?.(ref?.content?.value));
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Phase 12 — Export ▾ / Compile ▾ (legacy StartCompile, btnView_Click, DelimiterAsk)
  // ---------------------------------------------------------------------------------------------------------------

  /** Why Auto view is unavailable right now, or `''` (D-35: the reason is carried on a tooltip). */
  autoViewReason(): string {
    return autoViewBlockReason(this.theData, !!this.theForm?.dirty);
  }

  private exportMenuCache: { key: string; items: ISymplMenuItem[] } = { key: '', items: [] };

  /** Export ▾ items — Auto view is `disabled` on the item itself while blocked; memoised so the input is stable. */
  exportMenu(): ISymplMenuItem[] {
    const reason = this.autoViewReason();
    const hasView = !!this.theData?.AssociatedViewName;
    const key = `${reason}|${hasView}`;
    if (this.exportMenuCache.key !== key || !this.exportMenuCache.items.length) {
      this.exportMenuCache = {
        key,
        items: this.exportMenuItems.map((item) =>
          item.key === 'autoView'
            ? { ...item, icon: hasView ? 'si-check-circle' : item.icon, disabled: !!reason }
            : item
        ),
      };
    }
    return this.exportMenuCache.items;
  }

  onExportSelected(event: Event): void {
    const key = (event as CustomEvent<string>).detail;
    if (key === 'autoView') {
      this.runAutoView();
    } else if (key === 'file') {
      this.requestCompile('text');
    } else {
      this.requestCompile('excel');
    }
  }

  onCompileSelected(event: Event): void {
    const key = (event as CustomEvent<string>).detail;
    if (key === 'preview') {
      this.requestPreview();
    } else if (key === 'basic' || key === 'extended') {
      this.showDefinitionOutput(key === 'basic' ? 0 : 1);
    } else {
      this.requestCompile('gen');
    }
  }

  /** The in-memory definition exactly as Save would send it — compile never requires (or forces) a save (R-6). */
  private compilePayload(): ReporTrackReport {
    return ReportDefinitionEditorService.buildSavePayload(this.theData, this.surfacedValues());
  }

  /**
   * Validates facility enforcement before compilation
   * Based on RPTRK-ENFORCE FACILITY RESTRICTION site parameter
   */
  private validateFacilityEnforcement(proceed: () => void): void {
    // Get site parameter value - TODO: Replace with actual site parameter retrieval
    const enforceFacilityRestriction = this.getSiteParameterValue('RPTRK-ENFORCE FACILITY RESTRICTION') === 'Y';

    const validationResult = this.facilityEnforcementService.validateFacilityEnforcement(
      this.theData,
      enforceFacilityRestriction
    );

    if (!validationResult.isValid) {
      this.showEditorMessage(
        validationResult.errorMessage || 'Facility enforcement validation failed',
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      return;
    }

    // If validation passes, proceed to next step
    proceed();
  }

  /**
   * Gets site parameter value - stub implementation
   * TODO: Implement actual site parameter retrieval from CoreService or SiteParameterService
   */
  private getSiteParameterValue(parameterName: string): string {
    // Stub - always return 'N' (disabled) for now
    // In production, this should call: this.coreService.getSiteParameter(parameterName) or similar
    void parameterName;
    return 'N';
  }

  /**
   * R-10 — no criteria is a WARNING, never a block: compile anyway, open Record selection, or cancel. `proceed`
   * runs only on the affirmative answer (CF-008).
   */
  private confirmCriteria(proceed: () => void): void {
    if (hasSelectionCriteria(this.theData)) {
      proceed();
      return;
    }
    this.showEditorMessage(
      NO_CRITERIA_WARNING,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Record selection', value: 'Criteria', buttonType: MessageButtonType.secondary, action: MessageAction.save },
        { text: 'Compile anyway', value: 'Compile', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value) => {
        if (value === 'Compile') {
          proceed();
        } else if (value === 'Criteria' && !this.recordSelectionDisabled()) {
          if (this.activePanel() !== 'recordSelection') {
            this.togglePanel('recordSelection');
          }
        }
      }
    );
  }

  /** Report / To Excel / To file — the delimiter dialog first for a file (legacy `ExportToFileParmsGet`). */
  requestCompile(output: CompileOutput): void {
    if (!this.confirmed() || !this.theData?.Name) {
      return;
    }
    if (output === 'gen' && !hasDetailField(this.theData)) {
      this.showEditorMessage(
        'The report must contain at least one field. Operation aborted.',
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      return;
    }
    if (output !== 'text') {
      // Add facility enforcement validation before confirming criteria
      this.validateFacilityEnforcement(() =>
        this.confirmCriteria(() => this.askRuntimeCriteria(this.compilePayload(), output))
      );
      return;
    }
    const ref = this.modalService.show(
      ExportFileModalComponent,
      Utilities.getModalOptions<ExportFileModalComponent>({}, 'modal-dialog-centered rde-export-file-dialog')
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((delimiter: string) =>
        // Add facility enforcement validation before confirming criteria
        this.validateFacilityEnforcement(() =>
          this.confirmCriteria(() => this.askRuntimeCriteria(this.compilePayload(), 'text', delimiter))
        )
      );
  }

  /**
   * Legacy `Report_ReporTrack.CheckReport()` (`Report_ReporTrack.vb:2318-2375`): a definition with "Ask when running"
   * criteria prompts for them before every compile, and Cancel abandons it. The answers travel as `SelectionCriteria`
   * for the server's `ApplyUserPrompts`, which also drops any optional prompt left blank, as legacy does.
   */
  private askRuntimeCriteria(report: ReporTrackReport, output: CompileOutput, delimiter?: string): void {
    const parameters = report?.Parameters ?? [];
    if (!parameters.some((p) => p?.PromptForValues)) {
      this.openCompileViewer(output, report, delimiter);
      return;
    }
    const ref = this.modalService.show(
      RuntimeCriteriaModalComponent,
      Utilities.getModalOptions<RuntimeCriteriaModalComponent>(
        { name: report.FriendlyName || report.Name || '', parameters },
        'modal-lg modal-dialog-centered rde-runtime-criteria-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((answers: ReporTrackReportParameter[]) =>
        this.openCompileViewer(output, report, delimiter, { Parameters: answers })
      );
  }

  /**
   * Compile ▾ → Preview: the entry count persists as `PreviewSampleSize` on the definition (a definition change,
   * so it is saved with the next Save), then the preview compiles with it.
   */
  requestPreview(): void {
    if (!this.confirmed() || !this.theData?.Name) {
      return;
    }
    if (!hasDetailField(this.theData)) {
      this.showEditorMessage(
        'The report must contain at least one field. Operation aborted.',
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      return;
    }
    const ref = this.modalService.show(
      PreviewCountModalComponent,
      Utilities.getModalOptions<PreviewCountModalComponent>(
        { current: this.theData?.PreviewSampleSize ?? 0 },
        'modal-dialog-centered rde-preview-count-dialog'
      )
    );
    ref.content?.confirmed?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((count: number) => {
      if (!this.isInquiryMode && this.theData.PreviewSampleSize !== count) {
        this.theData = { ...this.theData, PreviewSampleSize: count };
        this.markDefinitionChanged();
      }
      const payload = { ...this.compilePayload(), PreviewSampleSize: count };
      // Add facility enforcement validation before confirming criteria
      this.validateFacilityEnforcement(() =>
        this.confirmCriteria(() => this.askRuntimeCriteria(payload, 'gen'))
      );
    });
  }

  /**
   * Hand the in-memory definition to the shared `report-compile-viewer` (`kind=definition` → E9), which shows the
   * progress, follows the SignalR job and renders the output — no parallel preview surface.
   */
  private openCompileViewer(
    output: CompileOutput,
    report: ReporTrackReport,
    delimiter?: string,
    selectionCriteria?: ReportDefinitionCompileRequest['SelectionCriteria']
  ): void {
    const user = this.authenticationService.getUser();
    const request: ReportDefinitionCompileRequest = {
      Report: report,
      OutputDevice: COMPILE_OUTPUT_DEVICE[output],
      ...(output === 'text' ? { Delimiter: delimiter ?? '\t' } : {}),
      ...(selectionCriteria?.Parameters?.length ? { SelectionCriteria: selectionCriteria } : {}),
    };
    const storageKey = `report-compile-data-${report.Name}-${Date.now()}`;
    localStorage.setItem(storageKey, JSON.stringify(request));
    // Store the sessionID under a one-time nonce key so it never appears in the URL.
    // The compile-viewer claims and deletes this entry on first load — the key is useless after that.
    const sessionTokenKey = `compile-session-${Date.now()}`;
    localStorage.setItem(sessionTokenKey, user?.SessionID?.toString() ?? '');
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      name: report.Name ?? '',
      output,
      kind: 'definition',
      userId: user?.OID?.toString() ?? '',
      sessionTokenKey,
      storageKey,
    });
    window.open(`${baseHref}#/report-compile-viewer?${params.toString()}`, '_blank');
  }

  /**
   * Compile ▾ → Basic / Extended definition — E10 with mode 0 / 1. Works unsaved; an unsaved definition is stamped
   * by the server (B-RPT-23581). Legacy shows it in Print Preview; here the definition file downloads.
   */
  showDefinitionOutput(mode: 0 | 1): void {
    if (!this.confirmed() || !this.theData?.Name) {
      return;
    }
    const isSaved = (this.theData.OID ?? 0) > 0 && !this.theForm.dirty;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .getDefinitionOutput(this.compilePayload(), mode, isSaved)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.spinner.hide();
          if (!result?.Content) {
            this.showEditorMessage(result?.Message || 'No Data', [
              { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]);
            return;
          }
          const blob = new Blob([base64ToBytes(result.Content)], { type: 'application/octet-stream' });
          saveAs(blob, definitionFileName(result.FileName, this.theData?.Name ?? '', mode));
        },
        error: (error: unknown) => {
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to produce the definition', ReportDefinitionEditorComponent.serverText(error, ''));
        },
      });
  }

  /**
   * Export ▾ → Auto view — E8 on the SAVED record (legacy `btnView_Click`), legacy's result message verbatim. An
   * existing view asks before it is rebuilt. Afterwards the new `AssociatedViewName` is read back WITHOUT a lock and
   * patched in, so a later Save cannot write the stale name back over it.
   */
  runAutoView(): void {
    const reason = this.autoViewReason();
    if (reason) {
      this.showEditorMessage(reason, [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]);
      return;
    }
    const build = (): void => {
      const oid = this.theData.OID ?? 0;
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
      this.reportingService
        .buildAutoView(oid)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (results) => {
            this.spinner.hide();
            const { message } = autoViewMessage(results, this.theData);
            this.showEditorMessage(message || 'The auto view was updated.', [
              { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]);
            this.refreshAssociatedViewName();
          },
          error: (error: unknown) => {
            this.spinner.hide();
            this.toastService.ErrorToast('Unable to build the auto view', ReportDefinitionEditorComponent.serverText(error, ''));
          },
        });
    };
    const existing = this.theData?.AssociatedViewName;
    if (!existing) {
      build();
      return;
    }
    this.showEditorMessage(
      `Update auto view ${existing}?`,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Update auto view', value: 'Update', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ],
      (value) => value === 'Update' && build()
    );
  }

  private refreshAssociatedViewName(): void {
    this.reportingService
      .getReportDefinition(this.theData?.Name ?? '', true)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stored) => {
          if (stored && stored.AssociatedViewName !== this.theData.AssociatedViewName) {
            this.theData = { ...this.theData, AssociatedViewName: stored.AssociatedViewName };
            this.refreshDerivedState();
            this.saveDataToSessionStorage();
          }
        },
        error: () => undefined,
      });
  }

  /**
   * The stub notice. `genericToast(…, 'warning')` — `ToastNotificationService` has no info type, and `ErrorToast`
   * would misreport a non-failure. Same wording as the 17.13 landing's stubs.
   */
  private notAvailable(action: string, detail = 'This action will be enabled in a later release.'): void {
    this.toastService.genericToast(`${action} is not available in this release.`, detail, 'warning');
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Save / Save & close / Save as
  // ---------------------------------------------------------------------------------------------------------------

  /** Footer `(save)`: `true` = Save & close, `false` = Save, `null` = a split-menu option (none here). */
  onFooterSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /**
   * One method, optional close (common-layout-pattern §5). Never gated by `[disabled]`: an unsavable state is
   * reported here, via the name gate or `processInvalidSave`.
   */
  public saveForm(saveAndClose: boolean = false): void {
    if (this.isInquiryMode || this.saving() || !this.theData) {
      return;
    }
    this.closeEvent = 'Save';
    if (!this.guardSavable()) {
      return;
    }
    this.pendingRename = null;
    if (this.renameFrom && (this.theData.OID ?? 0) > 0) {
      this.renameThenSave(saveAndClose, false);
      return;
    }
    const payload = ReportDefinitionEditorService.buildSavePayload(this.theData, this.surfacedValues());
    this.persist(payload, saveAndClose, false);
  }

  /**
   * A Report-details rename (`RTKR`), legacy's Rename utility (`ReporTrackUtilities.vb:1409-1499`).
   * `Rename^mmReporTrack` refuses a locked record (`$$CheckLock^mmLock`), and the editor holds the lock, so:
   * (1) validate + ask the view-drop warning (`:1458-1463`) with nothing changed, (2) save under the OLD name —
   * `Set^mmReporTrack` releases the lock, (3) rename in `afterSave`, (4) reopen under the new name.
   */
  private renameThenSave(saveAndClose: boolean, confirmedViewDrop: boolean): void {
    const oldName = this.renameFrom;
    const newName = this.theData.Name ?? '';
    this.saving.set(true);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.editorService
      .rename(this.theData.OID ?? 0, oldName, newName, confirmedViewDrop, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.ConfirmationMessage) {
            this.spinner.hide();
            this.confirmSaveWarnings(result.ConfirmationMessage, () => this.renameThenSave(saveAndClose, true));
            return;
          }
          if (!result?.Validated) {
            this.saving.set(false);
            this.spinner.hide();
            this.toastService.ErrorToast(
              'Unable to rename the report',
              result?.Message || `${oldName} has NOT been changed to ${newName}.`
            );
            return;
          }
          this.pendingRename = { oldName, newName, confirmedViewDrop };
          const surfaced = { ...this.surfacedValues(), Name: oldName };
          const payload = ReportDefinitionEditorService.buildSavePayload({ ...this.theData, Name: oldName }, surfaced);
          this.persist(payload, saveAndClose, false);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.spinner.hide();
          this.toastService.ErrorToast(
            'Unable to rename the report',
            ReportDefinitionEditorComponent.serverText(error, `${oldName} has NOT been changed to ${newName}.`)
          );
        },
      });
  }

  /** Step (3): the save released the lock; rename, then finish the save under whichever name stuck. */
  private renameAfterSave(
    payload: ReporTrackReport,
    result: ReportDefinitionSaveResult,
    saveAndClose: boolean,
    action: AccessLogAction
  ): void {
    const { oldName, newName, confirmedViewDrop } = this.pendingRename;
    this.pendingRename = null;
    const finish = (name: string) => {
      this.renameFrom = '';
      this.completeSave({ ...payload, Name: name }, result, saveAndClose, false, action);
    };
    this.editorService
      .rename(result.OID || (payload.OID ?? 0), oldName, newName, confirmedViewDrop, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (renamed) => {
          if (!renamed?.Renamed) {
            // Saved, not renamed: the record keeps its old name.
            this.toastService.ErrorToast(
              'Unable to rename the report',
              renamed?.Message || `${oldName} has NOT been changed to ${newName}.`
            );
            finish(oldName);
            return;
          }
          if (renamed.Message) {
            this.toastService.ErrorToast('Associated view not deleted', renamed.Message);
          }
          // The rename actually took — the list pill's cached row for `oldName` is now stale.
          this.reportingService.reportDocumentListDirty.set(true);
          finish(newName);
        },
        error: (error: unknown) => {
          this.toastService.ErrorToast(
            'Unable to rename the report',
            ReportDefinitionEditorComponent.serverText(error, `${oldName} has NOT been changed to ${newName}.`)
          );
          finish(oldName);
        },
      });
  }

  /**
   * Save as — §4.5, legacy `btnSaveAs_Click` (`ReporTrack.vb:6178-6243`): (1) name prompt, (2) the not-carried-over
   * warning, (3) clear Title / Tracer / Comments and (4) `OID = 0` on the POSTED payload, (5) the ordinary save.
   * It carries the IN-MEMORY definition, unsaved edits included — never `ReporTrackReportDocumentDuplicate` (which
   * copies the saved record) and never a rename.
   */
  saveAs(): void {
    if (this.isInquiryMode || this.saving() || !this.theData) {
      return;
    }
    this.closeEvent = 'Save';
    if (!this.guardSavable()) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<SaveAsModalComponent>(
      { currentName: this.theData.Name ?? '', reportOid: this.theData.OID ?? 0 },
      'modal-dialog-centered report-definition-save-as-dialog'
    );
    const modalRef = this.modalService.show(SaveAsModalComponent, modalOptions);
    modalRef.content?.named
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((newName: string) => this.onSaveAsNamed(newName));
  }

  private onSaveAsNamed(newName: string): void {
    const surfaced = this.surfacedValues();
    const oldName = this.theData.Name ?? '';
    const payload = ReportDefinitionEditorService.buildSaveAsPayload(
      ReportDefinitionEditorService.buildSavePayload(this.theData, surfaced),
      newName
    );
    const warning = ReportDefinitionEditorService.saveAsCarryOverMessage(
      oldName,
      newName,
      surfaced.FriendlyName,
      surfaced.Tracer,
      surfaced.Comments
    );
    if (!warning) {
      this.persist(payload, false, true);
      return;
    }
    // Legacy shows an OK-only exclamation box, then saves (`ReporTrack.vb:6231`).
    const messageRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message: warning,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'modal-dialog-centered message-dialog'
      )
    );
    messageRef.onHidden
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.persist(payload, false, true));
  }

  /** The two pre-save gates shared by Save and Save as. */
  private guardSavable(): boolean {
    if (!this.confirmed()) {
      this.submittedInvalid = true;
      this.nameGateError.set(this.nameValue() ? 'Confirm the report name before saving.' : 'Enter a valid report name.');
      this.toastService.genericToast('Cannot Save Report Definition', 'Confirm the report name first.', 'error');
      return false;
    }
    this.invalidTabAndFields.clear();
    updateFormValidity(this.theForm);
    if (this.theForm.invalid) {
      this.processInvalidSave(ReportDefinitionEditorSections, true, null, false, 'Cannot Save Report Definition');
      return false;
    }
    if (recordSelectionCacheError(this.parameters()) || this.recordSelectionPanel()?.hasPendingEdit()) {
      this.toastService.genericToast('Cannot Save Report Definition', 'One or more problems found', 'error');
      return false;
    }
    // Same field guard as `requestCompile`/`requestPreview`/`openSchedule` — checked on every save, not just
    // on first creation, so clearing the last field and saving again still catches it.
    const fieldError = this.scheduleFieldError();
    if (fieldError) {
      this.toastService.ErrorToast('Unable to save the report', fieldError);
      return false;
    }
    this.submittedInvalid = false;
    return true;
  }

  /** The surfaced values, with the secure-comment `$C(4)` mask stripped (secure-comments-pattern §3 save side b). */
  private surfacedValues(): SurfacedReportFields {
    const raw = this.theForm.getRawValue() as SurfacedReportFields;
    return {
      Name: this.theData?.Name ?? raw.Name ?? '',
      FriendlyName: raw.FriendlyName ?? '',
      Tracer: raw.Tracer ?? '',
      Comments: this.prepCommentForSave(raw.Comments ?? '') ?? '',
    };
  }

  /**
   * Post the audit entry BEFORE the save request (CF-034), then save. A Save as logs `Create` for the COPY as its
   * own entry row (`postAsNewEntry`) so it is never recorded against the original's open — the codebase
   * Create/Modify/Access matrix (new record ⇒ Create); legacy CM resets only the Seeker log id here (`:6242`), see
   * D-42.
   */
  private persist(payload: ReporTrackReport, saveAndClose: boolean, isSaveAs: boolean): void {
    let action: AccessLogAction;
    if (isSaveAs) {
      this.formState = undefined;
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, payload, undefined, true);
      action = AccessLogAction.Create;
    } else {
      action = this.logAccessOnSave(payload);
    }
    this.saving.set(true);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.submitSave(payload, false, saveAndClose, isSaveAs, action);
  }

  private submitSave(
    payload: ReporTrackReport,
    confirmedWarnings: boolean,
    saveAndClose: boolean,
    isSaveAs: boolean,
    action: AccessLogAction
  ): void {
    this.editorService
      .save(payload, confirmedWarnings)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.ConfirmationMessage) {
            // Nothing was saved: legacy's pre-save Yes/No (`CheckReport(False)`, `ReporTrack.vb:8637-8671`).
            this.spinner.hide();
            this.confirmSaveWarnings(result.ConfirmationMessage, () =>
              this.submitSave(payload, true, saveAndClose, isSaveAs, action)
            );
            return;
          }
          if (!result?.Saved) {
            this.saving.set(false);
            this.spinner.hide();
            this.afterAccessLogSaveFailed();
            // The setter's own message, verbatim; dirty is NOT cleared.
            this.toastService.ErrorToast('Unable to save the report', result?.Message || `${payload.Name} has NOT been saved.`);
            return;
          }
          this.afterSave(payload, result, saveAndClose, isSaveAs, action);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.spinner.hide();
          this.afterAccessLogSaveFailed();
          this.toastService.ErrorToast(
            'Unable to save the report',
            ReportDefinitionEditorComponent.serverText(error, `${payload.Name} has NOT been saved.`)
          );
        },
      });
  }

  private confirmSaveWarnings(message: string, proceed: () => void): void {
    const messageRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'modal-dialog-centered message-dialog'
      )
    );
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value proceeds; a dismiss leaves `value` unset.
      if (messageRef?.content?.value === 'Yes') {
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        proceed();
        return;
      }
      this.saving.set(false);
    });
  }

  private afterSave(
    payload: ReporTrackReport,
    result: ReportDefinitionSaveResult,
    saveAndClose: boolean,
    isSaveAs: boolean,
    action: AccessLogAction
  ): void {
    if (this.pendingRename && !isSaveAs) {
      this.renameAfterSave(payload, result, saveAndClose, action);
      return;
    }
    this.completeSave(payload, result, saveAndClose, isSaveAs, action);
  }

  private completeSave(
    payload: ReporTrackReport,
    result: ReportDefinitionSaveResult,
    saveAndClose: boolean,
    isSaveAs: boolean,
    action: AccessLogAction
  ): void {
    this.afterAccessLoggedSave(action);
    // Captured before `theData` below is overwritten with the post-save identity. `renameAfterSave`'s
    // `finish()` reaches this same method with `isSaveAs` forced to `false` and `payload.Name` already the
    // NEW name, so `isSaveAs` alone can't tell a rename from a plain in-place edit — `nameChanged` below
    // covers it instead.
    const wasNew = !((this.theData?.OID ?? 0) > 0);
    // The landing's cached rows no longer match the server for a brand-new report (a row the list has never
    // seen), a Save-as copy (ditto, under the new name), a rename, or a Tracer edit — Name and Tracer are
    // the list's own columns (AB#1779232). A plain in-place save of criteria/data sources/fields/formulas
    // changes nothing the list displays, so it must NOT force a refetch on the next pill switch.
    const nameChanged = (this.theData?.Name ?? '') !== (payload.Name ?? '');
    const tracerChanged = (this.theData?.Tracer ?? '') !== (payload.Tracer ?? '');
    if (wasNew || isSaveAs || nameChanged || tracerChanged) {
      this.reportingService.markReportDocumentListStale();
    }
    this.theData = {
      ...payload,
      OID: result.OID,
      CreatedBy: result.CreatedBy ?? payload.CreatedBy,
      UpdateBy: result.UpdateBy ?? payload.UpdateBy,
      DateCreated: result.DateCreated || payload.DateCreated,
      LastUpdate: result.LastUpdate || payload.LastUpdate,
      LinkInfo: result.LinkInfo ?? payload.LinkInfo,
      // `Set^mmReporTrack` released the lock this payload named (`Unlock^mmLock(objRep.LockID)`); it is gone.
      LockID: 0,
      LockMessage: '',
    };
    if (isSaveAs) {
      // Save as writes a copy; the original keeps its saved name, so a staged rename is dropped.
      this.renameFrom = '';
      this.theForm.patchValue(
        { Name: payload.Name, FriendlyName: '', Tracer: '', Comments: '' },
        { emitEvent: false }
      );
      this.nameValue.set(payload.Name);
    }
    this.theForm.markAsPristine();
    this.isDirty = false;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateIdentity(payload.Name);
    this.refreshDerivedState();
    this.saving.set(false);
    this.spinner.hide();
    if (wasNew || isSaveAs || nameChanged || tracerChanged) {
      this.reportingService.reportDocumentListDirty.set(true);
    }

    // CF-004 — the 4th argument must be `null` for the success toast; `noAccessLog` because the entry was already
    // posted before the request (CF-034). Save & close then releases (a no-op here) and navigates back.
    this.afterSuccessfulSave(true, !saveAndClose, false, null, {
      header: 'Save Success!',
      secondary: 'Report Definition Saved Successfully',
    });
    if (!saveAndClose) {
      // Staying open: take the lock again, with no second entry log.
      this.loadDefinition(payload.Name, true);
    }
  }

  /** After a first save or a Save as, the pill and URL name the saved record. */
  private updateIdentity(name: string): void {
    const route = `/reporting/report-definition-editor/${this.functionCode}/${encodeURIComponent(name)}`;
    this.updateMyFooter({ description: name, route, componentKey: `${this.functionCode}|${name}` });
    this.location.replaceState(route);
  }

  /** A 400 from this API carries a plain-string body; anything else falls back to the caller's wording. */
  private static serverText(error: unknown, fallback: string): string {
    const body = (error as HttpErrorResponse)?.error;
    return typeof body === 'string' && body.trim() ? body : fallback;
  }
}
