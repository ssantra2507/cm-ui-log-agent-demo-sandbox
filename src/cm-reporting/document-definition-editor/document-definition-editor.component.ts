import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, forkJoin, from, Observable, of, take } from 'rxjs';
import { catchError, debounceTime, filter, map, switchMap } from 'rxjs/operators';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { saveAs } from 'file-saver';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { AccessLogAction } from 'projects/cm-midas-api/model/accessLogAction';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { ReporTrackDocumentLabel } from 'projects/cm-midas-api/model/reporTrackDocumentLabel';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { WordField } from 'projects/cm-midas-api/model/wordField';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent, FormFooterTestIds } from 'src/cm-core/layout/form-footer/form-footer.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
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
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  DocumentBodyResult,
  DocumentEncryptionAction,
  DocumentGenerateRequest,
  DocumentSaveConflict,
  DocumentSaveRequest,
  DocumentSaveResult,
  ReportingService,
  SqlccCollection,
  SqlccCollSummary,
} from 'src/cm-services/reporting/reporting.service';
import { UserpromptsComponent } from 'src/cm-app/app/userprompts/userprompts.component';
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
} from '../report-definition-editor/components/more-report-data-modal/more-report-data-modal.component';
import { SaveAsModalComponent } from '../report-definition-editor/components/save-as-modal/save-as-modal.component';
import { DataSourcesPanelComponent } from '../report-definition-editor/components/data-sources-panel/data-sources-panel.component';
import {
  DataSourceLookupModalComponent,
  DataSourceLookupResult,
} from '../report-definition-editor/components/data-source-lookup-modal/data-source-lookup-modal.component';
import {
  DataSourceLinksModalComponent,
  DataSourceLinksResult,
} from '../report-definition-editor/components/data-source-links-modal/data-source-links-modal.component';
import {
  ConditionRequest,
  CriterionMove,
  RecordSelectionPanelComponent,
} from '../report-definition-editor/components/record-selection-panel/record-selection-panel.component';
import {
  CriterionKind,
  CriterionModalComponent,
  CriterionModalResult,
} from '../report-definition-editor/components/record-selection-panel/components/criterion-modal/criterion-modal.component';
import { IndicatorCriterionModalComponent } from '../report-definition-editor/components/record-selection-panel/components/indicator-criterion-modal/indicator-criterion-modal.component';
import { FormulaLibraryPanelComponent } from '../report-definition-editor/components/formula-library-panel/formula-library-panel.component';
import { FormulaBuilderModalComponent } from '../report-definition-editor/components/formula-library-panel/components/formula-builder-modal/formula-builder-modal.component';
import { CollectionModalComponent } from '../report-definition-editor/components/formula-library-panel/components/collection-modal/collection-modal.component';
import {
  AddFieldChoice,
  FieldNavigatorComponent,
} from '../report-definition-editor/components/report-canvas/components/field-navigator/field-navigator.component';
import { OrderByModalComponent } from '../report-definition-editor/components/report-canvas/components/order-by-modal/order-by-modal.component';
import {
  addDataSource,
  collectionNamesReferenced,
  FormulaSourceMap,
  formulaOidsReferenced,
  removalBlocker,
  removeDataSource,
  schemaTableOf,
  toggleJoin,
} from '../report-definition-editor/services/data-source-rules';
import { findInTrees } from '../report-definition-editor/services/link-rules';
import { fieldKey, flattenFields, pickDisplayName } from '../report-definition-editor/services/field-tree';
import { ensureItemIdentity } from '../report-definition-editor/services/canvas-rules';
import { base64ToBytes, hasSelectionCriteria, NO_CRITERIA_WARNING } from '../report-definition-editor/services/compile-rules';
import {
  buildCriteriaTree,
  carryParameterDataTypes,
  flattenCriteriaTree,
  isIndicator,
  levelJoin,
  moveCriterion,
  newGroup,
  removeCriterion,
  removeGroup,
  setLevelJoin,
} from '../report-definition-editor/services/criteria-tree';
import { FORMULA_DELETE_FAILED_MESSAGE, FORMULA_LOCKED_MESSAGE } from '../report-definition-editor/services/formula-rules';
import { collectionDeleteMessage } from '../report-definition-editor/services/collection-rules';
import {
  ReportDefinitionEditorService,
  SurfacedReportFields,
} from '../report-definition-editor/services/report-definition-editor.service';
import { RuntimeCriteriaModalComponent } from '../report-definition-editor/components/runtime-criteria-modal/runtime-criteria-modal.component';
import { RichEditHostComponent } from './components/rich-edit-host/rich-edit-host.component';
import { EditorStripComponent } from './components/editor-strip/editor-strip.component';
import { DisplayFieldsModalComponent } from './components/display-fields-modal/display-fields-modal.component';
import { UserPromptsModalComponent, UserPromptsSaved } from './components/user-prompts-modal/user-prompts-modal.component';
import { PromptsInsertPanelComponent } from './components/prompts-insert-panel/prompts-insert-panel.component';
import { FormatDateTimeModalComponent } from './components/format-date-time-modal/format-date-time-modal.component';
import { PasswordEntryModalComponent } from './components/password-entry-modal/password-entry-modal.component';
import {
  DocumentEpisodesChoice,
  DocumentEpisodesModalComponent,
} from './components/document-episodes-modal/document-episodes-modal.component';
import { mergeNameOfFieldCode } from './services/date-time-formats';
import { documentNeedsEpisodes } from './services/letter-episodes';
import { FunctionLinksPanelComponent } from './components/function-links-panel/function-links-panel.component';
import { LabelOptionsModalComponent } from './components/label-options-modal/label-options-modal.component';
import { EnvelopeOptionsModalComponent } from './components/envelope-options-modal/envelope-options-modal.component';
import { DEFAULT_LABEL, envelopeIndicator, envelopePageGeometry, labelIndicator, labelPageGeometry } from './services/document-geometry';
import { DocumentDefinitionEditorService, DocumentExtras } from './services/document-definition-editor.service';
import { DocumentOpenPasswordStore } from './services/document-open-password.store';
import {
  COLLECTION_LISTING_REFUSAL,
  COLLECTION_WINFORMS_WARNING,
  DATA_FIELD_HEADER_REFUSAL,
  DEFINITION_MODE,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPE_OPTIONS,
  DocumentStyle,
  documentTypeVisibility,
  FIELD_GUARD_NOUN,
  FORMULA_FIELD_HEADER_REFUSAL,
  GENERATE_LABELS,
  isDocumentStyle,
} from './services/document-type';
import {
  addDataField,
  addFormulaField,
  addSpecialField,
  dateTimeItems,
  DocumentPrompt,
  DocumentSpecialField,
  hasAnyDocumentField,
  hasCollectionItems,
  isCollectionPick,
  mergeableItems,
  newDocumentSkeleton,
  promptMergeName,
  promptsOf,
  setPromptItems,
} from './services/document-items';
import { mergeFieldName, mergeItemDisplayName } from './services/merge-field-name';
import { MergeFieldHit, RichEditBridge, RtdReply } from './services/rich-edit-bridge';
import { DocumentDefinitionEditorTestIds } from './document-definition-editor.testids';

/** Legacy literal secure-comment id (`SQLReporting/TracerAndComments.vb:151`), as the report editor uses. */
export const DOCUMENT_COMMENTS_SECURE_ID = 'REPORTRACKREPORT.COMMENTS';

/** No tabset — one pseudo-section for `processInvalidSave`. */
export enum DocumentDefinitionEditorSections {
  Definition = 0,
}

/** One rail occupant at a time (common-layout-pattern §3b, CF-033). */
export type DocumentRailPanel =
  | 'dataSources'
  | 'recordSelection'
  | 'formulas'
  | 'schedule'
  | 'functionLinks'
  | 'fields'
  | 'prompts';

/** Pill state (launch path 6). */
export interface DocumentDefinitionEditorPillState extends PillEntity {
  report: ReporTrackReport;
  extras: DocumentExtras;
  keyFields: WordField[];
  defaultFields: WordField[];
  concurrencyToken: string | null;
  confirmed: boolean;
  formValues: SurfacedReportFields;
  documentStyle: number;
  /** Last body captured from the iframe (debounced after each change). */
  lastBody: string;
  collectionWarned: boolean;
  /** Which right-rail panel was open - per-pill state */
  activePanel?: DocumentRailPanel | null;
  /** Inline Fields panel, open independently of the rail panel */
  fieldsOpen?: boolean;
  /** Formula library cache, restored on pill switch so it doesn't refetch (as `report-definition-editor` does). */
  cachedFormulas?: ReporTrackFormula[];
  cachedCollections?: SqlccCollSummary[];
  cachedFormulaKey?: string;
  /** The Schedule drawer's own in-progress inputs (dates, recipients, recurrence) — not derived from `report`,
   *  so it must be captured/restored separately, as `report-definition-editor` does. */
  scheduleState?: ScheduleReportState | null;
  scheduleSelectionSnapshot?: SelectionCriteriaSnapshot | null;
  /** Focus-requiring function picks still awaiting a Focus Name — the real `DocumentFunctions` dictionary
   *  term each was picked with (so distinct picks never collide), must survive a pill switch, not just a
   *  rail panel switch, or the pick vanishes the moment the user backgrounds this pill. */
  pendingFocusFunctions?: DictTerm[];
  /** Whether the Function links panel has shown its validation once (a blocked Save with a missing Focus
   *  Name) — must survive a pill switch too, or the "A focus must be chosen for ..." error vanishes while
   *  the unresolved pick it is reporting on is still there. */
  functionLinksSubmitted?: boolean;
  /** `Compatible` | `Strong` when the body is password-encrypted (the password itself is never stored). */
  encryptionType?: string | null;
  /** The body could not be shown (Cancel at the password to open, or unsupported encryption). */
  bodyLock?: BodyLock;
}

/** Why the body is hidden: '' = shown; Cancel at the password to open; an encryption the server can't decrypt. */
export type BodyLock = '' | 'encrypted' | 'unsupported';

/** A strip Protect / Encrypt toggle's save: its own success toast and, for Encrypt / Decrypt, the action with its password. */
interface SecuritySave {
  toast: { header: string; secondary: string };
  encryption?: { action: DocumentEncryptionAction; password: string };
}

/** Legacy protection prompts (`ReporTrack.vb:7458-7485`, `:7435-7457`). */
const UNPROTECT_PROMPT =
  'This document is protected. Modification is not allowed.\n\nRemove protection?\n\nIf you remove protection, you can reprotect the document using "Protect Document" from Word.';
const SAVE_PASSWORD_PROMPT = 'This document is protected. Enter its password to save it with editing still restricted:';
/** Password to open an encrypted template (legacy shows Word's own "Enter password to open file", `MWord.vb:2263`). */
const OPEN_PASSWORD_PROMPT = 'This template is password-encrypted. Enter its password to open it:';
const ENCRYPTED_BODY_MESSAGE = 'This template is password-encrypted. Enter its password to open it in the web editor.';
const UNSUPPORTED_ENCRYPTION_MESSAGE =
  'This template is encrypted with an older method that the web editor cannot open. Use the desktop application to edit it.';
/** Strip Encrypt / Decrypt prompts. */
const ENCRYPT_PROMPT =
  'Enter a password to open this template. It is required to open the template from now on.\n\nIf you forget this password, the template cannot be opened.';
const DECRYPT_PROMPT = 'Enter the current password to remove encryption from this template:';

/**
 * ReporTrack Document Definition editor (17.18) — legacy `SQLReporting/ReporTrack.vb` in Word mode, function `RPTRK`.
 * `ChangeDetectionStrategy.Default` deliberately (CF-032): rail children publish rows off timers; an OnPush host strands them.
 * `theData` is the `ReporTrack_Report`; the wrapper's other members ride in `extras` (base-class access log reads `theData.Name`).
 */
@Component({
  selector: 'cm-app-document-definition-editor',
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
    FormulaLibraryPanelComponent,
    FieldNavigatorComponent,
    ScheduleReportComponent,
    RichEditHostComponent,
    EditorStripComponent,
    PromptsInsertPanelComponent,
    FunctionLinksPanelComponent,
  ],
  providers: [CMValidators, RichEditBridge],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './document-definition-editor.component.html',
  styleUrl: './document-definition-editor.component.scss',
})
export class DocumentDefinitionEditorComponent
  extends ModuleComponent<ReporTrackReport, DocumentDefinitionEditorPillState>
  implements OnInit, OnDestroy
{
  /** Each encrypted template's password to open, memory only (never pill/session storage). */
  private openPasswords = inject(DocumentOpenPasswordStore);
  private editorService = inject(DocumentDefinitionEditorService);
  private reportEditorService = inject(ReportDefinitionEditorService);
  private reportingService = inject(ReportingService);
  private menuService = inject(MenuService);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);
  readonly bridge = inject(RichEditBridge);

  readonly testIds = DocumentDefinitionEditorTestIds;
  readonly nameMaxLength = REPORT_DEFINITION_NAME_MAX_LENGTH;
  readonly typeOptions = DOCUMENT_TYPE_OPTIONS;
  readonly footerTestIds: FormFooterTestIds = {
    cancel: DocumentDefinitionEditorTestIds.footerCancel,
    save: DocumentDefinitionEditorTestIds.footerSave,
    saveClose: DocumentDefinitionEditorTestIds.footerSaveClose,
    close: DocumentDefinitionEditorTestIds.footerClose,
  };

  // ---- State
  readonly confirmed = signal(false);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);
  readonly loadFailedMessage = signal('');
  readonly saving = signal(false);
  readonly readOnly = signal(false);
  readonly documentName = signal('');
  readonly titleChip = signal('');
  readonly tracerChip = signal('');
  readonly documentStyle = signal<number>(DocumentStyle.WordDocument);
  readonly fullScreen = signal(false);
  readonly editorReady = computed(() => this.bridge.ready());

  // ---- Name gate (S1)
  readonly nameValue = signal('');
  readonly nameGateError = signal('');
  /** AB#1786994 — `normalizeReportDocumentName` silently drops `^ ~ \` as the user types (legacy's own
   *  `KeyPress` behaviour), so the FormControl never actually holds the offending character and
   *  `noInvalidCacheCharacters()` never fires. Captured from the RAW keystroke in `onNameChanged`, before
   *  that drop erases the evidence, purely to surface the same "Cannot contain …" message every other
   *  cache-bound text field shows. Does not change the drop/normalize behavior. */
  readonly rawNameInvalidMessage = signal('');
  readonly checkingName = signal(false);
  readonly typeValue = signal('2');
  readonly nameRemaining = computed(() => REPORT_DEFINITION_NAME_MAX_LENGTH - this.nameValue().length);

  // ---- Document wrapper members and side lists
  readonly functions = signal<ReporTrackDocumentFunction[]>([]);
  /**
   * Focus-requiring functions (e.g. "Focus Patient Entry") picked in the Function Links panel but not yet
   * resolved — a Focus Name must still be chosen. Owned here, not by `FunctionLinksPanelComponent`, because
   * `activePanel`'s `@switch` destroys and recreates that panel on every rail switch; keeping this pick in a
   * panel-local signal lost it the moment the user opened another panel and came back (AB#1783061 follow-up).
   * Also round-tripped through `getDataToStore()`/`restoreFromStorage()` so it survives a PILL switch too —
   * backgrounding this pill tears down the whole component, same loss, one level up. Each entry is the
   * REAL `DocumentFunctions` dictionary term the user picked, not a placeholder OID, so two different
   * pending picks never look like duplicates of each other.
   */
  readonly pendingFocusFunctions = signal<DictTerm[]>([]);
  /** Function names currently awaiting `resolveDocumentFunction` — blocks a second in-flight resolve for the same pick. */
  private readonly resolvingFunctions = new Set<string>();
  private extras: DocumentExtras = { Functions: [], ChosenLabel: null, EnvelopeSize: '', EnvelopeHeight: 0, EnvelopeWidth: 0 };
  private keyFields: WordField[] = [];
  private defaultFields: WordField[] = [];
  /** `Report.LastUpdate` token from D1 / the last successful D3 (U-5); null for a never-saved document. */
  private concurrencyToken: string | null = null;
  /** Body waiting for `rtd:ready`. */
  private pendingBody = '';
  /** Last body captured from the page — pill restore and the reopen after a refused load. */
  private lastBody = '';
  /**
   * Resolves once the iframe has confirmed the most recently queued body (`rtd:open`) — a pill switch
   * reuses the same iframe and swaps its body asynchronously, so `bridge.ready()` alone stays true straight
   * through the swap. Anything that reads the LIVE document (the schedule/save field guard) awaits this
   * first, or it can race a just-switched pill's body and see the PREVIOUS pill's content.
   */
  private bodyOpenPromise: Promise<void> = Promise.resolve();
  /**
   * Set while the body is hidden (Cancel at the password to open / unsupported encryption): the definition is read-only
   * and nothing may read the iframe, which can still hold the PREVIOUS pill's body.
   */
  readonly bodyLock = signal<BodyLock>('');
  readonly bodyLockMessage = computed(() =>
    this.bodyLock() === 'unsupported' ? UNSUPPORTED_ENCRYPTION_MESSAGE : this.bodyLock() ? ENCRYPTED_BODY_MESSAGE : ''
  );
  /** The overlay's "Enter password" attempt is in flight — one prompt / D2b loop at a time. */
  readonly openingBody = signal(false);
  /** `Compatible` | `Strong` for a password-encrypted body (D2b); null = plain. Its password and decrypted body live only in `openPasswords`. */
  private encryptionType: string | null = null;
  /** Success toast of a Protect / Encrypt toggle's save; null = the usual "Save Success!". */
  private securitySaveToast: SecuritySave['toast'] | null = null;
  /** U-7: the first `_COL` insert on an envelope / labels already warned. */
  private collectionWarned = false;

  // ---- Rail / reused panels
  readonly activePanel = signal<DocumentRailPanel | null>(null);
  readonly fieldsOpen = signal(false);
  readonly scheduleDefinition = signal<ReporTrackReport | null>(null);
  /** "Use Record Selection Parameters" when a criterion asks at runtime, as user-report-processing.component.ts:1076-1077. */
  readonly scheduleHasPrompts = computed(() => !!this.scheduleDefinition()?.Parameters?.some((p) => p.PromptForValues));
  readonly scheduleDocuments = signal<ReporTrackDocument[]>([]);
  private readonly scheduleReportRef = viewChild<ScheduleReportComponent>('scheduleReport');
  /** The Schedule drawer's own in-progress inputs, captured just before a pill switch (`captureScheduleState`). */
  private pendingScheduleState: ScheduleReportState | null = null;
  private pendingScheduleSelectionSnapshot: SelectionCriteriaSnapshot | null = null;
  readonly sources = signal<ReporTrackDataSource[]>([]);
  readonly sourceTrees = signal<ReadonlyMap<string, ReporTrackDataSource>>(new Map());
  readonly sourceTreeList = computed(() => [...this.sourceTrees().values()]);
  readonly linkCount = signal(0);
  readonly parameters = signal<ReporTrackReportParameter[]>([]);
  readonly prompts = signal<DocumentPrompt[]>([]);
  readonly libraryFormulas = signal<ReporTrackFormula[]>([]);
  readonly libraryCollections = signal<SqlccCollSummary[]>([]);
  readonly libraryLoading = signal(false);
  readonly usedFormulaOids = signal<ReadonlySet<number>>(new Set());
  readonly usedCollectionNames = signal<ReadonlySet<string>>(new Set());
  readonly functionLookupsPrimed = signal(false);
  readonly functionLinksSubmitted = signal(false);
  readonly lockedSources = computed<ReadonlySet<string>>(
    () => new Set(this.functions().map((f) => (f.PrimaryDataSource ?? '').trim()).filter((s) => !!s))
  );
  readonly layoutIndicator = signal('');
  private includeModules = true;
  private includeDictionaries = false;
  private tempOid = 0;
  private formulaSources = new Map<number, readonly string[]>();
  readonly tempOidFactory = (): number => this.nextTempOid();

  // ---- Permissions (hidden, never disabled — spec §4.1)
  readonly canOpenFileStructureExplorer = signal(false);
  readonly canRename = signal(false);
  readonly canSchedule = signal(false);
  /** Legacy `ProcessUserAccess` gates Export on `RTKE` (`ReporTrack.vb:8893-8899`) — AB#1787845. */
  readonly canExport = signal(false);

  readonly hasSources = computed(() => this.sources().length > 0);
  readonly visibility = computed(() => documentTypeVisibility(this.documentStyle()));
  readonly typeLabel = computed(() =>
    isDocumentStyle(this.documentStyle()) ? DOCUMENT_TYPE_LABEL[this.documentStyle() as DocumentStyle] : ''
  );
  // A locked body is not the document's (see `bodyLock`), so nothing that reads the live body may run.
  readonly outputDisabled = computed(() => !(this.confirmed() && this.hasSources()) || !!this.bodyLock());
  readonly functionCount = computed(() => this.functions().length);

  /**
   * Schedule stays disabled until the document has been saved at least once — legacy's Schedule button only
   * enables after a successful Save (`ReporTrack.vb`), unlike Export/Generate/Record selection, which only need
   * a confirmed name and a source. A plain method, not `computed()`: `theData.OID` is a plain field, not a
   * signal, so a `computed()` would never see it change and would cache the pre-save `false` forever.
   */
  scheduleDisabled(): boolean {
    return this.outputDisabled() || !((this.theData?.OID ?? 0) > 0);
  }

  // ---- Export ▾ / Generate ▾
  readonly exportMenuOpen = signal(false);
  readonly generateMenuOpen = signal(false);
  readonly exportMenuItems: ISymplMenuItem[] = [
    { key: 'word', text: 'To Word', icon: 'si-file-text' },
    { key: 'pdf', text: 'To PDF', icon: 'si-download' },
  ];
  readonly generateMenuItems = computed<ISymplMenuItem[]>(() => {
    const style = this.documentStyle();
    const labels = isDocumentStyle(style) ? GENERATE_LABELS[style] : GENERATE_LABELS[DocumentStyle.WordDocument];
    return [
      { key: 'generate', text: labels.generate, icon: 'si-play' },
      { key: 'definition', text: labels.definition, icon: 'si-file-text' },
    ];
  });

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
    // Open the waiting body once the page reports `rtd:ready`.
    toObservable(this.bridge.ready)
      .pipe(filter((ready) => ready), takeUntilDestroyed())
      .subscribe(() => { this.bodyOpenPromise = this.openPendingBody(); });
    // Page edits dirty the form and refresh the captured body (pill restore).
    toObservable(this.bridge.changes)
      .pipe(
        filter((n) => n > 0),
        map(() => {
          if (!this.readOnly()) {
            this.markDefinitionChanged();
          }
          return true;
        }),
        debounceTime(1500),
        takeUntilDestroyed()
      )
      .subscribe(() => void this.captureBody());
  }

  // -------------------------------------------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------------------------------------------

  ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) || MidasFunctions.RPTRK;

    // CF-030 — no patient or non-patient context on a system-level definition.
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();

    const has = (code: MidasFunctions): boolean =>
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, false, false, false);
    this.canOpenFileStructureExplorer.set(has(MidasFunctions.FSE));
    this.canRename.set(has(MidasFunctions.RTKR));
    // Q-10: schedule-report enforces no RSMAI itself (schedule-report.component.ts), so the button is gated here (`ReporTrack.vb:8542`).
    this.canSchedule.set(has(MidasFunctions.RSMAI));
    // AB#1787845: Export ▾ is an `RTKE` action, as the list screen already resolves
    // (`report-document-definition.component.ts`) — without it the button must not render at all.
    this.canExport.set(has(MidasFunctions.RTKE));

    this.theForm.controls.Name.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => this.onNameChanged(value));

    // CF-005 — pill X runs the Cancel path.
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });

    // CF-033 part 3 — answer the Favorites star's close request.
    this.sidebarCommentService.scheduleCloseRequest$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.closePanel());

    // Subscribe to route changes to detect pill switches between different documents
    // Defensive check - route.paramMap may be undefined in test environments
    if (this.route?.paramMap) {
      this.route.paramMap
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((params) => {
          const routeName = (params.get('name') ?? '').trim();
          this.loadDocumentFromRoute(routeName);
        });
    } else {
      // Fallback for test environment - use snapshot
      const routeName = (this.route?.snapshot?.paramMap?.get('name') ?? '').trim();
      this.loadDocumentFromRoute(routeName);
    }
  }

  /** Load document based on route - handles both initial load and pill switches */
  private loadDocumentFromRoute(routeName: string): void {
    // Capture the schedule drawer's live inputs before this pill is possibly replaced by a different
    // document, and persist them now — otherwise they're lost the moment the route changes.
    if (this.activePanel() === 'schedule') {
      this.captureScheduleState();
    }
    if (this.theData?.Name) {
      this.saveDataToSessionStorage();
    }
    const fromStorage = this.initializePill(routeName);
    const stored = fromStorage ? this.getStoredData() : null;
    const currentDocumentName = this.theData?.Name ?? '';
    const storedDocumentName = stored?.report?.Name ?? '';
    const isDifferentPill = currentDocumentName && storedDocumentName && currentDocumentName !== storedDocumentName;

    // Only close panel if switching to a DIFFERENT pill AND target pill has no saved panel
    // This prevents flickering when returning to a pill with saved panel state
    const targetHasPanel = !!stored?.activePanel;
    if (isDifferentPill && !targetHasPanel) {
      this.closePanel();
    }

    if (stored?.report) {
      // Verify the stored data matches current route to prevent pill state bleed — but ONLY when the route
      // actually names a document. A brand-new document's route never gains a name (that only happens on
      // Save, `updateIdentity`-equivalent at the bottom of this file) even after Confirm populates
      // `theData.Name` locally, so `routeName` stays '' for the whole life of that unsaved draft while
      // `storedName` is already set — `!routeName` alone (not `!routeName && !storedName`) is what singles
      // out this one static "new document" pill (`initializePill`'s componentKey is the same for every
      // unsaved draft), so that state is always the right one to restore regardless of what name was typed.
      const storedName = stored.report.Name || '';
      if (!routeName || storedName.toUpperCase() === routeName.toUpperCase()) {
        this.restoreFromStorage(stored);
        return;
      }
      // Stored data mismatch - clear panel and load fresh
      this.closePanel();
    } else if (!targetHasPanel) {
      this.closePanel();
    }

    this.getSecureComments();
    if (routeName) {
      this.loadDocument(routeName);
    } else {
      this.startNewDocument();
    }
  }

  override ngOnDestroy(): void {
    this.sidebarCommentService.setScheduleSidebarStatus(false);
    // Own BsModalService instance (CmCoreModule forRoot) — logout's root hide() misses it (AB#1788120).
    this.modalService.hide();
    super.ngOnDestroy();
  }

  /** Closing the definition (Cancel, pill X, Save & close) forgets its password to open and decrypted body — never stored. */
  override cleanupPage(lockOID?: number): void {
    const name = this.theData?.Name ?? '';
    super.cleanupPage(lockOID);
    // After `pageCleanup` is set, so no later pill-state write can put the body back.
    this.openPasswords.forget(name);
  }

  /** Escape leaves full screen (spec §9.27). */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.fullScreen()) {
      this.fullScreen.set(false);
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // ModuleComponent contract
  // -------------------------------------------------------------------------------------------------------------

  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      Name: [
        '',
        [Validators.required, Validators.maxLength(REPORT_DEFINITION_NAME_MAX_LENGTH), this.customValidators.noInvalidCacheCharacters()],
      ],
      FriendlyName: [''],
      Tracer: [''],
      Comments: [''],
    });
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        Name: DocumentDefinitionEditorSections.Definition,
        FriendlyName: DocumentDefinitionEditorSections.Definition,
        Tracer: DocumentDefinitionEditorSections.Definition,
        Comments: DocumentDefinitionEditorSections.Definition,
      },
    };
  }

  protected cleanUpForm(): void {
    // Payload is built from `theData` + surfaced controls.
  }

  protected getDataToStore(): DocumentDefinitionEditorPillState {
    // Capture the schedule drawer's latest inputs if the panel is open, so they're saved too.
    if (this.activePanel() === 'schedule') {
      this.captureScheduleState();
    }
    return {
      report: this.theData,
      extras: { ...this.extras, Functions: this.functions() },
      keyFields: this.keyFields,
      defaultFields: this.defaultFields,
      concurrencyToken: this.concurrencyToken,
      confirmed: this.confirmed(),
      formValues: this.theForm.getRawValue() as SurfacedReportFields,
      documentStyle: this.documentStyle(),
      lastBody: this.storedBody(),
      collectionWarned: this.collectionWarned,
      activePanel: this.activePanel(),
      fieldsOpen: this.fieldsOpen(),
      cachedFormulas: this.libraryFormulas(),
      cachedCollections: this.libraryCollections(),
      cachedFormulaKey: this.formulaLibraryCacheKey,
      scheduleState: this.pendingScheduleState,
      scheduleSelectionSnapshot: this.pendingScheduleSelectionSnapshot,
      pendingFocusFunctions: this.pendingFocusFunctions(),
      functionLinksSubmitted: this.functionLinksSubmitted(),
      encryptionType: this.encryptionType,
      bodyLock: this.bodyLock(),
    };
  }

  // -------------------------------------------------------------------------------------------------------------
  // Load / new / restore
  // -------------------------------------------------------------------------------------------------------------

  private initializePill(routeName: string): boolean {
    const found = this.getOrInitializePill({
      Name: 'Document Definition',
      Description: routeName || 'New document',
      Route: this.router.url,
      componentKey: routeName ? `${this.functionCode}|DOC|${routeName}` : `${this.functionCode}|DOC|NEW`,
    });
    if (found) {
      this.openItemsService.setItemRoute(this.footerItemIndex, this.router.url);
    }
    return found;
  }

  /** CF-006 — secured flag for the legacy literal id plus the `ESCM` override. */
  private getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(MidasFunctions.ESCM, true, false, true, false);
    this.coreService
      .getSecureComment(DOCUMENT_COMMENTS_SECURE_ID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => (this.secureComments = !!info?.Secured),
        error: () => (this.secureComments = true),
      });
  }

  /** D1 + D2 + D6 — no lock on open (U-5); `LastUpdate` becomes the concurrency token. */
  private loadDocument(name: string, logAccess = true, onLoaded?: () => void): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.encryptionType = null;
    this.clearBodyLock();
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.editorService
      .load(name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (loaded) => {
          const report = loaded?.Document?.Report;
          if (!report) {
            this.finishLoading();
            this.failLoad(`${name} could not be found.`);
            return;
          }
          if (!isDocumentStyle(report.ReportStyle ?? -1)) {
            this.finishLoading();
            this.failLoad(`${name} is a report definition. Open it from the Report Definition editor.`);
            return;
          }
          forkJoin([
            this.editorService.body(report.Name, report.ReportStyle),
            this.editorService.wordFields(report.Name).pipe(catchError(() => of({ KeyFields: [], DefaultFields: [] }))),
          ])
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: ([body, fields]) => {
                this.finishLoading();
                this.keyFields = fields?.KeyFields ?? [];
                this.defaultFields = fields?.DefaultFields ?? [];
                this.applyDocument(loaded.Document, loaded.ConcurrencyToken);
                // An encrypted body asks for its password to open first (legacy: Word's prompt), then the usual tail;
                // a plain body runs the tail synchronously, exactly as before.
                const finish = (): void => {
                  if (report.Message) {
                    this.toastService.genericToast(report.Message, '', 'warning');
                  }

                  // AB#1784864: Lock contention check - setInquiryMode forces read-only when LockID === 0
                  // and surfaces LockMessage modal with Cancel / Open as Read-Only buttons
                  this.setInquiryMode(report, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm,
                    'Document Definition - Read-Only');
                  this.readOnly.set(this.isInquiryMode || !!this.bodyLock());

                  if (logAccess && !this.AccessLogID) {
                    // Entry log on open (`ReporTrack.vb:6086-6098`), once.
                    this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
                  }
                  this.theForm.markAsPristine();
                  this.theForm.markAsUntouched();
                  this.saveDataToSessionStorage();
                  onLoaded?.();
                };
                const opening = this.applyBody(report.Name ?? name, body);
                if (opening) {
                  void opening.then(finish);
                } else {
                  finish();
                }
              },
              error: (error: unknown) => {
                this.finishLoading();
                this.failLoad(DocumentDefinitionEditorComponent.serverText(error, `Unable to open the body of ${name}.`));
              },
            });
        },
        error: (error: unknown) => {
          this.finishLoading();
          this.failLoad(DocumentDefinitionEditorComponent.serverText(error, `Unable to open ${name}.`));
        },
      });
  }

  private finishLoading(): void {
    this.loading.set(false);
    this.spinner.hide();
  }

  private failLoad(message: string): void {
    this.loadFailed.set(true);
    this.loadFailedMessage.set(message);
    this.confirmed.set(false);
    this.theForm.disable({ emitEvent: false });
    this.toastService.ErrorToast('Unable to open the document definition', message);
  }

  /** Adopt a loaded / re-read wrapper. */
  private applyDocument(document: ReporTrackDocument, token: string | null): void {
    const report = document?.Report ?? {};
    // AB#1784864: Preserve LockID and LockMessage from API response for lock contention handling
    this.theData = ensureItemIdentity({ ...report }, this.tempOidFactory);
     this.resyncTempOid(this.theData);
    this.extras = {
      Functions: [...(document?.Functions ?? [])],
      ChosenLabel: document?.ChosenLabel ?? null,
      EnvelopeSize: document?.EnvelopeSize ?? '',
      EnvelopeHeight: document?.EnvelopeHeight ?? 0,
      EnvelopeWidth: document?.EnvelopeWidth ?? 0,
    };
    this.functions.set([...(document?.Functions ?? [])]);
    this.pendingFocusFunctions.set([]);
    this.functionLinksSubmitted.set(false);
    this.concurrencyToken = token ?? null;
    this.documentStyle.set(report.ReportStyle ?? DocumentStyle.WordDocument);
    this.confirmed.set(true);
    this.theForm.enable({ emitEvent: false });
    this.theForm.patchValue(
      {
        Name: report.Name ?? '',
        FriendlyName: report.FriendlyName ?? '',
        Tracer: report.Tracer ?? '',
        Comments: report.Comments ?? '',
      },
      { emitEvent: false }
    );
    this.nameValue.set(report.Name ?? '');
    this.ensureLayoutDefaults();
    this.refreshDerivedState();
    this.loadSourceTrees();
  }

  /** Labels default to 5160 (`ReporTrack.vb:29-42`); envelopes to Size 10 (`EnvelopeOptions.vb:108`). */
  private ensureLayoutDefaults(): void {
    const style = this.documentStyle();
    if (style === DocumentStyle.WordLabels && !this.extras.ChosenLabel?.Name) {
      this.extras = { ...this.extras, ChosenLabel: { ...DEFAULT_LABEL } };
    }
    if (style === DocumentStyle.WordEnvelope && !this.extras.EnvelopeSize) {
      const geometry = envelopePageGeometry('Size 10', 0, 0);
      this.extras = { ...this.extras, EnvelopeSize: 'Size 10', EnvelopeHeight: geometry.heightIn, EnvelopeWidth: geometry.widthIn };
    }
  }

  private startNewDocument(): void {
    this.theData = ensureItemIdentity(newDocumentSkeleton('', DocumentStyle.WordDocument), this.tempOidFactory);
    this.confirmed.set(false);
    this.isInquiryMode = false;
    this.encryptionType = null;
    this.bodyLock.set('');
    this.readOnly.set(false);
    // A brand-new document must never inherit a prior pill's "Confirm was clicked while invalid" state —
    // the pill component instance is reused (`initializePill`), so the flag and the control's own touched
    // state need an explicit reset here. `isDirty` too: ModuleComponent.ngAfterViewInit → setFormStatus()
    // runs AFTER this and calls theForm.markAsTouched() whenever isDirty is true, which would otherwise
    // silently re-touch the form a moment after this reset.
    this.submittedInvalid = false;
    this.isDirty = false;
    this.theForm.markAsUntouched();
    this.theForm.enable({ emitEvent: false });
    this.functionLinksSubmitted.set(false);
    this.refreshDerivedState();
  }

  private restoreFromStorage(stored: DocumentDefinitionEditorPillState): void {
    this.AccessLogID = stored.accessLogID;
    // The "New document" pill is keyed statically (`initializePill`), so reopening it can restore a PRIOR attempt's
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
    this.extras = stored.extras ?? this.extras;
    this.functions.set([...(stored.extras?.Functions ?? [])]);
    this.pendingFocusFunctions.set([...(stored.pendingFocusFunctions ?? [])]);
    this.functionLinksSubmitted.set(!!stored.functionLinksSubmitted);
    this.keyFields = stored.keyFields ?? [];
    this.defaultFields = stored.defaultFields ?? [];
    this.concurrencyToken = stored.concurrencyToken ?? null;
    this.collectionWarned = !!stored.collectionWarned;
    this.documentStyle.set(stored.documentStyle ?? DocumentStyle.WordDocument);
    this.confirmed.set(!!stored.confirmed);
    this.theForm.patchValue(stored.formValues ?? {}, { emitEvent: false });
    if (!stored.confirmed) {
      this.theForm.markAsUntouched();
    }
    this.nameValue.set(stored.formValues?.Name ?? '');
    this.refreshDerivedState();

    // Clear data source tree cache for per-pill isolation
    this.sourceTrees.set(new Map());
    this.loadSourceTrees();

    // Restore formula library cache from pill state - prevents redundant API calls on pill switch.
    // The cache key check in loadFormulaLibrary will handle invalidation if sources change later.
    if (stored.cachedFormulas && stored.cachedFormulaKey) {
      this.libraryFormulas.set(stored.cachedFormulas);
      this.libraryCollections.set(stored.cachedCollections ?? []);
      this.formulaLibraryCacheKey = stored.cachedFormulaKey;
    } else {
      // No cached data for this pill - clear so next open triggers fresh load
      this.formulaLibraryCacheKey = '';
      this.libraryFormulas.set([]);
      this.libraryCollections.set([]);
    }

    this.encryptionType = stored.encryptionType ?? null;
    this.clearBodyLock();
    if (stored.confirmed) {
      // A decrypted body was kept in memory, not the pill; gone after a reload, so D2 re-opens it (password again).
      const lastBody = this.encryptionType ? this.openPasswords.getBody(this.theData.Name ?? '') : stored.lastBody;
      if (stored.bodyLock) {
        // Restored locked, without prompting again — the overlay's "Enter password" retries.
        this.lockBody(stored.bodyLock);
      } else if (lastBody) {
        this.queueBody(lastBody);
      } else {
        this.editorService
          .body(this.theData.Name ?? '', this.documentStyle())
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({ next: (body) => void this.applyBody(this.theData.Name ?? '', body), error: () => undefined });
      }
    }

    this.fieldsOpen.set(!!stored.fieldsOpen);
    if (stored.fieldsOpen) {
      this.loadFormulaLibrary();
    }

    // Restore the per-pill schedule state so inputs/dates/recipients persist across pill switches
    this.pendingScheduleState = stored.scheduleState ?? null;
    this.pendingScheduleSelectionSnapshot = stored.scheduleSelectionSnapshot ?? null;

    // Restore the rail panel for this specific pill - set DIRECTLY to prevent flicker
    const targetPanel = stored.activePanel ?? null;
    if (targetPanel) {
      this.restorePanelDirectly(targetPanel);
    } else {
      // No panel should be open
      this.activePanel.set(null);
      this.scheduleDefinition.set(null);
      this.sidebarCommentService.setScheduleSidebarStatus(false);
    }
  }

  /** Restore panel state directly without flicker - no null intermediate state */
  private restorePanelDirectly(panel: DocumentRailPanel): void {
    // Set state immediately to prevent flicker
    this.activePanel.set(panel);
    this.sidebarCommentService.setScheduleSidebarStatus(panel !== 'fields');
    if (panel === 'formulas' || panel === 'fields') {
      this.loadFormulaLibrary();
    }
    if (panel === 'functionLinks' && !this.functionLookupsPrimed()) {
      this.reportingService
        .primeDocumentFunctionLookup()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => this.functionLookupsPrimed.set(true),
          error: (error: unknown) =>
            this.toastService.ErrorToast('Unable to load the function list', DocumentDefinitionEditorComponent.serverText(error, '')),
        });
    }
    if (panel === 'schedule') {
      // `scheduleDefinition`/`scheduleDocuments` are plain instance signals, not part of the stored pill
      // state — recompute them from THIS pill's own (already-restored) data, exactly as `openSchedule()`
      // does. Otherwise `<schedule-report>` reopens fed whatever a DIFFERENT pill's `openSchedule()` last
      // set (or `null`/`[]`), rendering that document's or the wrong scheduleType's view instead of this one.
      const report = this.reportPayload();
      this.scheduleDefinition.set(report);
      this.scheduleDocuments.set([DocumentDefinitionEditorService.buildDocument(report, this.currentExtras())]);
    }

    // Verify after cross-component navigation settles (handles RD <-> DD race condition)
    setTimeout(() => {
      if (this.activePanel() !== panel) {
        this.activePanel.set(panel);
        this.sidebarCommentService.setScheduleSidebarStatus(panel !== 'fields');
      }
    }, 100);
  }

  private refreshDerivedState(): void {
    const report = this.theData;
    const values = this.theForm.getRawValue() as SurfacedReportFields;
    this.documentName.set(report?.Name ?? '');
    this.titleChip.set(values.FriendlyName ?? '');
    this.tracerChip.set(values.Tracer ?? '');
    this.sources.set([...(report?.DataSources ?? [])]);
    this.linkCount.set((report?.LinkInfo ?? []).length);
    this.parameters.set([...(report?.Parameters ?? [])]);
    this.prompts.set(promptsOf(report ?? {}));
    this.usedFormulaOids.set(new Set(formulaOidsReferenced(report ?? {})));
    this.usedCollectionNames.set(new Set(collectionNamesReferenced(report ?? {})));
    const style = this.documentStyle();
    if (style === DocumentStyle.WordLabels && this.extras.ChosenLabel) {
      this.layoutIndicator.set(labelIndicator(this.extras.ChosenLabel));
    } else if (style === DocumentStyle.WordEnvelope && this.extras.EnvelopeSize) {
      this.layoutIndicator.set(envelopeIndicator(this.extras.EnvelopeSize));
    } else {
      this.layoutIndicator.set('');
    }
    if (report?.Name) {
      this.updateMyFooter({ description: report.Name });
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Iframe body
  // -------------------------------------------------------------------------------------------------------------

  private queueBody(docxBase64: string): void {
    this.pendingBody = docxBase64 ?? '';
    this.lastBody = this.pendingBody;
    if (this.bridge.ready()) {
      this.bodyOpenPromise = this.openPendingBody();
    }
  }

  /**
   * A D2 body into the iframe. A password-encrypted one first needs its password to open — legacy opens the stored file
   * in Word (`ReporTrack.vb:7053-7061` → `MWord.vb:2263`), which asks "Enter password to open file"; Cancel leaves the
   * body hidden and the definition read-only. Returns null when nothing had to be asked (a plain body is queued at once).
   */
  private applyBody(name: string, body: DocumentBodyResult | null): Promise<void> | null {
    if (body?.EncryptionUnsupported) {
      this.lockBody('unsupported');
      return null;
    }
    if (!body?.IsEncrypted) {
      this.queueBody(body?.DocxBase64 ?? '');
      return null;
    }
    return this.openEncryptedBody(name).then((docxBase64) => {
      if (docxBase64 !== null) {
        this.queueBody(docxBase64);
      }
    });
  }

  /**
   * D2b loop, as legacy `GetProtectionPassword` (`MWord.vb:2379-2392`): the password this tab already used first, silently,
   * then a prompt until it opens. Resolves the plain DOCX, or null after locking the body (Cancel / unsupported / error).
   */
  private async openEncryptedBody(name: string): Promise<string | null> {
    let password = this.openPasswords.get(name);
    let errorText = '';
    for (;;) {
      const asked = password === null;
      if (asked) {
        password = await this.askPassword('Password', `${OPEN_PASSWORD_PROMPT}\n${name}`, errorText);
        if (password === null) {
          this.lockBody('encrypted');
          return null;
        }
      }
      let result: DocumentBodyResult;
      try {
        result = await firstValueFrom(this.editorService.openBody(name, this.documentStyle(), password ?? ''));
      } catch (error) {
        this.toastService.ErrorToast('Unable to open the document body', DocumentDefinitionEditorComponent.serverText(error, ''));
        this.lockBody('encrypted');
        return null;
      }
      if (result?.EncryptionUnsupported) {
        this.lockBody('unsupported');
        return null;
      }
      if (result?.IsEncrypted && !result.DocxBase64) {
        // Wrong (or empty) password. A silent retry of the remembered one re-prompts without an error, like legacy's first try.
        this.openPasswords.forget(name);
        errorText = asked ? 'Password is not correct.' : '';
        password = null;
        continue;
      }
      if (result?.IsEncrypted) {
        this.openPasswords.set(name, password ?? '');
        this.encryptionType = result.EncryptionType || 'Strong';
      } else {
        // Decrypted in legacy since D2 — a plain body from here on.
        this.encryptionType = null;
      }
      return result?.DocxBase64 ?? '';
    }
  }

  /**
   * `lastBody` for the pill state. A password-encrypted template's decrypted body never goes to session storage: it is
   * kept in memory beside its password instead (not after close — a late capture must not bring it back).
   */
  private storedBody(): string {
    if (!this.encryptionType) {
      return this.lastBody;
    }
    if (!this.pageCleanup) {
      this.openPasswords.setBody(this.theData?.Name ?? '', this.lastBody);
    }
    return '';
  }

  /** The body can't be shown: read-only, hidden behind the overlay, and no stale body is kept or captured. */
  private lockBody(kind: Exclude<BodyLock, ''>): void {
    this.bodyLock.set(kind);
    this.readOnly.set(true);
    this.pendingBody = '';
    this.lastBody = '';
  }

  /** A lock belongs to its own pill/document: drop it (and the read-only it forced) before another body opens. */
  private clearBodyLock(): void {
    if (this.bodyLock()) {
      this.bodyLock.set('');
      this.readOnly.set(this.isInquiryMode);
    }
  }

  /** The overlay's "Enter password" — the password-to-open step again for a body left locked by Cancel. */
  async retryOpenPassword(): Promise<void> {
    const name = this.theData?.Name ?? '';
    if (this.bodyLock() !== 'encrypted' || !name || this.openingBody()) {
      return;
    }
    this.openingBody.set(true);
    try {
      const docxBase64 = await this.openEncryptedBody(name);
      if (docxBase64 === null) {
        return;
      }
      // Unlock first so the iframe opens the body editable (unless the definition itself is read-only).
      this.clearBodyLock();
      this.queueBody(docxBase64);
      this.saveDataToSessionStorage();
    } finally {
      this.openingBody.set(false);
    }
  }

  /** `rtd:open` — Page Layout tab removed for envelope / labels by the page (U-10). */
  private async openPendingBody(): Promise<void> {
    if (!this.pendingBody || !this.bridge.ready()) {
      return;
    }
    const docxBase64 = this.pendingBody;
    this.pendingBody = '';
    try {
      await this.bridge.request('rtd:open', { docxBase64, documentType: this.documentStyle(), readOnly: this.readOnly() }, 30000);
      await this.applyPageGeometry();
    } catch (error) {
      this.toastService.ErrorToast('Unable to open the document body', DocumentDefinitionEditorComponent.errorText(error));
    }
  }

  private async captureBody(): Promise<void> {
    if (!this.bridge.ready() || this.bodyLock()) {
      return;
    }
    try {
      const reply = await this.bridge.request('rtd:getBody');
      this.lastBody = reply.docxBase64 ?? this.lastBody;
      this.saveDataToSessionStorage();
    } catch {
      // A failed capture keeps the previous body; the next change retries.
    }
  }

  /** The body for a save / generate — never resolves without one (spec §2.3). */
  private async currentBody(): Promise<string> {
    const reply = await this.bridge.request('rtd:getBody', {}, 30000);
    if (!reply.docxBase64) {
      throw new Error('The document editor returned no body.');
    }
    this.lastBody = reply.docxBase64;
    return reply.docxBase64;
  }

  /** Label cell / envelope page — the only geometry source for these two types (U-10). */
  private async applyPageGeometry(): Promise<void> {
    const style = this.documentStyle();
    if (style === DocumentStyle.WordLabels && this.extras.ChosenLabel) {
      await this.bridge.request('rtd:setPage', labelPageGeometry(this.extras.ChosenLabel));
    } else if (style === DocumentStyle.WordEnvelope && this.extras.EnvelopeSize) {
      await this.bridge.request(
        'rtd:setPage',
        envelopePageGeometry(this.extras.EnvelopeSize, this.extras.EnvelopeHeight ?? 0, this.extras.EnvelopeWidth ?? 0)
      );
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // S1 — name gate + type (legacy `ReportName`, Mode = AddNewWordDocument)
  // -------------------------------------------------------------------------------------------------------------

  private onNameChanged(value: string): void {
    const raw = value ?? '';
    const invalidMessage = this.invalidCharsMessage(raw) ?? '';
    const normalized = normalizeReportDocumentName(raw, REPORT_DEFINITION_NAME_MAX_LENGTH);
    if (normalized !== value) {
      // `cm-text`'s `writeValue` re-fires `runChange` on any value difference, so this `setValue` re-enters
      // `onNameChanged` synchronously (with the already-stripped value) before this call returns. Setting
      // `rawNameInvalidMessage` only AFTER `setValue` — not before — means this outer, correct message wins
      // over that inner call's premature clear.
      this.theForm.controls.Name.setValue(normalized, { emitEvent: false });
    }
    this.rawNameInvalidMessage.set(invalidMessage);
    this.nameValue.set(normalized);
    this.nameGateError.set('');
  }

  /** `^ ~ \` reused from `CMValidators.noInvalidCacheCharacters` — see `rawNameInvalidMessage`. */
  private invalidCharsMessage(text: string): string | null {
    const result = this.customValidators.noInvalidCacheCharacters()({ value: text } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : null;
  }

  onTypeChanged(event: Event): void {
    this.typeValue.set(String((event as CustomEvent<string>).detail ?? '2'));
  }

  /**
   * CF-001 — rendered under the field, after interaction only. Gated on the control's own `touched` state, not
   * the sticky `submittedInvalid` flag — the "New document" pill is a reused component instance
   * (`initializePill`), so a boolean field would carry a prior attempt's state forward; `touched` is reset
   * explicitly per draft instead.
   */
  nameFieldError(): string {
    if (this.nameGateError()) {
      return this.nameGateError();
    }
    if (this.rawNameInvalidMessage()) {
      return this.rawNameInvalidMessage();
    }
    const control = this.theForm.controls.Name;
    const message = Utilities.validationError(control, '', control.touched);
    return control.touched && typeof message === 'string' ? message : '';
  }

  /** Uniqueness before the empty check (`ReportName.vb:337`, `:346-349`); reports and documents share one namespace. */
  confirmName(): void {
    if (this.checkingName() || this.confirmed() || this.rawNameInvalidMessage()) {
      return;
    }
    const name = stripTrailingUnderscores(this.nameValue());
    this.theForm.controls.Name.setValue(name, { emitEvent: false });
    this.nameValue.set(name);
    if (!name) {
      this.submittedInvalid = true;
      this.nameGateError.set('Required');
      return;
    }
    this.checkingName.set(true);
    this.editorService
      .isNameUnique(name, 0, 'New ReporTrack Document')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (isUnique) => {
          this.checkingName.set(false);
          if (!isUnique) {
            this.nameGateError.set(`${name} already exists.  Enter a different name.`);
            return;
          }
          const style = Number(this.typeValue()) as DocumentStyle;
          this.documentStyle.set(style);
          this.theData = ensureItemIdentity(newDocumentSkeleton(name, style), this.tempOidFactory);
          this.ensureLayoutDefaults();
          this.confirmed.set(true);
          this.submittedInvalid = false;
          this.theForm.markAsDirty();
          this.refreshDerivedState();
          this.togglePanel('dataSources');
          if (!this.AccessLogID) {
            this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
          }
          this.editorService
            .body(name, style)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (body) => this.queueBody(body?.DocxBase64 ?? ''),
              error: (error: unknown) =>
                this.toastService.ErrorToast('Unable to create the document body', DocumentDefinitionEditorComponent.serverText(error, '')),
            });
          this.saveDataToSessionStorage();
        },
        error: () => {
          this.checkingName.set(false);
          this.nameGateError.set('Unable to verify the document name. Please try again.');
        },
      });
  }

  // -------------------------------------------------------------------------------------------------------------
  // Action bar
  // -------------------------------------------------------------------------------------------------------------

  /** Document details (legacy "More Report Data", `TracerAndComments.vb`) — rename runs through D9 (spec §9.23). */
  openDocumentDetails(): void {
    const values = this.theForm.getRawValue() as SurfacedReportFields;
    const saved = (this.theData?.OID ?? 0) > 0;
    const ref = this.modalService.show(
      MoreReportDataModalComponent,
      Utilities.getModalOptions<MoreReportDataModalComponent>(
        {
          title: 'Document details',
          entityLabel: 'Document',
          renameCaption: 'New Document',
          viewNameWarning: false,
          reportName: this.theData?.Name ?? '',
          canRename: !saved || (this.canRename() && !this.readOnly()),
          reportOid: this.theData?.OID ?? 0,
          friendlyName: values.FriendlyName ?? '',
          tracer: values.Tracer ?? '',
          comments: values.Comments ?? '',
          secureComments: this.secureComments,
          secureOverride: this.secureOverride,
          readOnly: this.readOnly(),
        },
        'modal-lg modal-dialog-centered more-report-data-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((applied: MoreReportDataValues) => {
      const newName = applied.Name || this.theData?.Name || '';
      if (newName !== this.theData?.Name && saved) {
        if (this.theForm.dirty) {
          // New wording (Q-17): a dirty in-memory Name would undo the rename on the next save.
          this.showEditorMessage('Save your changes before renaming.', [this.okButton()]);
          return;
        }
        this.renameDocument(this.theData.Name ?? '', newName, applied);
        return;
      }
      this.applyDetails(applied);
    });
  }

  private applyDetails(applied: MoreReportDataValues): void {
    const { FriendlyName, Tracer, Comments } = this.theForm.controls;
    FriendlyName.setValue(applied.FriendlyName);
    Tracer.setValue(applied.Tracer);
    Comments.setValue(applied.Comments);
    this.markDefinitionChanged();
  }

  /** D9 — rename moves the body and field lists (`ReporTrackUtilities.vb:541-606`), then reloads with a fresh token. */
  private renameDocument(oldName: string, newName: string, applied: MoreReportDataValues): void {
    // AB#1785311: Rename^mmReporTrack refuses any lock (mmReporTrack.MAC:1005), so drop this tab's own lock first.
    const ownLockId = this.theData.LockID ?? 0;
    // A failed rename reloads under the old name to re-take the lock (openDocumentDetails only renames a clean form).
    const relock = () => {
      if (ownLockId) {
        this.loadDocument(oldName, false);
      }
    };
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .releaseReporTrackLock(ownLockId)
      .pipe(
        catchError(() => of(false)),
        switchMap(() => {
          this.theData = { ...this.theData, LockID: 0 };
          return this.reportingService.renameDocumentDefinition(this.theData.OID ?? 0, oldName, newName);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result) => {
          this.spinner.hide();
          if (!result?.Renamed) {
            this.showEditorMessage(result?.Message || `${oldName} has NOT been changed to ${newName}.`, [this.okButton()]);
            relock();
            return;
          }
          // Rename is an immediate server write — the landing's cached rows are stale.
          this.reportingService.markReportDocumentListStale();
          // D9 moved the body file, encryption and all, so the reload below opens it with the same password silently.
          this.openPasswords.move(oldName, newName);
          this.updateIdentity(newName);
          this.reportingService.reportDocumentListDirty.set(true);
          const pendingDetails =
            applied.FriendlyName !== (this.theForm.controls.FriendlyName.value ?? '') ||
            applied.Tracer !== (this.theForm.controls.Tracer.value ?? '') ||
            applied.Comments !== (this.theForm.controls.Comments.value ?? '');
          // The rename endpoint only renames — it reloads the (pre-rename) FriendlyName/Tracer/Comments from
          // the server, so a details change applied in the SAME dialog action must be re-applied once that
          // reload lands. Threaded through `loadDocument`'s own completion rather than observed via
          // `toObservable(this.loading)`, which has no injection context here (inside an HTTP subscribe).
          this.loadDocument(newName, false, () => {
            if (pendingDetails && !this.loadFailed()) {
              this.applyDetails(applied);
            }
          });
        },
        error: (error: unknown) => {
          this.spinner.hide();
          this.showEditorMessage(
            DocumentDefinitionEditorComponent.serverText(error, `${oldName} has NOT been changed to ${newName}.`),
            [this.okButton()]
          );
          relock();
        },
      });
  }

  /** Display fields (legacy Key Field Setup, `DocumentKeyFields.vb`) — Word Document only. */
  async openDisplayFields(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Legacy re-scans the live body before showing the dialog (`GetDefaultFields`, `ReporTrack.vb:4001`) and
    // drops any previously-picked field no longer in it (`CheckMergeFields`, `ReporTrack.vb:3017-3036`) — a
    // field removed from the document must disappear from both the available and the selected lists.
    // `defaultFields` carries field metadata loaded with the document but doesn't grow as fields are added in
    // this session (`addDataField` only updates `theData.ReportItems`), so a field just dropped onto the body
    // wouldn't appear here yet — union it with `mergeableItems(theData)` so a newly-added field shows up
    // immediately, same as legacy's live re-scan would pick it up.
    const byMergeName = new Map<string, string>();
    this.defaultFields.forEach((wf) => byMergeName.set(mergeNameOfFieldCode(wf.FieldCode ?? ''), wf.DisplayName ?? ''));
    mergeableItems(this.theData).forEach((c) => {
      if (!byMergeName.has(c.mergeName)) {
        byMergeName.set(c.mergeName, c.item.DisplayName ?? '');
      }
    });
    byMergeName.delete('');
    const present = await this.liveMergeFieldNames([...byMergeName.keys()]);
    this.spinner.hide();
    const candidates = [...byMergeName.entries()]
      .filter(([mergeName]) => present.has(mergeName))
      .map(([mergeName, displayName]) => ({ mergeName, displayName }));
    if (!candidates.length) {
      this.showEditorMessage('No fields are defined to the report.', [this.okButton()]);
      return;
    }
    const keyFields = this.keyFields.filter((wf) => present.has(mergeNameOfFieldCode(wf.FieldCode ?? '')));
    const ref = this.modalService.show(
      DisplayFieldsModalComponent,
      Utilities.getModalOptions<DisplayFieldsModalComponent>(
        { documentName: this.theData?.Name ?? '', candidates, keyFields, readOnly: this.readOnly() },
        'modal-lg modal-dialog-centered dde-display-fields-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((fields: WordField[]) => {
      this.keyFields = fields ?? [];
      this.markDefinitionChanged();
    });
  }

  openFileStructureExplorer(): void {
    this.markTraversal();
    this.menuService.openDefaultRouteFunction({
      DisplayName: 'File Structure Explorer',
      FunctionCode: MidasFunctions.FSE,
      ClickAction: 'openDefaultRouteFunction',
    });
  }

  // -------------------------------------------------------------------------------------------------------------
  // Right rail
  // -------------------------------------------------------------------------------------------------------------

  /** Fields renders inline beside the body, so it opens independently of the rail panel. */
  toggleFields(): void {
    if (this.fieldsOpen()) {
      this.closeFields();
      return;
    }
    this.fieldsOpen.set(true);
    this.loadFormulaLibrary();
    this.saveDataToSessionStorage();
  }

  closeFields(): void {
    if (this.fieldsOpen()) {
      this.fieldsOpen.set(false);
      this.saveDataToSessionStorage();
    }
  }

  togglePanel(panel: DocumentRailPanel): void {
    if (this.activePanel() === panel) {
      this.closePanel();
      return;
    }
    // Switching directly to another rail panel bypasses `closePanel()` (the drawer stays mounted, just under a
    // different panel), so the schedule drawer's own state capture needs to run here too — otherwise it is lost
    // when the next panel's `@switch` arm destroys the `<schedule-report>` instance.
    this.captureScheduleState();
    this.activePanel.set(panel);
    // Fields renders inline in the editor card, so it does not claim the page rail.
    this.sidebarCommentService.setScheduleSidebarStatus(panel !== 'fields');
    if (panel === 'formulas' || panel === 'fields') {
      this.loadFormulaLibrary();
    }
    if (panel === 'functionLinks' && !this.functionLookupsPrimed()) {
      this.reportingService
        .primeDocumentFunctionLookup()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => this.functionLookupsPrimed.set(true),
          error: (error: unknown) =>
            this.toastService.ErrorToast('Unable to load the function list', DocumentDefinitionEditorComponent.serverText(error, '')),
        });
    }
    // Save panel state immediately for per-pill persistence
    this.saveDataToSessionStorage();
  }

  closePanel(): void {
    this.captureScheduleState();
    if (this.activePanel() !== null) {
      this.activePanel.set(null);
      // Save panel state immediately for per-pill persistence
      this.saveDataToSessionStorage();
    }
    // Both cleared — a stale report/document here is exactly what leaks into whichever pill next opens
    // Schedule and recomputes `reportPayload()` too late, or not at all (see `restorePanelDirectly`).
    this.scheduleDefinition.set(null);
    this.scheduleDocuments.set([]);
    this.sidebarCommentService.setScheduleSidebarStatus(false);
  }

  async openSchedule(): Promise<void> {
    if (this.activePanel() === 'schedule') {
      this.closePanel();
      return;
    }
    if (this.scheduleDisabled()) {
      return;
    }
    // Without this guard, a document with no fields schedules and runs fine, silently producing an empty
    // rendered document every cycle.
    const fieldError = await this.scheduleFieldError();
    if (fieldError) {
      this.toastService.ErrorToast('Unable to schedule', fieldError);
      return;
    }
    const report = this.reportPayload();
    this.scheduleDefinition.set(report);
    this.scheduleDocuments.set([DocumentDefinitionEditorService.buildDocument(report, this.currentExtras())]);
    this.togglePanel('schedule');
  }

  /**
   * Null when the document still has at least one field, else the field-guard message. Shared by
   * `openSchedule` (gates opening the drawer), `guardSavable` (Save) and `scheduleFieldsValidator` (re-run
   * by the drawer's OWN "Schedule report" button — `openSchedule`'s check is a stale snapshot the instant
   * the drawer stays open and the user clears the layout afterward).
   *
   * `theData.ReportItems` is checked FIRST and trusted on its own when it says there is no field — a brand
   * new/never-filled document needs no live round trip. Only when `theData` claims a field do we also
   * confirm it against the live editor (`syncedReport`): a field deleted directly in the DevExpress editor
   * is never echoed back to `theData.ReportItems`, so that half needs the live check to catch it. That live
   * check first awaits `bodyOpenPromise` (a pill switch reuses the same iframe and swaps its body
   * asynchronously, so `bridge.ready()` alone does not mean THIS pill's body has loaded yet) and, if the
   * two still disagree, retries once after a short beat — the DocViewer page's own insert/open handling can
   * settle a moment after it replies, so an immediate query can still catch a field mid-insert.
   */
  private async scheduleFieldError(): Promise<string | null> {
    const guardMessage = (): string => {
      const noun = FIELD_GUARD_NOUN[this.documentStyle() as DocumentStyle] ?? 'document';
      return `The ${noun} must contain at least one field.  Operation aborted.`;
    };
    if (!hasAnyDocumentField(this.theData)) {
      return guardMessage();
    }
    await this.bodyOpenPromise.catch(() => undefined);
    let liveData = await firstValueFrom(this.syncedReport());
    if (!hasAnyDocumentField(liveData)) {
      await new Promise<void>((resolve) => setTimeout(resolve, 400));
      liveData = await firstValueFrom(this.syncedReport());
    }
    return hasAnyDocumentField(liveData) ? null : guardMessage();
  }

  /** Passed to `<schedule-report>` as `validateFieldsBeforeSubmit` — an arrow field so `this` stays bound
   *  when the drawer calls it as a plain function reference. */
  readonly scheduleFieldsValidator = (): Promise<string | null> => this.scheduleFieldError();

  /** Captures the schedule drawer's current state (dates, recipients, recurrence, etc.) into pendingScheduleState. */
  private captureScheduleState(): void {
    const ref = this.scheduleReportRef();
    if (ref && this.activePanel() === 'schedule') {
      try {
        this.pendingScheduleState = ref.getStateForStorage();
        this.pendingScheduleSelectionSnapshot = ref.buildCriteriaSnapshot();
      } catch {
        // State capture failed - keep existing pending state as fallback
      }
    }
  }

  /** Template-friendly accessor for the pending schedule state to restore on mount. */
  pendingScheduleStateForTemplate(): ScheduleReportState | null {
    return this.pendingScheduleState;
  }

  /** Template-friendly accessor for the pending schedule selection criteria snapshot. */
  pendingScheduleSelectionSnapshotForTemplate(): SelectionCriteriaSnapshot | null {
    return this.pendingScheduleSelectionSnapshot;
  }

  /** Schedule's document function choices, as user-report-processing builds them. */
  readonly scheduleFunctionList = computed(() =>
    this.functions().map((f) => ({ key: f.FunctionCode?.toString() || f.FunctionName, text: f.FunctionName }))
  );

  // -------------------------------------------------------------------------------------------------------------
  // Data sources / record selection (reused RDE panels, document rules)
  // -------------------------------------------------------------------------------------------------------------

  private loadSourceTrees(): void {
    const sources = this.theData?.DataSources ?? [];
    const missing = sources.filter((ds) => !this.sourceTrees().has(schemaTableOf(ds)));
    if (!missing.length) {
      return;
    }
    forkJoin(missing.map((ds) => this.reportingService.getDataSourceTree(ds.SQLSchema, ds.SQLTableName).pipe(catchError(() => of(null)))))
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

  openDataSourceLookup(): void {
    if (this.readOnly()) {
      return;
    }
    const ref = this.modalService.show(
      DataSourceLookupModalComponent,
      Utilities.getModalOptions<DataSourceLookupModalComponent>(
        { includeModules: this.includeModules, includeDictionaries: this.includeDictionaries },
        'modal-lg modal-dialog-centered rde-data-source-lookup-dialog'
      )
    );
    ref.content?.added?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((result: DataSourceLookupResult) => {
      this.includeModules = result.includeModules;
      this.includeDictionaries = result.includeDictionaries;
      this.addSources([result.dataSource]);
      if (!this.fieldsOpen()) {
        this.toggleFields();
      }
    });
  }

  private addSources(list: ReporTrackDataSource[]): void {
    let sources = this.theData.DataSources ?? [];
    const trees = new Map(this.sourceTrees());
    list.filter((ds) => !!ds?.SQLTableName).forEach((ds) => {
      sources = addDataSource(sources, ds);
      if (ds.Fields?.length) {
        trees.set(schemaTableOf(ds), ds);
      }
    });
    this.sourceTrees.set(trees);
    if (sources === this.theData.DataSources) {
      return;
    }
    this.theData = { ...this.theData, DataSources: sources };
    this.markDefinitionChanged();
    this.loadSourceTrees();
    this.refreshShownFormulas();
  }

  onJoinToggled(index: number): void {
    if (!this.readOnly()) {
      this.theData = { ...this.theData, DataSources: toggleJoin(this.theData.DataSources ?? [], index) };
      this.markDefinitionChanged();
    }
  }

  /** Remove — RDE's legacy blockers, plus function-linked tables stay (`ReporTrack.vb:8730-8740`). */
  onRemoveDataSource(index: number): void {
    const ds = (this.theData?.DataSources ?? [])[index];
    if (!ds || this.readOnly() || this.lockedSources().has(schemaTableOf(ds))) {
      return;
    }
    this.resolveFormulaSources()
      .pipe(switchMap((formulas) => this.syncedReport().pipe(map((liveData) => ({ formulas, liveData })))))
      .subscribe(({ formulas, liveData }) => {
        const tree = findInTrees(this.sourceTreeList(), ds.SQLSchema, ds.SQLTableName);
        // Sync against the live document before the blocker check: fields deleted directly in the editor
        // are never echoed back to theData.ReportItems, so without this the blocker would re-fire even
        // after the user removed the field from the document.
        const blocker = removalBlocker(liveData, ds, tree?.ChildDataSources ?? [], formulas);
        if (blocker) {
          this.showEditorMessage(blocker, [this.okButton()]);
          return;
        }
        this.theData = removeDataSource(liveData, ds);
        const remainingKeys = new Set((this.theData.DataSources ?? []).map(schemaTableOf));
        this.sourceTrees.set(new Map([...this.sourceTrees()].filter(([k]) => remainingKeys.has(k))));
        this.markDefinitionChanged();
        this.refreshShownFormulas();
    });
  }

  /**
   * Returns an observable of `theData` with any `SqlDataField`/`FormulaField` items that are no longer
   * present in the live document body pruned out. These items are only ever added to `theData.ReportItems`
   * (via `addDataField`); a delete in the DevExpress editor is never echoed back, so `theData.ReportItems`
   * can be stale. Emits `theData` unchanged (synchronously) when the bridge is not ready or there are no
   * mergeable items — keeping callers synchronous in tests where the bridge is absent.
   */
  private syncedReport(): Observable<ReporTrackReport> {
    if (!this.bridge.ready()) {
      return of(this.theData);
    }
    const mergeable = mergeableItems(this.theData);
    if (!mergeable.length) {
      return of(this.theData);
    }
    return from(this.liveMergeFieldNames(mergeable.map((c) => c.mergeName))).pipe(
      map((present) => {
        const gone = new Set(mergeable.filter((c) => !present.has(c.mergeName)).map((c) => c.item));
        if (!gone.size) {
          return this.theData;
        }
        return { ...this.theData, ReportItems: (this.theData.ReportItems ?? []).filter((item) => !gone.has(item)) };
      }),
      catchError(() => of(this.theData))
    );
  }

  private resolveFormulaSources(): Observable<FormulaSourceMap> {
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

  openLinks(): void {
    if ((this.theData?.DataSources ?? []).length < 2) {
      return;
    }
    const ref = this.modalService.show(
      DataSourceLinksModalComponent,
      Utilities.getModalOptions<DataSourceLinksModalComponent>(
        {
          sources: this.theData.DataSources ?? [],
          trees: this.sourceTreeList(),
          initialLinks: this.theData.LinkInfo ?? [],
          initialPreserve: !!this.theData.PreserveManualLinking,
          readOnly: this.readOnly(),
        },
        'modal-lg modal-dialog-centered rde-links-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((result: DataSourceLinksResult) => {
      this.theData = { ...this.theData, LinkInfo: result.links, PreserveManualLinking: result.preserveManualLinking };
      this.markDefinitionChanged();
    });
  }

  private setParameters(list: ReporTrackReportParameter[]): void {
    this.theData = { ...this.theData, Parameters: list };
    this.markDefinitionChanged();
  }

  onAddCondition(request: ConditionRequest): void {
    this.openCriterion(null, request.containerOid, request.kind);
  }

  openCriterion(parameter: ReporTrackReportParameter | null, containerOid = 0, kind: CriterionKind | null = null): void {
    const sources = (this.theData?.DataSources ?? []).map(schemaTableOf);
    const formulas$ = sources.length
      ? this.reportingService.getAvailableFormulas(sources, true).pipe(catchError(() => of([] as ReporTrackFormula[])))
      : of([] as ReporTrackFormula[]);
    formulas$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe((formulas) => {
      const ref = this.modalService.show(
        CriterionModalComponent,
        Utilities.getModalOptions<CriterionModalComponent>(
          {
            trees: this.sourceTreeList(),
            formulas,
            parameter,
            tempOid: this.nextTempOid(),
            logicalJoin: levelJoin(this.theData?.Parameters ?? [], containerOid),
            containerOid,
            readOnly: this.readOnly(),
            kind,
          },
          'modal-lg modal-dialog-centered rde-criterion-dialog'
        )
      );
      ref.content?.saved?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((result: CriterionModalResult) => {
        let all = this.theData.DataSources ?? [];
        (result.sourcePath ?? []).forEach((ds) => (all = addDataSource(all, ds)));
        this.theData = { ...this.theData, DataSources: all };
        this.upsertParameter(parameter, result.parameter);
      });
    });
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
          logicalJoin: levelJoin(this.theData?.Parameters ?? [], 0),
          containerOid: 0,
          readOnly: this.readOnly(),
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

  // -------------------------------------------------------------------------------------------------------------
  // Formulas (Detail mode fixed — documents have no group bands)
  // -------------------------------------------------------------------------------------------------------------

  /** Cache key for formula library data to prevent redundant API calls on panel re-open */
  private formulaLibraryCacheKey = '';

  loadFormulaLibrary(forceRefresh = false): void {
    const sources = (this.theData?.DataSources ?? []).map(schemaTableOf);
    if (!sources.length) {
      this.libraryFormulas.set([]);
      this.libraryCollections.set([]);
      this.formulaLibraryCacheKey = '';
      return;
    }

    // Build cache key from sources to detect data changes
    const cacheKey = sources.sort().join(',');

    // Skip loading if cache is still valid
    if (!forceRefresh && this.formulaLibraryCacheKey === cacheKey && this.libraryFormulas().length > 0) {
      return;
    }

    this.libraryLoading.set(true);
    forkJoin([
      this.reportingService.getAvailableFormulas(sources, true),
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
        },
        error: (error: unknown) => {
          this.libraryLoading.set(false);
          this.libraryFormulas.set([]);
          this.libraryCollections.set([]);
          this.formulaLibraryCacheKey = '';
          this.toastService.ErrorToast('Unable to load formulas', DocumentDefinitionEditorComponent.serverText(error, ''));
        },
      });
  }

  /** Sources changed while formulas are on screen: reload them, as legacy re-queries on every open (`FormulaLibrary.vb:703`). */
  private refreshShownFormulas(): void {
    if (this.fieldsOpen() || this.activePanel() === 'formulas') {
      this.loadFormulaLibrary();
    }
  }

  openFormulaBuilder(formula: ReporTrackFormula | null): void {
    if (this.readOnly()) {
      return;
    }
    const sqlType$ = this.reportingService.getReportSqlType(this.theData?.Name ?? '');
    const show = (locked: ReporTrackFormula | null, type: string): void => {
      const ref = this.modalService.show(
        FormulaBuilderModalComponent,
        Utilities.getModalOptions<FormulaBuilderModalComponent>(
          {
            formula: locked,
            grouped: false,
            reportSqlType: type ?? '',
            trees: this.sourceTreeList(),
            reportHasSources: (this.theData?.DataSources ?? []).length > 0,
          },
          'modal-lg modal-dialog-centered rde-formula-builder-dialog'
        )
      );
      ref.content?.saved?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((oid: number) => {
        this.formulaSources.delete(oid);
        this.loadFormulaLibrary(true); // Force refresh after mutation
        this.toastService.successToast('Save Success!', 'Formula Saved Successfully');
      });
    };
    if (!formula) {
      sqlType$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe((type) => show(null, type));
      return;
    }
    forkJoin([this.reportingService.getFormulaForEdit(formula.OID ?? 0), sqlType$])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([locked, type]) => {
          if (!locked || (locked.LockID ?? 0) <= 1) {
            const detail = locked?.LockMessage ? `\n${locked.LockMessage}` : '';
            this.showEditorMessage(`${FORMULA_LOCKED_MESSAGE}${detail}`, [this.okButton()]);
            return;
          }
          show(locked, type);
        },
        error: (error: unknown) =>
          this.toastService.ErrorToast('Unable to open the formula', DocumentDefinitionEditorComponent.serverText(error, '')),
      });
  }

  onDeleteFormula(formula: ReporTrackFormula): void {
    if (this.readOnly() || !formula?.OID) {
      return;
    }
    this.showEditorMessage(`${formula.DisplayName ?? ''} will be deleted.`, [this.cancelButton(), this.okButton()], (value) => {
      if (value !== 'OK') {
        return;
      }
      this.reportingService
        .deleteFormula(formula.OID)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (deleted) => {
            if (!deleted) {
              this.showEditorMessage(FORMULA_DELETE_FAILED_MESSAGE, [this.okButton()]);
              return;
            }
            this.formulaSources.delete(formula.OID);
            this.loadFormulaLibrary(true); // Force refresh after mutation
          },
          error: () => this.showEditorMessage(FORMULA_DELETE_FAILED_MESSAGE, [this.okButton()]),
        });
    });
  }

  /**
   * `+ Collection` — legacy's New -> "Create new Column Collection" branch (`FormulaLibrary.vb:1437-1460`),
   * ported from `report-definition-editor.component.ts`. The dialog needs the document's sources: they are
   * what the Parent Table lookup is primed from.
   */
  onCreateCollection(): void {
    if (this.readOnly()) {
      return;
    }
    this.reportingService
      .getReportSqlType(this.theData?.Name ?? '')
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((type) => this.showCollectionModal(null, null, type ?? ''));
  }

  /**
   * Edit a collection — legacy `bEdit_Click`'s collection branch (`FormulaLibrary.vb:1380-1419`), which loads
   * it through `SQLCCCollectionGet` with `InquiryMode` false and so takes the lock.
   */
  onEditCollection(collection: SqlccCollSummary): void {
    if (this.readOnly() || !collection?.CollectionOID) {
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
          this.toastService.ErrorToast('Unable to open the collection', DocumentDefinitionEditorComponent.serverText(error, '')),
      });
  }

  /**
   * Delete a column collection — legacy `bDelete_Click`'s collection branch (`FormulaLibrary.vb:1327-1348`):
   * OK / Cancel defaulting to Cancel, then `SQLCCCollectionDelete`, then the list is rebuilt.
   */
  onDeleteCollection(collection: SqlccCollSummary): void {
    if (this.readOnly() || !collection?.CollectionOID) {
      return;
    }
    this.showEditorMessage(collectionDeleteMessage(collection.CollectionName ?? ''), [this.cancelButton(), this.okButton()], (value) => {
      if (value !== 'OK') {
        return;
      }
      this.reportingService
        .deleteColumnCollection(collection.CollectionOID ?? 0)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (deleted) => {
            if (!deleted) {
              this.showEditorMessage(`${collection.CollectionName ?? ''} could not be deleted.`, [this.okButton()]);
              return;
            }
            this.loadFormulaLibrary(true); // Force refresh after mutation
          },
          error: (error: unknown) =>
            this.toastService.ErrorToast('Unable to delete the collection', DocumentDefinitionEditorComponent.serverText(error, '')),
        });
    });
  }

  private showCollectionModal(collection: SqlccCollection | null, summary: SqlccCollSummary | null, reportSqlType: string): void {
    const ref = this.modalService.show(
      CollectionModalComponent,
      Utilities.getModalOptions<CollectionModalComponent>(
        {
          collection,
          summary,
          schemaTables: (this.theData?.DataSources ?? []).map(schemaTableOf),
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

  // -------------------------------------------------------------------------------------------------------------
  // Function links (legacy Edit Function Links, `ReportName.vb` EditDocumentLinks)
  // -------------------------------------------------------------------------------------------------------------

  /** D5 then the primary/child tables join the sources (`ReporTrack.vb:7689-7718`). */
  onFunctionAdded(event: { functionName: string; termOid: number }): void {
    if (
      this.readOnly() ||
      this.functions().some((f) => f.FunctionName === event.functionName) ||
      this.resolvingFunctions.has(event.functionName)
    ) {
      return;
    }
    this.resolvingFunctions.add(event.functionName);
    this.reportingService
      .resolveDocumentFunction(event.functionName, event.termOid, this.theData?.Name ?? '')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.resolvingFunctions.delete(event.functionName);
          if (result?.Message) {
            this.showEditorMessage(result.Message, [this.okButton()]);
          }
          if (!result?.Function) {
            this.functions.set([...this.functions()]);
            return;
          }
          this.functions.set([...this.functions(), { ...result.Function, ReportName: this.theData?.Name ?? '' }]);
          this.addSources([result.PrimarySource, result.ChildSource].filter((ds) => !!ds));
          this.markDefinitionChanged();
        },
        error: (error: unknown) => {
          this.resolvingFunctions.delete(event.functionName);
          this.functions.set([...this.functions()]);
          this.toastService.ErrorToast('Unable to link the function', DocumentDefinitionEditorComponent.serverText(error, ''));
        },
      });
  }

  onFunctionRemoved(fn: ReporTrackDocumentFunction): void {
    if (this.readOnly()) {
      return;
    }
    const remaining = this.functions().filter((f) => f !== fn && f.FunctionName !== fn.FunctionName);
    this.functions.set(remaining);
    const primarySource = (fn.PrimaryDataSource ?? '').trim();
    if (primarySource) {
      const stillLinked = remaining.some((f) => (f.PrimaryDataSource ?? '').trim() === primarySource);
      if (!stillLinked) {
        const ds = (this.theData?.DataSources ?? []).find((d) => schemaTableOf(d) === primarySource);
        if (ds) {
          this.theData = removeDataSource(this.theData, ds);
          const remainingKeys = new Set((this.theData.DataSources ?? []).map(schemaTableOf));
          this.sourceTrees.set(new Map([...this.sourceTrees()].filter(([k]) => remainingKeys.has(k))));
        }
      }
    }
    this.markDefinitionChanged();
  }

  onFocusChosen(event: { fn: ReporTrackDocumentFunction; focusOid: number; focusName: string }): void {
    this.reportingService
      .resolveDocumentFunction(event.fn.FunctionName ?? '', 0, this.theData?.Name ?? '', event.focusOid, event.focusName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.Message) {
            this.showEditorMessage(result.Message, [this.okButton()]);
          }
          const resolved = {
            ...event.fn,
            ...(result?.Function ?? {}),
            FocusOID: event.focusOid,
            FocusName: event.focusName,
            ReportName: this.theData?.Name ?? '',
          };
          // Focus entry functions resolve only once a focus is chosen (`ReportName.vb:560-583`) — add or replace.
          const exists = this.functions().some((f) => f.FunctionName === event.fn.FunctionName);
          this.functions.set(
            exists
              ? this.functions().map((f) => (f.FunctionName === event.fn.FunctionName ? resolved : f))
              : [...this.functions(), resolved]
          );
          this.addSources([result?.PrimarySource, result?.ChildSource].filter((ds) => !!ds));
          this.markDefinitionChanged();
        },
        error: (error: unknown) => {
          this.functions.set([...this.functions()]);
          this.toastService.ErrorToast('Unable to link the focus', DocumentDefinitionEditorComponent.serverText(error, ''));
        },
      });
  }

  /** "A focus must be chosen for <function>." (`ReportName.vb:891`). AB#1783061: Also checks pending Focus functions. */
  private focusGuard(): string {
    // Check linked functions for missing FocusOID (original validation)
    const missing = this.functions().find((f) => (f.FunctionName ?? '').startsWith('Focus') && !f.FocusOID);
    if (missing) {
      return `A focus must be chosen for ${missing.FunctionName}.`;
    }

    // AB#1783061: Check for pending Focus functions that haven't been resolved yet
    const pendingName = this.pendingFocusFunctions()[0]?.Name;
    if (pendingName) {
      return `A focus must be chosen for ${pendingName}.`;
    }

    return '';
  }

  // -------------------------------------------------------------------------------------------------------------
  // Editor strip
  // -------------------------------------------------------------------------------------------------------------

  /** Order by — RDE's dialog, sort-only (spec §9.13). */
  openOrderBy(): void {
    const ref = this.modalService.show(
      OrderByModalComponent,
      Utilities.getModalOptions<OrderByModalComponent>(
        { report: this.theData, trees: this.sourceTreeList(), readOnly: this.readOnly(), tempOid: this.tempOidFactory, sortOnly: true },
        'modal-lg modal-dialog-centered rde-order-by-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((report: ReporTrackReport) => {
      this.theData = report;
      this.markDefinitionChanged();
      this.loadSourceTrees();
    });
  }

  async openHeaderFooter(): Promise<void> {
    if (!(await this.ensureEditable())) {
      return;
    }
    await this.bridgeCall('rtd:command', { command: 'headerFooter' });
  }

  /** Prompts — none defined opens the dialog, otherwise the insert panel (prototype flow). */
  onPromptsClicked(): void {
    if (!this.prompts().length) {
      void this.openUserPrompts();
      return;
    }
    this.togglePanel('prompts');
  }

  async openUserPrompts(): Promise<void> {
    if (!(await this.ensureEditable())) {
      return;
    }
    const ref = this.modalService.show(
      UserPromptsModalComponent,
      Utilities.getModalOptions<UserPromptsModalComponent>(
        {
          prompts: this.prompts(),
          readOnly: this.readOnly(),
        },
        'modal-dialog-centered dde-user-prompts-dialog'
      )
    );
    ref.content?.saved
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((result: UserPromptsSaved) => void this.applyPrompts(result.prompts, result.renames, result.removedMergeNames));
  }

  private async applyPrompts(
    prompts: DocumentPrompt[],
    renames: { oldName: string; newName: string }[],
    removedMergeNames: string[]
  ): Promise<void> {
    const previous = this.prompts();
    try {
      for (const r of renames) {
        await this.bridge.request('rtd:renameMergeField', { oldName: r.oldName, newName: r.newName });
      }
    } catch (error) {
      this.toastService.ErrorToast('Unable to rename the prompt fields', DocumentDefinitionEditorComponent.errorText(error));
    }
    // A prompt cleared here that is still placed in the body is not refused: legacy's `DeletePrompt`
    // (`ReporTrack.vb:6562-6598`) deletes that Word field directly rather than blocking the save.
    for (const name of removedMergeNames) {
      try {
        await this.bridge.request('rtd:deleteMergeField', { name });
      } catch (error) {
        this.toastService.ErrorToast('Unable to remove the prompt field from the document', DocumentDefinitionEditorComponent.errorText(error));
      }
    }
    const hadNoPrompts = !this.prompts().length;
    this.theData = setPromptItems(this.theData, prompts, this.tempOidFactory);
    this.markDefinitionChanged();
    // A brand-new prompt (not carried over from a previous one by rename or left unchanged) is placed
    // into the body right away, the same as it already appears in the Prompts rail list — otherwise it
    // only exists in the definition until the user separately adds it to the layout, and a Save made
    // before that step effectively drops it (it is not yet a real MERGEFIELD in the document).
    const removedSet = new Set(removedMergeNames);
    const survivedNames = new Set<string>();
    previous.forEach((old) => {
      const oldName = promptMergeName(old);
      if (removedSet.has(oldName)) {
        return;
      }
      const renamed = renames.find((r) => r.oldName === oldName);
      survivedNames.add(renamed ? renamed.newName : oldName);
    });
    const newPrompts = prompts.filter((p) => !survivedNames.has(promptMergeName(p)));
    for (const p of newPrompts) {
      await this.insertMergeField(promptMergeName(p), false);
    }
    // First prompt added: open the insert panel so the user does not have to click Prompts again.
    if (hadNoPrompts && this.prompts().length && this.activePanel() !== 'prompts') {
      this.togglePanel('prompts');
    }
  }

  /**
   * "+ Add" a prompt — `MERGEFIELD Prompt_<n>_<text>`; prompts are allowed in every header/footer (U-6).
   * Legacy places a given prompt into the body once; re-clicking "+ Add" after that is a no-op there, so a
   * prompt already present live is refused here rather than stacking duplicate merge fields.
   */
  async insertPrompt(prompt: DocumentPrompt): Promise<void> {
    if (!(await this.ensureEditable())) {
      return;
    }
    const mergeName = promptMergeName(prompt);
    const present = await this.liveMergeFieldNames([mergeName]);
    if (present.has(mergeName)) {
      this.showEditorMessage(`Prompt ${prompt.promptNumber} has already been added to the document.`, [this.okButton()]);
      return;
    }
    await this.insertMergeField(mergeName, false);
  }

  private async findMergeFields(prefix: string): Promise<MergeFieldHit[]> {
    const reply = await this.bridge.request('rtd:findMergeFields', { prefix });
    return reply.hits ?? [];
  }

  /**
   * Which of these merge names are still present in the live document body — the Angular equivalent of
   * legacy's live `doc.MailMerge.Fields` re-scan (`ReporTrack.vb:3017-3036`, `CheckMergeFields`). The bridge has
   * no bulk "list all fields" call, so each distinct name is checked via the existing `findMergeFields` prefix
   * search (same mechanism already used for prompt-usage lookups). On a bridge error/timeout, fails open and
   * keeps the field rather than silently dropping a user's selection.
   */
  private async liveMergeFieldNames(mergeNames: string[]): Promise<Set<string>> {
    const unique = [...new Set(mergeNames.filter(Boolean))];
    const present = new Set<string>();
    await Promise.all(
      unique.map(async (name) => {
        try {
          const hits = await this.findMergeFields(name);
          if (hits.length) {
            present.add(name);
          }
        } catch {
          present.add(name);
        }
      })
    );
    return present;
  }

  /** Special field — allowed in letter and listing headers/footers (U-6, X-30). */
  async onSpecialField(field: DocumentSpecialField): Promise<void> {
    if (this.readOnly() || !(await this.ensureEditable())) {
      return;
    }
    const added = addSpecialField(this.theData, field, this.tempOidFactory);
    if (await this.insertMergeField(added.mergeName, false)) {
      this.theData = added.report;
      this.markDefinitionChanged();
    }
  }

  /**
   * The formula library's `+` row action — legacy `lstFormula_DoubleClick` → `UseFormula()` →
   * `UseFormulaLibraryData` (`FormulaLibrary.vb:1571-1634`, `:1267-1295`): inserts the formula's merge field
   * at the cursor, the same as the Fields panel's own Formulas category `+` (`onFieldChosen`, `kind: 'formula'`).
   * Unlike Report Definition, there is no separate canvas component to look up — `onFieldChosen` already lives
   * on this component, so the sidebar action is a direct call.
   */
  async onAddFormulaToCanvas(formula: ReporTrackFormula): Promise<void> {
    await this.onFieldChosen({ kind: 'formula', formula });
  }

  /**
   * The library's `+` row action for a collection — legacy's `UseFormulaLibraryData` overload for a
   * `SQLCC_CollSummary` (`ReporTrack.vb:4387-4389`, `:4445-4467`): inserts the matching `_COL` field's merge
   * field, the same item picking it from the Fields panel produces. `getColumnCollections` already scopes the
   * library's collections to the document's current sources, so the matching field is expected to already be
   * in the loaded source tree — resolved by name rather than rebuilding legacy's own schema/table parsing.
   */
  async onAddCollectionToCanvas(collection: SqlccCollSummary): Promise<void> {
    if (this.readOnly()) {
      return;
    }
    const name = (collection.CollectionName ?? '').toUpperCase();
    const match = flattenFields(this.sourceTreeList()).find((result) => (result.field.DisplayName ?? '').toUpperCase() === name);
    if (!match) {
      this.toastService.ErrorToast('Unable to add collection', `${collection.CollectionName ?? ''} was not found in this document's data sources.`);
      return;
    }
    await this.onFieldChosen({
      kind: 'field',
      sourceData: [fieldKey(match.field)],
      displayName: pickDisplayName({ source: match.source, sourcePath: match.sourcePath, fields: [match.field] }),
      lastField: match.field,
      hasMethod: !!match.field.HasMethod,
      sourcePath: match.sourcePath,
    });
  }

  /** Fields panel pick — data pair or formula pair, U-6 / U-7 rules first. */
  async onFieldChosen(choice: AddFieldChoice): Promise<void> {
    if (this.readOnly() || (choice.kind !== 'field' && choice.kind !== 'formula')) {
      return;
    }
    const visibility = this.visibility();
    if (choice.kind === 'field' && isCollectionPick({ displayName: choice.lastField?.DisplayName ?? choice.displayName })) {
      if (visibility.refuseCollections) {
        this.showEditorMessage(COLLECTION_LISTING_REFUSAL, [this.okButton()]);
        return;
      }
      if (visibility.warnCollections && !this.collectionWarned && !(await this.confirmCollectionWarning())) {
        return;
      }
      this.collectionWarned = true;
    }
    if (!(await this.ensureEditable())) {
      return;
    }
    if (choice.kind === 'formula') {
      const added = addFormulaField(this.theData, choice.formula, this.tempOidFactory);
      if (await this.insertMergeField(added.mergeName, visibility.rejectDataInHeaderFooter, FORMULA_FIELD_HEADER_REFUSAL)) {
        this.theData = added.report;
        this.markDefinitionChanged();
      }
      return;
    }
    const pick = {
      displayName: choice.displayName,
      rootDataSource: choice.sourcePath?.[choice.sourcePath.length - 1]?.DisplayName ?? '',
      sourceData: choice.sourceData,
      lastField: choice.lastField,
      hasMethod: choice.hasMethod,
      // A ⚙ field option: stored on the data item, and its suffix ends the merge-field name (`ReporTrack.vb:4320-4346`).
      rightClickCode: choice.rightClickCode,
      rightClickSourceSchemaTable: choice.rightClickSourceSchemaTable,
    };
    const mergeName = mergeFieldName(mergeItemDisplayName(pick));
    if (await this.insertMergeField(mergeName, visibility.rejectDataInHeaderFooter, DATA_FIELD_HEADER_REFUSAL)) {
      const added = addDataField(this.theData, pick, this.tempOidFactory);
      let sources = added.report.DataSources ?? [];
      (choice.sourcePath ?? []).forEach((ds) => (sources = addDataSource(sources, ds)));
      this.theData = { ...added.report, DataSources: sources };
      this.markDefinitionChanged();
    }
  }

  /** `rtd:insertMergeField`; a header/footer refusal shows the legacy text. Resolves true when inserted. */
  private async insertMergeField(name: string, rejectInHeaderFooter: boolean, refusal = ''): Promise<boolean> {
    try {
      const reply: RtdReply = await this.bridge.request('rtd:insertMergeField', { name, rejectInHeaderFooter });
      if (reply.type === 'rtd:rejected') {
        this.showEditorMessage(refusal || DATA_FIELD_HEADER_REFUSAL, [this.okButton()]);
        return false;
      }
      return true;
    } catch (error) {
      this.toastService.ErrorToast('Unable to insert the field', DocumentDefinitionEditorComponent.errorText(error));
      return false;
    }
  }

  private confirmCollectionWarning(): Promise<boolean> {
    return new Promise((resolve) =>
      this.showEditorMessage(COLLECTION_WINFORMS_WARNING, [this.cancelButton(), this.okButton()], (value) => resolve(value === 'OK'))
    );
  }

  /** Format date/time (`DateTimeFormat.vb`); the `\@` switches are written server-side by D3. */
  openFormatDateTime(): void {
    // One row per merge field — a field added twice is listed once (`ReporTrack.vb:2984`).
    const fields = dateTimeItems(this.theData)
      .map((i) => ({
        mergeName: mergeFieldName(i.DisplayName ?? ''),
        displayName: i.DisplayName ?? '',
        dataType: i.DataType ?? 0,
      }))
      .filter((f, i, all) => all.findIndex((o) => o.mergeName.toUpperCase() === f.mergeName.toUpperCase()) === i);
    if (!fields.length) {
      this.showEditorMessage('No date or time fields are defined to this report.', [this.okButton()]);
      return;
    }
    const ref = this.modalService.show(
      FormatDateTimeModalComponent,
      Utilities.getModalOptions<FormatDateTimeModalComponent>(
        { fields, defaultFields: this.defaultFields, documentName: this.theData?.Name ?? '', readOnly: this.readOnly() },
        'modal-lg modal-dialog-centered dde-format-date-time-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((list: WordField[]) => {
      this.defaultFields = list ?? [];
      this.markDefinitionChanged();
    });
  }

  async openLabelOptions(): Promise<void> {
    if (!(await this.ensureEditable())) {
      return;
    }
    const ref = this.modalService.show(
      LabelOptionsModalComponent,
      Utilities.getModalOptions<LabelOptionsModalComponent>(
        { chosenLabel: this.extras.ChosenLabel ?? null, readOnly: this.readOnly() },
        'modal-lg modal-dialog-centered dde-label-options-dialog'
      )
    );
    ref.content?.applied?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((label: ReporTrackDocumentLabel) => {
      this.extras = { ...this.extras, ChosenLabel: label };
      this.markDefinitionChanged();
      void this.applyPageGeometry().catch((e: unknown) =>
        this.toastService.ErrorToast('Unable to apply the label size', DocumentDefinitionEditorComponent.errorText(e))
      );
    });
  }

  async openEnvelopeOptions(): Promise<void> {
    if (!(await this.ensureEditable())) {
      return;
    }
    const ref = this.modalService.show(
      EnvelopeOptionsModalComponent,
      Utilities.getModalOptions<EnvelopeOptionsModalComponent>(
        {
          envelopeSize: this.extras.EnvelopeSize ?? '',
          height: this.extras.EnvelopeHeight ?? 0,
          width: this.extras.EnvelopeWidth ?? 0,
          readOnly: this.readOnly(),
        },
        'modal-lg modal-dialog-centered dde-envelope-options-dialog'
      )
    );
    ref.content?.applied
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((env: { envelopeSize: string; height: number; width: number }) => {
        this.extras = { ...this.extras, EnvelopeSize: env.envelopeSize, EnvelopeHeight: env.height, EnvelopeWidth: env.width };
        this.markDefinitionChanged();
        void this.applyPageGeometry().catch((e: unknown) =>
          this.toastService.ErrorToast('Unable to apply the envelope size', DocumentDefinitionEditorComponent.errorText(e))
        );
      });
  }

  /**
   * Protect (Q-4) — `rtd:protect` with a password. The password also goes onto the definition, so the save that follows
   * (`resolveProtection`) verifies it silently instead of asking again (§9.22). True once the page reports it protected.
   */
  async protectDocument(): Promise<boolean> {
    const password = await this.askPassword('Protect Document', 'Set a password to restrict editing; it is needed to unprotect later:');
    if (password === null) {
      return false;
    }
    const reply = await this.bridgeCall('rtd:protect', { password });
    if (!reply?.isProtected) {
      return false;
    }
    this.theData = { ...this.theData, ProtectPassword: password };
    this.markDefinitionChanged();
    return true;
  }

  /** Drives the Encrypt / Decrypt toggle and the Encrypted tag. */
  isEncrypted(): boolean {
    // AB#1793332: also true when the body is locked (encrypted/unsupported) — encryptionType is only set on
    // successful decryption, so a cancelled password prompt left it null while bodyLock carries the proof.
    return !!this.encryptionType || !!this.bodyLock();
  }

  /** Protected tag fallback for when the body is locked and the iframe can't report protection state. */
  isProtectedFromMetadata(): boolean {
    return !!this.bodyLock() && !!this.theData?.IsProtected;
  }

  /** The strip's Protect / Unprotect toggle: applied in the page, then saved at once — no Save click needed. */
  async toggleProtection(): Promise<void> {
    const protecting = !this.bridge.isProtected();
    if (this.readOnly() || this.saving() || !(await this.confirmSaveWithOtherChanges(protecting ? 'Protect' : 'Unprotect'))) {
      return;
    }
    const applied = protecting ? await this.protectDocument() : await this.promptUnprotect();
    if (!applied) {
      return;
    }
    const name = this.theData?.Name ?? '';
    await this.saveSecurityChange(
      protecting
        ? { header: 'Document Protected', secondary: `${name} is protected. Its password is needed to edit it.` }
        : { header: 'Protection Removed', secondary: `${name} can now be edited without a password.` }
    );
  }

  /**
   * The strip's Encrypt / Decrypt toggle: sets or removes the password to open and saves at once (D3 `EncryptionAction`)
   * — no Save click needed. Nothing changes here until the server has accepted it (`completeSave`).
   */
  async toggleEncryption(): Promise<void> {
    const name = this.theData?.Name ?? '';
    const action: DocumentEncryptionAction = this.isEncrypted() ? 'Decrypt' : 'Encrypt';
    if (this.readOnly() || this.saving() || !name || !(await this.confirmSaveWithOtherChanges(action))) {
      return;
    }
    const password =
      action === 'Encrypt' ? await this.askPassword('Encrypt Document', ENCRYPT_PROMPT, '', true) : await this.askCurrentOpenPassword(name);
    if (password === null) {
      return;
    }
    await this.saveSecurityChange(
      action === 'Encrypt'
        ? { header: 'Document Encrypted', secondary: `${name} now needs its password to open.` }
        : { header: 'Encryption Removed', secondary: `${name} now opens without a password.` },
      { action, password }
    );
  }

  /** Decrypt's check: the password this tab opened it with; a tab that lost it (reload) takes what is entered — D3 checks it again. */
  private async askCurrentOpenPassword(name: string): Promise<string | null> {
    const known = this.openPasswords.get(name);
    let errorText = '';
    for (;;) {
      const password = await this.askPassword('Decrypt Document', DECRYPT_PROMPT, errorText);
      if (password === null || known === null || password === known) {
        return password;
      }
      errorText = 'Password is not correct.';
    }
  }

  /** The toggles save the whole definition: with other edits still unsaved, the user agrees to save them too. */
  private confirmSaveWithOtherChanges(action: string): Promise<boolean> {
    if (!this.theForm.dirty) {
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) =>
      this.showEditorMessage(
        `${action} saves the document right away, including your other unsaved changes.\n\nDo you want to continue?`,
        [this.noButton(), this.yesButton()],
        (value) => resolve(value === 'Yes')
      )
    );
  }

  /** The toggles' own save — the Save checks and request, with the change's own success toast. */
  private async saveSecurityChange(toast: SecuritySave['toast'], encryption?: SecuritySave['encryption']): Promise<void> {
    this.closeEvent = 'Save';
    if (!(await this.guardSavable())) {
      return;
    }
    await this.persist(this.reportPayload(), false, false, { toast, encryption });
  }

  toggleFullScreen(): void {
    this.fullScreen.set(!this.fullScreen());
  }

  // -------------------------------------------------------------------------------------------------------------
  // Protection (U-4, legacy HandleProtection / SaveProtection)
  // -------------------------------------------------------------------------------------------------------------

  /** `HandleProtection` (`ReporTrack.vb:7458-7485`): confirm, then prompt — legacy clears the stored password first (`:7466-7468`), so unlocking always asks. */
  private async ensureEditable(): Promise<boolean> {
    if (this.readOnly()) {
      return false;
    }
    if (!this.bridge.isProtected()) {
      return true;
    }
    const yes = await new Promise<boolean>((resolve) =>
      this.showEditorMessage(UNPROTECT_PROMPT, [this.noButton(), this.yesButton()], (value) => resolve(value === 'Yes'))
    );
    return yes && (await this.promptUnprotect());
  }

  /** Unprotect — the strip's explicit form of `HandleProtection`: no "Remove protection?" confirm, straight to the password. */
  async unprotectDocument(): Promise<void> {
    if (!this.readOnly() && this.bridge.isProtected()) {
      await this.promptUnprotect();
    }
  }

  /** `GetProtectionPassword` loop (`MWord.vb:2379-2392`): prompt until the password unprotects; cancel stops. */
  private async promptUnprotect(): Promise<boolean> {
    let errorText = '';
    for (;;) {
      const password = await this.askPassword('Password Entry', 'Enter the protection password to unlock this document for editing:', errorText);
      if (password === null) {
        return false;
      }
      if (await this.tryUnprotect(password)) {
        return true;
      }
      errorText = 'Password is not correct.';
    }
  }

  private async tryUnprotect(password: string): Promise<boolean> {
    try {
      const reply = await this.bridge.request('rtd:unprotect', { password });
      const unprotected = reply.isProtected === false;
      if (unprotected) {
        this.markDefinitionChanged();
      }
      return unprotected;
    } catch {
      return false;
    }
  }

  private askPassword(title: string, prompt: string, errorText = '', confirm = false): Promise<string | null> {
    return new Promise((resolve) => {
      let entered: string | null = null;
      const ref = this.modalService.show(
        PasswordEntryModalComponent,
        Utilities.getModalOptions<PasswordEntryModalComponent>(
          { title, prompt, errorText, confirm },
          'modal-dialog-centered dde-password-dialog'
        )
      );
      ref.content?.entered?.pipe(take(1)).subscribe((value: string) => (entered = value));
      ref.onHidden?.pipe(take(1)).subscribe(() => resolve(entered));
    });
  }

  /** Check-only — never unprotects. A body the page cannot check (no hash, or no reply) is `unverified`. */
  private async checkProtectPassword(password: string): Promise<'valid' | 'invalid' | 'unverified'> {
    try {
      const reply = await this.bridge.request('rtd:checkProtectionPassword', { password }, 5000);
      if (reply.verifiable === false || typeof reply.valid !== 'boolean') {
        return 'unverified';
      }
      return reply.valid ? 'valid' : 'invalid';
    } catch {
      return 'unverified';
    }
  }

  /**
   * `SaveProtection` (`ReporTrack.vb:7435-7457`) → `GetProtectionPassword` (`MWord.vb:2361-2392`): the stored password
   * silently, else prompt until it verifies; protected → password onto the definition, else both cleared.
   * A password that cannot be verified blocks the save.
   */
  private async resolveProtection(report: ReporTrackReport): Promise<ReporTrackReport | null> {
    if (!this.bridge.isProtected()) {
      return { ...report, IsProtected: false, ProtectPassword: '' };
    }
    let password = report.ProtectPassword ?? '';
    let errorText = '';
    for (;;) {
      const result = await this.checkProtectPassword(password);
      if (result === 'valid') {
        return { ...report, IsProtected: true, ProtectPassword: password };
      }
      if (result === 'unverified') {
        this.toastService.ErrorToast('Cannot Save Document Definition', 'The protection password of this document cannot be verified.');
        return null;
      }
      const entered = await this.askPassword('Password Entry', SAVE_PASSWORD_PROMPT, errorText);
      if (entered === null) {
        return null;
      }
      password = entered;
      errorText = 'Password is not correct.';
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Export ▾ / Generate ▾ (D7 / D8)
  // -------------------------------------------------------------------------------------------------------------

  onExportSelected(event: Event): void {
    const key = (event as CustomEvent<string>).detail;
    this.exportMenuOpen.set(false);
    void this.requestGenerate(key === 'pdf' ? 'Pdf' : 'Word');
  }

  onGenerateSelected(event: Event): void {
    const key = (event as CustomEvent<string>).detail;
    this.generateMenuOpen.set(false);
    if (key === 'definition') {
      this.printDefinition();
    } else {
      void this.requestGenerate('View');
    }
  }

  /** Field guard → no-criteria warning → prompts (U-8) → D7 in the document viewer. */
  async requestGenerate(kind: 'View' | 'Word' | 'Pdf'): Promise<void> {
    if (this.outputDisabled()) {
      return;
    }
    // AB#1787845 — Word/Pdf are the Export ▾ outputs and need `RTKE`; `View` is Generate ▾ under the
    // form's own `RPTRK`. The guard stands on its own so a restored pill or a programmatic call can
    // never reach the generate path once the button is hidden.
    if (kind !== 'View' && !this.canExport()) {
      return;
    }
    // Sync against the live document first: fields deleted directly in the DevExpress editor are never
    // echoed back to theData.ReportItems, so hasAnyDocumentField on the raw cache gives a false positive.
    const liveData = await firstValueFrom(this.syncedReport());
    if (!hasAnyDocumentField(liveData)) {
      const noun = FIELD_GUARD_NOUN[this.documentStyle() as DocumentStyle] ?? 'document';
      this.showEditorMessage(`The ${noun} must contain at least one field.  Operation aborted.`, [this.okButton()]);
      return;
    }
    if (!hasSelectionCriteria(this.theData)) {
      const proceed = await new Promise<string>((resolve) =>
        this.showEditorMessage(
          NO_CRITERIA_WARNING,
          [
            this.cancelButton(),
            { text: 'Record selection', value: 'Criteria', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Generate anyway', value: 'Go', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
          (value) => resolve(value)
        )
      );
      if (proceed === 'Criteria' && this.activePanel() !== 'recordSelection') {
        this.togglePanel('recordSelection');
      }
      if (proceed !== 'Go') {
        return;
      }
    }
    const episodes = await this.askDocumentEpisodes();
    if (episodes === null) {
      return;
    }
    const answers = await this.collectPromptAnswers();
    if (answers === null) {
      return;
    }
    let body: string;
    try {
      body = await this.currentBody();
    } catch (error) {
      this.toastService.ErrorToast('Unable to read the document body', DocumentDefinitionEditorComponent.errorText(error));
      return;
    }
    const report = this.reportPayload();
    const request: DocumentGenerateRequest = {
      Document: DocumentDefinitionEditorService.buildDocument(report, this.currentExtras()),
      BodyDocxBase64: body,
      DefaultFields: this.defaultFields,
      // Unsaved display fields reach the preview's "Select Document to Display" (server reconciles them with the body).
      KeyFields: this.keyFields ?? [],
      OutputKind: kind,
      UserPrompts: answers,
      ...(episodes && {
        FunctionCode: episodes.functionCode,
        SelectedPatients: episodes.selectedPatients,
        UseRecordSelection: episodes.useRecordSelection,
        ...(episodes.selectionCriteria.length > 0 && { SelectionCriteria: episodes.selectionCriteria }),
      }),
    };
    this.openDocumentViewer(request, kind);
  }

  /**
   * `GetLetterParams` (`ReporTrack.vb:7954-8008`, run for every Generate/Print with a function link): the episodes to merge,
   * or the record selection instead. Resolves `undefined` when legacy asks nothing — no function link, a first function with
   * no code (`:7956-7957`) or a Seeker letter (`:8098`, `IsSeekerFunction` `:5701-5712`) — the choice on OK, or null on
   * Close (legacy then abandons the generate). Every linked function is offered, migrated to this client or not.
   * With no episodes dialog the document still runs on its record selection, so its "Ask when running" criteria are
   * prompted instead (`askRuntimeCriteria`).
   */
  private askDocumentEpisodes(): Promise<DocumentEpisodesChoice | null | undefined> {
    if (!documentNeedsEpisodes(this.functions())) {
      return this.askRuntimeCriteria();
    }
    const functionList = this.functions()
      .filter((f) => !!f.FunctionCode)
      .map((f) => ({ key: f.FunctionCode as string, text: f.FunctionName || (f.FunctionCode as string) }));
    const name = this.theData?.FriendlyName || this.theData?.Name || this.documentName();
    return new Promise((resolve) => {
      let chosen: DocumentEpisodesChoice | null = null;
      const modalOptions = Utilities.getModalOptions<DocumentEpisodesModalComponent>(
        {
          title: `ReporTrack Document - ${name}`,
          functionList,
          functionDetails: this.functions(),
          parameters: this.parameters(),
          initialSnapshot: { documentFunction: functionList[0].key },
        },
        'modal-dialog-centered dde-document-episodes-dialog'
      );
      // Legacy LetterEpisodes closes only on Cancel / X; an outside click must not drop the chosen episodes.
      modalOptions.ignoreBackdropClick = true;
      const ref = this.modalService.show(DocumentEpisodesModalComponent, modalOptions);
      ref.content?.confirmed?.pipe(take(1)).subscribe((value: DocumentEpisodesChoice) => (chosen = value));
      ref.onHidden?.pipe(take(1)).subscribe(() => resolve(chosen));
    });
  }

  /**
   * Legacy `Report_ReporTrack.CheckReport()` (`Report_ReporTrack.vb:2318-2375`), which `ReportRun.Compile` (`ReporTrack.vb:8171`)
   * runs for every document output: the "Selection Criteria - <name>" prompt for the "Ask when running" criteria, through
   * the Report Definition editor's run-time prompt. Only reached without an episodes dialog — chosen episodes replace the
   * criteria (`:8168-8169`), and a ticked "Use Record Selection Parameters" prompts inside that dialog. Resolves `undefined`
   * when nothing is asked, the answers as a record-selection choice on Run, or null on Cancel (the generate is abandoned).
   */
  private askRuntimeCriteria(): Promise<DocumentEpisodesChoice | null | undefined> {
    const parameters = this.parameters();
    if (!parameters.some((p) => p?.PromptForValues)) {
      return Promise.resolve(undefined);
    }
    const name = this.theData?.FriendlyName || this.theData?.Name || this.documentName();
    return new Promise((resolve) => {
      let chosen: DocumentEpisodesChoice | null = null;
      const ref = this.modalService.show(
        RuntimeCriteriaModalComponent,
        Utilities.getModalOptions<RuntimeCriteriaModalComponent>(
          { name, parameters },
          'modal-lg modal-dialog-centered dde-runtime-criteria-dialog'
        )
      );
      ref.content?.confirmed?.pipe(take(1)).subscribe(
        (answers: ReporTrackReportParameter[]) =>
          (chosen = { functionCode: '', useRecordSelection: true, selectedPatients: [], selectionCriteria: answers })
      );
      ref.onHidden?.pipe(take(1)).subscribe(() => resolve(chosen));
    });
  }

  /**
   * Generate-time prompts: legacy "Insert Text" (`UserPrompts.vb:76-117`) through the shared `cm-userprompts`.
   * Resolves the answers (blanks allowed), or null when the user cancels out of the dialog.
   */
  private async collectPromptAnswers(): Promise<Record<string, string> | null> {
    const prompts = this.prompts();
    if (!prompts.length) {
      const hits = await this.findMergeFields('Prompt_').catch(() => [] as MergeFieldHit[]);
      if (hits.length) {
        await new Promise<void>((resolve) => this.showEditorMessage('No Prompt Data Is Set.', [this.okButton()], () => resolve()));
      }
      return {};
    }
    return this.askPromptAnswers(prompts.map((p) => p.text), {});
  }

  private askPromptAnswers(labels: string[], current: Record<string, string>): Promise<Record<string, string> | null> {
    return new Promise((resolve) => {
      let saved: Record<string, string> | null = null;
      const ref = this.modalService.show(
        UserpromptsComponent,
        Utilities.getModalOptions<UserpromptsComponent>(
          { title: 'Insert Text', prompts: labels, functionCode: this.functionCode, answers: current },
          'change-password-modal'
        )
      );
      ref.content?.save?.pipe(take(1)).subscribe((value: Record<string, string>) => (saved = value ?? {}));
      ref.onHidden?.pipe(take(1)).subscribe(() => resolve(saved));
    });
  }

  /** The shared document viewer, `kind=definition` (the report-compile-viewer precedent): it posts D7 and follows the job. */
  private openDocumentViewer(request: DocumentGenerateRequest, kind: 'View' | 'Word' | 'Pdf'): void {
    const user = this.authenticationService.getUser();
    const name = request.Document?.Report?.Name ?? '';
    const storageKey = `document-definition-generate-${name}-${Date.now()}`;
    localStorage.setItem(storageKey, JSON.stringify({ documentName: name, request, reportStyle: this.documentStyle() }));
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    const params = new URLSearchParams({
      name,
      kind: 'definition',
      functionCode: this.functionCode,
      userId: user?.OID?.toString() ?? '',
      sessionID: user?.SessionID?.toString() ?? '',
      type: 'ReporTrack Document',
      outputOption: kind === 'Pdf' ? 'pdf' : kind === 'Word' ? 'word' : '',
      storageKey,
    });
    window.open(`${baseHref}#/document-viewer?${params.toString()}`, '_blank');
  }

  /** D8 — Document / Label / Envelope / Listing definition (`Report_ReporTrack.vb:2393-2453`), downloaded. */
  printDefinition(): void {
    if (!this.confirmed()) {
      return;
    }
    const style = this.documentStyle() as DocumentStyle;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Sync live document state before building the payload so deleted fields don't appear in the definition.
    void firstValueFrom(this.syncedReport()).then((liveData) => {
      if (!hasAnyDocumentField(liveData)) {
        this.spinner.hide();
        const noun = FIELD_GUARD_NOUN[this.documentStyle() as DocumentStyle] ?? 'document';
        this.showEditorMessage(`The ${noun} must contain at least one field.  Operation aborted.`, [this.okButton()]);
        return;
      }
      this.reportingService
        .getDocumentDefinitionPrint(
          DocumentDefinitionEditorService.buildDocument(
            DocumentDefinitionEditorService.buildReportPayload(liveData, this.surfacedValues()),
            this.currentExtras()
          ),
          DEFINITION_MODE[style]
        )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.spinner.hide();
          if (!result?.Content) {
            this.showEditorMessage(result?.Message || 'No Data', [this.okButton()]);
            return;
          }
          const blob = new Blob([base64ToBytes(result.Content)], { type: 'application/octet-stream' });
          saveAs(blob, result.FileName || `${this.theData?.Name ?? 'Document'} Definition.docx`);
        },
        error: (error: unknown) => {
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to produce the definition', DocumentDefinitionEditorComponent.serverText(error, ''));
        },
      });
    });
  }

  // -------------------------------------------------------------------------------------------------------------
  // Save / Save as / Save & close / Cancel (spec §9.21, §5.2)
  // -------------------------------------------------------------------------------------------------------------

  onFooterSave(saveAndClose: boolean | null): void {
    if (saveAndClose !== null) {
      void this.saveForm(saveAndClose);
    }
  }

  onCancel(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    if (this.readOnly() || this.saving() || !this.theData) {
      return;
    }
    this.closeEvent = 'Save';
    if (!(await this.guardSavable())) {
      return;
    }
    await this.persist(this.reportPayload(), saveAndClose, false);
  }

  async saveAs(): Promise<void> {
    if (this.readOnly() || this.saving() || !this.theData) {
      return;
    }
    this.closeEvent = 'Save';
    if (!(await this.guardSavable())) {
      return;
    }
    const ref = this.modalService.show(
      SaveAsModalComponent,
      Utilities.getModalOptions<SaveAsModalComponent>(
        {
          currentName: this.theData.Name ?? '',
          reportOid: this.theData.OID ?? 0,
          caption: 'Save Document As',
          title: 'Save Document As',
          nameLabel: 'Document Name',
          viewNameWarning: false,
        },
        'modal-dialog-centered report-definition-save-as-dialog'
      )
    );
    ref.content?.named?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((newName: string) => {
      const surfaced = this.surfacedValues();
      const oldName = this.theData.Name ?? '';
      const payload = DocumentDefinitionEditorService.buildSaveAsReport(this.reportPayload(), newName);
      const warning = ReportDefinitionEditorService.saveAsCarryOverMessage(
        oldName,
        newName,
        surfaced.FriendlyName,
        surfaced.Tracer,
        surfaced.Comments
      );
      if (!warning) {
        void this.persist(payload, false, true);
        return;
      }
      this.showEditorMessage(warning, [this.okButton()], () => void this.persist(payload, false, true));
    });
  }

  /** Name confirmed, controls valid, focus links complete, `_COL` warning acknowledged (U-7). */
  private async guardSavable(): Promise<boolean> {
    if (!this.confirmed()) {
      this.submittedInvalid = true;
      this.nameGateError.set(this.nameValue() ? 'Confirm the document name before saving.' : 'Required');
      this.toastService.genericToast('Cannot Save Document Definition', 'Confirm the document name first.', 'error');
      return false;
    }
    this.invalidTabAndFields.clear();
    updateFormValidity(this.theForm);
    if (this.theForm.invalid) {
      this.processInvalidSave(DocumentDefinitionEditorSections, true, null, false, 'Cannot Save Document Definition');
      return false;
    }
    const focus = this.focusGuard();
    if (focus) {
      this.functionLinksSubmitted.set(true);
      // AB#1783061: Show toast message instead of blocking modal for focus validation
      this.toastService.genericToast('Cannot Save form', 'One or more problems found', 'error');
      return false;
    }
    if (this.visibility().warnCollections && hasCollectionItems(this.theData) && !(await this.confirmCollectionWarning())) {
      return false;
    }
    if (!this.bridge.ready()) {
      this.toastService.ErrorToast('Cannot Save Document Definition', 'The document editor is still loading.');
      return false;
    }
    // Same field guard as `requestGenerate`/`openSchedule`. Checked on every save, not just on first
    // creation, so clearing the last field and saving again still catches it.
    const fieldError = await this.scheduleFieldError();
    if (fieldError) {
      this.toastService.ErrorToast('Unable to save the document', fieldError);
      return false;
    }
    this.submittedInvalid = false;
    return true;
  }

  /** Access log BEFORE the request (CF-034); a Save as logs Create as its own entry. */
  private async persist(
    report: ReporTrackReport,
    saveAndClose: boolean,
    isSaveAs: boolean,
    security?: SecuritySave
  ): Promise<void> {
    const encryption = security?.encryption;
    const protectedReport = await this.resolveProtection(report);
    if (!protectedReport) {
      return;
    }
    // A password-encrypted body is re-encrypted by D3 with its password to open (legacy Word keeps it on save). The
    // source name's password — for a Save As too; asked again only when this tab no longer has it (page reloaded).
    // A strip Encrypt / Decrypt (`encryption`) brings its own password: the new one, or the current one D3 opens it with.
    let encryptionPassword = encryption?.password;
    if (!encryption && this.encryptionType) {
      const sourceName = this.theData?.Name ?? '';
      const password =
        this.openPasswords.get(sourceName) ?? (await this.askPassword('Password', `${OPEN_PASSWORD_PROMPT}\n${sourceName}`));
      if (password === null) {
        return;
      }
      encryptionPassword = password;
    }
    let body: string;
    try {
      body = await this.currentBody();
    } catch (error) {
      this.toastService.ErrorToast('Unable to save the document', DocumentDefinitionEditorComponent.errorText(error));
      return;
    }
    let action: AccessLogAction;
    if (isSaveAs) {
      this.formState = undefined;
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, protectedReport, undefined, true);
      action = AccessLogAction.Create;
    } else {
      action = this.logAccessOnSave(protectedReport);
    }
    const request: DocumentSaveRequest = {
      Document: DocumentDefinitionEditorService.buildDocument(protectedReport, this.currentExtras()),
      BodyDocxBase64: body,
      KeyFields: isSaveAs ? this.keyFields.map((f) => ({ ...f, ReportName: `${protectedReport.Name}_KEYFIELDS` })) : this.keyFields,
      DefaultFields: isSaveAs
        ? this.defaultFields.map((f) => ({ ...f, ReportName: `${protectedReport.Name}_DEFAULTFIELDS` }))
        : this.defaultFields,
      OldOid: isSaveAs ? 0 : (this.theData.OID ?? 0),
      ConfirmedWarnings: false,
      ConcurrencyToken: isSaveAs ? null : this.concurrencyToken,
      ConflictResolution: 'None',
      SaveAsFromOid: isSaveAs ? (this.theData.OID ?? 0) : 0,
      ...(encryptionPassword !== undefined && { EncryptionPassword: encryptionPassword, EncryptionType: this.encryptionType }),
      ...(encryption && { EncryptionAction: encryption.action }),
    };
    // Set only once the request goes out, so no early exit above can leave it for a later save.
    this.securitySaveToast = security?.toast ?? null;
    this.saving.set(true);
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.submitSave(request, saveAndClose, isSaveAs, action);
  }

  private submitSave(request: DocumentSaveRequest, saveAndClose: boolean, isSaveAs: boolean, action: AccessLogAction): void {
    this.editorService
      .save(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.Conflict) {
            this.stopSaving();
            this.showConflict(result.Conflict, request, saveAndClose, action);
            return;
          }
          if (result?.ConfirmationMessage) {
            this.spinner.hide();
            this.showEditorMessage(result.ConfirmationMessage, [this.noButton(), this.yesButton()], (value) => {
              if (value === 'Yes') {
                this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
                this.submitSave({ ...request, ConfirmedWarnings: true }, saveAndClose, isSaveAs, action);
                return;
              }
              this.saving.set(false);
            });
            return;
          }
          if (!result?.Saved) {
            this.stopSaving();
            this.toastService.ErrorToast(
              'Unable to save the document',
              result?.Message || `${request.Document?.Report?.Name ?? ''} has NOT been saved.`
            );
            return;
          }
          this.completeSave(request, result, saveAndClose, isSaveAs, action);
        },
        error: (error: unknown) => {
          this.stopSaving();
          this.toastService.ErrorToast(
            'Unable to save the document',
            DocumentDefinitionEditorComponent.serverText(error, `${request.Document?.Report?.Name ?? ''} has NOT been saved.`)
          );
        },
      });
  }

  private stopSaving(): void {
    this.saving.set(false);
    this.spinner.hide();
  }

  /** §5.2 — Save as new · Overwrite (only when `CanOverwrite`) · Keep editing. New wording (Q-17). */
  private showConflict(conflict: DocumentSaveConflict, request: DocumentSaveRequest, saveAndClose: boolean, action: AccessLogAction): void {
    const name = request.Document?.Report?.Name ?? '';
    let message: string;
    if (conflict.Kind === 'Locked') {
      message = `${conflict.HeldBy || 'Record currently being processed by another user.'}\n\n${name} cannot be overwritten while it is open in another session.`;
    } else if (conflict.Kind === 'Missing') {
      message = `${name} no longer exists. It was deleted or renamed by another user.`;
    } else {
      message = `${name} was changed by ${conflict.ChangedBy || 'another user'} at ${conflict.ChangedAt || 'an unknown time'} after you opened it.`;
    }
    const buttons = [
      { text: 'Keep editing', value: 'Keep', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Save as new', value: 'SaveAs', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ];
    if (conflict.CanOverwrite) {
      buttons.push({ text: 'Overwrite', value: 'Overwrite', buttonType: MessageButtonType.primary, action: MessageAction.save });
    }
    this.showEditorMessage(message, buttons, (value) => {
      if (value === 'Overwrite' && conflict.CanOverwrite) {
        this.saving.set(true);
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
        this.submitSave({ ...request, ConflictResolution: 'Overwrite' }, saveAndClose, false, action);
      } else if (value === 'SaveAs') {
        void this.saveAs();
      }
    });
  }

  private completeSave(
    request: DocumentSaveRequest,
    result: DocumentSaveResult,
    saveAndClose: boolean,
    isSaveAs: boolean,
    action: AccessLogAction
  ): void {
    this.afterAccessLoggedSave(action);
    // Captured before `theData` below is overwritten with the post-save identity: a first save (no real OID
    // yet) adds a row the list has never seen. A rename is flagged separately, at the point it actually
    // commits (`renameDocument`) — renames never reach `completeSave` for documents (a dedicated endpoint),
    // so this only needs to catch "brand new" vs. a plain in-place edit (data sources/fields/formulas —
    // nothing the list displays).
    const wasNew = !((this.theData?.OID ?? 0) > 0);
    const name = request.Document?.Report?.Name ?? '';
    if (request.EncryptionAction === 'Decrypt') {
      // Stored plain now: no password to open, and the body goes back to the pill state.
      this.openPasswords.forget(name);
      this.encryptionType = null;
    } else if (request.EncryptionPassword !== undefined) {
      // The server accepted it (it refuses a wrong one), so it opens the saved — or Save As — template; a Save As
      // carries the in-memory body to the new name, as a rename does.
      this.openPasswords.move(this.theData?.Name ?? '', name);
      this.openPasswords.set(name, request.EncryptionPassword);
      this.encryptionType ??= 'Strong'; // A strip Encrypt: D3's default type for a newly encrypted body.
    }
    // The landing's cached rows no longer match the server for a brand-new/duplicated document (a row the
    // list has never seen) or a Tracer edit (a list-visible column, AB#1779232). A plain in-place save of
    // data sources, fields, or formulas changes nothing the list displays, so it must NOT force a refetch
    // on the next pill switch.
    const tracerChanged = (this.theData?.Tracer ?? '') !== (request.Document?.Report?.Tracer ?? '');
    if (wasNew || isSaveAs || tracerChanged) {
      this.reportingService.markReportDocumentListStale();
    }
    if (result.Document?.Report) {
      // The save response echoes the parameters WITHOUT their derived `DataType` (the server computes it on load
      // only), so adopting it raw turned every date criterion's run-time prompt into a plain text box until the
      // next full reload. Carry each type over from what was just sent.
      const report = result.Document.Report;
      this.applyDocument(
        {
          ...result.Document,
          Report: { ...report, Parameters: carryParameterDataTypes(report.Parameters, request.Document?.Report?.Parameters) },
        },
        result.ConcurrencyToken
      );
    } else {
      this.theData = { ...request.Document.Report, OID: result.OID, LastUpdate: result.LastUpdate, LockID: 0 };
      this.concurrencyToken = result.ConcurrencyToken ?? null;
      this.refreshDerivedState();
    }
    this.keyFields = request.KeyFields;
    this.defaultFields = request.DefaultFields;
    this.theForm.markAsPristine();
    this.isDirty = false;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    this.updateIdentity(name);
    this.stopSaving();
    if (wasNew || isSaveAs || tracerChanged) {
      this.reportingService.reportDocumentListDirty.set(true);
    }
    // CF-004 — 4th arg null for the toast; the entry was posted before the request (CF-034).
    const toast = this.securitySaveToast ?? { header: 'Save Success!', secondary: 'Document Definition Saved Successfully' };
    this.securitySaveToast = null;
    // AB#1789014 — when the schedule panel is open, show the doc-saved toast now and hand off to the
    // schedule prompt instead of letting afterSuccessfulSave navigate (Save & Close / Cancel paths).
    if (this.activePanel() === 'schedule' && !isSaveAs) {
      this.toastService.successToast(toast.header, toast.secondary);
      if (!saveAndClose) {
        this.saveDataToSessionStorage();
      }
      this.promptScheduleAfterSave(saveAndClose || this.closeEvent === 'Cancel');
    } else {
      this.afterSuccessfulSave(true, !saveAndClose, false, null, toast);
      if (!saveAndClose) {
        this.saveDataToSessionStorage();
      }
    }
    if (isSaveAs) {
      this.theForm.patchValue({ FriendlyName: '', Tracer: '', Comments: '' }, { emitEvent: false });
      this.refreshDerivedState();
    }
  }

  /**
   * AB#1789014 — After a successful document save with the schedule panel open, ask the user
   * whether to also save the schedule.
   *
   * "Schedule Report": validates the schedule form; if invalid surfaces errors and stays on screen;
   *   if valid, triggers the async schedule save (child handles its own close via closeSidebarEvent),
   *   then closes the pill when closeAfter is true.
   * "Cancel": discards any unsaved schedule content by closing the panel; closes the pill when closeAfter is true.
   */
  private promptScheduleAfterSave(closeAfter: boolean): void {
    this.showEditorMessage(
      'Document definition saved. Do you want to proceed further to schedule the report?',
      [
        { text: 'Schedule Report', value: 'ScheduleReport', buttonType: MessageButtonType.primary, action: MessageAction.save },
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ],
      (value) => {
        const scheduleRef = this.scheduleReportRef();
        if (value === 'ScheduleReport' && scheduleRef) {
          scheduleRef.markScheduleTouched();
          if (!scheduleRef.isSchedulePanelValid()) {
            return; // validation errors now visible; stay on screen
          }
          if (closeAfter) {
            // Close the pill only after the schedule save actually succeeds.
            const sub = scheduleRef.scheduled.subscribe(() => {
              sub.unsubscribe();
              this.cleanupPage(this.theData?.LockID ?? 0);
              void this.router.navigate([this.getReturnRoute()]);
            });
          }
          scheduleRef.onScheduleGraph(); // async; panel closes via (closeSidebarEvent)="closePanel()" on success
          return;
        }
        // "Cancel": discard unsaved schedule, close the panel.
        this.closePanel();
        if (closeAfter) {
          this.cleanupPage(this.theData?.LockID ?? 0);
          void this.router.navigate([this.getReturnRoute()]);
        }
      }
    );
  }

  private updateIdentity(name: string): void {
    const route = `/reporting/document-definition-editor/${this.functionCode}/${encodeURIComponent(name)}`;
    this.updateMyFooter({ description: name, route, componentKey: `${this.functionCode}|DOC|${name}` });
    this.location.replaceState(route);
  }

  // -------------------------------------------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------------------------------------------

  private surfacedValues(): SurfacedReportFields {
    const raw = this.theForm.getRawValue() as SurfacedReportFields;
    return {
      Name: this.theData?.Name ?? raw.Name ?? '',
      FriendlyName: raw.FriendlyName ?? '',
      Tracer: raw.Tracer ?? '',
      Comments: this.prepCommentForSave(raw.Comments ?? '') ?? '',
    };
  }

  private reportPayload(): ReporTrackReport {
    return DocumentDefinitionEditorService.buildReportPayload(this.theData, this.surfacedValues());
  }

  private currentExtras(): DocumentExtras {
    return { ...this.extras, Functions: this.functions() };
  }

  markDefinitionChanged(): void {
    this.theForm.markAsDirty();
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
    this.refreshDerivedState();
    this.saveDataToSessionStorage();
  }

  nextTempOid(): number {
    this.tempOid -= 1;
    return this.tempOid;
  }

  /**
   * Re-seeds the temp-OID counter below every identifier already present in `report` — load / restore's
   * missing half of `ensureItemIdentity`. `tempOid` is a plain instance field, never part of the persisted
   * pill state; a pill that still carries unsaved items (negative OIDs minted before the pill was switched
   * away from) restores those OIDs verbatim via `ensureItemIdentity` (it only fills in an OID that is 0 —
   * never re-seeds the counter from what is already there). On a component instance whose `tempOid` is still
   * at its initial 0, the very next `nextTempOid()` call then mints an OID that COLLIDES with one already in
   * `ReportItems` — two items end up sharing one OID, and identity lookups by OID (plain `Array.find`/`filter`)
   * silently resolve to whichever of the two comes first in the array, pairing a label with a stale,
   * unrelated item's data. See the identical fix in `report-definition-editor.component.ts`.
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

  private async bridgeCall(type: string, payload: object): Promise<RtdReply | null> {
    try {
      return await this.bridge.request(type, payload);
    } catch (error) {
      this.toastService.ErrorToast('The document editor did not respond', DocumentDefinitionEditorComponent.errorText(error));
      return null;
    }
  }

  showEditorMessage(
    message: string,
    buttons: { text: string; value: string; buttonType: MessageButtonType; action: MessageAction }[],
    onClose?: (value: string) => void
  ): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>({ title: 'Midas', message, icon: MessageIcon.warning, responseButtons: buttons }, 'message-dialog')
    );
    // CF-008 — `value` is unset on a dismiss; callers act only on their affirmative value.
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => onClose?.(ref?.content?.value));
  }

  private okButton() {
    return { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save };
  }

  private cancelButton() {
    return { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close };
  }

  private yesButton() {
    return { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save };
  }

  private noButton() {
    return { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close };
  }

  private static serverText(error: unknown, fallback: string): string {
    const body = (error as HttpErrorResponse)?.error;
    return typeof body === 'string' && body.trim() ? body : fallback;
  }

  private static errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error ?? '');
  }
}
