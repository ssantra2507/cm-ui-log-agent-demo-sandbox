import { CommonModule, Location } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  EffectRef,
  Inject,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  computed,
  effect,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsModule, TabsetComponent } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { AccessLogAction, MidasFunctions, Neonatal } from 'projects/cm-midas-api';
import { Subscription, filter, skip, take, takeUntil } from 'rxjs';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Utilities, isIOSDevice, withoutSecureCommentMarkers } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GetNeonatalTabReferences, NeonatalStorageEntity, NeonatalTabs } from 'src/cm-model/quality-management';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { NeonatalService } from 'src/cm-services/qm/neonatal.service';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';
import { NeonatalTestIds } from './neonatal.testids';

/** Router-state channel used to carry the linked mother's Obstetrics OID into the form.
 * CMModuleFunction.GetRouteParams / GetPillKey are fixed positional (functionCode, patientOID,
 * encounterOID[, episodeOID]) - there is no slot for momObstetricsOID - so it travels in router
 * state, exactly like DischargeComponent's outpatientCheck. Absent => 0, which is what legacy
 * Neonatal.vb passes on a mega-menu / Favorites launch: momObstetricsOID defaults to 0 and
 * NeonatalGet resolves the already-linked mother from the encounter.
 */
type neonatalNavParams = { momObstetricsOID?: number };
type stateNavParams = { navParams: neonatalNavParams };

/** Neonatal (NNE entry / NNI inquiry) - the baby side of the Obstetrics/Neonatal pair.
 * Legacy source: grc-cm-application-midasplus Quality/Neonatal.vb.
 * Encounter-scoped (globref MIDNEO/MIDNEOE, MidFMNumber 21).
 */
@Component({
  selector: 'cm-app-neonatal',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    AlloyFormsModule,
    TabsModule,
    TooltipModule,
    GenerateDocumentsComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './neonatal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './neonatal.component.scss',
})
export class NeonatalComponent
  extends ModuleComponent<Neonatal, NeonatalStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  readonly testIds: Readonly<Record<string, string>> = NeonatalTestIds;


  // ---------------------------------------------------------------------------
  // Locally-declared state. None of the following live on ModuleComponent -
  // risk-event / certification / quality-management each declare their own.
  // ---------------------------------------------------------------------------
  /** iPad/tablet flag - swaps the card's fixed 3.5rem side gutters for `px-3`, as Obstetrics does
   * (obstetrics.component.ts:144). */
  public isTabDevice: boolean = isIOSDevice();
  /** True once the User Fields payload has arrived, so the UF tab can render. */
  public loadedUserFields = false;
  /** True once the User Fields tab has actually been rendered in this session. */
  public renderedUF = false;
  /** renderedUF as restored from a pill. */
  public storedRenderedUf: boolean;
  /** True when a save was blocked by an unvisited-but-mandatory User Field. */
  public isInvalidUF = false;
  /** Mandatory User Fields detected from the raw extended-screen definition. */
  public hasMandatory = false;
  /** Mandatory User Fields detected from the live user-fields data (rules applied). */
  public hasMandatoryUserFields = false;
  /** Generate-documents module context. */
  public moduleInfo: ModuleInfo;
  /** Which document-generation button triggered the save ('singleDocument' | 'groupDocument'). */
  public documentGenerateSelected: string = null;
  /** 1 => Save (stay on the form); null => Save & close. Mirrors CertificationComponent. */
  public saveOnly: number;
  /** Document sidebar state carried across a pill restore. */
  public lastDocumentStatus: boolean;
  /** Document sidebar validity carried across a pill restore. */
  public isInvalidDocSidebar: boolean;
  /** Function code the document list is filtered by (always the *entry* code). */
  public functionCodeDocumentList: MidasFunctions;
  /** AccessLog id returned by the last addAuditLog() posted from this form (mirrors
   * AvoidableDeniedComponent.avoiddeniedaccesslogID). */
  public neonatalaccesslogID: number;
  /** Lock-release subscription for pills closed in bulk from the footer. */
  private lockIdSubscription: Subscription;
  /** True when the user chose Save & close rather than Save. */
  private saveAndCloseStatus = false;
  /** Document-count effect handle, destroyed in ngOnDestroy. */
  private countEffect: EffectRef;
  /** True once assignDataFromStorage() has patched the stored form value onto theForm. Guards
   * onAssignedField() from letting the base re-patch `theData` over those restored edits. */
  private restoredFormValue = false;
  private tabRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  // ---------------------------------------------------------------------------
  // Mother-link state. These are NOT form controls - legacy holds them in
  // module-level variables (momObstetricsOID / momPatientOID / momEncounterOID /
  // bmMomLinked) and re-applies them to the DTO *after* GetControlData.
  // ---------------------------------------------------------------------------
  /** Linked mother's Obstetrics OID; 0 when no mother is linked. */
  public momObstetricsOID = signal<number>(0);
  /** Linked mother's encounter OID. */
  public momEncounterOID = 0;
  /** Linked mother's patient OID. */
  public momPatientOID = 0;
  /** True once the user (re)linked a mother in this session (legacy bmMomLinked). */
  public momLinked = false;
  /** Facility-specific prompt for the Mother ID field (legacy lblMotherID.Text). */
  public momEncounterIdName = signal<string>('');
  /** Baby's gender, from the server. Drives the Circumcision disable (legacy objNeo.Gender). */
  public babyGender = '';
  /** Baby's date of birth from demographics; feeds the hidden DateTimeBirth AppVar combo. */
  private babyDOB = '';
  /** The Mother ID label. Legacy overwrites lblMotherID.Text with MomEncounterIdName when the
   * facility defines a different encounter-id prompt. Pure over a signal, so `computed` is safe.
   */
  public motherIdLabel = computed<string>(() => this.momEncounterIdName() || 'Mother ID');

  /** Feeding Method options for cm-staticdropdown. `key` IS the persisted value: legacy
   * cboFeedingMethod is an unbound combo whose Items are the literal strings "Breast"/"Formula",
   * and NeonatalSet stores cboFeedingMethod.Text verbatim into Neonatal.FeedingMethod. Keeping
   * key === text is therefore required for legacy round-trip parity - a coded key ('B'/'F') would
   * save a value the legacy form cannot display.
   */
  public feedingMethodOptions = [
    { key: 'Breast', text: 'Breast' },
    { key: 'Formula', text: 'Formula' },
  ];

  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent: GenerateDocumentsComponent;
  /** Reference to the ngx-bootstrap tabset for tab retention */
  @ViewChild('formTabs') formTabs: TabsetComponent;
  /** Flag to prevent overwriting selectedTab during programmatic tab activation */
  private isRestoringTab = false;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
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
    public commonPropertiesService: CommonPropertiesService,
    protected uiControlComponentService: UIControlComponentService,
    public documentService: DocumentService,
    @Inject(NeonatalService) private neonatalService: NeonatalService,
    private encounterService: EncounterService,
    private locationUrl: Location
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
      CMFunctionsTree.Neonatal,
      helpService,
      toastService,
      // commonPropertiesService is @Optional() on the base but MUST be supplied: the base
      // initialises `cptCopyright$` from it, and the footer renders the CPT notice from that
      // observable. Passing null (as quality-review does) would silently drop the notice.
      commonPropertiesService,
      uiControlComponentService
    );

    this.formName = 'Neonatal';
    // Refresh the "Document list (n)" count whenever the shared countOfDocument signal is raised —
    // i.e. after a document is added in the sidebar and the user clicks OK. Delegated to the base
    // commonEffect() (modulecomponent.ts:868) so this form follows the same path as focus-entry.
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  // ---------------------------------------------------------------------------
  // ModuleComponent contract
  // ---------------------------------------------------------------------------

  protected getTabReferences(): { ByField; ByTab? } {
    return GetNeonatalTabReferences();
  }

  /** Reactive form. No Neonatal field is mandatory in legacy - Neonatal.vb calls
   * CheckMandatoryFields(False) and no designer field carries a mandatory flag - so every
   * validator below is format-only.
   */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      // Mother group - read-only in the template, populated from the server / patient lookup.
      MomName: ['', this.customValidators.noInvalidCacheCharacters()],
      MomEncounterId: ['', this.customValidators.noInvalidCacheCharacters()],
      // New Born Summary
      TimeOfBirth: ['', this.customValidators.validateTime()],
      Weight: ['', this.customValidators.weightValidator()],
      TransportHospital: [this.emptyDictEntry],
      CongenitalAnomalies: ['', this.customValidators.noInvalidCacheCharacters()],
      Disposition: [this.emptyDictEntry],
      Physician: [this.emptyDictEntry],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      // APGAR
      Apgar1Min: ['', this.customValidators.nonNegativeInteger()],
      Apgar5Min: ['', this.customValidators.nonNegativeInteger()],
      Apgar10Min: ['', this.customValidators.nonNegativeInteger()],
      // Newborn Care
      Circumcision: false,
      Phototherapy: [false],
      SpecialCareNursery: [false],
      FeedingMethod: [''],
      // Hidden and NOT persisted. Legacy mhtControls("DateTimeBirth") maps a hidden textbox that
      // exists "for .NET only ... there is no corresponding property in the Cache server object".
      // It combines the baby's DOB with TimeOfBirth for the User Fields date/time AppVar.
      DateTimeBirth: [''],
      documentList: this.fb.array([]),
    });
  }

  public async ngOnInit(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.uiControlComponentService.GenericUF.next(true);

    // momObstetricsOID arrives via router state (see neonatalNavParams above).
    const state = this.locationUrl.getState() as stateNavParams;
    if (state?.navParams?.momObstetricsOID) {
      this.momObstetricsOID.set(Number(state.navParams.momObstetricsOID) || 0);
    }

    // beforeOnInit resolves FunctionCode/PatientOID/EncounterOID from the route snapshot,
    // registers/restores the pill, wires pillCloseEvent -> cancelForm and, on a fresh launch,
    // calls loadTheData().
    await this.beforeOnInit();
    // Closed (Cancel/Close/pill X) while beforeOnInit was awaiting: ngOnDestroy has already run, so the
    // lockIdEvent subscription below would never be released and would pin this form (AB#1804700).
    if (this.isDestroyed) {
      return;
    }

    this.moduleInfo = {
      functionCode: this.functionCode,
      EncounterOID: String(this.encounterOID),
      EpisodeOID: String(this.episodeOID ?? 0),
      PageSize: 5,
      PatientOID: String(this.patientOID),
    };

    // Legacy releases the lock for every pill closed from the footer; QM does the same via
    // lockIdEvent, in addition to the pillCloseEvent path beforeOnInit() already wired.
    this.lockIdSubscription = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });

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
    // setValueData so the BASE storageListener (modulecomponent.ts:358) and commonEffect() (:868),
    // both of which call the no-arg countOfList(), have a query to read. Without it a 'doc-updated'
    // broadcast fetched the count with valueData undefined.
    this.setValueData(this.valueData);
    this.countOfList(this.valueData);
    this.registerForSidebarDocument();
    // NOTE: no window.addEventListener('storage', ...) here — ModuleComponent's constructor already
    // registers it (modulecomponent.ts:350) and its ngOnDestroy removes it (:878). A second
    // registration on the same instance made each 'doc-updated' broadcast count twice.

    // Keep the hidden DateTimeBirth control in sync with TimeOfBirth, exactly as legacy
    // timBirth_Validated calls UserFieldsAppVarsUpdateDateTimeCombo on every time edit.
    this.subSink.sink = this.theForm.get('TimeOfBirth').valueChanges.subscribe(() => this.updateBirthDateTime());

  }

  override updateTheFlagOnPage(): void {
    this.sidebarCommentService.setDocumentDetails({
      discardCleanup: this.forDiscard,
      id: 'sidebarDocument',
    });
  }

  /**
   * Release the GenericUF latch before the Document list side panel is (re-)created.
   *
   * ngOnInit pushes `GenericUF = true` for the deferred User Fields tab, and GenericUF is a
   * BehaviorSubject, so that value is replayed to every cm-comment created afterwards. cm-comment
   * uses it to *skip* `Utilities.refreshKeyotiControls()` (comment.component.ts:371-375), so the
   * document-list comment that is re-created on the second panel open never re-binds the Keyoti
   * as-you-type editor to its new <textarea>. Keystrokes then raise no native `input` event, and
   * document-list.component.html:142-143 wires `checkSpelling()` and `PaginatorButtons()` to
   * exactly that event — so the invalid-character gate stops running until the user clicks away
   * and re-focuses. Avoidable/Denied never pushes GenericUF, which is why it is unaffected.
   *
   * Resetting to null here is safe: User Fields only acts on a *truthy* GenericUF
   * (user-fields.component.ts:261) and has finished initialising long before the Document list
   * button can be clicked.
   */
  override toggleDocumentSidebar(): void {
    this.uiControlComponentService.GenericUF.next(null);
    super.toggleDocumentSidebar();
  }

  public ngAfterViewInit(): void {
    // Set flag to prevent onTabSelect from overwriting selectedTab during restoration
    this.isRestoringTab = true;

    super.ngAfterViewInit();

    // Restore the previously selected tab after the view is fully initialized
    this.tabRestoreTimer = setTimeout(() => {
      if (this.selectedTab) {
        this.setActiveTab();
      }
      // Re-enable tab selection capture after restoration is complete
      this.isRestoringTab = false;
    }, 200);
  }

  /** Capture the selected tab when user clicks on a tab */
  public onTabSelect(event: { heading?: string }): void {
    if (getTabHeading(event) && !this.isRestoringTab) {
      this.selectedTab = getTabHeading(event);
      this.activeTabHeading = getTabHeading(event);
    }
  }

  /** Override setActiveTab to work with ngx-bootstrap tabs instead of Alloy tabs */
  protected override setActiveTab(): void {
    if (this.selectedTab && this.formTabs?.tabs) {
      // First, deactivate all tabs
      this.formTabs.tabs.forEach(tab => {
        tab.active = false;
      });

      const tabToActivate = this.formTabs.tabs.find(tab => getTabHeading(tab) === this.selectedTab);
      if (tabToActivate) {
        tabToActivate.active = true;
        this.activeTabHeading = getTabHeading(tabToActivate);
        this.cd.detectChanges();
      }
    }
  }

  public ngOnDestroy(): void {
    if (this.tabRestoreTimer !== null) {
      clearTimeout(this.tabRestoreTimer);
      this.tabRestoreTimer = null;
    }
    this.lastDocumentStatus = this.sidebarEnabled;
    // Capture the currently selected tab for tab retention (ngx-bootstrap tabs)
    if (this.formTabs?.tabs) {
      const activeTab = this.formTabs.tabs.find(tab => tab.active);
      if (activeTab) {
        this.selectedTab = getTabHeading(activeTab);
      }
    }
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.coreService.countOfDocument?.set(false);
    this.countEffect?.destroy();
    this.lockIdSubscription?.unsubscribe();
    super.ngOnDestroy();
    // ngx-bootstrap keeps the last element focused before a modal opened (e.g. Link Mother / Cancel).
    Utilities.releaseModalFocusElement(this.modalService);
    // Release every RapidSpell textbox (and the active/previous/context-menu pointers to it) this form left
    // behind, once Angular has removed its DOM. Passed by reference, so the timer holds no closure over `this`.
    setTimeout(Utilities.pruneDetachedKeyotiTextBoxes, 0);
    // Drop stored modal/view references once the base has hidden and used them, so a stray outside reference
    // to this instance can't also keep the modal content or the tabset/document views alive.
    this.messageRef = null;
    this.attachModalRef = null;
    this.formTabs = null;
    this.generateDocumentsComponent = null;
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  /** The base countOfList() is no-arg and reads this.valueData, which is not yet populated on the
   * first pass; take the query explicitly (same override as risk-event / certification / QM).
   */
  public countOfList(valueOfData?): void {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.detectChanges();
    });
  }

  // ---------------------------------------------------------------------------
  // Load
  // ---------------------------------------------------------------------------

  /** Loads the record. Legacy Neonatal.vb gates the *whole form* on NeonatalEncounterInOB
   * (IsBabyAMother): a non-empty message means this encounter already exists in Obstetrics, i.e.
   * the patient is a mother and must not be opened in Neonatal.
   *
   * The same gate now also runs on the patient-lookup selection (Navigation, globref MIDNEO) so a
   * mother is refused BEFORE navigation and this form never opens — mirroring the Obstetrics
   * male/baby gate. This load-time check is retained as the deep-link / direct-route fallback for
   * launch paths that don't pass through the lookup.
   */
  protected loadTheData(): void {
    this.isInquiryMode = this.functionCode === CMFunctionsTree.Neonatal.IDView;
    this.subSink.sink = this.neonatalService.neonatalEncounterInOB(this.encounterOID).subscribe({
      next: (message: string) => {
        if (message) {
          this.spinner?.hide();
          // take(1): openMessage returns the long-lived modal-service onHide emitter (AB#1804700).
          this.subSink.sink = this.openMessage('Midas', message, MessageIcon.warning, [
            { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ])
            .pipe(take(1))
            .subscribe(() => this.cancelForm(this.theForm, this.theData, this.accessLog, true));
          return;
        }
        this.getNeonatalFromDB();
      },
      error: (err) => {
        this.spinner?.hide();
        this.handleError(err, 'Unable to open Neonatal');
      },
    });
  }

  /** Fetches the record plus its User Fields payload. */
  private getNeonatalFromDB(): void {
    this.subSink.sink = this.neonatalService
      .getNeonatal(this.encounterOID, this.momObstetricsOID(), this.isInquiryMode)
      .subscribe({
        next: (response) => {
          this.theData = response?.Data ?? { OID: 0 };
          // The load-time Access access-log entry (onAssignedField -> accessLogAdd) reads
          // PatientOID/EncounterOID straight off theData with no fallback, and the server cannot
          // resolve the patient name without them. NeonatalGet does not always echo these keys back
          // on the loaded record (unlike OBGet, which is why Obstetrics logs the name and Neonatal
          // did not), so backfill them from the route keys navigation always provides - for existing
          // records too, not just the new-record fallback.
          this.theData.PatientOID = this.theData.PatientOID || this.patientOID;
          this.theData.EncounterOID = this.theData.EncounterOID || this.encounterOID;
          this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.theData?.ExtScreenID}`;
          this.registerForSidebarDocument({ formOID: null, extID: this.theData?.ExtScreenID });

          // Legacy FormDataLoad reads the three mom OIDs back off the loaded record, so a record
          // opened without momObstetricsOID in the launch params still shows its linked mother.
          this.momObstetricsOID.set(this.theData.MomObstetricsOID ?? 0);
          this.momEncounterOID = this.theData.MomEncounterOID ?? 0;
          this.momPatientOID = this.theData.MomPatientOID ?? 0;
          this.momEncounterIdName.set(this.theData.MomEncounterIdName ?? '');
          this.babyGender = this.theData.Gender ?? '';
          this.babyDOB = this.patient?.Info?.DOB ?? '';

          if (response?.ExtScreenData?.RootField) {
            this.extScreenData = { ...response.ExtScreenData };
            this.loadedUserFields = true;
          }

          // Lock contention. ModuleComponent.setInquiryMode() forces read-only on LockID === 0 but
          // never surfaces LockMessage - announce it instead of silently degrading (CF-024).
          // Computed BEFORE setInquiryMode(), which nulls LockID out by calling removeLock().
          const forcedReadOnly = !this.functionCode?.endsWith('I') && this.theData?.OID > 0 && !this.theData?.LockID;

          // Read-only enforcement. isInquiryMode is NOT set by beforeOnInit() - it is only ever
          // assigned inside setInquiryMode(), so without this call an NNI launch would render the
          // whole form editable (CF-014). This is the single mechanism that disables every control,
          // including the three sympl-check-boxes and the cm-dictionary fields, because it calls
          // theForm.disable() - and a disabled FormControl is the only thing Alloy's ValueAccessor
          // honours ([disabled] on a formControlName element is inert). Called BEFORE assignFields()
          // so the patched values land on already-disabled controls, and it is also what renames the
          // footer pill to "Neonatal - Read-Only".
          this.setInquiryMode(
            this.theData,
            CMFunctionsTree.Neonatal.IDView,
            CMFunctionsTree.Neonatal.IDEdit,
            this.theForm
          );

          this.assignFields(false);
          // applyGenderRules() re-runs here via onAssignedField(): in inquiry mode it must not
          // re-ENABLE Circumcision on a male baby after setInquiryMode() disabled the form.
          this.updateBirthDateTime();
          this.spinner?.hide();

          if (forcedReadOnly) {
            this.showRecordIsLockedMessage(this.theData?.LockMessage);
          }
        },
        error: (err) => {
          this.spinner?.hide();
          this.handleError(err, 'Unable to load the Neonatal record');
        },
      });
  }

  /** Restores a pill. */
  protected assignDataFromStorage(storedData: NeonatalStorageEntity): void {
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.momObstetricsOID.set(storedData.momObstetricsOID ?? 0);
      this.momEncounterOID = storedData.momEncounterOID ?? 0;
      this.momPatientOID = storedData.momPatientOID ?? 0;
      this.momLinked = storedData.momLinked ?? false;
      this.momEncounterIdName.set(storedData.momEncounterIdName ?? '');
      this.storedRenderedUf = storedData.userfieldsClicked;
      this.renderedUF = storedData.userfieldsClicked ?? false;
      this.loadedUserFields = !!this.extScreenData?.RootField;
      this.isInvalidUF = storedData.isInvalidUf ?? false;
      this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules ?? false;
      this.lastDocumentStatus = storedData.documentSidebarState;
      this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
      this.documentLength = storedData.documentLength ?? 0;
      this.babyGender = this.theData?.Gender ?? '';
      this.babyDOB = this.patient?.Info?.DOB ?? '';
      // Restore the previously selected tab for tab retention
      this.selectedTab = storedData.selectedTab;
      // Read-only must survive a pill restore. loadTheData() (and therefore setInquiryMode()) does
      // NOT re-run on this path - beforeOnInit() only calls loadTheData() when theData is absent -
      // so restoring the flag alone would leave the controls enabled. Disable the form explicitly.
      this.isInquiryMode = storedData.isInquiryMode ?? false;
      if (this.isInquiryMode) {
        this.theForm.disable({ emitEvent: false });
      }
      if (this.isInvalidDocSidebar || this.lastDocumentStatus) {
        // Same GenericUF latch release as toggleDocumentSidebar() — this path also creates the panel.
        this.uiControlComponentService.GenericUF.next(null);
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
      if (storedData.formValue) {
        // The raw value was stored, so disabled controls survive the restore.
        this.theForm.patchValue(storedData.formValue);
        // Tell onAssignedField() the form now holds the user's edits, so the base's
        // patchValue(this.theData) must not run and overwrite them.
        this.restoredFormValue = true;
        if (storedData.formDirtyState) {
          this.theForm.markAsDirty();
        }
        if (storedData.formTouchedState) {
          this.theForm.markAllAsTouched();
        }
      }
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.theData?.ExtScreenID}`;
    this.registerForSidebarDocument({ formOID: null, extID: this.theData?.ExtScreenID });
    this.spinner?.hide();
  }

  /** Field assignment for BOTH paths - fresh load (`assignFields(false)`) and pill restore
   * (`assignFields(true)`, called by beforeOnInit's restore branch AFTER assignDataFromStorage).
   *
   * On the restore path we must NOT delegate to `super.onAssignedField()`. Its first statement is
   * `theForm.patchValue(this.theData)` (modulecomponent.ts:242), and `theData` here is the
   * DB-loaded / last-saved DTO - NOT the value the user was editing. assignDataFromStorage() has
   * just patched `storedData.formValue` (the getRawValue() snapshot taken at pill close), so
   * delegating would patch the stale server values straight back over every unsaved edit and the
   * form would silently revert to what the DB returned. patchValue writes disabled controls too,
   * so the read-only Mother fields and a gender-disabled Circumcision revert with it.
   *
   * Nothing else in the base method is needed on this path either: the Access access-log entry is
   * fresh-launch-only (`if (!fromStorage)`), and read-only has already been re-applied from the
   * persisted `isInquiryMode` flag in assignDataFromStorage() - going through the base's
   * `setInquiryMode()` would instead re-derive it from the restored LockID and could flip an
   * entry-mode pill to read-only on revisit (the bug ObstetricsComponent.onAssignedField documents).
   */
  protected onAssignedField(fromStorage?: boolean): void {
    if (fromStorage && this.restoredFormValue) {
      this.applyGenderRules();
      this.updateBirthDateTime();
      return;
    }
    // beforeOnInit() calls assignFields(false) synchronously while loadTheData()'s HTTP request
    // is still in flight (theData is null at that point). Guard here so the access log is only
    // posted once — when getNeonatalFromDB() calls assignFields(false) after theData is populated.
    if (!this.theData) {
      return;
    }
    super.onAssignedField(fromStorage);
    this.applyGenderRules();
    this.updateBirthDateTime();
  }

  /** Legacy: `If objNeo.Gender = "F" Then chkCircumcision.Enabled = False`.
   * The control is disabled, not removed - its value still persists, which is why the save payload
   * is built from getRawValue() (see getPayload()).
   */
  private applyGenderRules(): void {
    const circumcision = this.theForm?.get('Circumcision');
    if (!circumcision) {
      return;
    }
    if (this.babyGender === 'F' || this.isInquiryMode) {
      circumcision.disable({ emitEvent: false });
    } else {
      circumcision.enable({ emitEvent: false });
    }
  }

  /** Feeding Method change handler. cm-staticdropdown is not a ControlValueAccessor, so the value
   * has to be pushed onto the FormControl by hand (mirrors sociodemographic-info.updatedValue()).
   * `event.detail` carries the selected option's `key`, which for this field IS the persisted
   * string. markAsDirty() is required or the pill/close-dirty guard would treat a feeding-method-only
   * change as a pristine form and discard it silently.
   */
  public onFeedingMethodChanged(event: CustomEvent | { detail?: string }): void {
    const selected = (event as CustomEvent)?.detail as string;
    const control = this.theForm?.get('FeedingMethod');
    if (!control) {
      return;
    }
    const previous = control.value as string;
    control.setValue(selected ?? '');
    if (selected !== previous) {
      control.markAsDirty();
      control.markAsTouched();
      this.theForm.markAsDirty();
    }
  }

  /** Normalises Weight to grams, which is the only representation legacy PERSISTS.
   *
   * Legacy txtWeight_Validating (Quality/Neonatal.vb:1252-1299) accepts either `nnn`/`nnnn` grams
   * or `lbs,oz`; in the `lbs,oz` case it converts to grams - `(16*lbs + oz) * 28.35 \ 1` - and
   * writes the result back into txtWeight.Text BEFORE LoadFunctions.GetControlData copies the
   * control into ServerClasses.Neonatal.Weight. So `^\d+,\d+$` never reaches the server.
   *
   * CMValidators.weightValidator() (src/cm-core/classes/validators.ts:1148-1176) accepts `lbs,oz`
   * as *valid* but does no conversion, so without this the form would happily POST Weight="7,4" -
   * a value legacy's own read-back path cannot interpret and its validator would reject the moment
   * the field is touched in the WinForms client. That is exactly the CF-027 shape: a successful
   * save whose value the legacy app cannot use. Called on blur (mirroring the legacy Validating
   * event) and again in getPayload() as a belt-and-braces guard for programmatic setValue paths.
   */
  public normalizeWeightToGrams(): void {
    const control = this.theForm?.get('Weight');
    const current = (control?.value as string) ?? '';
    if (!control || !current || !/^\d+,\d+$/.test(current)) {
      return;
    }
    const [lbsPart, ozsPart] = current.split(',');
    const lbs = Number(lbsPart);
    const ozs = Number(ozsPart);
    if (Number.isNaN(lbs) || Number.isNaN(ozs) || lbs > 29 || ozs > 15) {
      // Out of range - weightValidator() already flags it; leave the raw text so the user sees
      // what they typed next to the error, exactly as legacy leaves txtWeight.Text on e.Cancel.
      return;
    }
    const grams = Math.trunc((16 * lbs + ozs) * 28.35);
    control.setValue(String(grams));
  }

  /** Combines the baby's DOB with TimeOfBirth into the hidden, non-persisted DateTimeBirth control
   * that drives the User Fields date/time AppVar (legacy UserFieldsAppVarsUpdateDateTimeCombo).
   */
  private updateBirthDateTime(): void {
    const time = (this.theForm?.get('TimeOfBirth')?.value as string) ?? '';
    const combined = this.babyDOB ? `${this.babyDOB}${time ? ' ' + time : ''}` : time;
    this.theForm?.get('DateTimeBirth')?.setValue(combined, { emitEvent: false });
  }

  // ---------------------------------------------------------------------------
  // Mother link
  // ---------------------------------------------------------------------------

  /** Legacy allows linking a mother only in entry mode, and runs the lookup under
   * FunctionInfo("OBE") - so OBE gates the button (btnLinkMother.Enabled = (IsReadOnly = False)).
   */
  public canLinkMother(): boolean {
    return (
      !this.isInquiryMode &&
      this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
        MidasFunctions.OBE as MidasFunctions,
        true,
        false,
        true,
        false
      )
    );
  }

  /** "View mother" is enabled only when a mother is linked AND the user holds the mode-matched OB
   * function (legacy FormDataLoad: OBI when read-only, OBE otherwise). A method, not a computed -
   * isInquiryMode is a plain field set during load, so a computed would cache a stale answer.
   */
  public canViewMother(): boolean {
    return (
      this.momObstetricsOID() > 0 &&
      this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
        (this.isInquiryMode ? MidasFunctions.OBI : MidasFunctions.OBE) as MidasFunctions,
        true,
        false,
        true,
        false
      )
    );
  }

  /** "Clear Mother" only means something when a mother is linked (legacy btnClear.Enabled). */
  public canClearMother(): boolean {
    return this.momObstetricsOID() > 0 && !this.isInquiryMode;
  }

  /** Link Mother. Legacy btnLinkMother_Click does an *encounter-level* patient lookup scoped to
   * FunctionInfo("OBE") (Obstetrics Entry), then resolves the selection through NeonatalLookupMom.
   *
   * The 'reportEncounterLookup' ClickAction RETURNS the selection instead of navigating to the
   * chosen function - so we pass the real OBE function code (mirroring the sibling Obstetrics form's
   * openNeonatalLookup, which passes NNE) to open the *Obstetrics* Entry Lookup rather than the
   * generic Encounter Entry Lookup. The OBE permission from legacy gates the button (canLinkMother).
   */
  public linkMother(): void {
    if (!this.canLinkMother()) {
      return;
    }

    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.OBE as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Obstetrics',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.subSink.sink = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((d) => !!(d?.OID || d?.Name)),
        takeUntil(this.modalService.onHidden),
        take(1)
      )
      .subscribe((details) => {
        const selectedEncounterOID = details?.SelectedEncounter?.OID ?? 0;
        if (!selectedEncounterOID) {
          return;
        }
        this.resolveMother(details?.OID ?? 0, selectedEncounterOID);
      });
  }

  /** Resolves the selected encounter into the mother's Obstetrics entry.
   * Legacy: a non-empty ErrorMessage ("You must select a female as a mother." / "The baby cannot be
   * selected as it's mother.") shows the message and calls ClearMother() - which wipes any
   * PREVIOUSLY linked mother too, not just the rejected selection. Preserved deliberately.
   */
  private resolveMother(momPatientOID: number, momEncounterOID: number): void {
    this.subSink.sink = this.neonatalService.neonatalLookupMom(momEncounterOID, this.patientOID).subscribe({
      next: (mom) => {
        if (mom?.ErrorMessage) {
          this.openMessage('Midas', mom.ErrorMessage, MessageIcon.warning, [
            { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ]);
          this.clearMother();
          return;
        }
        this.momPatientOID = momPatientOID;
        this.momEncounterOID = momEncounterOID;
        this.momObstetricsOID.set(mom?.MomObstetricsOID ?? 0);
        this.momEncounterIdName.set(mom?.MomEncounterIdName ?? '');
        this.theForm.get('MomName').setValue(mom?.MomName ?? '');
        this.theForm.get('MomEncounterId').setValue(mom?.MomEncounterId ?? '');
        this.momLinked = true;
        this.theForm.markAsDirty();
      },
      error: (err) => this.handleError(err, 'Unable to link the mother'),
    });
  }

  /** Clear Mother - legacy ClearMother(). */
  public clearMother(): void {
    this.theForm.get('MomName').setValue('');
    this.theForm.get('MomEncounterId').setValue('');
    this.momEncounterIdName.set('');
    this.momObstetricsOID.set(0);
    this.momPatientOID = 0;
    this.momEncounterOID = 0;
    this.theForm.markAsDirty();
  }

  /** View mother - traverse to the mother's OB record in the mode that matches this form
   * (legacy btnOBFile_Click: OBI when read-only, OBE otherwise).
   *
   * Obstetrics is now migrated (CMFunctionsTree.Obstetrics, IDEdit OBE / IDView OBI), so
   * Navigation resolves the code to the /qualitymanagement/obstetrics route and - exactly like
   * legacy TraverseToForm("OB") - brings an already-open OB pill for the same mother forward
   * rather than opening a duplicate. The affordance is gated on a linked mother AND the
   * mode-matched OB permission (canViewMother()).
   */
  public viewMother(): void {
    if (this.momObstetricsOID() === 0) {
      this.openMessage('Midas', 'No Mother to view.', MessageIcon.warning, [
        { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
      return;
    }
    // Legacy blocks a traverse behind a save prompt when the form is dirty; mirror that so a
    // traverse can never silently drop edits.
    if (this.theForm.dirty && !this.isInquiryMode) {
      this.subSink.sink = this.openMessage(
        'Unsaved changes',
        'Save the Neonatal record before viewing the mother’s OB file?',
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Save', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      )
        // take(1): without it this stayed on the modal-service onHide and re-ran on every later modal close.
        .pipe(take(1))
        .subscribe(() => {
          if (this.messageRef?.content?.value === 'Save') {
            this.saveForm(false);
          }
        });
      return;
    }
    this.traverseToOB();
  }

  /** Performs the OB traverse. */
  private traverseToOB(): void {
    const targetCode = (this.isInquiryMode ? MidasFunctions.OBI : MidasFunctions.OBE) as MidasFunctions;
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    // markTraversal so the OB pill knows it can come back here (legacy TraverseToForm /
    // ReturnFromTraverse, which brings the Neonatal form back to the front).
    this.markTraversal();
    // OB is encounter-keyed and resolves its own obstetricsOID from the loaded record
    // (obstetrics.component.ts) - it reads no linkback nav param, and legacy btnOBFile_Click
    // likewise passes only the three mom OIDs, so nothing is threaded through here. Mirrors OB's
    // symmetric viewBaby() traverse, which passes no extra state either.
    nv.navigate(targetCode, this.momPatientOID, this.momEncounterOID, 0, null, this.messageRef);
  }

  // ---------------------------------------------------------------------------
  // Lock contention
  // ---------------------------------------------------------------------------

  /** Announces a lock instead of silently degrading to read-only.
   * Template: QualityManagementComponent.showRecordIsLockedMessage.
   */
  public showRecordIsLockedMessage(lockMessage?: string): void {
    const message = lockMessage || 'The record is open in entry mode by another user and cannot be edited.';
    // take(1) + subSink instead of a self-unsubscribe: also released if the form is destroyed while the
    // message is open, so it can't navigate/cancel later from the long-lived modal service (AB#1804700).
    this.subSink.sink = this.openMessage('Record is Locked', message, MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Open as Read-Only', value: 'oaro', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.value === 'oaro') {
          // Re-navigate on the inquiry code, which takes no lock.
          this.router.navigate([
            CMFunctionsTree.Neonatal.DefaultRoute,
            CMFunctionsTree.Neonatal.IDView,
            this.patientOID,
            this.encounterOID,
          ]);
        } else {
          this.cancelForm(this.theForm, this.theData, this.accessLog, true);
        }
      });
  }

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  /** Save. Nothing on this form is mandatory - User Fields rules are what can block a save.
   * @param saveAndClose true for "Save & close", false for "Save"
   */
  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.saveAndCloseStatus = saveAndClose;

    // Reset the validation state FIRST, before anything reads `.valid` — mirrors Obstetrics
    // performSaveValidation. beforeSave() owns the shared reset (closeEvent/saveClicked, clearing
    // invalidTabAndFields, setValidationDisplayStatus(true) and updateFormValidity on this form AND
    // the child). Previously the mandatory-User-Fields gate below read `this.theForm.valid` while the
    // group-level validators had not been re-run yet and `invalidTabAndFields` still held the previous
    // attempt's entries, so a field fixed since the last Save could stay painted red (and one newly
    // broken could stay clean) until a second click.
    this.beforeSave();
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    // Recompute this form's and the child User Fields form's SELF validity from their (now refreshed)
    // descendants before reading `.valid`. Without it a group-level error raised by updateFormValidity
    // is not yet reflected in `.valid`, so the save gate can pass while a field still displays an error.
    this.theForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    this.child?.theForm?.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);

    // If the User Fields tab was never opened but carries mandatory fields, send the user there
    // rather than saving an incomplete record (risk-event's gate).
    if (this.theForm.valid && (this.hasMandatory || this.hasMandatoryUserFields) && !this.renderedUF) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(NeonatalTabs);
      return;
    }


    this.isInvalidUF = false;

    const userFieldsValid = await this.isUserFieldsValid();
    if (!this.theForm.valid || !userFieldsValid || this.isLoading) {
      this.checkInvalidSave();
      this.documentGenerateSelected = null;
      return;
    }
    // Clear the invalid-submission flag BEFORE the save runs, not only in the success callback
    // (mirrors Obstetrics). `submittedInvalid` is what hasError()/validationError() consult to decide
    // whether to surface an error, and it is also persisted onto the pill by getTheDataToStore() — so
    // leaving it true across a valid save let a pill revisit restore the form already painted invalid.
    this.submittedInvalid = false;

    // Stale-mother guard. Legacy re-checks NeonatalIsMom before saving because the mother's OB
    // entry can be deleted while Neonatal is open - and it does NOT abort: it warns, zeroes the
    // three mom OIDs and continues with the save.
    if (this.momObstetricsOID() > 0 && !this.momLinked) {
      this.subSink.sink = this.neonatalService.neonatalIsMom(this.momObstetricsOID()).subscribe({
        next: (stillAMother) => {
          if (!stillAMother) {
            const name = this.theForm.get('MomName')?.value || '';
            this.openMessage(
              'Midas',
              `Mother's OB entry for ${name}, ${this.motherIdLabel()} no longer exists. It has been deleted.`,
              MessageIcon.warning,
              [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
            );
            this.momObstetricsOID.set(0);
            this.momPatientOID = 0;
            this.momEncounterOID = 0;
          }
          this.saveData(saveAndClose);
        },
        error: (err) => this.handleError(err, 'Unable to verify the linked mother'),
      });
      return;
    }
    this.saveData(saveAndClose);
  }

  /** Builds the DTO from the form and posts it. */
  private saveData(saveAndClose: boolean): void {
    // SaveOnly (mirrors risk-event.finishSave): 1 keeps the record + lock (Save, or any save followed
    // by a document generation); 0 releases it (Save & close). Server NeonatalSet uses this to decide
    // whether to unlock ^MIDNEO.
    this.saveOnly = !saveAndClose || this.documentGenerateSelected ? 1 : 0;
    const payload = this.getPayload();

    // Log against the populated payload, not the stale `theData`. On a brand-new record `theData`
    // is `{ OID: 0 }` (getNeonatalFromDB) and carries no PatientOID/EncounterOID, so accessLogAdd
    // posts the audit entry with PatientOID undefined and the server cannot resolve the patient
    // name (mirrors Obstetrics.finishSave, which assigns `this.theData = raw` before logUpdates()).
    this.theData = payload;

    const loggedAction = this.logUpdates();

    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();

    this.subSink.sink = this.neonatalService
      .setNeonatal({
        Data: payload,
        ExtScreenData: withoutSecureCommentMarkers(this.extScreenData),
        SaveOnly: this.saveOnly,
      })
      .subscribe(
        (response) => {
          if (response < 0) {
            // Legacy: "There was a problem with the save.  Data was not saved."
            this.openMessage('Midas', 'There was a problem with the save. Data was not saved.', MessageIcon.error, [
              { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]);
            this.documentGenerateSelected = null;
            return;
          }
          this.theData = { ...payload, OID: response };

          // Legacy FormDataSave() finds every open OB form via
          // FormsCollection.OpenFormsOfSameNameFind("OB") and calls UpdateNewborns(), because this
          // baby's mother may have just changed. Broadcast the web equivalent.
          this.neonatalService.notifyNewbornsChanged(this.momObstetricsOID());

          this.momLinked = false;
          if (this.saveAndCloseStatus && this.documentGenerateSelected === null) {
            this.onClosePillRemoveDocDetails(this.storageKey);
          }
          this.afterSuccessfulSave(true, !this.saveAndCloseStatus, false, this.documentGenerateSelected);
          this.submittedInvalid = false;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.child?.theForm?.markAsPristine();

          if (this.documentGenerateSelected !== null) {
            // Only a Create pre-save entry still needs a Modify here, to stamp the OID the server just
            // assigned. A Modify pre-save entry already covers this save - posting again would duplicate it.
            if (loggedAction === AccessLogAction.Create) {
              this.accessLogApi(AccessLogAction.Modify, response);
            }
            this.AccessLogSaved = true;
            if (this.documentGenerateSelected === 'singleDocument') {
              this.generateDocumentsComponent?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.generateDocumentsComponent?.loadGroupDocument();
            }
            this.documentGenerateSelected = null;
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
  }

  /** Assembles the DTO exactly the way legacy FormDataSave does.
   *
   * Two details are load-bearing:
   *  1. getRawValue() - NOT theForm.value / updateModelFromForm(). Circumcision is *disabled* for a
   *     female baby and the two Mother fields are always read-only; theForm.value drops disabled
   *     controls, which would blank fields legacy persists and reads back (silent data loss in the
   *     legacy WinForms client).
   *  2. The three mom OIDs are applied AFTER the mapping. Legacy comments out the assignments
   *     before GetControlData and re-assigns them after, so no control value can overwrite them.
   * DateTimeBirth is deliberately excluded - there is no such property on ServerClasses.Neonatal.
   */
  private getPayload(): Neonatal {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    // Grams-only, as legacy persists it. See normalizeWeightToGrams().
    this.normalizeWeightToGrams();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { DateTimeBirth, documentList, ...formValue } = this.theForm.getRawValue();
    const payload: Neonatal = {
      ...this.theData,
      ...formValue,
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      OID: this.theData?.OID ?? 0,
      LockID: this.theData?.LockID,
      ExtScreenID: this.theData?.ExtScreenID,
    };
    // After the mapping - see (2) above.
    payload.MomObstetricsOID = this.momObstetricsOID();
    payload.MomEncounterOID = this.momEncounterOID;
    payload.MomPatientOID = this.momPatientOID;
    return payload;
  }

  /** Surfaces which tab holds the invalid field (mirrors Obstetrics performSaveValidation's invalid arm). */
  private checkInvalidSave(): void {
    this.submittedInvalid = true;
    if (this.child?.theForm?.invalid) {
      this.isInvalidUF = true;
      // Don't addInvalidTab('UserFields', 'UserFields') here - processInvalidSave's own
      // getFirstInvalidField() fallback would then resolve 'UserFields' as a field name via
      // tabReference.ByField, get undefined, and silently skip the tab-index navigation below.
    }
    // Two passes, as Obstetrics does: the first (displayMessage = false) collects the invalid tabs and
    // fields, the second surfaces the message and focuses the first invalid control — passing the form
    // and checkForFormArrays so a control nested in a group/array is reached, not just top-level ones.
    this.processInvalidSave(NeonatalTabs, false);
    this.processInvalidSave(NeonatalTabs, true, this.theForm, true);
  }

  protected cleanUpForm(): void {
    // Nothing to clean - ServerClasses.Neonatal is flat, with no child collections or form arrays.
  }

  protected getDataToStore(): string | NeonatalStorageEntity {
    // Harvest the child's LIVE User Fields values before snapshotting. `this.extScreenData` only
    // otherwise holds what the server returned (getNeonatalFromDB) or what the last save posted
    // (getPayload) - the UF tab keeps its edits in its own reactive form, and
    // coreService.buildExtScreenData() inside userFieldsData() is what folds them back into the raw
    // extended-screen structure. Without this, closing/switching a pill stored the stale payload
    // and every unsaved User Field reverted on restore, exactly like the main-form fields did.
    // Same harvest blood-bank / discharge-planning / certification do in their getDataToStore.
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      momObstetricsOID: this.momObstetricsOID(),
      momEncounterOID: this.momEncounterOID,
      momPatientOID: this.momPatientOID,
      momLinked: this.momLinked,
      momEncounterIdName: this.momEncounterIdName(),
      userfieldsClicked: this.renderedUF,
      selectedTab: this.selectedTab,
      documentSidebarState: this.lastDocumentStatus,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentLength: this.documentLength,
      isInquiryMode: this.isInquiryMode,
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      // Raw value, so disabled-but-persisted controls survive the restore.
      formValue: this.theForm?.getRawValue(),
      formDirtyState: this.theForm?.dirty,
      formTouchedState: this.theForm?.touched,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
    };
  }

  // ---------------------------------------------------------------------------
  // User Fields
  // ---------------------------------------------------------------------------

  /** Defers the User Fields render until the tab is actually selected. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public loadUFOnSelect(e?: any): void {
    if (e && !this.renderedUF) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  /** Sends the user to the User Fields tab when an unvisited mandatory field blocks the save. */
  private navigateToUserFieldsTab(): void {
    if (!this.formTabs) {
      return;
    }
    const index = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === 'User Fields');
    if (index >= 0) {
      this.formTabs.tabs[index].active = true;
      // Enum KEY string, matching isTabValid('UserFields') — see checkInvalidSave.
      this.invalidTabAndFields.set(NeonatalTabs[NeonatalTabs.UserFields], new Set(['UserFields']));
      if (!this.renderedUF) {
        this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
        this.renderedUF = true;
      }
    }
  }

  /** Refreshes the mandatory-User-Field flags from the live user-fields data. */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(currentUserFieldData, this.theForm);
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }


  // ---------------------------------------------------------------------------
  // Access logging
  // ---------------------------------------------------------------------------

  /** Posts the audit entry for a save (AvoidableDeniedComponent.logUpdates).
   *
   * A first save on a brand-new record (no OID yet, and no Create logged in this session) is a
   * Create and goes through the base accessLogAdd(), which does the full function-specific
   * AccessLog shaping from `theData`. Every subsequent save is a Modify posted through
   * accessLogApi(), which closes the loop on the existing AccessLogID rather than opening a new
   * entry. `formState` is the once-only guard, so a Save-then-Save on the same pill logs
   * Create once and Modify thereafter.
   *
   * The base's Access entry (posted from onAssignedField on a fresh load) and its Cancel entry
   * (posted from leavePage) are unchanged - this only covers the save path.
   *
   * @returns the action actually posted, so the document-generation branch can tell whether the save
   * still needs a Modify to stamp the new record OID (Create) or is already covered (Modify).
   */
  public logUpdates(): AccessLogAction {
    if ((this.theData?.OID === 0 || this.theData?.OID === undefined) && this.formState === undefined) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
      this.formState = 'Modify';
      return AccessLogAction.Create;
    }
    this.accessLogApi(AccessLogAction.Modify);
    return AccessLogAction.Modify;
  }

  /** Posts an audit entry directly, keeping the returned id so a follow-up entry closes the same
   * loop instead of opening a new one (AvoidableDeniedComponent.accessLogApi).
   * @param action the AccessLogAction to record
   * @param oid optional record OID to stamp onto the entry (used after a document-generating save)
   */
  private accessLogApi(action: AccessLogAction, oid: number = null): void {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // AB#1778958: the save is its own finished row (AccessLogService closes it as it is written). It inherited
    // EntryLog/DataSaved from the page's last post, so it was an entry that never got a Date/Time Out, or an exit
    // against the record OID. Not on subSink, so a Save & Close teardown cannot cancel it.
    this.accessLog.EntryLog = true;
    this.accessLog.DataSaved = true;
    this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {
      this.neonatalaccesslogID = response;
    });
  }

  // ---------------------------------------------------------------------------
  // Tools bar / footer
  // ---------------------------------------------------------------------------

  /** Generate-documents callback - records which button was pressed, then saves. */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm(false);
  }

  /** Help. GAP: Midas.WebAPI/wwwroot/help/CareMgmt.h defines no Neonatal (or Obstetrics) topic, so
   * there is no topic id to pass. An empty topic opens the help root; the missing topic is reported
   * as an open item rather than guessed at.
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  /** Close (inquiry mode). */
  public closeForm(): void {
    this.cancelForm(this.theForm, this.theData, this.accessLog);
  }

  /** documentList form array accessor for the document sidebar. */
  public get documentListArray(): UntypedFormArray {
    return this.theForm.get('documentList') as UntypedFormArray;
  }

  /** FeatureLevel is fixed for this form; exposed for readability in the template and tests. */
  public readonly featureLevel = FeatureLevel.Encounter;
}
