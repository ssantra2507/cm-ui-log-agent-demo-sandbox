import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  EffectRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import _cloneDeep from 'lodash/cloneDeep';
import moment from 'moment';
import { CommonModule, Location } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  AccessLogAction,
  DictTerm,
  EpisodeLUResults,
  FileDictTerm,
  InfectionControl,
  InfectionControlResult,
  InfectionControlSiteParameter,
  MicrobiologyResults,
  MicrobiologyResultsOrganisms,
  MidasFunctions,
  PatLUResultsEncounter,
  ReporTrackDocumentListQuery,
  RuleAction,
  RuleEvent,
  Surgery,
} from 'projects/cm-midas-api';
import { catchError, filter, firstValueFrom, map, of, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import {
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import {
  GetInfectionControlTabReference,
  InfectionControlStorageEntity,
  InfectionControlTabHeaders,
  InfectionControlTabs,
} from 'src/cm-model/infection-control';
import { InfectionEpisodeFromMicrobiologyNavParams } from 'src/cm-model/microbiology';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  InfectionControlService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { InfectionCommentsModalComponent } from './infection-comments-modal/infection-comments-modal.component';
import { EMPTY_DICT_ENTRY, InfectionCtrlRowBuilders } from './infection-ctrl-row-builders';
import { InfectionGeneralComponent } from './general/general.component';
import { InfectionPhysicianComponent } from './physician/physician.component';
import { InfectionOrganismsComponent } from './organisms/organisms.component';
import { InfectionPriorConditionsComponent } from './prior-conditions/prior-conditions.component';
import { InfectionMicrobiologyResultsComponent } from './microbiology-results/microbiology-results.component';
import { InfectionCtrlTestIds } from './infection-ctrl.testids';

const INFECTION_CTRL_COMMENTS_SECURE_FIELD = 'INFECTIONCONTROL.COMMENTS';
const NO_ROW_EXPANDED: expandRowDetail = { ID: -1, Status: false };

@Component({
  standalone: true,
  selector: 'cm-infection-ctrl',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    TypeaheadModule,
    BsDatepickerModule,
    TooltipModule,
    InfectionGeneralComponent,
    InfectionPhysicianComponent,
    InfectionOrganismsComponent,
    InfectionPriorConditionsComponent,
    InfectionMicrobiologyResultsComponent,
    GenerateDocumentsComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './infection-ctrl.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./infection-ctrl.component.scss'],
})
export class InfectionCtrlComponent
  extends ModuleComponent<InfectionControl, InfectionControlStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** Test IDs for e2e testing */
  public readonly testIds = InfectionCtrlTestIds;

  /** row builders shared with the tab children */
  public rowBuilders: InfectionCtrlRowBuilders;
  /** site parameter driving the two-tier entry model */
  public siteParameter: InfectionControlSiteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };
  /** linked surgery OID (0 = no surgery linked) */
  public surgeryOID: number = 0;
  /** hasProcs mirrors legacy `bHasProcs` — the encounter-procedure lookup returned at least one row.
   *  A false value makes the encounter-procedure grid read-only even in Entry mode (InfectionCtrl.vb:3193). */
  public hasProcs: boolean = false;
  /** lock held on the linked surgery record — released on EVERY exit path */
  public surgeryLockID: number = 0;
  /** patient status OID copied from the linked surgery — an NNIS input */
  public patientStatusOID: number = 0;
  /** Last-known-valid DateOfOnset (legacy `msOnsetDate`, InfectionCtrl.vb:3843) — an invalid entry
   *  reverts to THIS, not to the Surgery Date. Seeded from the loaded record in onAssignedField()
   *  and refreshed on every subsequent valid edit (validateOnsetDate's `else` branch). Deliberately
   *  NOT captured on `(onfocus)`: `cm-date`'s calendar-picker button drives `bsValue` directly
   *  (date.component.html:51-60) and its `(focusout)` force-blurs the input (date.component.html:38),
   *  so focus/blur can fire more than once per edit — an onfocus-based snapshot could capture the
   *  already-invalid value moments before blur reads it, silently defeating the revert. */
  private lastValidOnsetDate = '';
  /** Last-known-valid Physician.DateOfSurgery (legacy `msSurgDate`, InfectionCtrl.vb:3853) —
   *  symmetric with lastValidOnsetDate above. */
  private lastValidSurgeryDate = '';
  /** comments side panel — `sidebarEnabled` itself lives on ModuleComponent (shared with the document
   *  side panel); re-declaring it here would shadow the base field. */
  public hasOldComments: boolean = false;
  public lastCommentStatus: boolean = false;
  /** document list side panel. Its open state is tracked SEPARATELY from `sidebarEnabled` (which this
   *  form uses for the comments panel): the two panels share one slot in the shell, so both states are
   *  needed to close one when the other opens. */
  public documentSidebarEnabled: boolean = false;
  public lastDocumentStatus: boolean = false;
  /** A document row left invalid in the side panel — remembered so a pill switch restores the block. */
  public isInvalidDocSidebar: boolean = false;
  /** Re-declared from ModuleComponent only to seed it: the tool-bar label reads it before the first
   *  count comes back, and the base field is left undefined ("Document list (undefined)"). */
  public documentLength: number = 0;
  /** The document list is keyed by the ENTRY function code: an episode opened read-only (`II`) must
   *  still list the documents that were generated against `IE`. */
  public functionCodeDocumentList: MidasFunctions;
  /** Refreshes the tool-bar count whenever the side panel reports the list changed. */
  private countEffect: EffectRef;
  /** Guards registerForSidebarComments against subscribing twice: a second subscription replays the
   *  current sidebar status/value and re-dirties Comments right after a save marks the form pristine. */
  private commentsSidebarRegistered: boolean = false;
  /** form-array reset guard */
  public resettingForm = false;
  /** Selected organism row handed DOWN to the Organisms / Antimicrobial tab. Written only while restoring
   *  the pill (initializePageTracking(), before the first render) and deliberately kept separate from
   *  `currentOrganismIndex`: this one is a template binding, so letting the child's own
   *  `(selectedOrganismIndexChanged)` update it would change an already-checked binding from inside change
   *  detection (NG0100). */
  public restoredOrganismIndex: number = -1;
  /** Live selected organism row reported by that tab — the value `getDataToStore()` persists. */
  private currentOrganismIndex: number = -1;
  /** Drives <sympl-tabs active-index>. Computed once in ngOnInit (before first render) from the
   *  restored pill state, so the tab strip mounts directly on the right tab instead of flashing
   *  General first and then jumping — see getInitialActiveTabIndex() below for the precedence rules. */
  public initialActiveTabIndex = signal(0);
  /** Index of the tab sympl-tabs last reported as selected — see selectedTabWithInfo. Seeded with the
   *  tab the strip mounts on (initialActiveTabIndex) so its own initial-load emit is not a "change". */
  private lastSelectedTabIndex: number = 0;
  /** Expanded-row state for the General tab's Agency / Predisposing Treatment grids and the Prior
   *  Conditions tab's Preop Antimicrobials grid — these three tabs build their FormArrays here
   *  (buildArray(), not a child-owned populate effect like Organisms), so this is where an invalid
   *  row's expand state has to be (re)derived on every load/reload, same reasoning as Organisms'
   *  `expandedRowIndex` in `organisms.component.ts`. Bound down via `[agencyExpandedRow]` etc. in the
   *  template — without it, a row that arrives invalid from a restored/reloaded model has no way to
   *  surface itself; the same gap Microbiology's Organisms grid had for the destroy/recreate case. */
  public agencyExpandedRow = signal<expandRowDetail>(NO_ROW_EXPANDED);
  public treatmentExpandedRow = signal<expandRowDetail>(NO_ROW_EXPANDED);
  public preopExpandedRow = signal<expandRowDetail>(NO_ROW_EXPANDED);
  /** utils — date/time helpers (ModuleComponent exposes Utilities statically only, so hold an instance). */
  public utils: Utilities = new Utilities();
  public saveAndClose: boolean;
  /** SaveOnly configuration value: 1 = Save only (don't close), null = Save & Close */
  public saveOnly: number | null;
  /** Tracks whether the initial Create access log has already been recorded. */
  public formState: string;
  /** attachments modal reference */
  public attachModalRef;
  /** modal reference for the Infection Comments read-only popup */
  public infectionCommentsRef;
  /** seed rows for the `cm-dictionarymultr` multi-selects — the control owns its own form array and
   *  rebuilds it whenever `parentArray` changes (Q1 documented default). */
  public multiSelectData: { RiskFactors; Diagnostics; Implants } = {
    RiskFactors: [],
    Diagnostics: [],
    Implants: [],
  };
  /** dependent-grid registration used by setInquiryMode/enableDependantGrids */
  public gridData = [
    { tab: 'Organisms', grid: 'Organisms' },
    { tab: 'Physician', grid: 'Procedures' },
    { tab: 'Physician', grid: 'EncounterProcedures' },
  ];
  /** User Fields tab state */
  /** User Fields render gate - opened before assignFields() once ExtScreenData is loaded. */
  public loadedUserFields = false;
  public renderedUF: boolean = false;
  public storedRenderedUf: boolean;
  public hasMandatory: boolean;
  public isInvalidUF: boolean = false;
  public hasMandatoryUserFields: boolean;
  public handleInlineOnSave: boolean = false;

/** Route/episode context the Generate documents tool passes to the document lookups. */
  public moduleInfo: ModuleInfo;
  /** Which entry of the Generate documents menu was picked ('singleDocument' | 'groupDocument').
   *  Non-null means a save is running on behalf of that menu entry and must open the lookup when it
   *  succeeds — legacy always saves the episode before generating, so the document has data to merge. */
  public documentGenerateSelected: string = null;
  /** The Generate documents tool button — the lookup is opened on it AFTER the save completes. */
  private generateDocumentsComponent = viewChild(GenerateDocumentsComponent);

  /** Expose the tab-headers enum for the template. */
  readonly TabHeaders = InfectionControlTabHeaders;

  private readonly destroyRef = inject(DestroyRef);
  private readonly infectionService = inject(InfectionControlService);
  private readonly cmCaseManagementService = inject(CmCaseManagementService);
  private readonly location = inject(Location);

  /** Set from `location.getState()` in ngOnInit when this episode was opened from Microbiology's
   *  "Create Infection Episode" action (`InfectionEpisodeFromMicrobiologyNavParams`) — mirrors legacy's
   *  `Traverse.MICEtoIE.Result` (FormFunctions/Traverse.vb:137-139). Consumed once, on the initial load
   *  of a brand-new episode, by `applyMicrobiologyPrefill()`. */
  private microResultFromNav: MicrobiologyResults | null = null;

  /** Bumped after this component mutates `theData.Results` in place, to tell the Microbiology Results tab
   *  to rebuild its rows — `[theModel]="theData"` alone cannot: the reference is unchanged. */
  protected readonly resultsRevision = signal(0);

  /** Construct current instance. */
  constructor() {
    super(
      inject(AuthenticationService),
      inject(PatientService),
      inject(UntypedFormBuilder),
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
      inject(ToastNotificationService),
      inject(CommonPropertiesService),
      inject(UIControlComponentService)
    );
    this.rowBuilders = new InfectionCtrlRowBuilders(this.fb, this.customValidators);
    this.navStartEventSubscribe();
    // Adding or deleting a document happens inside the shared side panel, which raises
    // `coreService.countOfDocument`; commonEffect() re-reads the count so the tool-bar label follows.
    this.countEffect = effect(() => this.commonEffect());
  }

  /** ngOnInit — route params, form construction, pill tracking, data load. */
  ngOnInit(): void {
    this.uiControlComponentService.GenericUF.next(true);
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);

    // Carried from Microbiology's "Create Infection Episode" action (mirrors legacy's
    // `Traverse.MICEtoIE.Result`) — only meaningful for the brand-new episode (EpisodeOID 0) that
    // action always opens; consumed once by applyMicrobiologyPrefill() in getInfectionFromDB().
    const stateNavParams = this.location.getState() as { navParams?: InfectionEpisodeFromMicrobiologyNavParams };
    if (!this.episodeOID && stateNavParams?.navParams?.fromMicrobiology) {
      this.microResultFromNav = stateNavParams.navParams.microResult ?? null;
    }
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.theForm = this.getDefaultForm();
    this.addNewEntry();
    this.addDeletedEntry();
    this.setSecureCommentsSettings();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    // initializePageTracking's restore branch runs synchronously (no await before it sets
    // selectedTab/invalidTabAndFields), so this reflects the restored pill state already.
    this.initialActiveTabIndex.set(this.getInitialActiveTabIndex());
    this.lastSelectedTabIndex = this.initialActiveTabIndex();

    // Built AFTER initializePageTracking: a restored pill overwrites the identity fields from session
    // storage, so reading them off the route here would point the document lookups at the wrong episode.
    this.buildModuleInfo();
    this.initDocumentList();

    this.resetSubSink.sink = this.fieldRulesService?.userFieldLoaded$
      .pipe(
        tap(() => {
          if ((this.hasMandatory || this.hasMandatoryUserFields) && this.handleInlineOnSave) {
            this.rulesService.setValidationDisplayStatus(true);
            this.rulesService.setclikedsaveformStatus(true);
          }
        })
      )
      .subscribe();
    if (!this.theData) {
      this.getInfectionFromDB();
    }
  }

  /** initDocumentList prepares everything the Document list tool needs: the form array the side panel
   *  binds its rows to, the query the count/list are read with, and the session key its page state is
   *  held under. Called from ngOnInit (after initializePageTracking, for the same reason
   *  buildModuleInfo is) and re-stamped from finishSave once a new episode has its real OID. */
  private initDocumentList(): void {
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    // The side panel writes the rows it loads into this array, so it must exist before the panel opens.
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      FunctionCode: this.functionCodeDocumentList,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FocusOID: null,
    } as ReporTrackDocumentListQuery;
    this.setValueData(this.valueData);
    this.setDocumentStorageKey();
    this.countOfList();
  }

  /** setDocumentStorageKey mirrors the key cm-app-document-list builds for its own page state
   *  (document-list.component.ts: `docList_{patient}_{encounter}_{formOID || episodeOID}`) — the base
   *  class purges every entry under this prefix when the pill closes, so the two must agree. */
  private setDocumentStorageKey(): void {
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
  }

  /** buildModuleInfo (re)stamps the context the Generate documents lookups run against. */
  private buildModuleInfo(): void {
    this.moduleInfo = {
      functionCode: this.functionCode,
      PatientOID: String(this.patientOID),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: String(this.episodeOID),
      UserOID: this.authenticationService.getUser()?.OID,
      PageSize: 5,
    };
  }

  /** ngAfterViewInit — reopen the comments side panel the pill was left on.
   *  A fresh load registers from onAssignedField (i.e. AFTER the comment value is on the form) so
   *  `hasOldComments` is right. A restored pill registers HERE, only after the status has been raised:
   *  `showCommentSidebar` is a BehaviorSubject, so the subscription then replays this `true` rather than
   *  the outgoing module's `false`. The restore's assignFields (setTimeout 10ms in ngOnInit) has already
   *  patched the comment by the time this 100ms timer runs. */
  ngAfterViewInit(): void {
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.theForm?.get('Comments')?.setValue(this.theData?.Comments ?? '');
      }
      this.registerForSidebarComments();
    }, 100);
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }
    // Unlike the comments panel, the document panel publishes no form value that has to be loaded
    // first — it reads the list itself — so registering here is enough, and it also covers the pill
    // whose record never loaded.
    this.registerForSidebarDocument();
  }

  /** getInitialActiveTabIndex picks which tab <sympl-tabs active-index> should mount on: a tab already
   *  marked errored (invalidTabAndFields, set by a prior Save click) takes priority over the plain
   *  last-viewed tab (this.selectedTab) — same precedence processInvalidSave uses when jumping to the
   *  first invalid tab on Save itself. Falls back to General (0) for a fresh, non-restored pill. */
  private getInitialActiveTabIndex(): number {
    const tabKeys = Object.keys(InfectionControlTabs).filter((key) => Number.isNaN(Number(key))) as Array<
      keyof typeof InfectionControlTabs
    >;
    const erroredTabKey = tabKeys.find((key) => this.invalidTabAndFields?.has(key));
    if (erroredTabKey) {
      this.selectedTab = InfectionControlTabHeaders[erroredTabKey];
      return InfectionControlTabs[erroredTabKey];
    }
    const lastViewedTabKey = tabKeys.find((key) => InfectionControlTabHeaders[key] === this.selectedTab);
    return lastViewedTabKey ? InfectionControlTabs[lastViewedTabKey] : 0;
  }

  /** ngOnDestroy — remember the panel states and release both locks. */
  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }
    this.countEffect?.destroy();
    super.ngOnDestroy();
  }

  /** getTabReferences supplies the field->tab map used by processInvalidSave. */
  protected getTabReferences(): { ByField; ByTab? } {
    return GetInfectionControlTabReference();
  }

  /** getDefaultForm builds the whole reactive form: one group per tab plus form-level members. */
  public getDefaultForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [0],
      LockID: [0],
      ExtScreenID: [''],
      PatientOID: [0],
      EncounterOID: [0],
      SurgeryOID: [0],
      SurgeryLockID: [0],
      // header band + comments (comments live in the side panel, not a tab)
      DateOfOnset: ['', [Validators.required, this.customValidators.dateSyntaxValidator('Onset Date')]],
      Infection: [EMPTY_DICT_ENTRY],
      Comments: ['', [Validators.maxLength(32500), this.customValidators?.noInvalidCacheCharacters()]],
      Files: this.fb.array([]),
      General: this.fb.group({
        InfectionType: [EMPTY_DICT_ENTRY, [this.customValidators.dictionaryRequiredValidator()]],
        CultSource: [EMPTY_DICT_ENTRY],
        CultureSite: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(80)]],
        Location: [EMPTY_DICT_ENTRY, [this.customValidators.dictionaryRequiredValidator()]],
        Room: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(10)]],
        Reportable: [false],
        Agency: this.fb.array([]),
        PredispTreatment: this.fb.array([]),
      }),
      Physician: this.fb.group({
        Physician: [EMPTY_DICT_ENTRY],
        ORRoom: [EMPTY_DICT_ENTRY],
        AnesType: [EMPTY_DICT_ENTRY],
        AnesRisk: [EMPTY_DICT_ENTRY],
        SurgStartTime: ['', [this.customValidators.validateTime()]],
        SurgClass: [EMPTY_DICT_ENTRY],
        SurgEndTime: ['', [this.customValidators.validateTime()]],
        DateOfSurgery: ['', [this.customValidators.dateSyntaxValidator('Surgery Date')]],
        SurgTime: [''],
        Procedures: this.fb.array([]),
        EncounterProcedures: this.fb.array([]),
      }),
      Organisms: this.fb.group({
        Isolation: [false],
        Organisms: this.fb.array([]),
        Antimicrobials: this.fb.array([]),
        Isolations: this.fb.array([]),
      }),
      PriorConditions: this.fb.group({
        Readmit: [false],
        InfoSource: [EMPTY_DICT_ENTRY],
        Tracer: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(100)]],
        PreopAntimicrobials: this.fb.array([]),
        // Risk Factor / Diagnostic / Implant are `cm-dictionarymultr` multi-selects (open question Q1
        // documented default). The control REPLACES these arrays in the group on `parentArray` change,
        // carrying over whatever validator is attached here — so the duplicate guard belongs here.
        RiskFactors: this.fb.array([], [this.customValidators?.noDuplicateValidator('Factor')]),
        Diagnostics: this.fb.array([], [this.customValidators?.noDuplicateValidator('Diagnostic')]),
        Implants: this.fb.array([], [this.customValidators?.noDuplicateValidator('Implant')]),
      }),
    });
  }

  /** getReactiveForm is called by the base constructor before ngOnInit; the real form is built in ngOnInit. */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({});
  }

  /** initializePageTracking wires the pill (restore path included). */
  public initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.EpisodeOID;
    const route = '/infection-control/infection/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Infection Control - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.patientOID = storedData.patientOID;
        this.encounterOID = storedData.encounterOID;
        this.episodeOID = storedData.episodeOID;
        this.patient = storedData.patient;
        this.theData = storedData.theData;
        this.extScreenData = storedData.extScreenData;
        this.patientService.setPatient(this.patient);
        this.siteParameter = storedData.siteParameter ?? this.siteParameter;
        this.surgeryOID = storedData.surgeryOID ?? 0;
        this.surgeryLockID = storedData.surgeryLockID ?? 0;
        this.patientStatusOID = storedData.patientStatusOID ?? 0;
        this.hasProcs = storedData.hasProcs ?? false;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.sidebarEnabled = storedData.commentSidebarState ?? false;
        this.documentSidebarEnabled = storedData.documentSidebarState ?? false;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar ?? false;
        this.documentLength = storedData.documentLength ?? 0;
        this.AccessLogID = storedData.accessLogID as number;
        this.submittedInvalid = storedData.submittedInvalid;
        this.invalidTabAndFields = storedData.invalidTabAndFields ?? this.invalidTabAndFields;
        this.selectedTab = storedData?.selectedTab;
        this.activeTabHeading = this.selectedTab;
        // Seed BOTH: the tab may never be opened on this visit, and getDataToStore() must then still write
        // the selection back rather than clearing it.
        this.restoredOrganismIndex = storedData.selectedOrganismIndex ?? -1;
        this.currentOrganismIndex = this.restoredOrganismIndex;
        this.isDirty = storedData.isDirty;
        this.storedRenderedUf = storedData.userfieldsClicked;
        this.loadedUserFields = true;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        this.handleInlineOnSave = storedData?.handleInlineOnSave;

        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        let desc = '';
        if (this.patient?.Info?.Name) {
          desc += this.patient.Info.Name.replace(',', ', ');
        }
        if (this.patient?.Info?.SSN) {
          desc += ' ' + this.patient.Info.SSN;
        }
        this.updateMyFooter({ description: desc, descriptionMod: this.patient?.Info?.EncStartDate, descriptionType: this.patient?.Info?.EncType });
        setTimeout(() => {
          if (this.theData) {
            this.assignFields(fromStorage);
          }
        }, 10);
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.patientOID = Number(parameters.PatientOID);
      this.encounterOID = Number(parameters.EncounterOID);
      this.episodeOID = Number(parameters.EpisodeOID);
      // Fresh navigation (no pill in storage) — the patient banner (app-patheader) only renders
      // once patientService.setPatient() has been called, so fetch demographics here (mirrors
      // Encounter/Risk Event/Quality Management's getPatientFromDB pattern).
      if (this.patientOID) {
        this.patientService.clearPatient();
        this.patientService.getPatDemo(this.patientOID, this.encounterOID).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((patient) => {
          this.patient = patient;
          this.patientService.setPatient(this.patient);
          let desc = '';
          if (this.patient?.Info?.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          this.updateMyFooter({ description: desc, descriptionMod: this.patient?.Info?.EncStartDate, descriptionType: this.patient?.Info?.EncType });
        });
      }
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
    this.openItemsService.pillCloseEvent.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  /** getInfectionFromDB loads the episode, extended screen data, site parameter and secure-comment flags. */
  private getInfectionFromDB(): void {
    this.infectionService.getSiteParameter().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((param) => {
      if (param) {
        this.siteParameter = param;
      }
    });
    this.infectionService
      .getInfectionControl(this.encounterOID, this.episodeOID, this.functionCode)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(
        (response) => {
          if (!response) {
            this.spinner.hide();
            return;
          }
          this.theData = response.Data ?? {};
          // API returns OIDs as 0/unset on the episode DTO (legacy only ever stamps them from
          // FormPatientInfo at save time — see FormDataSave() in InfectionCtrl.vb); without this,
          // the Access log entry fired below in onAssignedField() posts with blank patient identity
          // and lands under Reporting/Other Functions instead of the patient's log. Mirrors the
          // Microbiology fix (AB#1730495).
          if (this.patientOID && !this.theData.PatientOID) this.theData.PatientOID = this.patientOID;
          if (this.encounterOID && !this.theData.EncounterOID) this.theData.EncounterOID = this.encounterOID;
          this.surgeryOID = this.theData.SurgeryOID ?? 0;
          this.surgeryLockID = this.theData.SurgeryLockID ?? 0;
          if (response.ExtScreenData?.RootField) {
            // Critical: open the UF render gate BEFORE assignFields(), matching
            // the working Drug Therapy implementation.
            this.extScreenData = { ...response.ExtScreenData };
            this.loadedUserFields = true;
          }
          this.cd.detectChanges();
          // Legacy loads the procedure lookup BEFORE the procedure grids bind (FormDataLoad step 4) —
          // and does so UNCONDITIONALLY, passing SurgeryOID even when it's 0 (no surgery linked):
          // `SurgBuildProcedureDictLU(SessionID, EncounterOID, miSurgeryOID)` — InfectionCtrl.vb:3129.
          // bHasProcs reflects the encounter's own recorded procedures, not whether a surgery is
          // linked; gating this call on `this.surgeryOID` left `hasProcs` stuck at its initial `false`
          // (and the Encounter procedure grid's Add button permanently hidden) on every unlinked episode.
          this.infectionService
            .buildProcedureLookup(this.encounterOID, this.surgeryOID)
            .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((found: boolean) => {
              this.hasProcs = !!found;
              this.assignFields(false);
              this.applyMicrobiologyPrefill();
            });
        },
        () => {
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to load the form');
        }
      );
  }

  /** onAssignedField patches the loaded data onto the form, sizing every form array first. */
  protected onAssignedField(fromStorage?: boolean): void {
    // setInquiryMode() already announces lock contention itself (base class
    // showRecordLockedOnLoadMessage(), fired from its forceInquiry branch) — a second, hand-rolled
    // announcement here stacked a plain "Midas" info box on top of that correct "Record is Locked"
    // modal, hiding it (AB#1746352).
    this.setInquiryMode(this.theData, 'II', 'IE', this.theForm, 'Infection Control - Read-Only', this.gridData);

    this.buildFilesArray(this.theData?.Files);
    this.buildArray('General', 'Agency', this.theData?.Agency);
    this.buildArray('General', 'PredispTreatment', this.theData?.PredispTreatment);
    this.buildArray('Physician', 'Procedures', this.theData?.Procedures);
    this.buildArray('Physician', 'EncounterProcedures', this.theData?.EncounterProcedures);
    // Organisms, Antimicrobials, and Isolations are populated by the child OrganismsComponent
    // via its effect() — matching the microbiology pattern where the child owns population.
    this.buildArray('PriorConditions', 'PreopAntimicrobials', this.theData?.PreopAntimicrobials);
    // Risk Factor / Diagnostic / Implant are `cm-dictionarymultr`: the control OWNS its form array and
    // replaces the placeholder in the group on every `parentArray` change, so seed it with the loaded
    // rows rather than pushing row groups here.
    this.multiSelectData.RiskFactors = this.theData?.RiskFactors ?? [];
    this.multiSelectData.Diagnostics = this.theData?.Diagnostics ?? [];
    this.multiSelectData.Implants = this.theData?.Implants ?? [];

    // Seed the Onset/Surgery "last valid" snapshots from the incoming record BEFORE patching the
    // form — see validateOnsetDate/validateSurgeryDate. `cm-date`'s ControlValueAccessor fires its
    // (changed) output on the writeValue below whenever the control's value actually transitions
    // (e.g. from '' to a loaded date), which reaches (surgeryDateChanged)/(changed)="validateOnsetDate()"
    // synchronously during patchValue — before this method could otherwise seed the snapshots. Seeding
    // first means that spurious on-load call already matches its own "last valid" value and bails out
    // via validateOnsetDate/validateSurgeryDate's early-return guard, instead of running the cross-date
    // check against a stale '' snapshot and showing the warning on a load that never touched either field.
    this.lastValidOnsetDate = this.theData?.DateOfOnset ?? '';
    this.lastValidSurgeryDate = this.theData?.DateOfSurgery ?? '';

    this.theForm.patchValue(this.theData ?? {});
    this.theForm.get('General').patchValue(this.theData ?? {});
    this.theForm.get('Physician').patchValue(this.theData ?? {});
    this.theForm.get('Organisms').patchValue(this.theData ?? {});
    this.theForm.get('PriorConditions').patchValue(this.theData ?? {});

    // `isExpandInError` (agencyParam/treatmentParam/preopParam) forbids collapsing a row while it's
    // invalid, but that guard only fires on a user's collapse click — it does nothing to RE-expand an
    // invalid row after a fresh load/reload (e.g. navigating home and back destroys and recreates this
    // component). Re-derive the expand state here, right after these arrays are (re)built above, and
    // bind it down to the child tabs — same fix as Organisms' `expandedRowIndex` in
    // `organisms.component.ts` / Microbiology's `organisms-tab.component.ts`.
    this.agencyExpandedRow.set(this.deriveExpandedRow(this.theForm.get('General').get('Agency') as UntypedFormArray));
    this.treatmentExpandedRow.set(
      this.deriveExpandedRow(this.theForm.get('General').get('PredispTreatment') as UntypedFormArray)
    );
    this.preopExpandedRow.set(
      this.deriveExpandedRow(this.theForm.get('PriorConditions').get('PreopAntimicrobials') as UntypedFormArray)
    );

    // Computed / server-owned fields are never user-editable.
    this.theForm.get('Physician').get('SurgTime').disable();

    this.applySurgeryEntryModel();
    this.setFormStatus();
    // Access Log: establish the save state from the record that was loaded.
    // Existing records are Modify; a new/unsaved record is New.
    this.formState = this.theData?.OID ? 'Modify' : 'New';

    // Register the side panel here (not in ngAfterViewInit): the Comments control has just been patched,
    // which is what hasOldComments is read from. Re-entry is a no-op (commentsSidebarRegistered).
    // NOT on a restored pill: this runs ~10ms in, before ngAfterViewInit re-raises the panel status
    // (100ms), so subscribing now replays the outgoing module's `false` from the BehaviorSubject and
    // overwrites the restored `sidebarEnabled` — the panel then never reopens. ngAfterViewInit registers
    // a restored pill instead, after raising the status (same split as Microbiology:
    // initializeDetailView registers on load, ngAfterViewInit on restore).
    if (!fromStorage) {
      this.registerForSidebarComments();
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }
    this.spinner.hide();
  }
  protected afterUserFieldsLoaded(): void {
    if (this.extScreenData?.RootField) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }
  }

  protected override async setSecureCommentsSettings(): Promise<void> {
    // ESCM = Edit Secure Care Management — lets this user edit previously entered secure comments.
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    // Swallow a failed lookup: ngOnInit() awaits this, so a rejection here would abort the whole
    // module load. An unavailable setting means "not secured", the same as before this call existed.
    const response = await firstValueFrom(
      this.coreService.getSecureComment(INFECTION_CTRL_COMMENTS_SECURE_FIELD).pipe(catchError(() => of(null)))
    );
    this.secureComments = !!response?.Secured;
  }

  /** buildArray pushes one row group per loaded record so patchValue has somewhere to land.
   *  Clears the array first: onAssignedField runs again after every Save-only refresh
   *  (refreshCurrentResult), and without clearing, the previously-loaded rows would still be in
   *  the array and every reload would double up the grid (Physician tab's Procedures/
   *  EncounterProcedures included). */
  private buildArray(tab: string, name: string, data: unknown[]): void {
    const arr = this.theForm.get(tab).get(name) as UntypedFormArray;
    arr.clear();
    for (let i = 0; i < (data?.length ?? 0); i++) {
      arr.push(this.rowBuilders[name](data[i], i));
    }
  }

  /** Finds the first invalid row in a FormArray and reports the `expandRowDetail` that would open it,
   *  or the collapsed sentinel when nothing is invalid — see agencyExpandedRow/treatmentExpandedRow/
   *  preopExpandedRow above. */
  private deriveExpandedRow(formArray: UntypedFormArray): expandRowDetail {
    const firstInvalidIndex = formArray?.controls.findIndex((control) => control.invalid) ?? -1;
    return firstInvalidIndex >= 0 ? { ID: firstInvalidIndex, Status: true } : NO_ROW_EXPANDED;
  }

  /** buildFilesArray sizes the Files array to the loaded attachments (HCM avoidable-denied convention) —
   *  without this a record with more than one attachment loses every attachment past the first,
   *  since patchValue only ever writes onto existing rows and never grows the FormArray. Cleared first
   *  for the same reload-duplication reason as buildArray. */
  private buildFilesArray(data: FileDictTerm[]): void {
    const arr = this.theForm.get('Files') as UntypedFormArray;
    arr.clear();
    const rows = data?.length ? data : [{ File: EMPTY_DICT_ENTRY }];
    for (const file of rows) {
      arr.push(this.fb.group({ File: [file.File ?? EMPTY_DICT_ENTRY] }));
    }
  }

  /** applySurgeryEntryModel implements the legacy two-tier read-only rule for the procedure grids.
   *  When `IsEntryAllowedByInfection` is false the surgery fields are read-only; a grid WITH rows keeps
   *  its Attribution column editable while the procedure column and the add button are locked, and a grid
   *  with NO rows is fully read-only. The encounter-procedure grid is additionally read-only whenever the
   *  procedure lookup returned nothing (`bHasProcs` false), even in Entry mode.
   */
  public applySurgeryEntryModel(): void {
    if (this.siteParameter?.IsEntryAllowedByInfection === false) {
      const physician = this.theForm.get('Physician') as UntypedFormGroup;
      ['ORRoom', 'AnesType', 'AnesRisk', 'SurgStartTime', 'SurgClass', 'SurgEndTime', 'DateOfSurgery'].forEach(
        (field) => physician.get(field)?.disable()
      );
    }
  }

  /** surgeryFieldsReadOnly reports whether the surgery block is locked for editing. */
  public get surgeryFieldsReadOnly(): boolean {
    return this.isInquiryMode || this.siteParameter?.IsEntryAllowedByInfection === false;
  }

  /** procedureGridReadOnly implements tier 1/2 of the procedure grid rule.
   * @param grid the form-array name (`Procedures` or `EncounterProcedures`)
   */
  public procedureGridReadOnly(grid: string): boolean {
    if (this.isInquiryMode) {
      return true;
    }
    // Entry mode: the encounter-procedure grid is still read-only when the lookup found no procedures
    // (legacy `MakeControlReadOnly(grdEncounterProcedures, Not bHasProcs)` — InfectionCtrl.vb:3193).
    if (this.siteParameter?.IsEntryAllowedByInfection !== false) {
      return grid === 'EncounterProcedures' ? !this.hasProcs : false;
    }
    // Tier 2 (IsEntryAllowedByInfection === false) — both grids follow the same shape: read-only only
    // when the grid has no rows; a populated grid keeps Attribution/delete editable (Add itself is
    // gated separately by canAddProcedureRow, and the Procedure name column by procedureNameReadOnly)
    // (InfectionCtrl.vb:3172-3191 Procedures, :4099-4112 EncounterProcedures — the latter recomputes
    // its own bHasProcs from the SAVED record's row count, which the live form array mirrors here).
    const arr = this.theForm?.get('Physician')?.get(grid) as UntypedFormArray;
    return !arr?.length;
  }

  /** procedureNameReadOnly locks the Procedure-picker cell itself, distinct from
   *  `procedureGridReadOnly()` above: tier 2 additionally disables just the procedure name column
   *  on the Surgery procedure grid while its Attribution/delete stay editable on existing rows
   *  (InfectionCtrl.vb:3176) — everywhere else it simply mirrors the grid's own read-only state.
   * @param grid the form-array name (`Procedures` or `EncounterProcedures`)
   */
  public procedureNameReadOnly(grid: string): boolean {
    if (this.procedureGridReadOnly(grid)) {
      return true;
    }
    return this.siteParameter?.IsEntryAllowedByInfection === false;
  }

  /** canAddProcedureRow — whether the grid's Add button should render at all.
   *  Legacy's `AllowAddNew` is True by default and is turned OFF specifically when
   *  `IsEntryAllowedByInfection` is False (InfectionCtrl.vb:3175 Procedures, :3186 EncounterProcedures) —
   *  even on a tier-2 grid with rows, where Attribution/delete stay editable via `procedureGridReadOnly()`
   *  above. Add must therefore be gated on the site parameter directly, not reused from that read-only
   *  check.
   * @param grid the form-array name (`Procedures` or `EncounterProcedures`)
   */
  public canAddProcedureRow(grid: string): boolean {
    if (this.isInquiryMode || this.siteParameter?.IsEntryAllowedByInfection === false) {
      return false;
    }
    return grid === 'EncounterProcedures' ? this.hasProcs : true;
  }

  /** addNewEntry is the `cm-app-grid` add-row bridge: pTableParam.id === form-array name === builder name. */
  private addNewEntry(): void {
    this.cmCaseManagementService.getNewRow().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value: { length; pTableId }) => {
      const name = value?.pTableId;
      // Skip grids handled by the organisms child component
      if (name === 'Organisms' || name === 'Antimicrobials' || name === 'Isolations' || name === 'Sensitivities') {
        return;
      }
      const tab = this.tabOfArray(name);
      if (!tab || !this.rowBuilders[name]) {
        return;
      }
      const arr = this.theForm.get(tab).get(name) as UntypedFormArray;
      arr.push(this.rowBuilders[name]({ isNew: true }, value?.length));
      this.theForm.markAsDirty();
    });
  }

  /** addDeletedEntry recomputes Reportable and clears stale organism links after a row delete. */
  private addDeletedEntry(): void {
    this.cmCaseManagementService.getDeleteRow().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.theForm.markAsDirty();
    });
  }

  /** tabOfArray resolves which tab group owns a given form array. */
  private tabOfArray(name: string): string {
    const arrayToTab: Record<string, string> = {
      Agency: 'General',
      PredispTreatment: 'General',
      Procedures: 'Physician',
      EncounterProcedures: 'Physician',
      Organisms: 'Organisms',
      Antimicrobials: 'Organisms',
      Isolations: 'Organisms',
      PreopAntimicrobials: 'PriorConditions',
      RiskFactors: 'PriorConditions',
      Diagnostics: 'PriorConditions',
      Implants: 'PriorConditions',
    };
    return arrayToTab[name];
  }

  /** ---------------------------------------------------------------- computed fields */

  /** recalcTreatmentDays writes Total Days onto the SAVED control (legacy persists TreatmentTotalDays). */
  public recalcTreatmentDays(row: UntypedFormGroup): void {
    const days = this.utils.calculateDays(row.get('DateTreatmentStarts')?.value, row.get('DateTreatmentStops')?.value);
    row.get('TreatmentTotalDays')?.setValue(days);
  }

  /** recalcSurgTime writes the elapsed surgery time onto the saved SurgTime control, then re-scores NNIS. */
  public recalcSurgTime(): void {
    const physician = this.theForm.get('Physician');
    const elapsed = this.utils.elapsedTime(
      physician.get('SurgStartTime')?.value,
      physician.get('SurgEndTime')?.value,
      true
    );
    physician.get('SurgTime')?.setValue(elapsed, { emitEvent: false });
    this.calcNNIS();
  }

  /** calcNNIS rescores every procedure row.
   *  When any input is missing the score is BLANKED (legacy `bNotEnoughInfo`), not left stale;
   *  rows whose procedure OID is 0 are skipped entirely.
   */
  public calcNNIS(): void {
    const physician = this.theForm.get('Physician');
    const elapsed = physician.get('SurgTime')?.value as string;
    const anesRisk = physician.get('AnesRisk')?.value?.OID ?? 0;
    const surgClass = physician.get('SurgClass')?.value?.OID ?? 0;
    const enoughInfo = !!elapsed && !!anesRisk && !!surgClass;

    this.scoreGrid('Procedures', 'NnisRiskFactor', false, enoughInfo, elapsed, anesRisk, surgClass);
    this.scoreGrid('EncounterProcedures', 'NhsnScore', true, enoughInfo, elapsed, anesRisk, surgClass);
  }

  /** scoreGrid recomputes (or blanks) the risk score column of one procedure grid. */
  private scoreGrid(
    gridName: string,
    scoreControl: string,
    isICD9: boolean,
    enoughInfo: boolean,
    elapsed: string,
    anesRisk: number,
    surgClass: number
  ): void {
    const arr = this.theForm.get('Physician').get(gridName) as UntypedFormArray;
    for (let i = 0; i < (arr?.length ?? 0); i++) {
      const row = arr.at(i) as UntypedFormGroup;
      const procedureOID = row.get('Procedure')?.value?.OID ?? 0;
      if (!procedureOID) {
        continue; // legacy skips rows with CellOIDValue(0, iRow) = 0
      }
      if (!enoughInfo) {
        row.get(scoreControl)?.setValue('');
        continue;
      }
      this.infectionService
        .getNnis(elapsed, procedureOID, anesRisk, surgClass, this.patientStatusOID, isICD9)
        .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((score) => row.get(scoreControl)?.setValue(score ?? ''));
    }
  }

  /** ---------------------------------------------------------------- cross-date validation */

  /** hasOnsetBeforeSurgeryDate — the shared, synchronous predicate behind validateOnsetDate /
   *  validateSurgeryDate, also used by saveForm() as a save-time guard (see saveForm). */
  private hasOnsetBeforeSurgeryDate(): boolean {
    const onset = this.theForm.get('DateOfOnset')?.value as string;
    const surg = this.theForm.get('Physician')?.get('DateOfSurgery')?.value as string;
    return !!(onset && surg && new Date(onset) < new Date(surg));
  }

  /** validateOnsetDate — Onset may not be before the Surgery Date. The revert runs off THIS modal's
   *  own `onHidden` (any dismissal path — Ok, backdrop or Escape), not `openMessage`'s returned
   *  emitter: that emitter is `modulecomponent.ts`'s shared, app-wide `modalService.onHide`, which
   *  fires for ANY modal closing anywhere and previously let an unrelated dismissal (or the sibling
   *  Surgery Date warning) fire this revert with a stale `revertTo` — or fire the Surgery Date revert
   *  off of THIS modal's own close. Grabbing `this.messageRef` right after `openMessage()` returns
   *  works because that field is set synchronously inside it, before the shared emitter is returned;
   *  see the identical fix already applied to the episode-select modal (selectSurgeryEpisode() below,
   *  `episodeModal.onHidden`). Deliberately scoped here rather than in the shared base class. Per
   *  legacy `datOnset_Validating` (InfectionCtrl.vb:3818-3830): on failure, Onset reverts to its OWN
   *  last-valid value (`msOnsetDate`) — it is never coerced to match Surgery Date. */
  public validateOnsetDate(): void {
    const onset = this.theForm.get('DateOfOnset');
    const surg = this.theForm.get('Physician').get('DateOfSurgery')?.value as string;
    // A genuinely absent value (control not yet initialized, or a spurious blur firing before the
    // value stabilizes) must bail out BEFORE the comparison below — coercing it to '' via `?? ''`
    // would make it compare unequal to a real lastValidOnsetDate, fall through, and then the `else`
    // branch's `onset?.value ?? ''` would clobber that good snapshot with ''. Bail on null/undefined
    // first so a transient read can never corrupt state either read or write side.
    if (onset?.value == null) {
      return;
    }
    // Onset's own blur can fire from a side effect that never touched Onset itself — the Surgery
    // Date warning modal opening steals focus from whatever field the user just tabbed INTO, which
    // blurs Onset even though the user only edited Surgery. Without this guard that spurious blur
    // opens a second, redundant "Onset" warning and can revert Onset even though it was never
    // touched — see validateSurgeryDate's matching guard below.
    if (onset.value === this.lastValidOnsetDate) {
      return;
    }
    if (this.hasOnsetBeforeSurgeryDate()) {
      const revertTo = this.lastValidOnsetDate;
      this.openMessage(
        'Midas',
        'Infection Onset Date may not be before Surgery Date of ' + surg,
        MessageIcon.warning,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      const ref: BsModalRef = this.messageRef;
      if (ref?.onHidden) {
        const sub = ref.onHidden.subscribe(() => {
          sub.unsubscribe();
          onset.setValue(revertTo);
        });
      } else {
        // No modal ref to hang the revert off of — reverting silently (no dismissal to wait for)
        // beats leaving the invalid value on screen with no correction at all.
        onset.setValue(revertTo);
      }
    } else {
      this.lastValidOnsetDate = onset.value;
    }
  }

  /** validateSurgeryDate — Surgery Date may not be after the Onset Date. See validateOnsetDate above
   *  for why this subscribes to THIS modal's own `messageRef.onHidden` rather than `openMessage`'s
   *  shared-emitter return value. Per legacy `datSurg_Validating` (InfectionCtrl.vb:3798-3810): on
   *  failure, Surgery Date reverts to its OWN last-valid value (`msSurgDate`), symmetric with
   *  validateOnsetDate — never coerced to Onset. */
  public validateSurgeryDate(): void {
    const onset = this.theForm.get('DateOfOnset')?.value as string;
    const surg = this.theForm.get('Physician').get('DateOfSurgery');
    // See validateOnsetDate's matching guard above for why null/undefined must bail out BEFORE the
    // comparison, rather than being coerced to '' — a coerced compare can fall through and then the
    // write side would clobber a good lastValidSurgeryDate with ''.
    if (surg?.value == null) {
      return;
    }
    // Symmetric guard to validateOnsetDate's above — a modal opened for the OTHER field can steal
    // focus and spuriously blur Surgery Date even though the user never touched it; skip reacting
    // when Surgery's own value hasn't actually moved since its last known-good snapshot.
    if (surg.value === this.lastValidSurgeryDate) {
      return;
    }
    if (onset && new Date(surg.value) > new Date(onset)) {
      const revertTo = this.lastValidSurgeryDate;
      this.openMessage(
        'Midas',
        'Surgery Date may not be after infection Onset Date of ' + onset,
        MessageIcon.warning,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      const ref: BsModalRef = this.messageRef;
      if (ref?.onHidden) {
        const sub = ref.onHidden.subscribe(() => {
          sub.unsubscribe();
          surg.setValue(revertTo);
        });
      } else {
        // See validateOnsetDate's matching fallback above — no ref to hang the revert off of, so
        // revert synchronously rather than silently leaving the invalid value on screen.
        surg.setValue(revertTo);
      }
    } else {
      this.lastValidSurgeryDate = surg.value;
    }
  }

  /** ---------------------------------------------------------------- procedure grid guards */

  /** enforceSingleAttribution allows at most one checked Attribution row per grid (block and tell). */
  public enforceSingleAttribution(gridName: string, control: string, index: number): void {
    const arr = this.theForm.get('Physician').get(gridName) as UntypedFormArray;
    const row = arr.at(index) as UntypedFormGroup;
    if (!row.get(control)?.value) {
      return; // only guarded when CHECKING
    }
    for (let i = 0; i < arr.length; i++) {
      if (i !== index && (arr.at(i) as UntypedFormGroup).get(control)?.value) {
        row.get(control)?.setValue(false);
        this.openMessage(
          'Midas',
          'You may only check one in the Attribution column.',
          MessageIcon.warning,
          [
            {
              text: 'Ok',
              value: 'Ok',
              buttonType: MessageButtonType.primary,
              action: MessageAction.close,
            },
          ]
        );
        return;
      }
    }
  }

  /** enforceNoDuplicateProcedure rejects a duplicate procedure in a grid (block and tell), then
   *  recomputes NNIS/NHSN — legacy's `grdProcedures_AfterColUpdate` (also wired to `AfterAddDictTerm`)
   *  scores the row the instant a procedure is picked, whether that row just arrived from Add or had
   *  its procedure changed (InfectionCtrl.vb:4146-4179); `calcNNIS()` here recomputes every row rather
   *  than just this one, which is a superset of that per-row update and matches the pattern the rest of
   *  this form already uses (`recalcSurgTime()` calls the same batch recompute after its own trigger).
   */
  public enforceNoDuplicateProcedure(gridName: string, index: number): void {
    const arr = this.theForm.get('Physician').get(gridName) as UntypedFormArray;
    const row = arr.at(index) as UntypedFormGroup;
    const oid = row.get('Procedure')?.value?.OID ?? 0;
    if (oid) {
      for (let i = 0; i < arr.length; i++) {
        if (i !== index && ((arr.at(i) as UntypedFormGroup).get('Procedure')?.value?.OID ?? 0) === oid) {
          row.get('Procedure')?.setValue(EMPTY_DICT_ENTRY);
          this.openMessage('Midas', 'Duplicate procedures are not allowed.', MessageIcon.warning, [
            { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ]);
          break;
        }
      }
    }
    this.calcNNIS();
  }

  /** removeRowAssociation clears the hidden microbiology-result link on an organism row.
   *  Legacy clears it from TWO directions: changing the organism itself, and changing ANY of that
   *  organism's sensitivity rows (which clears the PARENT organism's `Results`).
   */
  public removeRowAssociation(organismIndex: number): void {
    const arr = this.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
    (arr.at(organismIndex) as UntypedFormGroup)?.get('Results')?.setValue(EMPTY_DICT_ENTRY);
  }

  /** Tracks the Organisms tab's selected row for getDataToStore(). */
  public onOrganismSelectionChanged(index: number): void {
    this.currentOrganismIndex = index;
  }

  /** ---------------------------------------------------------------- Microbiology Results tab (8.2 track A) */

  /** applyMicrobiologyPrefill — legacy `FormDataLoad`'s `TraverseObject Is Traverse.MICEtoIE` branch
   *  (InfectionCtrl.vb:3226-3249): when this brand-new episode was opened from Microbiology's "Create
   *  Infection Episode" action, add the source result to `Results` (if the encounter-wide list loaded
   *  from the server doesn't already carry it, e.g. a just-saved result) and run the same
   *  attach + import mapping as `importMicrobiologyResult()`/legacy `ImportFromTraverse`
   *  (InfectionCtrl.vb:4574) — Organisms, DiagnosticTest, CultSource/CultureSite/DateOfOnset (only when
   *  empty), then stamp LastImportDate/Time/User and mark it Attached (legacy :4609-4614; unlike the
   *  manual Import button, this path has no "check Attach first" step, so Attached is set here instead).
   *
   *  Runs AFTER assignFields() (importMicrobiologyResult() writes to form controls assignFields() builds)
   *  and therefore after the tab has already rendered its rows, so it finishes by bumping
   *  `resultsRevision` — everything above mutates `theData.Results` and its records in place, which the
   *  tab's `[theModel]` binding cannot see (legacy did the equivalent with `.ResetResults()`, :4619).
   */
  private applyMicrobiologyPrefill(): void {
    const microResult = this.microResultFromNav;
    if (!microResult?.OID) {
      return;
    }
    this.theData.Results = this.theData.Results ?? [];
    let result = this.theData.Results.find((r) => r.OID === microResult.OID);
    if (!result) {
      result = { OID: microResult.OID, Result: { ...microResult } };
      this.theData.Results.push(result);
    }
    this.importMicrobiologyResult(result);
    result.Attached = true;
    const user = this.authenticationService.getUser();
    result.LastImportDate = moment().format('M/D/YYYY');
    result.LastImportTime = moment().format('h:mm A');
    result.LastImportUser = { OID: user?.OID ?? 0, Code: '', Name: user?.Name ?? '' } as DictTerm;
    this.resultsRevision.update((revision) => revision + 1);
  }

  /** importMicrobiologyResult — F5. The tab component stamps LastImportDate/Time/User directly onto
   *  theData.Results[i] (same object reference); the host owns the mutations that land on ITS OWN form
   *  controls: replace previously-linked Organisms rows for this result OID, add the diagnostic test,
   *  and fill CultSource/CultureSite/DateOfOnset ONLY when currently empty (CF-018).
   */
  public importMicrobiologyResult(result: InfectionControlResult): void {
    const resultOID = result?.OID;
    this.removeOrganismsLinkedToMicroResult(resultOID);
    (result?.Result?.Organisms ?? []).forEach((org) => this.addOrganismFromMicroResult(org, resultOID));
    if (result?.Result?.DiagnosticTest?.OID) {
      this.addDiagnosticFromMicroResult(result.Result.DiagnosticTest);
    }
    const general = this.theForm.get('General');
    if (!general.get('CultSource')?.value?.OID && result?.Result?.CultureSource?.OID) {
      general.get('CultSource').setValue(result.Result.CultureSource);
    }
    if (!general.get('CultureSite')?.value && result?.Result?.CultureSite) {
      general.get('CultureSite').setValue(result.Result.CultureSite);
    }
    if (!this.theForm.get('DateOfOnset')?.value && result?.Result?.CollectDate) {
      this.theForm.get('DateOfOnset').setValue(result.Result.CollectDate);
    }
    this.theForm.markAsDirty();
  }

  /** unattachMicrobiologyResult — F4 (on Yes). Removes the host Organisms rows linked to this result OID;
   *  the imported data itself is never removed (legacy's own confirm wording). */
  public unattachMicrobiologyResult(result: InfectionControlResult): void {
    this.removeOrganismsLinkedToMicroResult(result?.OID);
    this.theForm.markAsDirty();
  }

  /** removeOrganismsLinkedToMicroResult — legacy `RemoveLinkedOrganisms(ResOID)` / `RemoveAssociation`. */
  private removeOrganismsLinkedToMicroResult(resultOID: number): void {
    if (!resultOID) {
      return;
    }
    const arr = this.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
    for (let i = (arr?.length ?? 0) - 1; i >= 0; i--) {
      const row = arr.at(i) as UntypedFormGroup;
      if (row.get('Results')?.value?.OID === resultOID) {
        arr.removeAt(i);
      }
    }
  }

  /** addOrganismFromMicroResult — legacy `AddOrganism(org, MicOID)` (InfectionCtrl.vb:3442-3477):
   *  also carries the organism's Lab Antimicrobial/Sensitivity rows across (`Susceptibilities` ->
   *  `Sensitivities`, `Resistance` -> `Sensitivity`) — without this the organism itself shows up but its
   *  Lab Antimicrobial grid is empty, unlike the same organism viewed on the Microbiology form. */
  private addOrganismFromMicroResult(org: MicrobiologyResultsOrganisms, resultOID: number): void {
    if (!org?.Organism?.OID) {
      return;
    }
    const arr = this.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
    const sensitivities = (org.Susceptibilities ?? []).map((s) => ({
      LabAntimicrobial: s.LabAntimicrobial,
      Sensitivity: s.Resistance,
    }));
    const row = this.rowBuilders.Organisms(
      { Organism: org.Organism, Results: { OID: resultOID, Code: '', Name: '' }, Sensitivities: sensitivities },
      arr.length
    );
    arr.push(row);
  }

  /** addDiagnosticFromMicroResult — legacy `AddDiagnosticTest(test)`; skips a term already present. */
  private addDiagnosticFromMicroResult(test: DictTerm): void {
    const diag = this.theForm.get('PriorConditions').get('Diagnostics') as UntypedFormArray;
    const already = (diag?.value ?? []).some((d: { Diagnostic?: DictTerm }) => d?.Diagnostic?.OID === test.OID);
    if (already) {
      return;
    }
    diag.push(this.rowBuilders.Diagnostics({ Diagnostic: test }, diag.length));
    this.multiSelectData.Diagnostics = diag.value ?? [];
  }

  /** ---------------------------------------------------------------- link / unlink surgery */

  /** selectSurgeryEpisode is the "Link Surgery Data" entry point (legacy `ShowInfectionToSurgeryEpisodes`):
   *  it lists the encounter's qualifying surgery episodes and hands the chosen OID to `linkSurgery`.
   *  A single qualifying case is linked without prompting; none produces the legacy message.
   */
  public selectSurgeryEpisode(): void {
    const onsetDate = this.theForm.get('DateOfOnset')?.value as string;
    this.coreService
      .getEpisodes(
        // Legacy `ShowInfectionToSurgeryEpisodes` passes "IE-SURG" rather than the generic "SE" —
        // it isn't a real function code, but the Caché middle tier special-cases it to include the
        // Acct No column that the plain SE lookup omits (PatientLookupSupport.vb:329-332), and to
        // scope the list to the onset date server-side via MatchString (same file, line 331: legacy
        // sets `MatchParam = OnsetDate` before calling into the lookup).
        'IE-SURG' as MidasFunctions,
        this.encounterOID,
        this.patientOID,
        this.authenticationService.getUser()?.OID,
        0,
        false,
        { MatchString: onsetDate }
      )
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: EpisodeLUResults) => {
        const episodes = result?.Episodes ?? [];
        if (!episodes.length) {
          this.openMessage(
            'Midas',
            'No surgery cases qualify',
            MessageIcon.info,
            [
              {
                text: 'Ok',
                value: 'Ok',
                buttonType: MessageButtonType.primary,
                action: MessageAction.close,
              },
            ]
          );
          return;
        }
        // A single UNSECURED case links straight through; a secured one must still go through the
        // picker so its privacy/sub-level state is surfaced rather than silently bypassed.
        if (episodes.length === 1 && !episodes[0]?.IsSecured) {
          this.linkSurgery(episodes[0]?.OID ?? 0);
          return;
        }
        const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
          {
            episoderesult: { ...result, Episodes: episodes },
            patient: { Name: this.patient?.Info?.Name, OID: this.patientOID },
            // Encounter Start label on the picker — date AND time, matching legacy's title bar
            // (e.g. "9/1/2026 3:04 PM"). this.patient.Info is already loaded by
            // getInfectionFromDB/initializePageTracking; PatLUResultsEncounter itself carries no
            // separate time field, so it's folded into the StartDate string the picker displays.
            encounter: {
              OID: this.encounterOID,
              StartDate: [this.patient?.Info?.EncStartDate, this.patient?.Info?.EncStartTime]
                .filter((part) => !!part)
                .join(' '),
            } as PatLUResultsEncounter,
            isInquiryMode: false,
          },
          'episode-search-form'
        );
        const episodeModal = this.modalService.show(EpisodeselectComponent, modalOptions);
        // Subscribe to this modal ref's own onHidden, not the shared modalService.onHidden — the
        // latter fires for ANY modal in the app and can be consumed by an unrelated hide (e.g. a
        // date-validation warning) before the user ever acts on this picker, silently swallowing the
        // "Add" click. Drug Therapy's identical picker (drug-therapy.component.ts:1034) uses the
        // modal-ref-scoped observable for the same reason.
        const finished = episodeModal.onHidden.subscribe(() => {
          finished.unsubscribe();
          const chosen = episodeModal?.content?.formResult;
          // 'NEW' is unreachable here — the shared picker hides its Add button for the "IE-SURG"
          // pseudo function code, matching legacy's EpisodeLookup.btnAdd_Click, which never resolves
          // a real function record for it and so never redirects into the Surgery module.
          if (chosen && typeof chosen !== 'string') {
            this.linkSurgery(chosen.OID ?? 0);
          }
        });
      });
  }

  /** linkSurgery loads a qualifying surgery episode and copies its data onto this infection record. */
  public linkSurgery(episodeOID: number): void {
    if (!episodeOID) {
      this.openMessage(
            'Midas',
            'No surgery cases qualify',
            MessageIcon.info,
            [
              {
                text: 'Ok',
                value: 'Ok',
                buttonType: MessageButtonType.primary,
                action: MessageAction.close,
              },
            ]
          );
      return;
    }

    this.infectionService.removeLock(this.surgeryLockID);
    this.surgeryLockID = 0;
    this.surgeryOID = 0;

    this.infectionService
      .getSurgery(this.encounterOID, episodeOID, this.siteParameter?.IsEntryAllowedByInfection === false)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((surgery: Surgery) => {
        if (!surgery) {
          return;
        }

        if (surgery.LockMessage) {
          this.openMessage(
            'Midas',
            surgery.LockMessage + '\nSurgery data may not be loaded at this time.',
            MessageIcon.warning,
            [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
          );
          return;
        }

        this.surgeryOID = surgery.OID ?? 0;
        this.surgeryLockID = surgery.LockID ?? 0;
        this.patientStatusOID = surgery.Status?.OID ?? 0;

        const physician = this.theForm.get('Physician') as UntypedFormGroup;

        // Trust the linked surgery's date as the new "last valid" baseline BEFORE patching it onto
        // the form below — `cm-date`'s (changed) output still fires on the writeValue that patchValue()
        // triggers whenever the control's value actually transitions (e.g. blank -> the linked date, or
        // a previously-linked date -> blank), which reaches (surgeryDateChanged)="validateSurgeryDate()"
        // synchronously, before this line could otherwise run. Seeding first means that on-link call
        // already matches its own "last valid" value and bails out via validateSurgeryDate's early-return
        // guard, instead of running the cross-date check against the stale pre-link snapshot and showing
        // the warning on a link that never touched Surgery Date as a user edit.
        this.lastValidSurgeryDate = surgery.DateOfSurgery ?? '';

        physician.patchValue({
          ORRoom: surgery.ORRoom ?? EMPTY_DICT_ENTRY,
          AnesType: surgery.AnesType ?? EMPTY_DICT_ENTRY,
          AnesRisk: surgery.AnesRisk ?? EMPTY_DICT_ENTRY,
          SurgClass: surgery.SurgClass ?? EMPTY_DICT_ENTRY,
          SurgStartTime: surgery.SurgStartTime ?? '',
          SurgEndTime: surgery.SurgEndTime ?? '',
          DateOfSurgery: surgery.DateOfSurgery ?? '',
        });

        if (!physician.get('Physician')?.value?.OID && surgery.Surgeon) {
          physician.get('Physician').setValue(surgery.Surgeon);
        }

        // Rebuild procedure grids after linking surgery.
        this.rebuildSurgeryProcedureArrays(surgery);

        this.recalcSurgTime();

        this.infectionService
          .buildProcedureLookup(this.encounterOID, this.surgeryOID)
          .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((found: boolean) => {
            this.hasProcs = !!found;
            this.applySurgeryEntryModel();
            this.calcNNIS();
            this.cd.detectChanges();
          });

        this.infectionService
          .setFocusDate(String(this.theData?.OID ?? 0), physician.get('DateOfSurgery')?.value as string)
          .pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

        this.theForm.markAsDirty();
      });
  }

  /** unlinkSurgery clears every surgery-sourced value, empties both procedure grids and drops the lock. */
  public unlinkSurgery(): void {
    const physician = this.theForm.get('Physician') as UntypedFormGroup;
    // The four dictionary controls are explicitly zeroed (not just blanked) so the save clears them.
    ['ORRoom', 'AnesType', 'AnesRisk', 'SurgClass'].forEach((f) =>
      physician.get(f)?.setValue(_cloneDeep(EMPTY_DICT_ENTRY))
    );
    physician.patchValue({ SurgStartTime: '', SurgEndTime: '', DateOfSurgery: '', SurgTime: '' });
    // Reset the "last valid" Surgery Date snapshot directly — see linkSurgery()'s matching line.
    // Otherwise a stale non-empty snapshot from the surgery just unlinked could coincidentally equal
    // a NEXT linked surgery's date (or a date the user types) and wrongly suppress that cross-check.
    this.lastValidSurgeryDate = '';
    (physician.get('Procedures') as UntypedFormArray).clear();
    (physician.get('EncounterProcedures') as UntypedFormArray).clear();
    this.patientStatusOID = 0;
    this.infectionService.removeLock(this.surgeryLockID);
    this.surgeryLockID = 0;
    this.surgeryOID = 0;
    this.infectionService.setFocusDate(String(this.theData?.OID ?? 0), '').pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.infectionService.buildProcedureLookup(this.encounterOID, 0).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((found: boolean) => {
      this.hasProcs = !!found;
      this.applySurgeryEntryModel();
    });
    this.theForm.markAsDirty();
  }

  /** canLinkSurgery — Link is available only while no surgery is linked. */
  public get canLinkSurgery(): boolean {
    return !this.surgeryOID && !this.isInquiryMode;
  }

  public get canUnlinkSurgery(): boolean {
    return !!this.surgeryOID && !this.isInquiryMode;
  }

  /** ---------------------------------------------------------------- save / cancel */

  /** saveForm validates and saves. `saveOnly = 1` keeps the page (and the locks) open. */
  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    // Onset/Surgery date ordering is enforced only via the (onblur)/(surgeryDateChanged) handlers
    // below, which show their modal asynchronously and never touch theForm's validity — so a Save
    // click that lands before that modal resolves (or without either event firing first) sailed
    // through with an invalid combination still on the form. Re-check synchronously here and block
    // the save outright — routed to whichever field's value actually moved since its own last-valid
    // snapshot, since validateOnsetDate()/validateSurgeryDate() each only revert THEIR OWN control
    // (see those methods); calling the wrong one would blank out the untouched, valid field instead.
    // Deliberately NOT `dirty`-based: `cm-date`'s calendar-picker button drives `bsValue` through a
    // separate two-way binding that doesn't reliably go through the ControlValueAccessor path Angular
    // uses to mark a control dirty, so `dirty` was found to under-report a calendar-driven edit —
    // routing to the wrong validator, which showed the Onset message and blanked Onset instead of
    // Surgery.
    if (this.hasOnsetBeforeSurgeryDate()) {
      const surg = this.theForm.get('Physician').get('DateOfSurgery');
      const onset = this.theForm.get('DateOfOnset');
      const surgeryMoved = surg?.value !== this.lastValidSurgeryDate;
      const onsetMoved = onset?.value !== this.lastValidOnsetDate;
      if (surgeryMoved && !onsetMoved) {
        this.validateSurgeryDate();
      } else {
        this.validateOnsetDate();
      }
      return;
    }

    this.handleInlineOnSave = true;
    this.saveAndClose = saveAndClose;
    this.saveOnly = saveAndClose ? null : 1;
    this.closeEvent = 'Save';

    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);

    // Recompute from scratch on every Save click — otherwise a tab whose issue was already fixed
    // keeps its stale entry (and alert-triangle icon) until every other tab becomes valid too,
    // since processInvalidSave() below only ADDS to this map, it never removes a now-valid tab.
    this.invalidTabAndFields.clear();

    /*
     * Match the working HCM implementation (Certification/DischargePlanning/
     * ConcurrentReviewEntry): a single validation pass, no early-return-and-
     * redirect on the first Save click.
     */
    this.theForm.markAllAsTouched();
    updateFormValidity(this.theForm);
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (
      this.theForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.renderedUF &&
      this.loadedUserFields
    ) {
      const hasVisibleMandatory = this.hasVisibleMandatoryUserFields();
      if (hasVisibleMandatory) {
        await this.child?.processOnSaveRules();
        this.isInvalidUF = true;
        this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(InfectionControlTabs, true, null, true);
        this.documentGenerateSelected = null;
        return;
      }
    }
    this.isInvalidUF = false;

    let userFieldsValid = true;

    if (this.child && !this.isInquiryMode) {
      const userFieldRulesPassed =
        (await this.child.processOnSaveRules()) ?? true;

      updateFormValidity(this.child.theForm);
      this.child.theForm.markAllAsTouched?.();

      userFieldsValid = !!this.child.theForm?.valid && userFieldRulesPassed;

      this.syncUserFieldsData();
    }

    this.isInvalidUF = !userFieldsValid;
    this.hasMandatory = this.rulesService.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.theForm);
    }

    if (this.theForm.valid && userFieldsValid && !this.isLoading) {
      this.invalidTabAndFields.clear();
      this.submittedInvalid = false;

      this.buildData();

      // Access Log: Create/Modify is written only after the database save succeeds.
      // Do not audit a save attempt that the server rejects.
      this.finishSave(saveAndClose);
      return;
    }

    /*
     * Validation failed: surface UF errors and never reach finishSave().
     */
    if (
      this.child?.theModel?.invalidGrids?.length ||
      this.child?.theModel?.invalidMultiDictControls?.length ||
      this.child?.theForm?.invalid ||
      this.hasMandatory
    ) {
      this.isInvalidUF = true;
    }

    this.processInvalidSave(
      InfectionControlTabs,
      true,
      null,
      true
    );

    this.documentGenerateSelected = null;
  }

  /** finishSave posts the payload and handles the legacy failure contract (OID < 0 == failure). */
  public finishSave(saveAndClose: boolean): void {
    // Convert null to 0 for the API (server expects a number)
    const saveOnlyValue = this.saveOnly ?? 0;
    // Results is read-only-in and must never be posted back (see buildData()) — stripped here, from a
    // shallow copy, so theData itself keeps it for the Microbiology Results grid / pill storage.
    const saveData: InfectionControl = { ...this.theData };
    delete (saveData as Record<string, unknown>).Results;

    // While a secure comment is being edited, cm-comment prefixes the value with a $C(4) marker so an
    // unsaved new comment can be told apart from the stored ones. Cache never allows that character in
    // stored data, so it comes off the payload copy only (same as Microbiology's buildSavePayload()):
    // theData keeps it, because buildData() also feeds the pill snapshot and without the marker
    // cm-comment's createArray() restores the draft as a saved, timestamped comment.
    if (this.secureComments) {
      saveData.Comments = this.prepCommentForSave(saveData.Comments);
    }

    // The CM document list is a separate store (DocumentCMDocListSet/Get), not part of the episode
    // record — the side panel re-reads it with documentGenerateList every time it opens, so comments and
    // file attachments only survive a reopen if they are pushed there. buildData() strips documentList
    // from the payload; this is what actually persists it. Called as a pair immediately before the save,
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();

    // Cleanup secure comment markers from user fields before save
    if (this.secureComments && this.extScreenData) {
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
    }

    this.infectionService
      .saveInfectionControl(saveData, this.extScreenData, saveOnlyValue)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(
        (response: number) => {
          if (response < 0 || response === null || response === undefined) {
            this.openMessage('Midas', 'There was a problem with the save.  Data was not saved.', MessageIcon.error, [
              { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]);
            this.toastService.ErrorToast();
            this.documentGenerateSelected = null;
            return;
          }
          // Legacy stamps the new OID back onto the form's episode identity.
          this.theData.OID = response;
          this.episodeOID = response;

          // Access Log: audit only after the save has succeeded and the real OID is known.
          this.accessLog.Action = this.formState === 'New' ? AccessLogAction.Create : AccessLogAction.Modify;
          this.accessLog.DataSaved = true;
          // AB#1778958: its own entry row, open until the page closes (closed with the page's other rows) - never an exit
          // against the record OID
          this.accessLog.EntryLog = true;
          this.accessLog.OID = this.theData?.OID ?? null;
          this.AccessLogSaved = true;
          this.formState = 'Modify';
          this.postSaveAccessRow(this.accessLog).subscribe({
            error: () => {
              // The data save succeeded; an audit failure must not make the save appear to fail.
            },
          });

          // A brand-new episode was saved under OID 0 — re-key the document panel's session state off
          // the real OID so closing the pill purges it (and so the panel is not left on the OID 0 key).
          this.setDocumentStorageKey();
          // `isDirty` is the RESTORE flag: initializePageTracking() seeds it from session storage so a pill
          // the user left dirty comes back dirty (setFormStatus() re-applies it from onAssignedField()).
          // It has to be cleared here as well as marking the form pristine — refreshCurrentResult() below
          // re-runs onAssignedField(), and a stale `true` would immediately re-dirty the just-saved form,
          // which ngDoCheck then writes straight back onto the pill. cancelForm() reads BOTH
          // (`theForm.dirty || pill isDirty`), so the Unsaved Changes prompt would keep reappearing on
          // every subsequent Cancel even though nothing is unsaved.
          this.isDirty = false;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.theForm?.markAsUntouched();
          this.child?.theForm?.markAsPristine();

          // Handle document generation (similar to microbiology pattern)
          if (this.documentGenerateSelected !== null) {
            // Update moduleInfo with the latest episode OID
            this.buildModuleInfo();

            // Trigger the appropriate document generation
            if (this.documentGenerateSelected === 'singleDocument') {
              this.generateDocumentsComponent()?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.generateDocumentsComponent()?.loadGroupDocument();
            }

            this.documentGenerateSelected = null; // Reset after triggering
            return; // Don't show toast or navigate when generating documents
          }

          if (saveAndClose) {
            // BOTH locks are released on this exit path.
            this.infectionService.removeLock(this.surgeryLockID);
            this.surgeryLockID = 0;
            this.cleanupPage(this.theData.LockID);
            this.router.navigate([this.getReturnRoute()]);
          } else {
            // Save-only: a brand-new entry's first save just got its real, server-assigned OID.
            // Per product decision (AB#1746690 comment thread): reopening a record already open in
            // THIS browser must redirect back to that open pill — "Locked" is reserved for a genuinely
            // different user/session holding it. Re-key the pill/URL to the real OID BEFORE refreshing
            // (mirrors encounter.component.ts / support-services-entry.component.ts's rewriteURL()) so
            // Navigation.renavigate()'s open-pill lookup can match this pill on a later launch instead
            // of falling through to a fresh lock check against a pill nothing knows is already open.
            this.rewriteURL();
            this.refreshCurrentResult();
          }
          // Normal save flow (no document generation)
          this.toastService.successToast();
        },
        () => this.toastService.ErrorToast()
      );
  }

  /** rewriteURL re-keys the pill and address bar to the record's real, server-assigned OID once a
   *  brand-new entry has been saved for the first time — mirrors encounter.component.ts /
   *  support-services-entry.component.ts's identical helper. Without this the pill stays registered
   *  under the componentKey initializePageTracking() built from the pre-save route params
   *  (EpisodeOID 0), so Navigation.renavigate()'s open-pill lookup (keyed on the REAL OID a later
   *  launch resolves) can never match it, and the browser URL is left pointing at `/0`. */
  private rewriteURL(): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = this.episodeOID?.toString();
    const componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  /**
   * Re-fetches the saved result in place after Save, without closing the pill.
   * Similar to microbiology's refreshCurrentResult() pattern.
   */
  private refreshCurrentResult(): void {
    if (!this.episodeOID) {
      return;
    }

    // Fallback only for a zero response — mirrors HCM's loadTheData() tempLockID pattern
    // (encounter.component.ts / support-services-entry.component.ts): trust the server's own LockID
    // when it comes back non-zero, and fall back to the lock we already believed we held only when
    // it doesn't.
    const tempLockID = this.theData?.LockID ?? 0;

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Re-fetch in ENTRY mode (this.functionCode), not inquiry ('II'): an inquiry-mode read never
    // takes or refreshes a lock, so re-fetching as inquiry risks the server treating this as a
    // release rather than a retention of the lock this save-only click is meant to keep.
    this.infectionService
      .getInfectionControl(this.encounterOID, this.episodeOID, this.functionCode)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(
        (response) => {
          if (!response) {
            this.spinner.hide();
            return;
          }
          this.theData = response.Data ?? {};
          if (!this.theData.LockID && tempLockID) {
            this.theData.LockID = tempLockID;
          }
          this.surgeryOID = this.theData.SurgeryOID ?? 0;
          this.surgeryLockID = this.theData.SurgeryLockID ?? 0;
          if (response.ExtScreenData?.RootField) {
            this.extScreenData = { ...response.ExtScreenData };
          }
          this.cd.detectChanges();

          // Legacy loads the procedure lookup BEFORE the procedure grids bind (FormDataLoad step 4),
          // unconditionally — see getInfectionFromDB() above for why this must not be gated on
          // `this.surgeryOID`.
          this.infectionService
            .buildProcedureLookup(this.encounterOID, this.surgeryOID)
            .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((found: boolean) => {
              this.hasProcs = !!found;
              this.assignFields(true);
            });
        },
        () => {
          this.spinner.hide();
          this.toastService.ErrorToast('Unable to reload the form');
        }
      );
  }

  /** hasUnsavedChanges — `theForm` covers every tab EXCEPT User Fields: those controls live on the
   *  deferred `UserFieldsComponent`'s own form (`this.child`, ModuleComponent), so a user-field-only edit
   *  leaves `theForm` pristine. The footer pill already accounts for that (ModuleComponent.ngDoCheck's
   *  `multipleUserfields` sweep), so anything else that guards on unsaved changes has to OR the two the
   *  same way — see encounter / support-services-entry / focus-entry.
   *
   *  `touched && !isLoading` mirrors `OpenitemsService.handleDirtyStatus()`: the user-fields form is also
   *  marked dirty programmatically while it renders, so `dirty` alone would report unsaved changes for a
   *  user who merely OPENED the User Fields tab. */
  public hasUnsavedChanges(): boolean {
    const userFields = this.child?.theForm;
    return !!(this.theForm?.dirty || (userFields?.dirty && userFields?.touched && !this.child?.isLoading));
  }

  /** Synchronizes parent ExtScreenData with the current deferred User Fields child. */
  private syncUserFieldsData(): void {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
  }

  /** buildData folds every tab group onto theData and applies the save-time business rules in legacy order.
   *  @param preserveEmptyRows forwarded to cleanUpForm() — see its doc comment. */
  public buildData(preserveEmptyRows = false): void {
    this.syncUserFieldsData();

    // Legacy runs CalcNNIS then forces Reportable before reading the controls.
    this.calcNNIS();
    const agency = this.theForm.get('General').get('Agency') as UntypedFormArray;
    if (agency?.length) {
      this.theForm.get('General').get('Reportable').setValue(true);
    }

    // Raw, not `.value`: `SurgTime` and — under `IsEntryAllowedByInfection = false` — the whole surgery
    // block are `disable()`d (applySurgeryEntryModel), and Angular omits disabled controls from a group's
    // `.value`, so linked surgery data never reached theData/the pill snapshot.
    const value = this.theForm.getRawValue();
    // The form's OID control is never re-patched after finishSave() stamps the real, server-assigned
    // OID onto theData (e.g. after a "Generate Document" save) — so `...value` below would clobber it
    // back to the stale 0 it was created with, causing the next save to insert a duplicate record
    // instead of updating the one just created. Preserve the identity stamp across the rebuild.
    const savedOID = this.theData?.OID ?? value.OID;
    const savedLockID = this.theData?.LockID;
    this.theData = {
      ...this.theData,
      ...value,
      ...value.General,
      ...value.Physician,
      ...value.Organisms,
      ...value.PriorConditions,
    };
    this.theData.OID = savedOID;
    this.theData.LockID = savedLockID;
    delete (this.theData as Record<string, unknown>).General;
    // NOT Physician: the Physician GROUP has its own field named "Physician" (the dictionary
    // picker), so `...value.Physician` above already overwrote the top-level `Physician` key with
    // the correct DictTerm via that natural name collision — deleting it here would strip the
    // selected physician from the payload right before save (silent data loss on reopen).
    delete (this.theData as Record<string, unknown>).PriorConditions;
    // documentList is the UI-only FormArray initDocumentList() adds for the side panel to bind to, so the
    // `...value` spread above sweeps it in. `ServerClasses.InfectionControl` has no such member: the save
    // silently drops it (still returning an OID, which is why this looked like it worked) and the episode
    // GET can never return it. The rows belong to a separate store, pushed there by finishSave()'s
    delete (this.theData as Record<string, unknown>).documentList;

    // Identity + lock stamps legacy applies immediately before the save call.
    this.theData.PatientOID = this.patientOID;
    this.theData.EncounterOID = this.encounterOID;
    this.theData.SurgeryOID = this.surgeryOID;
    this.theData.SurgeryLockID = this.surgeryLockID;

    // Microbiology Results tab (8.2 track A) — F6 / D-11. `Results` is read-only-in and is NEVER posted
    // back as a mutation (legacy never assigns `InfectionControl.Results` on save); the host↔result
    // association persists ONLY through `AttachedResults`, rebuilt from scratch here out of the checked
    // rows. This runs on `theData` directly (not inside a form group) so it survives the `...value`
    // spread above rather than being spread away with the tab groups deleted above.
    this.theData.AttachedResults = (this.theData.Results ?? [])
      .filter((r) => r.Attached)
      .map((r) => ({
        LastImportDate: r.LastImportDate,
        LastImportTime: r.LastImportTime,
        LastImportUser: r.LastImportUser,
        Results: { OID: r.OID, Code: '', Name: '' },
      }));

    // `Results` is read-only server data (microbiology import rows) that must never be posted back —
    // but it is intentionally NOT deleted from `theData` here: `theData` is the same object the
    // Microbiology Results grid is bound to ([theModel]="theData") and the one getDataToStore()
    // snapshots into pill session storage. Deleting it in place used to blank the grid the moment the
    // user navigated away and back (buildData() runs on every getDataToStore() call). finishSave()
    // strips it from the actual save payload instead, leaving this in-memory copy intact.

    this.cleanUpForm(preserveEmptyRows);
  }

  /** cleanUpForm drops fully-empty rows and strips the grid-only controls the DTOs do not carry.
   *  @param preserveEmptyRows skips the empty-row drop (but still strips grid-only controls) — set by
   *  `getDataToStore()`'s call so a row the user left blank (e.g. one `isExpandInError` is refusing to
   *  let them collapse) survives the pill snapshot instead of being deleted before it can ever be
   *  restored. The real Save path (this.buildData() called from finishSave()) never passes this: a
   *  truly-blank row should still never reach the server. */
  protected cleanUpForm(preserveEmptyRows = false): void {
    const gridArrays = [
      this.theData.Agency,
      this.theData.PredispTreatment,
      this.theData.Procedures,
      this.theData.EncounterProcedures,
      this.theData.Organisms,
      this.theData.Antimicrobials,
      this.theData.Isolations,
      this.theData.PreopAntimicrobials,
      this.theData.RiskFactors,
      this.theData.Diagnostics,
      this.theData.Implants,
    ];

    if (!preserveEmptyRows) {
      gridArrays.forEach((rows) => this.clearEmpty(rows));
      for (let i = 0; i < (this.theData.Organisms?.length ?? 0); i++) {
        this.clearEmpty(this.theData.Organisms[i].Sensitivities);
      }
      // Procedures/EncounterProcedures carry a boolean Attribution column that always reads as
      // "non-empty" to the generic isEmpty() check (a boolean `false` isn't null/''), so clearEmpty()
      // above never drops them — drop directly by Procedure alone, regardless of Attribution: a row
      // with no procedure picked identifies nothing and must never reach the server even if the user
      // left Attribution checked.
      this.dropEmptyProcedureRows(this.theData.Procedures);
      this.dropEmptyProcedureRows(this.theData.EncounterProcedures);
    }

    for (let i = 0; i < (this.theData.Organisms?.length ?? 0); i++) {
      this.stripGridControls(this.theData.Organisms[i].Sensitivities);
    }
    gridArrays.forEach((rows) => this.stripGridControls(rows));
  }

  /** dropEmptyProcedureRows removes a Procedures/EncounterProcedures row with no Procedure picked —
   *  regardless of whether Attribution is checked, since Attribution alone identifies nothing. Mirrors
   *  legacy `EmptyRowsIgnore = True`. */
  private dropEmptyProcedureRows(rows: unknown[]): void {
    for (let i = (rows?.length ?? 0) - 1; i >= 0; i--) {
      const row = rows[i] as Record<string, unknown>;
      const procedureOID = (row?.Procedure as { OID?: number })?.OID ?? 0;
      if (!procedureOID) {
        rows.splice(i, 1);
      }
    }
  }

  /** stripGridControls removes `FieldID`/`isNew` — grid-only controls absent from every row DTO. */
  private stripGridControls(rows: unknown[]): void {
    (rows ?? []).forEach((row: Record<string, unknown>) => {
      delete row.FieldID;
      delete row.isNew;
    });
  }

  /** getDataToStore snapshots everything needed to restore the pill without a re-fetch.
   *  `buildData(true)` — a row the user left blank (e.g. one an `isExpandInError` grid is refusing to
   *  let them collapse) must survive the snapshot, or it is deleted before it can ever be restored and
   *  re-expanded on return — the same requirement Microbiology's buildData()/getDataToStore() satisfy
   *  by never stripping empty rows at all. */
  protected getDataToStore(): InfectionControlStorageEntity {
    this.buildData(true);
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      patientOID: this.patientOID,
      encounterOID: this.encounterOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      theData: this.theData,
      extScreenData: this.extScreenData,
      siteParameter: this.siteParameter,
      surgeryOID: this.surgeryOID,
      surgeryLockID: this.surgeryLockID,
      patientStatusOID: this.patientStatusOID,
      hasProcs: this.hasProcs,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      accessLogID: this.AccessLogID,
      // Combined, not theForm alone: a user-field-only edit leaves theForm pristine (hasUnsavedChanges()).
      isDirty: this.hasUnsavedChanges(),
      submittedInvalid: this.submittedInvalid,
      invalidTabAndFields: this.invalidTabAndFields,
      selectedTab: this.selectedTab,
      selectedOrganismIndex: this.currentOrganismIndex,
      isInquiryMode: this.isInquiryMode,
      // ngOnDestroy copies sidebarEnabled into lastCommentStatus BEFORE super.ngOnDestroy() runs this,
      // so the panel reopens on the pill it was left open on (PillEntity.commentSidebarState).
      commentSidebarState: this.lastCommentStatus,
      // Same for the document list panel (lastDocumentStatus / documentSidebarEnabled).
      documentSidebarState: this.lastDocumentStatus,
      isInvalidDocSidebar: this.isInvalidDocSidebar,
      documentLength: this.documentLength,
      userfieldsClicked: this.renderedUF,
      loadedUserFields: this.loadedUserFields,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      handleInlineOnSave: this.handleInlineOnSave,
    } as unknown as InfectionControlStorageEntity;
  }

  /** cancelForm releases the surgery lock in addition to the base cleanup. */
  public cancelForm(theForm, theData, accessLog?, closeDirtyForm: boolean = false) {
    this.infectionService.removeLock(this.surgeryLockID);
    this.surgeryLockID = 0;
    super.cancelForm(theForm, theData, accessLog, closeDirtyForm);
  }

  /** ---------------------------------------------------------------- tools bar */

  /** CountFiles returns the number of attachments on this record. */
  public CountFiles(): number {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** AttachFiles opens the attachments modal. */
  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Infection Control', this.modalService);
  }

  /** validateForm is the (isFormValid) handler of `cm-app-generate-documents`: the tool does not
   *  generate anything itself, it reports WHICH menu entry was picked and asks the form to save. The
   *  document lookup is opened from finishSave once the episode is on the database — a document merged
   *  against an unsaved (or OID 0) episode would come back empty. `saveForm()` is called without
   *  `saveAndClose` so `saveOnly = 1` and the record, its lock and this pill all stay open behind the
   *  lookup. */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    void this.saveForm();
  }


  /** infectionSelected reports whether the header Infection dictionary has a value
   *  (the Infection Details tool is enabled only then). */
  public get infectionSelected(): boolean {
    return !!this.theForm?.get('Infection')?.value?.OID;
  }

  /** openInfectionComments shows the read-only comment text held against the selected infection
   *  *dictionary term*. The OID passed is `Infection.OID` from the header dictionary field — never
   *  the episode or encounter OID; those would load some other term's text or none at all.
   *  The modal fetches its own body, so nothing is pre-loaded here. */
  public openInfectionComments(): void {
    const infection = this.theForm?.get('Infection')?.value;
    if (!infection?.OID) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<InfectionCommentsModalComponent>(
      {
        infectionOID: infection.OID,
        infectionName: infection.Name ?? '',
      },
      // Must match a rule in cm-core/styles/modal.scss — an unstyled class (e.g. Bootstrap's
      // undefined 'modal-md') leaves the dialog at the 500px default, top-aligned and with no
      // height, which collapses the comment box and strands the OK button.
      'infection-details-modal'
    );
    this.infectionCommentsRef = this.modalService.show(InfectionCommentsModalComponent, modalOptions);
  }

  /** registerForSidebarComments publishes the comment control into the shared side panel.
   *  Called from onAssignedField — i.e. only once the loaded (or session-restored) comment is on the
   *  form — because `hasOldComments` is what switches on the side panel's "don't overwrite an existing
   *  comment with an empty value" guard (sidebar.component.ts:601). */
  public registerForSidebarComments(): void {
    if (this.commentsSidebarRegistered) {
      return;
    }
    this.commentsSidebarRegistered = true;

    if (this.theForm?.get('Comments')?.value) {
      this.hasOldComments = true;
    }
    this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureComments,
              commentsData: this.theForm?.get('Comments')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
              // The side panel lives in the app shell, so cm-comment cannot read this record's identity
              // off the route: without these its old-comment expand/collapse session keys are built from
              // blanks and collide with every other module's (comment.component.ts:530). Strings, to
              // match CommentTemplateOptions — the keys are built by concatenating these with the
              // route-derived fallbacks.
              encounterOID: String(this.encounterOID),
              functionCode: this.functionCode,
              patientOID: String(this.patientOID),
              episodeOID: String(this.episodeOID),
            });
          }
        })
      )
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    // the sidebar echoes the edited comment back as a plain string (CommentsObj is the outbound shape)
    this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((commentsData: string) => {
        this.theForm?.get('Comments')?.patchValue(commentsData);
        this.theForm?.get('Comments')?.markAsDirty();
      });
  }

  public toggleCommentSidebar(): void {
    // onAssignedField normally registers the panel; do it here too (no-op when already registered) so the
    // button still works on the paths where the record never loaded — a failed fetch, or a restored pill
    // whose stored entity carried no data.
    this.registerForSidebarComments();
    const commentsCtrl = this.theForm?.get('Comments');
    const docCtrl = this.theForm?.get('documentList');

    // Prevent toggling if EITHER sidebar has validation errors (comprehensive guard)
    if (
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      // Track invalid document sidebar state for persistence across pill switches
      if (this.documentSidebarEnabled && docCtrl?.invalid) {
        this.isInvalidDocSidebar = true;
      }
      return;
    }

    // Clear invalid flag when sidebar can be toggled successfully
    this.isInvalidDocSidebar = false;

    // Close document sidebar (mutual exclusion - only one panel visible at a time)
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }

    // Toggle comment sidebar state
    this.sidebarEnabled = !this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(this.sidebarEnabled);
  }

  /** registerForSidebarDocument publishes this episode's identity and document array into the shared
   *  side panel. Overrides the base version, which tracks the panel's open state on `sidebarEnabled` —
   *  the field this form already uses for the COMMENTS panel, so the base implementation would report
   *  the document panel open whenever comments were. */
  public registerForSidebarDocument(): void {
    this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm?.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  public toggleDocumentSidebar(): void {
    const commentsCtrl = this.theForm?.get('Comments');
    const docCtrl = this.theForm?.get('documentList');

    // Prevent toggling if EITHER sidebar has validation errors (comprehensive guard)
    if (
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      // Track invalid document sidebar state for persistence across pill switches
      if (this.documentSidebarEnabled && docCtrl?.invalid) {
        this.isInvalidDocSidebar = true;
      }
      return;
    }
    this.isInvalidDocSidebar = false;
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }

    // Toggle document sidebar state
    this.documentSidebarEnabled = !this.documentSidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(this.documentSidebarEnabled);
  }

  /** Opens the same Online Help page as the Help icon in the application header */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  /** ---------------------------------------------------------------- Tabs */

  /** selectedTabWithInfo handles the single selection event sympl-tabs raises for the whole strip:
   * it feeds the emitted tab name to the base-class heading tracking and defers the User Fields
   * render until that tab is opened. */
  public selectedTabWithInfo(event: CustomEvent<{ id?: string; index?: number; name?: string }>): void {
    const heading = event?.detail?.name;
    if (!heading) {
      return;
    }
    // sympl-tabs also emits for the tab that is ALREADY selected — its own initial load, and the base
    // assignFields() re-clicking the errored tab (selectTabByName) once user fields finish loading on a
    // restored pill. Only a real move to another tab may close the side panels; otherwise returning to a
    // pill that has validation errors shut the comments panel it was left open on.
    // Compared against the last EMITTED index, not initialActiveTabIndex(): navigateToUserFieldsTab()
    // moves that signal ahead of the emit, which would make a real tab move look like a re-select.
    const tabChanged = event?.detail?.index == null || event.detail.index !== this.lastSelectedTabIndex;
    if (event?.detail?.index != null) {
      this.lastSelectedTabIndex = event.detail.index;
      this.initialActiveTabIndex.set(event.detail.index);
    }

    // Close sidebars when switching between tabs
    if (tabChanged && this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }
    if (tabChanged && this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }

    this.onTabSelect({ heading });
    this.loadUFOnSelect(heading === InfectionControlTabHeaders.UserFields);
  }

  /** ---------------------------------------------------------------- User Fields */

  public loadUFOnSelect(e?: boolean): void {
    if (e && !this.renderedUF && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
      this.renderedUF = true;
    } else if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildData(true);
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  private rebuildSurgeryProcedureArrays(surgery: Surgery): void {
    const physician = this.theForm.get('Physician') as UntypedFormGroup;

    const procedures = physician.get('Procedures') as UntypedFormArray;
    const encounterProcedures = physician.get('EncounterProcedures') as UntypedFormArray;

    procedures.clear();
    encounterProcedures.clear();

    (surgery.Procedures ?? []).forEach((procedure, index) => {
      procedures.push(this.rowBuilders.Procedures(procedure, index));
    });

    (surgery.EncounterProcedures ?? []).forEach((procedure, index) => {
      encounterProcedures.push(this.rowBuilders.EncounterProcedures(procedure, index));
    });
  }
  private updateMandatoryFlags(): void {
    if (this.extScreenData) {
      // Before the User Fields tab has been opened this session (deferRenderUntilSelected),
      // `this.child` is undefined — fall back to the raw extScreenData fetched from the DB
      // this load, rather than leaving a stale `hasMandatoryUserFields` (e.g. restored from a
      // pill) unrevalidated and wrongly forcing a redirect to a tab that already has no
      // unmet mandatory fields.
      const currentUserFieldData = this.child?.userFieldsData() ?? this.extScreenData;
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.theForm
      );
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  /** hasVisibleMandatoryUserFields avoids navigating to the User Fields tab when its mandatory fields would be hidden by OnLoad rules.
   *
   *  Short-circuits to false when neither `hasMandatory` (the local, rule-controlled-field-aware
   *  static check) nor `hasMandatoryUserFields` (MandatoryFieldChecker's rule-based check) found
   *  anything unmet. This is deliberate: MandatoryFieldChecker.hasVisibleMandatoryFields's OWN
   *  static-field walk does NOT know about rule-controlled fields (e.g. F39 "Medicare Patient" is
   *  statically `Mandatory: true` but only actually required while the "Case is Ready for NHSN
   *  Submission" checkbox is checked, per the "Require Medicare Patient" OnLoadChange rule) — so
   *  it would report F39 as mandatory even when that rule's condition isn't met. Only calling it
   *  once we already know (via the locally-corrected flags) that something is genuinely unmet
   *  avoids that false positive without touching the shared MandatoryFieldChecker class. */
  private hasVisibleMandatoryUserFields(): boolean {
    if (this.extScreenData && (this.hasMandatory || this.hasMandatoryUserFields)) {
      const currentUserFieldData = this.child?.userFieldsData() ?? this.extScreenData;
      return MandatoryFieldChecker.hasVisibleMandatoryFields(currentUserFieldData, this.theForm);
    }
    return false;
  }
  private navigateToUserFieldsTab(): void {
    this.invalidTabAndFields.set('UserFields', new Set(['UserFields']));

    const userFieldsIndex = InfectionControlTabs.UserFields;
    this.initialActiveTabIndex.set(userFieldsIndex);

    // Force the deferred cm-tab-user-fields to render (loadUFOnSelect only fires from a real click).
    if (!this.renderedUF) {
      this.activeTabHeading = InfectionControlTabHeaders.UserFields;
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
  }

  /** hasMandatoryField walks the extended-screen field tree looking for an unfilled mandatory field.
   *  Fields targeted by an active OnLoadChange rule's Mandatory/NotMandatory action (e.g. F39
   *  "Medicare Patient", statically `Mandatory: true` but only actually required while the
   *  "Case is Ready for NHSN Submission" checkbox is checked, per the "Require Medicare Patient"
   *  rule) are skipped here — this walk has no rule-condition evaluation of its own, so treating
   *  their static flag as unconditional truth would force a save-block even when the rule's
   *  condition isn't met. Those fields are instead correctly covered by `hasMandatoryUserFields`
   *  (MandatoryFieldChecker.checkMandatoryFromRawData, which IS rule-condition-aware). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private hasMandatoryField(fields: any[], ruleControlledFieldIds?: Set<string>): boolean {
    if (!fields || !Array.isArray(fields)) return false;
    ruleControlledFieldIds ??= this.getRuleControlledUserFieldIds();

    return fields.some((field) => {
      if (field.Mandatory === true && !ruleControlledFieldIds.has(field.FieldID)) {
        if (field.Type === 'Grid') {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs = field.Fields?.map((f) => f.FieldID) || [];
          if (childFieldIDs.length === 0) {
            return true;
          }
          const gridData = this.extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));
          if (!gridData || gridData.length === 0) {
            return true;
          }
          const hasAnyData = gridData.some((rowData) => {
            const value = rowData.DisplayValue || rowData.LogicalValue;
            return (
              value &&
              value !== '' &&
              value !== '0' &&
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              !(typeof value === 'object' && value && (value as any).OID === 0)
            );
          });
          if (!hasAnyData) {
            return true;
          }
          return this.hasMandatoryField(field.Fields, ruleControlledFieldIds);
        } else {
          const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
          if (!fieldData) return true;
          const value = fieldData.DisplayValue || fieldData.LogicalValue;
          const isEmpty =
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);
          if (isEmpty) return true;
        }
      }

      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields, ruleControlledFieldIds)) {
        return true;
      }

      return false;
    });
  }

  /** Field IDs targeted by an active OnLoadChange rule's Mandatory or NotMandatory action (e.g.
   *  "Require Medicare Patient" targeting F39, gated on the F33 checkbox). For these fields, the
   *  static `Mandatory` flag on the field definition is only a design-time baseline — the rule's
   *  condition is the runtime source of truth, and that's already evaluated correctly elsewhere
   *  (MandatoryFieldChecker.checkMandatoryFromRawData, via `hasMandatoryUserFields`). */
  private getRuleControlledUserFieldIds(): Set<string> {
    const fieldIds = new Set<string>();
    for (const rule of this.extScreenData?.Rules || []) {
      if (!rule.Active || rule.EventType !== RuleEvent.OnLoadChange) continue;
      for (const action of rule.Actions || []) {
        if ((action.Action === RuleAction.Mandatory || action.Action === RuleAction.NotMandatory) && action.FieldIDs) {
          for (const fieldId of action.FieldIDs) {
            fieldIds.add(fieldId);
          }
        }
      }
    }
    return fieldIds;
  }
}