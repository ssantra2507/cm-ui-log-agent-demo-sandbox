import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  EffectRef,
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
  BaseFieldTypes,
  CriticalCare,
  CriticalCareExtendedScreenTuple,
  CriticalCareMonitors,
  CriticalCareSupports,
  MidasFunctions,
  ReporTrackDocumentListQuery,
  UserFormField,
  UserFormForm,
} from 'projects/cm-midas-api';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent } from 'src/cm-core/layout/form-footer/form-footer.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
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
import { CriticalCareTestIds } from './critical-care.testids';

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
    // Shared page chrome from cm-core/layout — no per-module header/footer copy on this form.
    FormHeaderComponent,
    FormFooterComponent,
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
  readonly testIds: Readonly<Record<string, string>> = CriticalCareTestIds;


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

  /** The `[expandedRowIndex]` each grid is bound to via cm-cc-support-monitors-tab's matching
   * @Input(). Owned here (not the child) so it survives a pill switch, which destroys and recreates
   * the whole tab — mirrors Blood Bank's componentsExpandedRow (blood-bank.component.ts). */
  public supportsExpandedRow: { ID: number; Status: boolean } = { ID: 0, Status: false };
  public monitorsExpandedRow: { ID: number; Status: boolean } = { ID: 0, Status: false };

  /** User Fields validation state.
   *  - `isInvalidUF` drives the UF tab's invalid highlight (bound in the template);
   *  - `hasMandatoryUserFields` is the RULE-driven mandatory flag (an OnLoadChange rule marking a field
   *    mandatory), `hasMandatory` the DEFINITION-driven one (Mandatory + empty in the ext-screen data).
   * All three were dead state until the save gate below started writing them: with
   * `[deferRenderUntilSelected]="true"` a user who never opens the tab presents an EMPTY, VALID child
   * form, so the save posted a record with unfilled mandatory extended-screen fields where legacy hard
   * refuses (`If Not UserFieldsValidate() Then Return False`, CriticalCare.vb:1296). */
  public isInvalidUF = false;
  public hasMandatoryUserFields: boolean;
  public hasMandatory: boolean;
  /** True once the User Fields tab has been opened in this session (so its form really is built and its
   * own validation is meaningful). Persisted to the pill as `userfieldsClicked`. */
  public renderedUF = false;
  /** The restored `userfieldsClicked` from pill storage. */
  public storedRenderedUf: boolean;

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
  /** Document-sidebar open state captured at teardown (BEFORE ngOnDestroy force-closes it), so
   * getDataToStore persists the state the user left it in — the live `sidebarEnabled` is already
   * false by then. Mirrors Blood Bank's lastDocumentStatus. */
  private lastDocumentStatus = false;
  /** True when the persisted document list has an invalid comment (session `invalidPage`). On a pill
   * revisit this forces the document sidebar back open so the user is returned to the unresolved
   * validation error (parity with Blood Bank). */
  public isInvalidDocSidebar = false;

  /** Secure-comment flag for the single comment field (CRITICALCARE.COMMENTS) + the ESCM override.
   * The base class defaults BOTH to false with NO fetch — inherit and forget and the field is
   * permanently non-secure with nothing on screen to indicate it (CF-006). */
  public secureComments = false;

  /** Tab enum exposed for the template's isTabValid() calls — preferred over string literals. */
  public CriticalCareTabs = CriticalCareTabs;

  /** Index of the currently active `<tab>`, kept in step with `formTabs` so it can be persisted to the
   * pill and reapplied via `selectTab()` in ngAfterViewInit — this module's ngx-bootstrap `<tabset>` has
   * no `[active]` binding, so a pill revisit (which destroys/recreates this whole component) would
   * otherwise always land back on the first tab regardless of where the user actually was. */
  public activeTabIndex = 0;

  @ViewChild('formTabs') formTabs;

  /** Needed to complete the generate-documents handshake after a save (CF-009). */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;

  /** Extra deps beyond the base class's super() signature — injected via inject(), not the constructor. */
  private qmService = inject(QMService);
  private docSidebarTimer :ReturnType<typeof setTimeout>;
  private countEffect: EffectRef;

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
    // Adding or deleting a document happens inside the shared side panel, which raises
    // coreService.countOfDocument; commonEffect() re-reads the count so the tool-bar label follows.
    this.countEffect = effect(() => this.commonEffect());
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
    // Restore the tab the user was on before this pill was recreated. `formTabs` is already resolved by
    // this lifecycle hook, so no setTimeout is needed here (unlike the sidebar registration below).
    // Check for null/undefined explicitly: `activeTabIndex` can legitimately be 0 (first tab).
    if (this.activeTabIndex != null) {
      this.selectTab(this.activeTabIndex);
      // OnPush: selectTab mutates the tabset's directive state after this view was checked, so without an
      // explicit pass the headers/panes keep rendering the first tab. The base ngAfterViewInit does the
      // same thing right after its own selectTab(0) call.
      this.cd.detectChanges();
    }
    // Deferred like Blood Bank / avoidable-denied: the comment sidebar's panel measures its rendered
    // dimensions synchronously once opened, so registering before the view has laid out makes the
    // textarea render with zero size on first load.
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.registerForSidebarComments();
    }, 100);
    // Reopen the restored document sidebar (parity with Blood Bank). The prior pill's teardown
    // pushed the shared status false, and the persistent sidebar host only re-renders on a genuine
    // false→true transition — so push false now, then true (with a fresh register so
    // setDocumentDetails re-fires) after the panel has laid out. `sidebarEnabled` is the base-class
    // document flag; the flags are seeded in assignDataFromStorage on restore.
    if (this.isInvalidDocSidebar || this.sidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      this.docSidebarTimer = setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument();
      }, 400);
    }
  }

  /** Keeps `activeTabIndex` in step with the base class's `activeTabHeading` so the active tab can be
   * persisted to the pill and restored via `selectTab()` on the next visit (see ngAfterViewInit).
   *
   * The index comes from the emitted `TabDirective` itself, NOT from `getActiveTabIndex()`: ngx-bootstrap's
   * `active` setter emits `selectTab` BEFORE it deactivates the sibling tabs, so at this point the
   * PREVIOUSLY active tab still reports `active === true`. `getActiveTabIndex()` returns the first such
   * match and would hand back the old (usually lower) index — leaving this permanently at 0. */
  public onTabSelect(event): void {
    super.onTabSelect(event);
    const index = this.formTabs?.tabs?.indexOf(event) ?? -1;
    if (index > -1) {
      this.activeTabIndex = index;
    }
  }

  ngOnDestroy(): void {
    // Snapshot the document sidebar's open state BEFORE force-closing it, so getDataToStore
    // (invoked via super.ngOnDestroy → saveDataToSessionStorage) persists the state the user left in.
    clearTimeout(this.docSidebarTimer);
    this.lastDocumentStatus = this.sidebarEnabled;
    this.lastCommentSidebarState = this.commentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    window.removeEventListener('storage', this.storageListener);
    this.countEffect?.destroy();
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
              hasOldComments: this.hasOldComments,
              label: 'Comments',
              // CF-001: the sheet is the ONLY place this field exists, so if it were ever made required
              // again the error would have to render THERE. Comments is NOT required on this form —
              // derived from the control so the flag cannot drift from the validator.
              isMandatory: !!this.theForm?.get('Comments')?.hasValidator(Validators.required),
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
      Room: ['', [Validators.maxLength(10), this.customValidators.noInvalidCacheCharacters()]],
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
          Validators.maxLength(8),
          this.customValidators.nonNegativeNumeric(),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      ],
      // --- Comments (sidebar sheet, D-3). Not required. MaxLength 32500 (CriticalCare.vb:1201).
      Comments: ['', [Validators.maxLength(32500), this.customValidators.noInvalidCacheCharacters()]],
      // --- Child collections.
      // Consultants / AdmissionReasons are PLACEHOLDERS: cm-dictionarymultr replaces each control with
      // its own UntypedFormArray (setMultiSelectControl) and re-applies whatever validator was here
      // (dictionarymultr.component.ts:242) — matching the noDuplicateValidator wiring drug-therapy's
      // AdverseReactions uses (drug-therapy.component.ts:297-300).
      Consultants: this.fb.array([], [this.customValidators.noDuplicateValidator('Consultant')]),
      AdmissionReasons: this.fb.array([], [this.customValidators.noDuplicateValidator('Reason')]),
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
   * updateModelFromForm — OVERRIDDEN to serialise with `getRawValue()` instead of `theForm.value`.
   *
   * This is CF-018's second half, and without it the first half is dead. Angular's `FormGroup.value`
   * OMITS DISABLED CONTROLS, and all three of this form's persisted computed values are built
   * `disabled: true` — `CriticalCareLOS` (:421) and each row's `SupportTotalDays` / `MonitorTotalDays`
   * (critical-care-row-builders.ts:67, :102). The base implementation (modulecomponent.ts:1768-1776)
   * uses `theForm.value`, so with it:
   *
   *   - `CriticalCareLOS` is ABSENT from the spread, so `{...theData, ...formValue}` silently retains
   *     whatever LOS the record was LOADED with — edit the dates and the old LOS is what gets saved;
   *   - `formValue.Supports` / `.Monitors` REPLACE the whole array with row objects that have no
   *     `*TotalDays` key at all, so every save blanks Total Days in the legacy client — including on
   *     rows legacy itself authored and that loaded here correctly.
   *
   * `getRawValue()` includes disabled controls, which is exactly why the three recalc paths `setValue`
   * onto these controls rather than into display-only state. It also pulls in the sidebar's
   * `documentList` array and the grid-only `isNew` / `FieldID` keys — both already handled downstream by
   * `cleanUpForm()` (below) and `stripTransientKeys()` (:731) respectively.
   */
  public override updateModelFromForm(): void {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    const formValue = this.theForm.getRawValue() as Partial<CriticalCareEvent>;
    this.theData = { ...this.theData, ...formValue };
    this.cleanUpForm();
  }

  /**
   * cleanUpForm — abstract hook invoked by the base class at the end of updateModelFromForm.
   *
   * Two obligations:
   *  1. drop the sidebar's `documentList` FormArray, which the `{...theData, ...getRawValue()}` spread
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

  /** onAssignedField override — the base version's three steps, with the load-time Access log gated on
   * theData having ARRIVED (neonatal.component.ts:541-547; same override blood-bank.component.ts:420 got
   * for AB#1732500).
   *
   * beforeOnInit calls assignFields(false) right after the *async* loadTheData(), behind a tautological
   * guard (modulecomponent.ts:1950 — `OID !== 0 || OID !== undefined` can never be false), so this hook
   * first runs with theData undefined. Nothing throws on the way to the log call — patchValue(undefined)
   * returns early and the lock gating is skipped outright — so accessLogAdd posts an audit row with
   * PatientOID/EncounterOID undefined and only FunctionCode set: the blank "CRITICAL CARE ENTRY" row with
   * no patient, MRN or facility, at the same timestamp as the real one. That first POST is also the one
   * whose response seeds this.AccessLogID (modulecomponent.ts:1271-1277), so every later save row closes
   * the loop on the BLANK row instead of the real one.
   *
   * `if (this.theData)` drops only that premature call. Do NOT gate on `OID > 0`
   * (drug-therapy.component.ts:580): the audit matrix wants Access on every fresh open, new record
   * included, and `undefined !== 0` is no guard anyway. */
  protected override onAssignedField(fromStorage?: boolean): void {
    this.theForm.patchValue(this.theData);
    if (this.theData) {
      this.applyLockGating();
    }

    if (!fromStorage) {
      if (this.theData) {
        this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      }
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }

  /** applyLockGating — decides entry vs read-only, and who announces contention.
   *
   * EXISTING record (OID > 0): unchanged — the base class owns it. setInquiryMode()'s forceInquiry arm
   * flips the form read-only on `LockID === 0` and calls showRecordLockedOnLoadMessage() with the standard
   * Cancel / Open-as-Read-Only buttons.
   *
   * NEW episode (OID 0): lock information is IGNORED. Creating an episode is not exclusive access — the
   * server allocates a fresh OID per save — so a lock another user holds is not contention here. Routing a
   * new entry through setInquiryMode() is the second half of the "Record is Locked on a second user's Add"
   * defect: under contention the server returns LockID 0 for the new entry and forceInquiry keys on
   * `LockID === 0` ALONE
   * (modulecomponent.ts:652), so the second user got a blank read-only form plus a "Data cannot be entered
   * at this time." prompt. Surgery gates its whole lock block on `surgeryOID !== 0`
   * (surgery.component.ts:526) and Blood Bank bypasses the arm entirely (blood-bank.component.ts:541,
   * which documents LockID 0 as the NORMAL shape of a brand-new record) — this is that same shape.
   *
   * theForm.enable() mirrors what setInquiryMode()'s else branch already did on every non-inquiry load;
   * the component disables no individual controls in TS, so nothing is re-enabled that should not be. */
  private applyLockGating(): void {
    if (this.theData?.OID) {
      this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);
      return;
    }

    // New episode — the launch function code alone decides entry vs read-only.
    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
      // Release a lock the server handed back despite the inquiry flag, so a viewer never holds one
      // (the same guard setInquiryMode applies — modulecomponent.ts:665-667).
      if (this.theData?.LockID) {
        this.lockingService.removeLock(this.theData.LockID);
        this.theData.LockID = 0;
      }
      this.updateMyFooter({ name: 'Critical Care - Read-Only' });
    } else {
      this.theForm.enable({ emitEvent: false });
    }
  }

  /** loadTheData — invoked by beforeOnInit when there is no stored pill data.
   * CriticalCareGet is EPISODE-keyed, so both OIDs go out; a new episode passes episodeOID 0 and the
   * server allocates the real OID on save. */
  public loadTheData(): void {
    // isInquiryMode has to be known BEFORE getCriticalCare: it is the flag that tells CriticalCareGet not
    // to take a MIDCC lock. ModuleComponent only ever assigns isInquiryMode inside setInquiryMode(), which
    // cannot run until the response is back — so seed it from the function code here, exactly as
    // blood-bank.component.ts:459 and obstetrics.component.ts:231 do. Without this, a CI launch read the
    // record in ENTRY mode: it took a lock (so a read-only viewer locked every other user out), and when
    // the record was already contended the server's LockMessage came back and re-announced the lock
    // post-load — the second prompt after the pre-navigation gate had already asked and the user had
    // already chosen 'Open as Read-Only', which is precisely what that CE->CI re-navigation lands on.
    // beforeOnInit() resolves functionCode (modulecomponent.ts:1802) before calling us, so it is set.
    this.isInquiryMode = this.functionCode === CMFunctionsTree.CriticalCare.IDView;
    this.subSink.sink = this.qmService
      .getCriticalCare(this.encounterOID, this.episodeOID ?? 0, this.isInquiryMode)
      .subscribe({
        next: (res: CriticalCareExtendedScreenTuple) => {
          this.theData = res?.Data as CriticalCareEvent;
          if (this.patientOID && !this.theData.PatientOID) this.theData.PatientOID = this.patientOID;
          if (this.encounterOID && !this.theData.EncounterOID) this.theData.EncounterOID = this.encounterOID;
          // NO lock handling at all for a NEW episode (OID 0). Adding an episode is not exclusive access:
          // the server allocates a fresh OID on save, so a lock another user holds while THEY add is not
          // contention for this user. The component used to refuse the load here whenever a LockMessage
          // came back on a new entry, which is exactly what blocked a second user's Add with
          // "Record currently being processed by <user>." Surgery — same server-side lock model, no such
          // defect — honours lock information only once the record exists (surgery.component.ts:526), and
          // applyLockGating() above now keeps a new entry out of the base class's forceInquiry arm too.
          //
          // NO post-load lock announcement for an EXISTING record either. Lock contention is surfaced by the
          // pre-navigation gate (navigation.ts's MIDCC arm, via criticalCareLockCheck) and, if the load
          // still comes back locked, by the base class's own prompt — assignFields() below reaches
          // setInquiryMode(), whose forceInquiry arm calls showRecordLockedOnLoadMessage() on that same
          // `LockMessage`, with the shared wording and the standard Cancel / Open-as-Read-Only buttons.
          // A component-level announce here was a THIRD prompt for one open, which is what re-asked the
          // user after the form had already been shown. This is Blood Bank's shape: its own
          // surfaceLockMessage() was removed for exactly this reason, and it opens no lock modal of its
          // own (blood-bank.component.ts's applyInquiryMode). So this component opens NO lock modal at
          // all: every announcement comes from the pre-navigation gate or the base class.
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

  /** countOfList override — the base sets documentLength inside a subscribe with no CD nudge, so under
   * OnPush the tools-bar button keeps reading "Document list (0)". */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res: number) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
    });
  }

  /**
   * Grow the two grid FormArrays to the saved row counts.
   *
   * Every row is rebuilt PRISTINE and UNTOUCHED here, on the pill-restore path as much as on the load
   * path. `touched` carries real UI meaning on these grids (it gates the red state of a lone `required`
   * error — see `hasError` on support-monitors-tab), so the restore path has to put it back afterwards;
   * `restoreRowTouchedState()` below does that from the flags captured in `getDataToStore()`.
   */
  private growGridArrays(supports?: CriticalCareSupports[], monitors?: CriticalCareMonitors[]): void {
    this.supports.clear();
    this.monitors.clear();
    let fieldId = 0;
    (supports ?? []).forEach((row) => this.supports.push(buildSupportRow(this.fb, this.customValidators, row, fieldId++)));
    fieldId = 0;
    (monitors ?? []).forEach((row) => this.monitors.push(buildMonitorRow(this.fb, this.customValidators, row, fieldId++)));
  }

  /**
   * Re-apply the per-row `touched` flags captured by `getDataToStore()` after a pill restore.
   *
   * MUST run after `assignFields(true)`: that path patches the stored values in and would otherwise be
   * free to reset control state underneath us. Row-level granularity (not per control) is deliberate —
   * the only writer of `touched` that matters here is `saveForm()`'s `theForm.markAllAsTouched()`, which
   * touches every control of every row that existed at that Save, so a single flag per row reproduces it
   * exactly.
   */
  private restoreRowTouchedState(supportsTouched?: boolean[], monitorsTouched?: boolean[]): void {
    const apply = (array: UntypedFormArray, flags?: boolean[]): void =>
      (array?.controls ?? []).forEach((row, i) => {
        if (flags?.[i]) row.markAllAsTouched();
      });
    apply(this.supports, supportsTouched);
    apply(this.monitors, monitorsTouched);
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

    // MANDATORY USER FIELDS ON A NEVER-VISITED TAB (user-fields-pattern.md item 9).
    //
    // `[deferRenderUntilSelected]="true"` means the child's formly form is not built until the tab is
    // selected, so `child.theForm` is EMPTY and VALID for a user who never opened it — the checks below
    // therefore read the RAW ext-screen payload (MandatoryFieldChecker is written for exactly this: "works
    // even if user fields tab hasn't been visited") rather than the child's controls.
    //
    // Deviation from risk-event, recorded deliberately: it awaits `child.processOnSaveRules()` inside this
    // block. Here the block instead navigates to the tab, which is what triggers the child to render at
    // all (`[tabIsSelected]`), so running save rules against a form that is mid-build would race it. The
    // non-blocked path below still runs them.
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields ?? []);
    if (
      this.theForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.renderedUF &&
      !this.isInquiryMode
    ) {
      // Only block when a mandatory field will actually be VISIBLE once the OnLoad rules run — a
      // mandatory field a rule hides is unreachable, and blocking on it would make the form unsaveable.
      if (this.hasVisibleMandatoryUserFields()) {
        // Same reset the invalid-save branch does: a blocked save must not leave a document selection
        // armed for whatever the NEXT save turns out to be (CF-009).
        this.documentGenerateSelected = null;
        this.isInvalidUF = true;
        if (this.invalidTabAndFields?.clear) this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(CriticalCareTabs);
        this.spinner?.hide();
        this.cd.markForCheck();
        return;
      }
    }
    this.isInvalidUF = false;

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
   * ONE processInvalidSave call over the whole form, with `checkForFormArrays: true` so the two grids'
   * rows are walked in the same pass.
   *
   * It used to be three calls ("grids" then "everything else"), but that split was NOMINAL, not real:
   * `processInvalidSave` resolves its scope as `customForm?.controls ?? this.theForm.controls`
   * (modulecomponent.ts:1562), and
   *  - the two grid calls passed a ROW FormGroup whose control names (`Support`, `SupportStartDate`, …)
   *    are absent from `ByField` (quality-management.ts:356-377), so every one of them resolved
   *    `tabsEnum[undefined]` and `addInvalidTab` dropped it — the row scope flagged no tab at all;
   *  - the third call passed a PLAIN OBJECT (`Object.fromEntries(...)`) with no `.controls`, so it fell
   *    back to the whole form anyway, grids included.
   * One honest call does what all three together actually did, and `displayMessage: true` on it keeps the
   * single toast the split was arranging by hand.
   *
   * `Comments` is not required, but it lives in the sidebar sheet, not a tab — so if maxLength or another
   * validator ever does make it invalid, the offending field would otherwise be off-screen with no way to
   * discover it. An invalid Comments still forces the sheet open, same as any other invalid field.
   */
  private processInvalidSaveForCriticalCare(): void {
    this.processInvalidSave(CriticalCareTabs, true, null, true);
    if (this.theForm.get('Comments')?.invalid) {
      this.openCommentSidebar();
    }
  }

  /* -------- User Fields mandatory gate (user-fields-pattern.md item 9 + helpers) -------- */
  /** Tab-click handler for the User Fields tab: once opened, the child's form is really built, so its own
   * validation takes over from the raw-payload gate. */
  public loadUFOnSelect(event?: unknown): void {
    if (event) this.renderedUF = true;
  }

  /** The data the gate validates against: the child's live data once the tab has been opened, otherwise
   * the RAW payload. `userFieldsData()` rebuilds `formRawData` from the child's controls
   * (user-fields.component.ts:404-408), which on an unrendered tab are empty — reading it there would
   * report every mandatory field as satisfied, which is the bug this gate exists to close. */
  private currentUserFieldsData(): UserFormForm {
    return this.renderedUF && this.child ? this.child.userFieldsData() : this.extScreenData;
  }

  /** Rule-driven mandatory flag, plus the reset half: once nothing is outstanding the UF tab stops
   * rendering as invalid. */
  private updateMandatoryFlags(): void {
    if (!this.extScreenData) return;
    this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
      this.currentUserFieldsData(),
      this.theForm
    );
    if (!this.hasMandatory && !this.hasMandatoryUserFields) this.isInvalidUF = false;
  }

  /** Any mandatory ext-screen field that is still empty AND not hidden by an OnLoad rule. */
  private hasVisibleMandatoryUserFields(): boolean {
    if (!this.extScreenData) return false;
    return MandatoryFieldChecker.hasVisibleMandatoryFields(this.currentUserFieldsData(), this.theForm);
  }

  /**
   * Definition-driven mandatory check over the raw ext-screen field tree (ported from
   * risk-event.component.ts:581-641, the pattern's reference implementation).
   *
   * A mandatory GRID is treated specially: grid values are stored against the CHILD field ids, not the
   * grid's own, so "empty" means no row carries a value for any child field.
   */
  private hasMandatoryField(fields: UserFormField[]): boolean {
    if (!Array.isArray(fields)) return false;
    return fields.some((field) => {
      if (field?.Mandatory === true) {
        if (field?.Type === BaseFieldTypes.Grid) {
          const childFieldIDs = (field?.Fields ?? []).map((f) => f.FieldID);
          if (!childFieldIDs.length) return true;
          const gridData = (this.extScreenData?.Data ?? []).filter((d) => childFieldIDs.includes(d.FieldID));
          if (!gridData.length) return true;
          if (!gridData.some((rowData) => this.hasExtScreenValue(rowData?.DisplayValue ?? rowData?.LogicalValue))) {
            return true;
          }
          return this.hasMandatoryField(field.Fields);
        }
        const fieldData = (this.extScreenData?.Data ?? []).find((d) => d.FieldID === field.FieldID);
        if (!fieldData) return true;
        if (!this.hasExtScreenValue(fieldData?.DisplayValue ?? fieldData?.LogicalValue)) return true;
      }
      // A non-mandatory container can still hold mandatory children.
      return Array.isArray(field?.Fields) && this.hasMandatoryField(field.Fields);
    });
  }

  /** An ext-screen value counts as filled unless it is blank, '0', or a dictionary term with OID 0 —
   * the same three empty states risk-event's copy tests for. */
  private hasExtScreenValue(value: unknown): boolean {
    if (!value || value === '' || value === '0') return false;
    return !(typeof value === 'object' && (value as { OID?: number })?.OID === 0);
  }

  /** Select the User Fields tab and flag it. Selecting it is also what makes the child RENDER (the tab's
   * `[tabIsSelected]` input), so the user lands on the fields they have to fill. */
  private navigateToUserFieldsTab(): void {
    this.addInvalidTab('UserFields', 'UserFields');
    if (this.formTabs?.tabs?.length > CriticalCareTabs.UserFields) {
      this.selectTab(CriticalCareTabs.UserFields);
      this.renderedUF = true;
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
    const payload = this.buildSavePayload();

    // Post the audit row BEFORE the save, not from handleSaveResponse (blood-bank.component.ts:719,
    // AB#1732500 defect D). accessLogAdd registers its POST on subSink (modulecomponent.ts:1271), which
    // ngOnDestroy tears down (:909) — and this form's Save & close path reaches
    // afterSuccessfulSave(…, blockRedirection = false, …) → router.navigate (modulecomponent.ts:1873),
    // which destroys the component and makes the browser CANCEL the in-flight AddAccessLog. The payload
    // was correct; it simply never landed, so no Save & close has ever produced a save row. A plain Save
    // does not navigate, which is why only the close variants were affected.
    //
    // MUST stay after buildSavePayload(), which restores theData.OID from updatedEpisodeOID (:950) — read
    // the OID earlier and a second save in the same sitting logs Create again instead of Modify.
    //
    // Sibling precedent is split, so neither is copied wholesale: neonatal pre-fires only Create
    // (neonatal.component.ts:940-943) and leaves Modify in the response handler (:978); drug-therapy posts
    // both from the handler (drug-therapy.component.ts:710-714) and therefore still has defect D. Like
    // Blood Bank, Critical Care pre-fires BOTH, because it is the Modify row on an existing record +
    // Save & close that navigation cancels.
    //
    // Accepted trade-off (same as Blood Bank): setAccessLogAction stamps DataSaved true on Modify
    // unconditionally (accesslog.service.ts:89-95) and on Create once an AccessLogID exists to close
    // against (:104-111), so a save that subsequently FAILS leaves a row claiming DataSaved true. Not
    // correctable from the client without reintroducing defect D — a compensating post from the error
    // handler registers on the same subSink and dies the same way. The durable fix is server-side, where
    // CriticalCareSet already knows the outcome.
    //
    // postAsNewEntry (the trailing true) makes each save its OWN audit row instead of an exit log closing
    // the load-time Access row: setAccessLogAction stamps this.AccessLogID onto a Create/Modify, and
    // legacy reads AccessLog.OID > 0 as "this call is from an exit point, OID is the corresponding ^MPLOG
    // lfn" (FormFunctions/General.vb:41-43), so Access, Create, Modify[, Modify] collapsed onto the one
    // row. Member Relations is the form verified against that matrix and posts its saves as entry rows
    // (member-relations.component.ts:976, :1026-1031); this is the shared equivalent, same as Blood Bank.
    this.accessLogAdd(
      this.theData?.OID ? AccessLogAction.Modify : AccessLogAction.Create,
      this.accessLog,
      this.functionCode,
      this.theData,
      undefined,
      true
    );

    this.subSink.sink = this.qmService.setCriticalCare(payload).subscribe({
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
      // The audit row is posted in saveData(), BEFORE the request — not here, where Save & close's
      // navigation cancels it (AB#1732500 defect D). It also no longer routes the Modify through the old
      // hand-rolled `accessLogApi`, which posted the bare `this.accessLog` (PatientOID 0, EncounterOID 0,
      // FunctionCode null, DataSaved false) and bypassed setAccessLogAction, so the Modify row carried no
      // patient identification and never linked back to its entry log.
      if (this.theData.OID === 0) {
        this.episodeOID = response;
        this.theData.OID = response;

        // Keep the open footer pill's key/route in sync with the now-allocated episode OID.
        // Without this the pill stays registered under its pre-save "...|0" key, so re-entering
        // this same episode later misses the dedup match in getOrInitializePill/renavigate and
        // opens a duplicate tab instead of focusing this one.
        const componentKey = this.moduleFunction.GetPillKey(
          this.functionCode,
          this.patientOID,
          this.encounterOID,
          this.episodeOID
        );
        const route = this.moduleFunction
          .GetRouteParams(
            this.moduleFunction.DefaultRoute,
            this.functionCode,
            this.patientOID,
            this.encounterOID,
            this.episodeOID
          )
          .join('/');
        this.updateMyFooter({ componentKey, route });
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

  /** The child reports its own genuine expand/collapse here (not on plain row selection) so it can be
   * persisted to the pill — mirrors Blood Bank's onComponentExpandedRowChanged. */
  public onSupportsExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.supportsExpandedRow = status ?? { ID: 0, Status: false };
  }

  public onMonitorsExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.monitorsExpandedRow = status ?? { ID: 0, Status: false };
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

  /**
   * Footer Cancel (edit) / Close (inquiry). `cm-form-footer` renders both buttons from one `mode` and
   * emits a SINGLE `cancelled` output for either, so the branch that used to live in the two buttons'
   * `[hidden]` bindings lives here. The paths are not interchangeable: Cancel runs the dirty-check /
   * discard flow, Close goes straight out.
   */
  public onFooterCancel(): void {
    if (this.isInquiryMode) {
      this.closeForm();
      return;
    }
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /** Comments button — mutually exclusive with the document sidebar, and a toggle (not a one-way open).
   * Gate on `enabled && invalid`, not `!valid`: a disabled control (whole form disabled in inquiry mode,
   * CF-024/setInquiryMode) has status DISABLED, so `.valid` is false with no real error — `!valid` was
   * blocking the sidebar from ever opening in inquiry mode (matches avoidable-denied's guard). */
  public toggleCommentSidebar(): void {
    const docCtrl = this.theForm?.get('documentList');
    if (docCtrl?.enabled && docCtrl?.invalid) return;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(!this.commentSidebarEnabled);
  }

  /** Force the comment sheet open (used by the invalid-save path for the required Comments field). */
  private openCommentSidebar(): void {
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(true);
  }

  // Help: the topic is declared on cm-form-header as helpDocumentKey="CriticalCare_CC" (keyed like Blood
  // Bank's 'BloodBank_BB') and the header calls HelpService itself, so there is no loadHelpDocument()
  // here. If no Critical Care help document is configured the service surfaces its own "not found" path
  // rather than failing silently.

  /* -------- Pill storage -------- */
  public getDataToStore(): CriticalCareStorageEntity {
    if (this.child) this.extScreenData = this.child.userFieldsData();
    this.updateModelFromForm();
    // Read the document-list's own session cache: it writes `invalidPage` when a document comment
    // holds an invalid character. Persisting that lets the pill revisit reopen the sidebar on the
    // unresolved error (parity with Blood Bank).
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      updatedEpisodeOID: this.updatedEpisodeOID,
      expandedSupportRowIndex: this.selectedSupportIndex,
      expandedMonitorRowIndex: this.selectedMonitorIndex,
      // Captured because growGridArrays() rebuilds both arrays untouched on restore, which would
      // otherwise wipe the red state a failed Save had already put on screen (see the interface docs).
      supportsRowTouched: (this.supports?.controls ?? []).map((row) => row.touched),
      monitorsRowTouched: (this.monitors?.controls ?? []).map((row) => row.touched),
      supportsExpandedRow: this.supportsExpandedRow,
      monitorsExpandedRow: this.monitorsExpandedRow,
      activeTabIndex: this.activeTabIndex,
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
      hasOldComments: this.hasOldComments,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentSidebarState: this.lastDocumentStatus,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      // user-fields-pattern.md items 6-7: without this the mandatory-UF gate would re-arm on every pill
      // restore and re-block a save for a tab the user HAS already filled in.
      userfieldsClicked: this.renderedUF,
    } as CriticalCareStorageEntity;
  }

  /**
   * Re-point each grid's expanded row at its first INVALID row, after a pill restore has rebuilt the
   * FormArrays.
   *
   * The restored `supportsExpandedRow` / `monitorsExpandedRow` covers a row the user left open and
   * VALID — that expansion reaches this component through the grid's own emission and is persisted. It
   * does NOT cover a row left open and INVALID: `isExpandInError` (support-monitors-tab.component.ts)
   * opens such a row through a shared-grid path that reports nothing back, so there was never anything
   * to persist and the rebuilt grid came back collapsed on the offending row.
   *
   * Derived here rather than fixed in the shared grid, mirroring Microbiology's organisms tab
   * (organisms-tab.component.ts populateOrganisms) — which is why that module, on the same
   * `isExpandInError` chrome, never showed this bug and never needed a change to cm-app-grid.
   *
   * Only overrides when a row IS invalid, so a restored valid-row expansion is never clobbered. Runs on
   * the restore path only, never the initial load — CF-021: a plain form load must not auto-expand.
   */
  private deriveExpandedRowsFromInvalid(): void {
    const firstInvalidRow = (array: UntypedFormArray): number =>
      (array?.controls ?? []).findIndex((row) => row.invalid);

    const supportRow = firstInvalidRow(this.supports);
    if (supportRow >= 0) {
      this.supportsExpandedRow = { ID: supportRow, Status: true };
      this.selectedSupportIndex = supportRow;
    }

    const monitorRow = firstInvalidRow(this.monitors);
    if (monitorRow >= 0) {
      this.monitorsExpandedRow = { ID: monitorRow, Status: true };
      this.selectedMonitorIndex = monitorRow;
    }
  }

  protected assignDataFromStorage(storedData: CriticalCareStorageEntity): void {
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.updatedEpisodeOID = storedData.updatedEpisodeOID;
      this.selectedSupportIndex = storedData.expandedSupportRowIndex ?? 0;
      this.selectedMonitorIndex = storedData.expandedMonitorRowIndex ?? 0;
      this.supportsExpandedRow = storedData.supportsExpandedRow ?? { ID: 0, Status: false };
      this.monitorsExpandedRow = storedData.monitorsExpandedRow ?? { ID: 0, Status: false };
      this.activeTabIndex = storedData.activeTabIndex ?? 0;
      this.secureOverride = storedData.secureOverride;
      this.secureComments = storedData.secureComments;
      this.lastCommentSidebarState = storedData.lastCommentSidebarState ?? false;
      // UF state (user-fields-pattern.md item 5): restore the clicked flag and the mandatory flags, or the
      // save gate treats an already-visited tab as never visited.
      this.storedRenderedUf = storedData.userfieldsClicked;
      this.renderedUF = storedData.userfieldsClicked ?? false;
      this.isInvalidUF = storedData.isInvalidUf ?? false;
      this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
      if (this.extScreenData?.RootField) this.loadedUserFields = true;
    }
    this.hasOldComments = storedData?.hasOldComments ?? !!this.theData?.Comments;
    // Document sidebar restore (parity with Blood Bank): seed the flags so ngAfterViewInit reopens
    // the panel when the user left it open OR a document comment is still invalid (returning them to
    // the unresolved validation error). The actual reopen is deferred to ngAfterViewInit — the
    // persistent sidebar host isn't subscribed yet at this point in ngOnInit, and it only re-renders
    // on a false→true transition after the panel has laid out. `sidebarEnabled` is the base-class
    // document flag.
    this.sidebarEnabled = storedData?.documentSidebarState ?? false;
    this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar ?? false;
    if (this.isInvalidDocSidebar) {
      this.sidebarEnabled = true;
    }
    // D-14 again: rows are rebuilt from the STORED values; Total Days is never recomputed here.
    this.growGridArrays(this.theData?.Supports, this.theData?.Monitors);
    this.assignFields(true);
    this.restoreRowTouchedState(storedData?.supportsRowTouched, storedData?.monitorsRowTouched);
    this.deriveExpandedRowsFromInvalid();
    if (this.lastCommentSidebarState) this.openCommentSidebar();
    this.spinner?.hide();
  }
}
