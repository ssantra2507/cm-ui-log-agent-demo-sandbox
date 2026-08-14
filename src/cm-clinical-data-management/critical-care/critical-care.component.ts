import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { delay, filter, map, of, take } from 'rxjs';
import {
  AccessLogAction,
  CriticalCare,
  CriticalCareExtendedScreenTuple,
  CriticalCareMonitors,
  CriticalCareSupports,
  MidasFunctions,
  ReporTrackDocumentListQuery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import {
  CriticalCareEvent,
  CriticalCareStorageEntity,
  CriticalCareTabs,
  GetCriticalCareTabReference,
} from 'src/cm-model/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { buildMonitorRow, buildSupportRow, criticalCareDateLOS } from './critical-care-row-builders';
import { GeneralTabComponent } from './general-tab/general-tab.component';
import { ConsultantsTabComponent } from './consultants-tab/consultants-tab.component';
import { SupportMonitorsTabComponent } from './support-monitors-tab/support-monitors-tab.component';

/**
 * Critical Care Entry / Inquiry (CE / CI) — parent container.
 *
 * Owns the single FormGroup (11 root controls + four child FormArrays: Consultants, AdmissionReasons,
 * Supports, Monitors), the load/save, tab validation, the comment sidebar and the pill storage.
 * One child per target tab: General, Consultants / Admit Reasons, Support Systems / Monitors, plus the
 * shared `cm-tab-user-fields` (not a new component).
 *
 * Shape copied from Blood Bank (same module, same QMController, same ExtendedScreenTuple contract), with
 * the differences this form actually has:
 *  - the record is EPISODE-keyed: CriticalCareGet(EncOID, EpOID, …) needs both OIDs, unlike BloodGet.
 *  - ONE save endpoint (`SetCriticalCare`), not Blood Bank's Save / SaveAndClose pair — CriticalCareSet
 *    has no SaveOnly overload and no route split (CF-027 verified: both stacks are (obj, SessionID)).
 *  - NO Delete: legacy exposes none and the design shows none.
 *  - the comment sheet has NO template picker (D-4) — legacy sets TemplateType = None.
 */
@Component({
  standalone: true,
  selector: 'cm-app-critical-care',
  templateUrl: './critical-care.component.html',
  styleUrls: ['./critical-care.component.scss'],
  // No `encapsulation` key => Emulated (default). Do NOT copy cm-app-grid's ViewEncapsulation.None.
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    TabsModule,
    NgxSpinnerModule,
    CmCoreModule,
    GenerateDocumentsComponent,
    GeneralTabComponent,
    ConsultantsTabComponent,
    SupportMonitorsTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CriticalCareComponent
  extends ModuleComponent<CriticalCareEvent, CriticalCareStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};
  /** User Fields lazy-render gate — set true BEFORE assignFields() (see user-fields-pattern.md). */
  public loadedUserFields = false;
  public moduleInfo: ModuleInfo;
  public documentGenerateSelected: string = null;

  /** Set true for a Save & close, false for a plain Save. */
  public saveAndCloseStatus = false;
  /** Local, not inherited — the plain-Save re-pristine block reads it. */
  public saveBtnDisabledStatus: boolean;
  /** The OID returned by the FIRST successful save. Preferred over the route param on every later read:
   * CriticalCareSet allocates the episode OID and legacy adopts it immediately
   * (objCritCare.OID = iReturn, CriticalCare.vb:1320). Dropping it makes the next Save post a DUPLICATE
   * record and log Create again instead of Modify. */
  public updatedEpisodeOID: number = null;

  /** Selected/expanded row index per grid — separate fields so the two grids never share state (CF-017). */
  public selectedSupportIndex = 0;
  public selectedMonitorIndex = 0;

  /** User Fields validation state. */
  public isInvalidUF = false;
  public hasMandatoryUserFields: boolean;

  /** Document-list query + the edit-mode function code the list is keyed on (an `…I` inquiry code must
   * map back to its edit code or the count comes back 0). */
  public valueData: ReporTrackDocumentListQuery;
  public functionCodeDocumentList: MidasFunctions;
  /** True once the record carries a saved Comments value — drives the sidebar's old-comment label. */
  public hasOldComments = false;
  /** Comment-sidebar open state. Separate from the base class's `sidebarEnabled`, which tracks the
   * DOCUMENT sidebar — sharing one flag makes the two panels fight (CF-010's collision variant). */
  public commentSidebarEnabled = false;
  /** Captured so a pill restore can reopen the sheet; ngOnDestroy forces it closed. */
  private lastCommentSidebarState = false;

  /** Secure-comment flag for the single comment field (CRITICALCARE.COMMENTS) + the ESCM override.
   * The base class defaults BOTH to false with NO fetch — inherit and forget and the field is
   * permanently non-secure with nothing on screen to indicate it (CF-006). */
  public secureComments = false;

  /** Tab enum exposed for the template's isTabValid() calls — preferred over string literals. */
  public CriticalCareTabs = CriticalCareTabs;

  @ViewChild('formTabs') formTabs;

  /** Needed to complete the generate-documents handshake after a save (CF-009). */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;

  /** Extra deps beyond the base class's super() signature — injected via inject(), not the constructor. */
  private qmService = inject(QMService);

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
    protected toastService: ToastNotificationService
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
      CMFunctionsTree.CriticalCare,
      helpService,
      toastService
    );
    this.formName = 'Critical Care';
  }

  public async ngOnInit(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // beforeOnInit resolves functionCode / OIDs from the route snapshot (no withComponentInputBinding in
    // this app), inits the pill, and either restores from storage or loads fresh via loadTheData().
    await this.beforeOnInit();
    this.getSecureComments();
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap?.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    // CF-005: without this the open-item pill's "X" does nothing — and the lock is never released.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    this.initDocumentList();
  }

  ngAfterViewInit(): void {
    // Deferred like Blood Bank / avoidable-denied: the comment sidebar's panel measures its rendered
    // dimensions synchronously once opened, so registering before the view has laid out makes the
    // textarea render with zero size on first load.
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.registerForSidebarComments();
    }, 100);
  }

  ngOnDestroy(): void {
    this.lastCommentSidebarState = this.commentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    window.removeEventListener('storage', this.storageListener);
    super.ngOnDestroy();
  }

  /** Document-list count + query (CF-010). Without valueData the base countOfList() reports 0 and the
   * tools-bar button reads "Document list (0)" forever. Inquiry codes map back to their edit code. */
  private initDocumentList(): void {
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: this.functionCodeDocumentList,
      EncounterOID: this.encounterOID,
      FocusOID: null,
    };
    this.setValueData(this.valueData);
    this.countOfList();
    // cm-app-document-list pushes the API rows into the FormArray it is handed via
    // setDocumentDetails({ documentList }). Without this control that binding is null, every push is a
    // silent no-op and the sidebar renders an empty grid.
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    window.addEventListener('storage', this.storageListener);
  }

  /** registerForSidebarDocument override — the base version omits episodeOID and passes the raw function
   * code. Both matter: episodeOID feeds the sidebar's storage key, and an `…I` inquiry code must be
   * mapped back to its edit code for the list query (CF-010). */
  public override registerForSidebarDocument(): void {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm?.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              episodeOID: this.updatedEpisodeOID ?? this.episodeOID,
              formOID: null,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              // sidebar.component filters on this exact id; a wrong/missing one is a silently empty panel.
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  /** Document list button — mutually exclusive with the comment sidebar (the two share the rail slot). */
  public override toggleDocumentSidebar(): void {
    if (!this.sidebarEnabled) this.sidebarCommentService.setCommentSidebarStatus(false);
    super.toggleDocumentSidebar();
  }

  /**
   * Comments sidebar — the ONLY editor for the Comments field (D-3: legacy's Comments tab became the
   * sidebar sheet). Without setCommentDetails the sheet opens blank and the field can never be edited;
   * without the getCommentDetails subscription the typed text never reaches the form.
   *
   * CF-006's display half lands here: `isSecure` / `overrideSecure` are this sidebar's equivalents of
   * `cm-comment`'s `[secure]` / `[override]`, and both must be passed — the sheet renders the shared
   * cm-comment internally.
   *
   * D-4: `showTemplateSelection: false` — legacy sets wpComments.TemplateType = None
   * (CriticalCare.vb:1206), so there is NO comment-template picker on this form and GetCommentTemplate is
   * deliberately not called, even though the design draws one.
   */
  public registerForSidebarComments(): void {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.commentSidebarEnabled = status;
          if (status) {
            const commentsData = this.theForm?.get('Comments')?.value as string;
            this.sidebarCommentService.setCommentDetails({
              showTemplateSelection: false,
              isSecure: this.secureComments,
              commentsData,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments || !!commentsData,
              label: 'Comments',
              encounterOID: this.encounterOID,
              functionCode: this.functionCode,
              patientOID: this.patientOID,
              episodeOID: (this.updatedEpisodeOID ?? this.episodeOID)?.toString(),
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.theForm?.get('Comments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('Comments')?.markAsDirty();
      });
  }

  /* -------- Form model -------- */
  /**
   * The single FormGroup. 11 root controls + four child FormArrays (CF-016).
   *
   * Mandatory, legacy-derived: `Location` (SetMandatory, CriticalCare.vb:470) and `DateOfAdmission`
   * (:571), both with bold labels. Mandatory, DESIGN-derived (D-9, user-directed 2026-08-13):
   * `Room`, `Acuity`, `DateOfDischarge` and `Comments`. Accepted, user-directed regression: legacy
   * records with any of those four blank — including every still-admitted patient — load fine but refuse
   * to re-save until filled.
   *
   * `CriticalCareLOS` renders the design's asterisk but carries NO validator: it is built disabled and is
   * always populated whenever both dates are, so a required would be unsatisfiable by the user (D-9).
   *
   * D-12 (codebase standard): `noInvalidCacheCharacters()` on every Cache-bound free-text/dictionary
   * control and `dateSyntaxValidator()` on every cm-date — rules legacy did not have.
   *
   * The two dates' ordering rules use CONTROL-level validators, not a group validator:
   * `startNotAfterEndValidator` does not exist in this branch, and this pairing (with matching messages
   * in Utilities.validationError) is the mechanism the sibling forms ship. Legacy's two conditional rules
   * are preserved: a Discharge Date cannot precede the Admit Date, and the Admit Date cannot be cleared
   * while a Discharge Date exists (CriticalCare.vb:1547-1577) — the latter now doubly covered, since
   * Admit Date is unconditionally required.
   */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [0],
      LockID: [0],
      ExtScreenID: [''],
      PatientOID: [''],
      EncounterOID: [''],
      // --- Critical Care Details
      Location: [this.emptyDictEntry, [this.customValidators.dictionaryRequiredValidator()]],
      Room: [
        '',
        [Validators.required, Validators.maxLength(10), this.customValidators.noInvalidCacheCharacters()],
      ],
      FromLocation: [this.emptyDictEntry],
      Specialty: [this.emptyDictEntry],
      Physician: [this.emptyDictEntry],
      // --- Length of Stay
      DateOfAdmission: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator('Admit Date'),
          this.customValidators.notAfterOtherDateValidator('DateOfDischarge', 'Discharge Date', 'Admit Date'),
        ],
      ],
      DateOfDischarge: [
        '',
        [
          // D-9: design-required. Legacy has it optional and conditional on Admit Date.
          Validators.required,
          this.customValidators.dateSyntaxValidator('Discharge Date'),
          this.customValidators.notBeforeOtherDateValidator('DateOfAdmission', 'Admit Date', 'Discharge Date'),
        ],
      ],
      // Read-only in the UI (legacy MakeControlReadOnly, :1247) but PERSISTED (ServerClasses.vb:957).
      // getRawValue() serialises disabled controls, so recalcLOS() must setValue it (CF-018).
      CriticalCareLOS: [{ value: '', disabled: true }],
      // --- Disposition & Acuity
      CodeStatus: [this.emptyDictEntry],
      Disposition: [this.emptyDictEntry],
      Acuity: [
        '',
        [
          Validators.required,
          Validators.maxLength(8),
          this.customValidators.nonNegativeNumeric(),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      // --- Comments (sidebar sheet, D-3). D-9: required. MaxLength 32500 (CriticalCare.vb:1201).
      Comments: [
        '',
        [Validators.required, Validators.maxLength(32500), this.customValidators.noInvalidCacheCharacters()],
      ],
      // --- Child collections.
      // Consultants / AdmissionReasons are PLACEHOLDERS: cm-dictionarymultr replaces each control with
      // its own UntypedFormArray (setMultiSelectControl) and re-applies whatever validator was here.
      // No noDuplicateValidator — legacy's MGrid does not block duplicates and adding the rule was left
      // unspecified (open question 5), so legacy behaviour is preserved.
      Consultants: this.fb.array([]),
      AdmissionReasons: this.fb.array([]),
      // Grid arrays — no rowRequired(): neither grid has a minimum-row rule in legacy
      // (CheckMandatoryColumns is called for both, but only over rows that exist).
      Supports: this.fb.array([]),
      Monitors: this.fb.array([]),
    });
  }

  public get supports(): UntypedFormArray {
    return this.theForm.get('Supports') as UntypedFormArray;
  }

  public get monitors(): UntypedFormArray {
    return this.theForm.get('Monitors') as UntypedFormArray;
  }

  protected getTabReferences(): { ByField; ByTab? } {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return GetCriticalCareTabReference();
  }

  /**
   * cleanUpForm — abstract hook invoked by the base class at the end of updateModelFromForm.
   *
   * Two obligations:
   *  1. drop the sidebar's `documentList` FormArray, which the `{...theData, ...theForm.value}` spread
   *     would otherwise carry into the CriticalCareSet payload.
   *  2. strip cm-dictionarymultr's TRAILING EMPTY ROW from both single-term collections. The control
   *     always keeps one empty row (fillLastItem) — that row IS the design's search box — and it would
   *     POST as `{ Consultant: '' }`. Precedent: drug-therapy.component.ts's cleanUpForm.
   */
  protected cleanUpForm(): void {
    if (this.theData) delete (this.theData as Record<string, unknown>).documentList;
    const keep = (term: { OID?: number } | string): boolean =>
      !!(term && (typeof term === 'string' || (term as { OID?: number })?.OID > 0));
    if (this.theData) {
      this.theData.Consultants = (this.theData.Consultants ?? []).filter((r) => keep(r?.Consultant));
      this.theData.AdmissionReasons = (this.theData.AdmissionReasons ?? []).filter((r) => keep(r?.Reason));
    }
  }

  /** loadTheData — invoked by beforeOnInit when there is no stored pill data.
   * CriticalCareGet is EPISODE-keyed, so both OIDs go out; a new episode passes episodeOID 0 and the
   * server allocates the real OID on save. */
  public loadTheData(): void {
    this.subSink.sink = this.qmService
      .getCriticalCare(this.encounterOID, this.episodeOID ?? 0, this.isInquiryMode)
      .subscribe({
        next: (res: CriticalCareExtendedScreenTuple) => {
          this.theData = res?.Data as CriticalCareEvent;
          if (this.patientOID && !this.theData.PatientOID) this.theData.PatientOID = this.patientOID;
          if (this.encounterOID && !this.theData.EncounterOID) this.theData.EncounterOID = this.encounterOID;
          // CF-024, variant (b): NEW ENTRY UNDER CONTENTION.
          // Legacy computes bNewEntry = (objCritCare.OID = 0), hands it to HandleLockInfo, and REFUSES
          // the load outright when the record could not be locked — `If Not bContinue Then Return False`
          // (CriticalCare.vb:1256-1259), whose own comment names the case: "don't load form if adding new
          // episode and there is lock contention w/UF defintion". A blank read-only form is useless, so
          // do not fall through to setInquiryMode's silent degrade here.
          if (!this.isInquiryMode && this.theData?.OID === 0 && this.theData?.LockID === 0) {
            this.refuseLockedNewEntry(this.theData?.LockMessage);
            return;
          }
          // CF-024, mechanism 3: ANNOUNCE the degrade, don't let it happen silently.
          // setInquiryMode forces read-only from `LockID === 0` alone and NEVER reads LockMessage, even
          // though the payload carries it — where legacy's HandleLockInfo shows the message
          // unconditionally as part of the conversion to inquiry mode.
          if (!this.isInquiryMode && this.theData?.OID > 0 && this.theData?.LockID === 0) {
            this.announceLockedReadOnly(this.theData?.LockMessage);
          }
          if (res?.ExtScreenData?.RootField) {
            this.extScreenData = { ...res.ExtScreenData };
            this.theData.ExtScreen = this.extScreenData;
            this.loadedUserFields = true; // BEFORE assignFields() — see user-fields-pattern.md
          }
          this.hasOldComments = !!this.theData?.Comments;
          // Grow both grid arrays BEFORE patchValue — patchValue only fills controls that already exist
          // (CF-016). D-14: the stored Total Days values are patched in as-is and NEVER recomputed on
          // load; recomputing would silently rewrite every open-ended row on every visit.
          this.growGridArrays(this.theData?.Supports, this.theData?.Monitors);
          this.assignFields(false);
          // OnPush: the arrays were rebuilt outside any template-bound event, so without an explicit
          // nudge the grids stay empty until the next unrelated CD pass.
          this.cd.markForCheck();
          this.spinner?.hide();
        },
        error: () => {
          this.theData = {
            OID: 0,
            LockID: 0,
            PatientOID: this.patientOID,
            EncounterOID: this.encounterOID,
            Consultants: [],
            AdmissionReasons: [],
            Supports: [],
            Monitors: [],
          } as CriticalCareEvent;
          this.growGridArrays([], []);
          this.assignFields(false);
          this.cd.markForCheck();
          this.spinner?.hide();
        },
      });
  }

  /**
   * Legacy's new-entry-under-contention refusal (CriticalCare.vb:1256-1259). Shows the server's own
   * LockMessage when it sent one, otherwise legacy's verbatim wording, then leaves the page rather than
   * opening a blank read-only form. leavePage releases the lock and navigates to the return route.
   */
  private refuseLockedNewEntry(lockMessage?: string): void {
    this.spinner?.hide();
    this.openMessage(
      'Record is Locked',
      lockMessage || 'Data cannot be entered at this time.',
      MessageIcon.warning,
      [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    ).subscribe(() => this.leavePage(this.theData, this.accessLog));
  }

  /** Announce a lock-forced read-only load on an EXISTING record. The form still loads (legacy converts
   * to inquiry mode rather than refusing), but the user is told why it is read-only. */
  private announceLockedReadOnly(lockMessage?: string): void {
    this.openMessage(
      'Record is Locked',
      (lockMessage || 'This record is currently being edited by another user.') +
        ' Function will be converted to Inquiry mode.',
      MessageIcon.warning,
      [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    ).subscribe();
  }

  /** countOfList override — the base sets documentLength inside a subscribe with no CD nudge, so under
   * OnPush the tools-bar button keeps reading "Document list (0)". */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res: number) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
    });
  }

  /** Grow the two grid FormArrays to the saved row counts. */
  private growGridArrays(supports?: CriticalCareSupports[], monitors?: CriticalCareMonitors[]): void {
    this.supports.clear();
    this.monitors.clear();
    let fieldId = 0;
    (supports ?? []).forEach((row) => this.supports.push(buildSupportRow(this.fb, this.customValidators, row, fieldId++)));
    fieldId = 0;
    (monitors ?? []).forEach((row) => this.monitors.push(buildMonitorRow(this.fb, this.customValidators, row, fieldId++)));
  }

  /* -------- Computed LOS (CF-018) -------- */
  /**
   * Recompute the persisted LOS after an Admit/Discharge Date edit, and cross-revalidate the two dates.
   *
   * Legacy blanks LOS when EITHER date is cleared (CriticalCare.vb:1512, :1532) — it does NOT leave the
   * last computed value on screen. `''`, not `0` and not null, is legacy's empty state.
   *
   * Driven by the child's `(changed)` output rather than `valueChanges`, so it fires only on a USER edit:
   * a valueChanges subscription would also fire during the load patchValue and recompute a stored value.
   *
   * The cross-revalidate is required because the ordering rules are control-level validators, which only
   * re-run when their own control changes — fixing one date would otherwise leave a resolved error stuck
   * on the other.
   */
  public onAdmitOrDischargeChanged(): void {
    const admit = this.theForm.get('DateOfAdmission');
    const discharge = this.theForm.get('DateOfDischarge');
    // criticalCareDateLOS, not Utilities.calculateDays: the shared helper returns 0 for a same-day range
    // where legacy's DateLOS returns 1, which would silently store a different value than every legacy
    // record holds. Legacy blanks LOS when EITHER date is empty — it does NOT assume today here (that
    // substitution is the GRIDS' rule only), and the helper's !start || !end guard reproduces that.
    const los = criticalCareDateLOS(admit?.value as string, discharge?.value as string);
    // setValue onto the DTO-mapped control, not a display-only value: getRawValue() serialises disabled
    // controls, so an unassigned one posts '' forever and legacy shows LOS blank.
    this.theForm.get('CriticalCareLOS')?.setValue(los, { emitEvent: false });
    admit?.updateValueAndValidity({ emitEvent: false });
    discharge?.updateValueAndValidity({ emitEvent: false });
    this.cd.markForCheck();
  }

  /* -------- Secure comments (CF-006) -------- */
  public getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    // Derived id, not authored: <ServerClasses class>.<field> UPPERCASE. `mhtControls("Comments") =
    // .wpComments` (CriticalCare.vb:1347) + `Comments As String` on ServerClasses.CriticalCare.
    // SecureCommentFieldName = "" (:1203) is the NORMAL state and does NOT mean "not securable" — only
    // the "DoNotSecure" sentinel opts out, and this form does not use it.
    this.subSink.sink = this.coreService.getSecureComment('CRITICALCARE.COMMENTS').subscribe({
      next: (response) => (this.secureComments = response?.Secured ?? false),
      error: () => (this.secureComments = false),
    });
  }

  /* -------- Save -------- */
  /** saveForm — the saveAndClose boolean drives the Save vs Save & close distinction. */
  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.saveAndCloseStatus = saveAndClose;
    this.saveClicked = true;
    this.closeEvent = saveAndClose ? 'SaveClose' : 'Save';
    if (this.invalidTabAndFields?.clear) this.invalidTabAndFields.clear();
    this.beforeSave();
    await this.waitForAsyncValidation();
    this.updateModelFromForm();
    this.rulesService.setValidationDisplayStatus(true);
    if (this.child) this.updateFormValidity(this.child.theForm);
    this.rulesService.setclikedsaveformStatus(true);
    this.theForm.markAllAsTouched();
    const userFieldRulesPassed = await this.child?.processOnSaveRules();

    if (
      this.theForm.valid &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading
    ) {
      if (!this.theData?.PatientOID && this.patientOID) this.theData.PatientOID = this.patientOID;
      if (!this.theData?.EncounterOID && this.encounterOID) this.theData.EncounterOID = this.encounterOID;
      this.stripTransientKeys();
      this.saveData();
    } else {
      this.documentGenerateSelected = null;
      this.processInvalidSaveForCriticalCare();
    }
    this.spinner?.hide();
  }

  /**
   * Two validation scopes, so save lands the user ON the error rather than only toasting.
   *
   *  1. the two row grids, with `checkForFormArrays: true` so FormArray rows are walked and
   *     `displayMessage: false` so only ONE toast fires;
   *  2. everything else.
   *
   * Then the D-9 consequence: `Comments` is REQUIRED but lives in the sidebar sheet, not a tab. Without
   * the third step the user gets "one or more problems found" with the offending field off-screen and no
   * way to discover it — so an invalid Comments forces the sheet open.
   */
  private processInvalidSaveForCriticalCare(): void {
    this.processInvalidSave(CriticalCareTabs, false, this.getCurrentSupportForm, true);
    this.processInvalidSave(CriticalCareTabs, false, this.getCurrentMonitorForm, true);
    const otherFields = Object.fromEntries(
      Object.entries(this.theForm.controls).filter(([key]) => key !== 'Supports' && key !== 'Monitors')
    );
    this.processInvalidSave(CriticalCareTabs, true, otherFields);
    if (this.theForm.get('Comments')?.invalid) {
      this.openCommentSidebar();
    }
  }

  private waitForAsyncValidation(): Promise<void> {
    return new Promise((resolve) => {
      if (this.theForm.status !== 'PENDING') resolve();
      const sub = this.theForm.statusChanges.subscribe((status) => {
        if (status !== 'PENDING') {
          sub.unsubscribe();
          resolve();
        }
      });
    });
  }

  /**
   * cleanUpSecureCommentBeforeSave — the SAVE half of the secure-comment contract (CF-006), and the
   * FIRST thing finishSave does.
   *
   * IRIS prepends $C(4) to a secured comment on LOAD so the client can render the append-only UI. That
   * marker must be stripped before the entity is POSTed back, or the control character reaches the
   * ObjectScript Set routine and the WebAPI throws a hard 500 ("Cache ServerMethod errored"). Omitting
   * this makes the form render correctly and be UNSAVEABLE — strictly worse than non-secure.
   *
   * This form has exactly ONE comment field: the four child collections carry no comment member.
   */
  private cleanUpSecureCommentBeforeSave(): void {
    if (!this.theData) return;
    this.theData.Comments = this.prepCommentForSave(this.theData?.Comments) || '';
  }

  /** Strip the grid-only `isNew` / `FieldID` keys from both grid arrays before the POST — neither is a
   * model field and the Cache setter would reject the unknown members. */
  private stripTransientKeys(): void {
    if (this.theData?.Supports) {
      this.theData.Supports = this.clearEmptyArrays(this.theData.Supports, ['isNew', 'FieldID']);
    }
    if (this.theData?.Monitors) {
      this.theData.Monitors = this.clearEmptyArrays(this.theData.Monitors, ['isNew', 'FieldID']);
    }
  }

  private buildSavePayload(): CriticalCareExtendedScreenTuple {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      // Save side (a) of the secure-comment contract: the User Fields comments' own $C(4) strip.
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
    }
    // Prefer the server-allocated OID once we have saved once, else the next Save duplicates the record.
    if (this.updatedEpisodeOID) this.theData.OID = this.updatedEpisodeOID;
    return {
      Data: this.theData as CriticalCare,
      ExtScreenData: this.extScreenData,
      // No SaveOnly key — CriticalCareSet(obj, SessionID) has no such parameter (CF-027 verified).
    };
  }

  /** finishSave — cleanUpSecureCommentBeforeSave FIRST, then the document-list side-saves, then POST. */
  private saveData(): void {
    this.cleanUpSecureCommentBeforeSave();
    // Document-list edits (row comments / attachments) persist through their own endpoint, not through
    // CriticalCareSet — without these two the sidebar's typed comments are dropped on save.
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    this.subSink.sink = this.qmService.setCriticalCare(this.buildSavePayload()).subscribe({
      next: (response) => this.handleSaveResponse(response),
      error: () => {
        this.showSaveFailure();
        this.documentGenerateSelected = null;
      },
    });
  }

  private showSaveFailure(): void {
    this.toastService.ErrorToast('There was a problem with the save.', 'Data was not saved.');
  }

  private handleSaveResponse(response: number): void {
    if (response > 0) {
      // OID adoption — the single highest-risk line on the save path. CriticalCareSet allocates the
      // episode OID; legacy assigns it straight back (:1320) and writes it to FormPatientInfo (:1327).
      // Without this a second Save posts a DUPLICATE record and logs Create again instead of Modify.
      this.updatedEpisodeOID = response;
      this.moduleInfo = { ...this.moduleInfo, EpisodeOID: this.updatedEpisodeOID.toString() };
      this.cd.detectChanges();
      if (this.theData.OID === 0) {
        this.episodeOID = response;
        this.theData.OID = response;
        this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
      } else {
        this.accessLogApi(AccessLogAction.Modify);
      }
      this.AccessLogSaved = true;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);

      // CF-004: all FOUR args. Omitting the 4th leaves it `undefined`, and `undefined !== null` swallows
      // the success toast. blockRedirection = !saveAndClose — the close branch is what reaches
      // cleanupPage(this.theData.LockID) and releases the lock.
      this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, this.documentGenerateSelected);

      // CF-009: the generate-documents branch. Rendering cm-app-generate-documents is not enough — the
      // handshake is two-sided, and without this callback the flow ends at the save with only a toast.
      // Returns early: successToast and the re-pristine block must NOT also run on this path.
      if (this.documentGenerateSelected !== null) {
        const documentSelection = this.documentGenerateSelected;
        this.documentGenerateSelected = null;
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
        this.theForm?.markAsPristine();
        if (documentSelection === 'singleDocument') {
          this.generateDocumentsComponent?.loadSingleDocument();
        } else if (documentSelection === 'groupDocument') {
          this.generateDocumentsComponent?.loadGroupDocument();
        }
        return;
      }

      if (!this.saveAndCloseStatus) {
        this.saveBtnDisabledStatus = true;
        of({})
          .pipe(delay(10), take(1))
          .subscribe(() => {
            this.submittedInvalid = false;
            this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
            this.theForm?.markAsPristine();
            this.child?.theForm.markAsPristine();
            this.updateFormIsNewStatus();
          });
      }
    } else {
      // CriticalCareSet returned <= 0 — surface the failure, do not silently succeed.
      this.showSaveFailure();
      this.documentGenerateSelected = null;
    }
  }

  private accessLogApi(action: AccessLogAction, oid: number = null): void {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe();
  }

  /** Clears the row-level isNew flag across both grid arrays after a plain Save. */
  private updateFormIsNewStatus(): void {
    [this.supports, this.monitors].forEach((array) => {
      array?.controls?.forEach((row) => row.get('isNew')?.setValue(false));
    });
  }

  /** Document generation (CF-009) — arrives via validateForm with the selection, then saves. */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  /* -------- Grid row selection + collapse blocks (CF-021) -------- */
  public get getCurrentSupportForm() {
    return this.supports?.at(this.selectedSupportIndex);
  }

  public get getCurrentMonitorForm() {
    return this.monitors?.at(this.selectedMonitorIndex);
  }

  public onSupportRowSelected(index: number): void {
    this.selectedSupportIndex = index ?? 0;
  }

  public onMonitorRowSelected(index: number): void {
    this.selectedMonitorIndex = index ?? 0;
  }

  /**
   * A collapse / duplicate / row-swap was refused because the open row is invalid.
   *
   * NOTE ON THE SHARED HELPERS: `src/cm-core/classes/grid-messages.ts` — `revalidateRow()`,
   * `showUnresolvedErrorsModal()`, `UNRESOLVED_ERRORS_*` — does NOT exist on this branch (grep returns
   * nothing repo-wide). This reproduces its behaviour with the same copy Blood Bank uses
   * (blood-bank.component.ts's onCollapseAttempted), which documents the same absence in-code.
   *
   * `processInvalidSave` is what force-surfaces the row's messages: `Utilities.hasError` hides a LONE
   * `required` error until `submittedInvalid` is set, so a fresh row with a blank mandatory Support
   * System would otherwise block with NO visible error until Save. It is deliberately used INSTEAD of
   * `setErrors({ required: true })`, which the reference grid's `triggerExpandRowValidation()` does and
   * which masks a dateSyntax / invalidCacheCharacters failure as "Required".
   */
  public onSupportsCollapseAttempted(): void {
    this.showUnresolvedRowErrors(this.getCurrentSupportForm);
  }

  public onMonitorsCollapseAttempted(): void {
    this.showUnresolvedRowErrors(this.getCurrentMonitorForm);
  }

  private showUnresolvedRowErrors(row: { invalid?: boolean }): void {
    if (row?.invalid) {
      this.openMessage(
        'Unresolved errors',
        'This entry has invalid data in one or more fields. Please resolve these before duplicating or closing it.',
        MessageIcon.warning,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      ).subscribe(() => {
        if (this.invalidTabAndFields?.clear) this.invalidTabAndFields.clear();
        this.processInvalidSave(CriticalCareTabs, false, row, true);
        this.cd.markForCheck();
      });
    }
  }

  /* -------- Chrome -------- */
  /** Close on the read-only (inquiry) path — releases the lock and navigates to the return route. */
  public closeForm(): void {
    this.leavePage(this.theData, this.accessLog);
  }

  /** Comments button — mutually exclusive with the document sidebar, and a toggle (not a one-way open). */
  public toggleCommentSidebar(): void {
    if (this.theForm?.get('documentList') && !this.theForm.get('documentList').valid) return;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(!this.commentSidebarEnabled);
  }

  /** Force the comment sheet open (used by the invalid-save path for the required Comments field). */
  private openCommentSidebar(): void {
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(true);
  }

  /** Help target for CE / CI. Keyed like Blood Bank's 'BloodBank_BB'; if no Critical Care help document
   * is configured the service surfaces its own "not found" path rather than failing silently. */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('CriticalCare_CC');
  }

  /* -------- Pill storage -------- */
  public getDataToStore(): CriticalCareStorageEntity {
    if (this.child) this.extScreenData = this.child.userFieldsData();
    this.updateModelFromForm();
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      updatedEpisodeOID: this.updatedEpisodeOID,
      expandedSupportRowIndex: this.selectedSupportIndex,
      expandedMonitorRowIndex: this.selectedMonitorIndex,
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID,
      // CF-006's restore half: both flags default to FALSE on the base class and are NOT re-fetched on
      // restore, so a reopened pill would silently show privileged comment text.
      secureOverride: this.secureOverride,
      secureComments: this.secureComments,
      lastCommentSidebarState: this.lastCommentSidebarState,
      isInvalidDocSidebar: false,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
    } as CriticalCareStorageEntity;
  }

  protected assignDataFromStorage(storedData: CriticalCareStorageEntity): void {
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.updatedEpisodeOID = storedData.updatedEpisodeOID;
      this.selectedSupportIndex = storedData.expandedSupportRowIndex ?? 0;
      this.selectedMonitorIndex = storedData.expandedMonitorRowIndex ?? 0;
      this.secureOverride = storedData.secureOverride;
      this.secureComments = storedData.secureComments;
      this.lastCommentSidebarState = storedData.lastCommentSidebarState ?? false;
      if (this.extScreenData?.RootField) this.loadedUserFields = true;
    }
    this.hasOldComments = !!this.theData?.Comments;
    // D-14 again: rows are rebuilt from the STORED values; Total Days is never recomputed here.
    this.growGridArrays(this.theData?.Supports, this.theData?.Monitors);
    this.assignFields(true);
    if (this.lastCommentSidebarState) this.openCommentSidebar();
    this.spinner?.hide();
  }
}
