import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EffectRef,
  Inject,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  effect,
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { EMPTY } from 'rxjs';
import { filter, map, skip, take, takeUntil } from 'rxjs/operators';

import {
  AccessLogAction,
  MidasFunctions,
  Obstetrics,
  ObstetricsExtendedScreenTuple,
  UserFormForm,
} from 'projects/cm-midas-api';

import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { QMService } from 'src/cm-services/qm/qm.service';
import { NeonatalService } from 'src/cm-services/qm/neonatal.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { ModuleComponent, neverReuseRoute } from 'src/cm-core/classes/modulecomponent';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';

import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction, CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { ModuleInfo } from 'src/cm-model/documen-generate';

import { getTabHeading } from 'src/cm-core/classes/tab-heading';
import { ObstetricsStorageEntity } from './obstetrics-storage-entity';
import { ObstetricsTestIds } from './obstetrics.testids';

/**
 * Tab enum for save-gating (single General tab + User Fields). MUST be a real numeric enum
 * (like QMEventTabs) so the base class's bidirectional lookup works: `ObstetricsTabs.General` → 0
 * (the tab index used by getTabReferences().ByField), `ObstetricsTabs[0]` → 'General' (the key
 * addInvalidTab/isTabValid compare against), and `ObstetricsTabs['UserFields']` → 1 (> 0, which
 * processInvalidSave requires to gate the User Fields tab). A plain object keyed only by number
 * left `tabsEnum['General']` undefined, so addInvalidTab no-op'd and the General tab never turned red.
 */
export enum ObstetricsTabs {
  General,
  UserFields,
}

/**
 * Obstetrics (OB) parent container — Quality Management Obstetrics review (legacy Quality/OB.vb).
 * One record per encounter. Modeled on QualityManagementComponent (same module, controller,
 * ExtendedScreenTuple + User Fields shell, tools bar and secure-comment fetch). FeatureLevel.Encounter,
 * so the record lock keys on encounterOID (never episodeOID → avoids the CF-024 OID-0 trap on new entry).
 */
@Component({
  standalone: false,
  selector: 'cm-app-obstetrics',
  templateUrl: './obstetrics.component.html',
  styleUrls: ['./obstetrics.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObstetricsComponent
  extends ModuleComponent<Obstetrics, ObstetricsStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = ObstetricsTestIds;


  /** the reactive form for the OB record (parent owns the single FormGroup incl. five FormArrays) */
  public obstetricsForm: UntypedFormGroup;
  /** the loaded OB record (also assigned to base `theData`) */
  public obstetrics: Obstetrics;
  /** OID of the saved OB episode (legacy mMomOID). 0/undefined ⇒ a new, not-yet-saved record. */
  public obstetricsOID = 0;

  /** secure-comment flag for OBSTETRICS.COMMENTS (CF-006). Base defaults `secureComments`/`secureOverride` false. */
  public secureCommentsField = false;
  /** sidebar comment panel open state (D-1: comments live in the app-wide sidebar, not a tab) */
  public commentSidebarEnabled = false;
  /**
   * Comment-sidebar open state captured at teardown, BEFORE ngOnDestroy forces it closed.
   * getDataToStore persists THIS (not the live flag) so a pill revisit restores the panel's
   * open/closed state — the live flag is already false by the time super.ngOnDestroy() saves
   * (the setCommentSidebarStatus(false) call echoes back through the registerForSidebarComments
   * subscription and zeroes it). Mirrors AvoidableDenied.lastCommentStatus. */
  private lastCommentSidebarState = false;
  private tabRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  /** Deferred comment-sidebar re-bind from ngAfterViewInit. Cleared in ngOnDestroy: if it fired after
   * teardown it would add root-service subscriptions to the already-released subSink (AB#1804700). */
  private commentSidebarTimer: ReturnType<typeof setTimeout> | null = null;
  /** whether the record already carries a comment (drives the append-only "old comments" UI) */
  public hasOldComments = false;

  /** User Fields coordination (user-fields-pattern.md) */
  public loadedUserFields = false;
  public renderedUF = false;
  public storedRenderedUf = false;

  /** Generate-documents wiring (CF-009 / CF-004). moduleInfo feeds the picker; documentGenerateSelected
   * carries the picker's choice into finishSave so the plain-save toast is suppressed when a doc is generated. */
  public moduleInfo: ModuleInfo;
  public documentGenerateSelected: string = null;
  /** SaveOnly flag forwarded to OBSet (mirrors risk-event.finishSave): 1 => Save (stay on the form,
   * keep the record lock), 0 => Save & close (release the lock). A pending document generation also
   * forces 1 so the lock survives the doc flow. */
  public saveOnly: number;
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  /** Reference to the ngx-bootstrap tabset for tab retention */
  @ViewChild('formTabs') formTabs: TabsetComponent;
  /** Flag to prevent overwriting selectedTab during programmatic tab activation */
  private isRestoringTab = false;

  /** Document-list count wiring (CF-010). The edit-mode function code the document API keys on, the
   * signal-driven refresh effect, and the storage listener are all needed for the toolbar count. */
  public functionCodeDocumentList: MidasFunctions;
  private countEffect: EffectRef;

  /** User-Fields mandatory save-gate (mirrors QM). isInvalidUF also paints the User Fields tab red. */
  public hasMandatory: boolean;
  public hasMandatoryUserFields: boolean;
  public isInvalidUF = false;
  public disableUserFieldsForm = false;

  /** Tablet-device flag — drives the top-bar horizontal padding (px-3 on tablet, padding-content on desktop),
   * matching Avoidable/Denied Days. */
  public isTabDevice: boolean = isIOSDevice();

  /** Default the document count to 0 so the toolbar button reads "Document list (0)" before the
   * count fetch resolves (mirrors AvoidableDeniedComponent). */
  public documentLength: number = 0;

  /** CPT copyright notice shown in the footer (mirrors QualityManagementComponent). */
  public cptCopyright$ = this.commonPropertiesService.getModuleCPTCopyrightNotice();

  /** AccessLog id returned by the last addAuditLog() posted from this form (mirrors
   * NeonatalComponent.neonatalaccesslogID / AvoidableDeniedComponent.avoiddeniedaccesslogID). */
  public obstetricsaccesslogID: number;

  constructor(
    protected override authenticationService: AuthenticationService,
    public override patientService: PatientService,
    protected override fb: UntypedFormBuilder,
    protected override router: Router,
    protected override route: ActivatedRoute,
    protected override toastr: ToastrService,
    protected override modalService: BsModalService,
    protected override openItemsService: OpenitemsService,
    protected override customValidators: CMValidators,
    protected override lockingService: LockingService,
    protected override cd: ChangeDetectorRef,
    protected override coreService: CoreService,
    protected override accesslogService: AccessLogService,
    protected override fieldRulesService: FieldRulesService,
    protected override loaderService: LoaderService,
    protected override rulesService: RulesService,
    protected override spinner: NgxSpinnerService,
    protected override helpService: HelpService,
    protected qmService: QMService,
    @Inject(NeonatalService) private neonatalService: NeonatalService,
    // Needed only so the Add Baby / View Baby traverses can build a Navigation instance, which runs the
    // MIDNEO lock check BEFORE the Neonatal form is opened (same pre-launch popup as the patient lookup).
    protected encounterService: EncounterService,
    protected override toastService: ToastNotificationService,
    protected override uiControlComponentService: UIControlComponentService,
    public commonPropertiesService: CommonPropertiesService,
    // Save is deferred out of the Angular zone (mirrors QM.saveForm) so the heavy validation pass
    // does not block the click's change-detection turn.
    private ngZone: NgZone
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
      null,
      helpService,
      toastService,
      null,
      uiControlComponentService
    );

    // CF-010 — refresh the document count whenever the shared countOfDocument signal is raised
    // (e.g. after a document is added in the sidebar and the user clicks OK). Delegated to the base
    // commonEffect() (modulecomponent.ts:868) rather than re-inlining the trigger check, so this form
    // follows the same path as focus-entry. Registered in the constructor's injection context.
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  /**
   * Refreshes the "Document list (n)" toolbar count.
   *
   * MUST be overridden here even though the base already implements it (modulecomponent.ts:432): this
   * component is `ChangeDetectionStrategy.OnPush`, and the base assigns `documentLength` inside a
   * subscribe callback with no `markForCheck()`. Adding a document in the sidebar and clicking OK
   * therefore refetched the count correctly but left the toolbar label painted with the OLD number
   * until some unrelated interaction happened to dirty the view. Mirrors QM's override
   * (quality-management.component.ts:382-389), which is OnPush for the same reason.
   */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
      this.cd.detectChanges();
    });
  }

  ngOnInit(): void {
    // Match the base beforeOnInit: force a fresh component per navigation so pill-restore rebinds cleanly.
    // Module-level function, not an inline arrow: the root Router would otherwise keep this OB instance alive.
    this.router.routeReuseStrategy.shouldReuseRoute = neverReuseRoute;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // Reset the save/validation-display state on every (re)init exactly as QM does
    // (quality-management.component.ts:298-300). Without this a previous pill's save attempt
    // leaves setValidationDisplayStatus(true) latched in the shared RulesService, so a freshly
    // opened OB record paints its mandatory-field errors before the user has clicked Save.
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.obstetricsForm = this.getDefaultObstetricsForm();
    this.theForm = this.obstetricsForm;
    // Deferred User Fields coordination (never Angular @defer — user-fields-pattern.md).
    this.uiControlComponentService.GenericUF.next(true);

    // Route params from the snapshot — this app does NOT use withComponentInputBinding
    // (target-repo-standards.md §1). FeatureLevel.Encounter ⇒ the OB record is keyed on encounterOID.
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.isInquiryMode = this.functionCode === MidasFunctions.OBI;
    // Feed CommonCodes exactly as the base beforeOnInit does (episode 0 — OB is encounter-keyed).
    this.coreService.setCommonCodes(this.functionCode, 0, this.patientOID, this.encounterOID);

    // Generate-documents picker context (CF-009). OB is encounter-keyed, so EpisodeOID is not a route param.
    this.moduleInfo = {
      functionCode: this.functionCode,
      EncounterOID: String(this.encounterOID),
      EpisodeOID: '0',
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: String(this.patientOID),
    };

    // Document-list sidebar + toolbar count (CF-010). Without valueData/storageKey and the count fetch
    // the toolbar button renders "Document list (undefined)" and the sidebar opens empty (mirrors QM).
    if (!this.obstetricsForm.get('documentList')) {
      this.obstetricsForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_0`;
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    if (this.patientOID !== undefined) {
      this.valueData = {
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: this.patientOID,
        FunctionCode: this.functionCodeDocumentList,
        EncounterOID: this.encounterOID,
        FocusOID: null,
      };
      // setValueData so the BASE storageListener (modulecomponent.ts:358) and commonEffect() (:868)
      // — both of which call the no-arg countOfList() — read the same query this form built.
      this.setValueData(this.valueData);
      this.countOfList();
      this.registerForSidebarDocument({ formOID: null });
      // NOTE: the 'storage' listener is NOT registered here. ModuleComponent's constructor already
      // does it (modulecomponent.ts:350) and its ngOnDestroy removes it (:878) — registering a second
      // one on the same instance made every 'doc-updated' broadcast fire documentCount TWICE.
    }

    this.setSecureComments();
    // NOTE: registerForSidebarComments() is intentionally NOT called here. The app-shell comment
    // sidebar (and its cm-comment control) is a singleton that is never destroyed on a pill switch,
    // so it must be (re)bound AFTER the view exists and inside a macrotask — see ngAfterViewInit.
    // Binding it here (before ngAfterViewInit) both left a duplicate subscription and, on a pill
    // switch, let the singleton cm-comment keep the previous record's typed-but-unsaved text.

    // Release the lock when THIS form's pill "X" is clicked (CF-005). Keyed on footerItemIndex, which
    // getOrInitializePill (in initializePageTracking below) assigns — matching the base beforeOnInit shape.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: { id?: number; closeDirtyForm?: boolean }) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.obstetricsForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });

    // Bulk pill-close ("close all") — release the OB lock for each closed pill so it isn't orphaned
    // (mirrors QM quality-management.component.ts:339-343). Without this, a close-all leaves MIDOB locked.
    this.subSink.sink = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });

    // Register/restore the FOOTER PILL. getOrInitializePill sets footerItemIndex and returns fromStorage.
    // On a pill revisit (fromStorage) we restore from storage and DO NOT re-run the male/baby gate or re-fetch.
    this.initializePageTracking();

    // Legacy FormsCollection.OpenFormsOfSameNameFind("OB") + UpdateNewborns(): when a sibling
    // Neonatal form saves, it broadcasts the mother's OB OID on newbornsChanged so this form
    // can refresh its Children grid (CF-026).
    // No skip(1): newbornsChanged is a BehaviorSubject whose current value IS the signal when OB
    // is recreated after a pill navigate-away. shouldReuseRoute=false destroys OB on every
    // navigation, so by the time OB is recreated this subscription the BehaviorSubject already
    // holds the OID emitted by the Neonatal save. skip(1) would drop that replay and leave the
    // grid stale. initializePageTracking() runs before this line so obstetricsOID is already
    // correctly restored from session storage — the filter is safe to evaluate immediately.
    this.subSink.sink = this.neonatalService.newbornsChanged
      .pipe(filter((momOID: number) => momOID > 0 && momOID === this.obstetricsOID))
      .subscribe(() => this.refreshNewbornsGrid());
  }

  /**
   * Footer-pill registration + restore, modeled on the base `beforeOnInit` pill block and QM's
   * `initializePageTracking`. Uses the 3-arg Encounter pill key/route from `CMFunctionsTree.Obstetrics`
   * so the key is `OBE|patientOID|encounterOID` and the pill can be revisited/restored.
   */
  protected override initializePageTracking(): void {
    const moduleFunction = CMFunctionsTree.Obstetrics;
    const componentKey = moduleFunction.GetPillKey(this.functionCode, this.patientOID, this.encounterOID);
    // Build the route the QM way (DefaultRoute already ends in '/', so no double slash) rather than
    // GetRouteParams().join('/'), which would double the slash after 'obstetrics/'.
    const route = moduleFunction.DefaultRoute + componentKey.split('|').join('/');
    const pillParams = {
      Name: this.careManagementFunctions?.getFavoriteListDataForItem(this.functionCode)?.DisplayName ?? 'Obstetrics',
      Description: '',
      Route: route,
      componentKey,
    };

    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        // Restore path — rehydrate from storage; the male/baby gate and the DB fetch are NOT re-run.
        this.functionCode = storedData.functionCode;
        this.encounterOID = storedData.encounterOID ?? this.encounterOID;
        this.patientOID = storedData.patientOID ?? this.patientOID;
        this.AccessLogID = storedData.accessLogID;
        this.submittedInvalid = storedData.submittedInvalid;
        this.isDirty = storedData.isDirty;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.coreService.setCommonCodes(this.functionCode, 0, this.patientOID, this.encounterOID);
        this.assignDataFromStorage(storedData); // OB's existing override rehydrates the form + arrays
        if (storedData.patient) {
          this.patient = storedData.patient;
          this.patientService.setPatient(this.patient);
        }
        const desc = this.patient?.Info?.Name ? this.patient.Info.Name.replace(',', ', ') : '';
        this.updateMyFooter({ componentKey, description: desc });
        this.assignFields(true);
        this.obstetricsForm.get('Comments')?.patchValue(this.obstetrics?.Comments);
        this.spinner.hide();
      }
      return;
    }

    // Fresh launch — footer patient info + the male/baby gate then the DB load.
    this.updateMyFooter({ componentKey });
    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    // MALE/BABY LOAD GATE (legacy OB.vb:1320-1330). On the (non-traverse) launch path only, a non-empty
    // OBIsPatMaleOrBaby string ⇒ refuse: surface it VERBATIM and abort the render — do NOT load the record.
    // Ideally this runs on the patient-lookup selection so a male/baby patient never routes here; this is the
    // deep-link / direct-route fallback that mirrors legacy FormDataLoad. Navigate/load ONLY when the string is
    // empty (female on a valid non-newborn encounter).
    this.subSink.sink = this.qmService.isPatMaleOrBaby(this.patientOID, this.encounterOID).subscribe(
      (message) => {
        if (message) {
          this.spinner.hide();
          this.showEligibilityRefusal(message);
          return;
        }
        this.getObstetricsFromDB();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  ngAfterViewInit(): void {
    // Set flag to prevent onTabSelect from overwriting selectedTab during restoration
    this.isRestoringTab = true;

    // Base ngAfterViewInit runs required post-view setup: setFormStatus(), selectTab(0), detectChanges(),
    // (re)assigns theForm/theData, and the invalid-save UF re-run. QM calls it the same way (:480).
    super.ngAfterViewInit(this.obstetricsForm, this.obstetrics);
    // Re-bind the comment sidebar after the view exists (mirrors QM :479-489). The app-shell comment
    // sidebar + its cm-comment control is a SINGLETON that is never destroyed on a pill switch, so its
    // internal NewComment/old-comment state survives from one OB record to the next. Two things must
    // happen here, deferred a macrotask so the shell's cm-comment has re-run its own lifecycle:
    //   1. If the panel was left open, re-raise the shared showCommentSidebar (teardown set it false)
    //      AND force THIS record's Comments value into the singleton — otherwise the previously-typed,
    //      unsaved text of the prior pill is what the user sees (the reported bug).
    //   2. Register exactly ONCE (never also in ngOnInit) so setCommentDetails re-feeds the singleton
    //      with this record's data whenever the panel opens.
    //   3. Restore the previously selected tab (must happen after super.ngAfterViewInit's selectTab(0)).
    this.commentSidebarTimer = setTimeout(() => {
      this.commentSidebarTimer = null;
      if (this.commentSidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.obstetricsForm?.get('Comments')?.setValue(this.obstetrics?.Comments ?? '');
      }
      this.registerForSidebarComments();
    }, 100);

    // Restore the previously selected tab in a separate timeout to ensure tabs are fully initialized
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

  /** Teardown (finding #8). The class declared `implements OnDestroy` but had no ngOnDestroy, so the
   * app-wide comment/document sidebars stayed open when navigating away, the countOfDocument effect
   * leaked, and the storage listener was never removed. Mirror QM's destroy sequence.
   */
  ngOnDestroy(): void {
    if (this.tabRestoreTimer !== null) {
      clearTimeout(this.tabRestoreTimer);
      this.tabRestoreTimer = null;
    }
    if (this.commentSidebarTimer !== null) {
      clearTimeout(this.commentSidebarTimer);
      this.commentSidebarTimer = null;
    }
    // Snapshot the panel's open state BEFORE we force it closed, so getDataToStore (invoked from
    // super.ngOnDestroy → saveDataToSessionStorage) persists the state the user left it in.
    this.lastCommentSidebarState = this.commentSidebarEnabled;
    // Capture the currently selected tab for tab retention (ngx-bootstrap tabs)
    if (this.formTabs?.tabs) {
      const activeTab = this.formTabs.tabs.find(tab => tab.active);
      if (activeTab) {
        this.selectedTab = getTabHeading(activeTab);
      }
    }
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.commentSidebarEnabled = false;
    super.ngOnDestroy();
    // ngx-bootstrap keeps the last element focused before a modal opened (e.g. Add Newborn / Cancel).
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
    this.coreService.countOfDocument?.set(false);
    this.countEffect?.destroy();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  /** loads patient demographics and populates the patient header strip (OB is patient-keyed, CF-013 N/A). */
  public getPatientFromDB(): void {
    this.subSink.sink = this.patientService.getPatDemo(this.patientOID, this.encounterOID).subscribe(
      (response) => {
        this.patient = response;
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          desc = this.patient.Info.Name ? this.patient.Info.Name.replace(',', ', ') : '';
          encStartDate = this.patient.Info.EncStartDate ?? '';
          encType = this.patient.Info.EncType ?? '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** loads (or initialises) the OB record for this encounter and hydrates the form. */
  public getObstetricsFromDB(): void {
    this.subSink.sink = this.qmService.getObstetrics(this.encounterOID, this.isInquiryMode).subscribe(
      (response: ObstetricsExtendedScreenTuple) => {
        this.obstetrics = response.Data;
        this.theData = this.obstetrics;
        this.obstetricsOID = this.obstetrics?.OID ?? 0;
        this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.theData?.ExtScreenID}`;
        this.registerForSidebarDocument({ formOID: null, extID: this.theData?.ExtScreenID });
        this.applyLoad(response);
        this.spinner.hide();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /**
   * Re-fetches only the Children array from the server and patches it into the form, mirroring
   * legacy OB.UpdateNewborns(). Called when a sibling Neonatal form broadcasts newbornsChanged.
   */
  private refreshNewbornsGrid(): void {
    this.subSink.sink = this.qmService.getObstetrics(this.encounterOID, this.isInquiryMode).subscribe(
      (response: ObstetricsExtendedScreenTuple) => {
        // The persisted Children from the DB are the single source for the read-only Newborn grid.
        // A newborn appears here only after its Neonatal entry is saved (which broadcasts
        // newbornsChanged → this re-fetch); OB never adds an optimistic pre-save placeholder row.
        const children = response?.Data?.Children ?? [];
        this.growChildArray('Children', children.length, () => this.newbornRow());
        this.obstetricsForm.get('Children').patchValue(children);
        this.obstetricsForm.get('Children').markAsPristine();
        this.obstetrics = { ...this.obstetrics, Children: children };
        this.theData = this.obstetrics;
        this.cd.markForCheck();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /**
   * Hydrate the form. CF-016: grow EVERY child FormArray to the saved count BEFORE patchValue,
   * or extra rows are silently dropped (and for `Children` the loss is invisible in the OB UI).
   */
  private applyLoad(response: ObstetricsExtendedScreenTuple): void {
    const data = response.Data ?? ({} as Obstetrics);
    this.growChildArray('MaternalRiskFactors', data.MaternalRiskFactors?.length ?? 0, () => ({
      MaternalRiskFactor: this.emptyDictRow(),
    }));
    this.growChildArray('LaborRiskFactors', data.LaborRiskFactors?.length ?? 0, () => ({
      LaborRiskFactor: this.emptyDictRow(),
    }));
    this.growChildArray('AnesthesiaTypes', data.AnesthesiaTypes?.length ?? 0, () => ({
      Type: this.emptyDictRow(),
    }));
    this.growChildArray('DeliveryParameters', data.DeliveryParameters?.length ?? 0, () => ({
      Parameter: this.emptyDictRow(),
    }));
    this.growChildArray('Children', data.Children?.length ?? 0, () => this.newbornRow());

    if (response.ExtScreenData?.RootField) {
      // force a new object reference so change detection fires (user-fields-pattern.md)
      this.extScreenData = { ...response.ExtScreenData } as UserFormForm;
      this.loadedUserFields = true;
    }

    // A NEW record comes back from OBGet with a zeroed Data (OID/EncounterOID/PatientOID all 0), so the
    // form keeps its [0] defaults and the save POST carries EncounterOID:0/PatientOID:0 — which OBSet
    // rejects with a 500 (an existing record patches the real OIDs from Data, so it saves fine). Seed the
    // keys the server needs from the route-derived values that identify this encounter (OB is
    // encounter-keyed, episode 0) so a first save round-trips.
    // Seeded onto `this.obstetrics` (= theData) rather than only onto the form, so the re-patch that
    // assignFields → onAssignedField performs below cannot put the zeros back.
    if (this.obstetrics) {
      this.obstetrics.EncounterOID = this.encounterOID;
      this.obstetrics.PatientOID = this.patientOID;
      this.theData = this.obstetrics;
    }
    this.obstetricsForm.patchValue(this.obstetrics);
    // patchValue does not touch the secured comment control's masked value — patch it explicitly.
    if (this.obstetrics?.Comments) {
      this.hasOldComments = true;
      this.obstetricsForm.get('Comments')?.patchValue(this.obstetrics.Comments);
    }
    this.obstetricsForm.markAsPristine();
    this.obstetricsForm.markAsUntouched();

    // CF-014 — inquiry must disable EVERY control: the push-model FormArrays, the (sidebar) comment and the
    // late-arriving newborn rows all fail to disable individually otherwise. isInquiryMode is set for a direct
    // OBI launch and when a locked record was opened read-only: the central lockCheck (navigation.ts,
    // the same path avoidable-denied relies on) shows the Cancel / Open-as-Read-Only modal at the patient-
    // lookup level BEFORE this component loads, and on "Open as Read-Only" re-navigates OBE→OBI — so a
    // contended record arrives here already in OBI/inquiry mode. No component-level lock handling is needed.
    if (this.isInquiryMode) {
      this.obstetricsForm.disable();
    }

    // Wire the AppVar bridge on the FRESH-LOAD path too (QM getQMEventFromDB :746 does the same).
    // assignFields → setupAppVarsWithPromise → subscribeAppVar is what links each parent control's
    // valueChanges to child.updateAppVarData, which keeps rulesService.context.appVarData in step with
    // the form. Without it the AppVars stayed at their loaded (usually empty) DisplayValue for the whole
    // session, so a static OnSave rule conditioned on e.g. Physician kept seeing '' — processFields'
    // empty-DisplayValue short-circuit (rules.service.ts:684-692) forced conditionMet = false and the
    // prevent-save modal re-appeared even after the user filled the field in. Previously assignFields
    // ran ONLY on the pill-restore branch of initializePageTracking, never here.
    this.assignFields(false);

    // Access log on load of an existing record (matrix in the task's Audit-logging section).
    if (this.obstetricsOID !== 0) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.obstetrics);
    }
  }

  /** grows a child FormArray to `count` rows using `makeRow` before patchValue runs (CF-016). */
  private growChildArray(name: string, count: number, makeRow: () => object): void {
    const fa = this.obstetricsForm.get(name) as UntypedFormArray;
    // reset to zero rows first so a pill restore / re-load does not stack duplicate rows
    while (fa.length > 0) {
      fa.removeAt(0);
    }
    for (let i = 0; i < count; i++) {
      const row = makeRow();
      fa.push(row instanceof UntypedFormGroup ? row : this.fb.group(row));
    }
  }

  private emptyDictRow() {
    return [{ OID: 0, Code: '', Name: '' }];
  }

  /**
   * A newborn row FormGroup carrying the full ObstetricsChild shape so patchValue populates it and
   * getRawValue() echoes it back UNCHANGED on save (Children is read-only in OB — D-4, CF-016).
   */
  private newbornRow(): UntypedFormGroup {
    return this.fb.group({
      Name: [''],
      OID: [0],
      Birthdate: [''],
      Sex: [''],
      TimeOfBirth: [''],
      Weight: [''],
      Physician: [null],
      PatientOID: [0],
      EncounterOID: [0],
    });
  }

  /**
   * The single reactive form. Four numeric fields carry FOUR DISTINCT legacy numeric domains
   * (do not collapse) + the invalid-Cache-character guard (D-5, Codebase standard). Two mandatory
   * fields (Delivery Date, Delivery Type). Five child FormArrays (CF-016).
   */
  private getDefaultObstetricsForm(): UntypedFormGroup {
    const cv = this.customValidators;
    return this.fb.group({
      OID: [0],
      LockID: [0],
      LockMessage: [''],
      ExtScreenID: [''],
      EncID: [''],
      EncounterOID: [0],
      PatientOID: [0],
      Extended: [null],
      LastUpdate: [''],
      UpdateBy: [null],
      // Mandatory (legacy SetMandatory) — required + date syntax (D-3, Codebase standard).
      DateOfDelivery: ['', [Validators.required, cv.dateSyntaxValidator('Delivery Date')]],
      // Mandatory dictionary — Validators.required alone does not catch an empty dictionary object.
      DeliveryType: [null, [Validators.required, cv.dictionaryRequiredValidator()]],
      Physician: [null],
      Anesthesiologist: [null],
      BloodType: [null],
      // Legacy MaxLength (2,2,5,5) carried as reactive validators too — the template's `maxlength`
      // attribute only caps typing, not patched/pasted values (LOW finding).
      Gravida: ['', [cv.nonNegativeInteger(), cv.noInvalidCacheCharacters(), Validators.maxLength(2)]],
      Para: ['', [cv.nonNegativeInteger(), cv.noInvalidCacheCharacters(), Validators.maxLength(2)]],
      PregWeeks: ['', [cv.positiveNumeric(), cv.noInvalidCacheCharacters(), Validators.maxLength(5)]],
      LaborLength: ['', [cv.nonNegativeNumeric(), cv.noInvalidCacheCharacters(), Validators.maxLength(5)]],
      Comments: [''],
      // Five child collections — declared here, grown to the saved count in applyLoad (CF-016).
      // The four dictionary multi-selects reject duplicate picks (noDuplicateValidator, keyed by each
      // template's first member — same pattern as support-services SupportServices). "Duplicate entries
      // found" is surfaced per card in general.component.html.
      MaternalRiskFactors: this.fb.array([], [cv.noDuplicateValidator('MaternalRiskFactor')]),
      LaborRiskFactors: this.fb.array([], [cv.noDuplicateValidator('LaborRiskFactor')]),
      AnesthesiaTypes: this.fb.array([], [cv.noDuplicateValidator('Type')]),
      DeliveryParameters: this.fb.array([], [cv.noDuplicateValidator('Parameter')]),
      Children: this.fb.array([]),
    });
  }

  // --- Secure comments (CF-006) -----------------------------------------------------------------
  /** derived id OBSTETRICS.COMMENTS (mhtControls("Comments") = .wpComments over ServerClasses.Obstetrics). */
  public setSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM' as MidasFunctions,
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService.getSecureComment('OBSTETRICS.COMMENTS').subscribe((response) => {
      this.secureCommentsField = response.Secured;
      this.secureComments = response.Secured;
    });
  }

  // --- App-wide Comments sidebar (D-1: no Comments tab) -----------------------------------------
  public toggleCommentSidebar(): void {
    this.commentSidebarEnabled = !this.commentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(this.commentSidebarEnabled);
  }

  /** Binds the app-wide comment sidebar to the OB `Comments` control so it truly round-trips (D-1). */
  public registerForSidebarComments(): void {
    if (this.obstetricsForm?.get('Comments')?.value) {
      this.hasOldComments = true;
    }
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.commentSidebarEnabled = status;
          if (this.commentSidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureCommentsField,
              commentsData: this.obstetricsForm?.get('Comments')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: unknown) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        const commentsControl = this.obstetricsForm?.get('Comments');
        commentsControl?.patchValue(commentsData);
        commentsControl?.markAsDirty();
        commentsControl?.updateValueAndValidity();
      });
  }

  /** Help — resolves the OB help topic (QM does the analogous call at quality-management.component.ts:1942). */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('QualityManagement_Obstetrics');
  }

  // --- Documents (CF-009 generate, CF-010 list sidebar) -----------------------------------------
  /** Document-list toolbar button — opens the sidebar (empty-list guard, mirrors QM documentListToast). */
  public documentListToast(): void {
    if (this.documentLength === 0) {
      this.toastService.genericToast(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    } else {
      this.toggleDocumentSidebar();
    }
  }

  /** Generate-documents picker → sets the selection so finishSave routes to the doc flow (CF-009). */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm(false);
  }

  // --- User Fields (user-fields-pattern.md) -----------------------------------------------------
  public loadUFOnSelect(e?: unknown): void {
    if (e && !this.renderedUF) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  // --- Save (Cancel → Save → Save & Close; footer strip) ----------------------------------------
  /**
   * Public save entry point. Delegates to the async validation pass because the User Fields child
   * validates through `processOnSaveRules()` (grid + multi-dict duplicate checks and async on-save
   * rules), which must be awaited before we can trust `.valid`.
   *
   * Shaped after QM's `saveForm` (quality-management.component.ts:885-909): the cheap state flags are
   * set synchronously in the click's turn, then the heavy validation pass is deferred to the next
   * macrotask OUTSIDE the Angular zone (and re-entered with `ngZone.run`) so a large form + User
   * Fields validation sweep doesn't block the UI on the click itself.
   *
   * `closeEvent` is set here too (QM :888) — the base `accessLogAdd` reads it, and without it a save
   * that races a pill teardown could be logged as Cancel instead of Create/Modify.
   */
  public override saveForm(saveAndClose = false): void {
    this.saveClicked = true;
    this.closeEvent = saveAndClose ? 'SaveClose' : 'Save';
    // 1 => Save (keep the record + lock), 0 => Save & close (release it). Computed up front, exactly
    // as QM computes saveOnly in saveForm rather than inside finishSave.
    this.saveOnly = saveAndClose ? 0 : 1;

    // Clear invalid tabs and fields prior to the save attempt (QM :893-895).
    if (this.invalidTabAndFields?.clear) {
      this.invalidTabAndFields.clear();
    }

    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    // Defer heavy operations to the next tick to prevent UI blocking (QM :901-908).
    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(async () => {
          await this.performSaveValidation(saveAndClose);
        });
      }, 0);
    });
  }

  /**
   * Full save-gate. The save API (finishSave) is reached ONLY when the parent form AND the User
   * Fields child are fully valid. A validation error or duplicate dictionary entry in EITHER the
   * General tab (parent FormArrays carry `noDuplicateValidator`) OR the User Fields tab (grids /
   * multi-dict controls, surfaced by `processOnSaveRules`) blocks the save and routes the user to
   * the first invalid tab — matching QM's performSaveValidation.
   */
  private async performSaveValidation(saveAndClose: boolean): Promise<void> {
    // NOTE: saveClicked / invalidTabAndFields.clear() / the two RulesService flags are set in
    // saveForm() BEFORE this deferred pass runs (mirroring QM), so they are not repeated here.

    // UF mandatory save-gate (finding #5). If the main form is otherwise valid but the User Fields
    // carry unaddressed mandatory fields that have never been rendered, force the User Fields tab open
    // and block the save — otherwise a mandatory User Field is silently skipped (mirrors QM).
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService?.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    if (
      this.obstetricsForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields?.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(ObstetricsTabs, true);
      return;
    }
    this.isInvalidUF = false;
    this.obstetricsForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    this.child?.theForm?.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    // Validate the child User Fields form as part of the save (skip when it is disabled). Run
    // processOnSaveRules so User Fields grid / multi-dict DUPLICATE and validation errors are
    // detected and populate theModel.invalidGrids / invalidMultiDictControls — which processInvalidSave
    // reads to paint the User Fields tab red. Without this the child's grid/multi-dict duplicates were
    // never caught and the form could save while invalid (mirrors QM :937-944).
    let userFieldsValid = true;
    if (!this.disableUserFieldsForm && this.child) {
      const userFieldRulesPassed = await this.child.processOnSaveRules();
      if (!this.child.theForm?.valid || !userFieldRulesPassed) {
        userFieldsValid = false;
        this.documentGenerateSelected = null;
      }
    }

    // Process User-Fields setValue rules BEFORE the validity read, so a computed User Field is
    // populated even when the User Fields tab was never visited (QM :945-948). Without this an
    // OB save from the General tab alone posts the computed field empty — the
    // legacy-roundtrip-pattern "saves in Angular, blank in legacy" class.
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.obstetricsForm);
    }

    // Invalid save — DO NOT call the save API. Surface the errors and route to the first invalid tab.
    if (!this.obstetricsForm.valid || !userFieldsValid) {
      // The sidebar Comments control lives outside the tabset, so an invalid comment would otherwise
      // paint no tab at all — attribute it to the General tab (QM does the same for _Abstract, :975-977).
      if (this.obstetricsForm.get('Comments')?.invalid) {
        this.addInvalidTab(ObstetricsTabs[ObstetricsTabs.General]);
      }
      this.processInvalidSave(ObstetricsTabs, false);
      this.processInvalidSave(ObstetricsTabs, true, this.obstetricsForm, true);
      // A touched-but-invalid form must read dirty so the pill's unsaved-changes guard still fires
      // after a blocked save (QM.processInvalidSave override, :1343-1349).
      if (this.obstetricsForm.invalid && this.obstetricsForm.touched) {
        this.obstetricsForm.markAsDirty();
      }
      // Reset the document-generation selection so a later plain Save is not mistaken for a doc save
      // (QM :979).
      this.documentGenerateSelected = null;
      return;
    }
    this.submittedInvalid = false;
    this.finishSave(saveAndClose);
  }

  /** Recompute whether the User Fields carry unmet mandatory rules (mirrors QM.updateMandatoryFlags). */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.obstetricsForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  /** Force the User Fields tab open + mark it invalid when a mandatory User Field is unmet (mirrors QM). */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === 'User Fields');
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(ObstetricsTabs[ObstetricsTabs.UserFields], new Set(['UserFields']));
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  private finishSave(saveAndClose: boolean): void {
    // SaveOnly: 1 keeps the record + lock (Save, or any save that is followed by a document
    // generation); 0 releases it (Save & close). Server OBSet uses this to decide whether to unlock
    // ^MIDOB. The base value is computed in saveForm() (as QM does); a pending document generation
    // still forces 1 here so the lock survives the doc flow.
    if (this.documentGenerateSelected) {
      this.saveOnly = 1;
    }

    // Strip the $C(4) secure-comment mask before POST (secure-comments-pattern.md save-side).
    this.cleanUpSecureCommentBeforeSave();

    // getRawValue() includes the sidebar-only `documentList` control; strip it so the OB DTO round-trips clean.
    const raw = this.obstetricsForm.getRawValue() as Obstetrics & { documentList?: unknown };
    delete raw.documentList;
    this.obstetrics = raw;
    // theData feeds accessLogAdd's shaping (PatientOID / EncounterOID / GenericID), and logUpdates()
    // below runs BEFORE the response handler that used to be the only place theData was refreshed.
    this.theData = this.obstetrics;
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    this.coreService.cleanupSecureCommentsFrom(this.extScreenData);

    const tuple: ObstetricsExtendedScreenTuple = {
      Data: this.obstetrics,
      ExtScreenData: this.extScreenData as UserFormForm,
      SaveOnly: this.saveOnly,
    };

    // Persist per-document comments/files captured in the sidebar session store, then push them to
    // the server before the OB save (mirrors quality-review.finishSave).
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();

    const loggedAction = this.logUpdates();

    this.subSink.sink = this.qmService.setObstetrics(tuple).subscribe(
      (oid: number) => {
        if (oid < 0) {
          // legacy verbatim (note the two spaces after the period)
          this.toastService.ErrorToast('There was a problem with the save.  Data was not saved.');
          this.documentGenerateSelected = null;
          return;
        }
        this.obstetricsOID = oid;
        this.obstetrics.OID = oid;
        this.theData = this.obstetrics;

        this.AccessLogSaved = true;
        // CF-004/CF-009: suppress the plain-save toast when a document is being generated; the document
        // branch below opens the generate-documents modal AFTER the save instead.
        if (this.documentGenerateSelected === null) {
          this.toastService.successToast();
        }
        this.obstetricsForm.markAsPristine();
        this.obstetricsForm.markAsUntouched();
        // The User Fields child keeps its OWN dirty state; without this a successful save leaves the
        // pill's unsaved-changes guard armed (QM :1230).
        this.child?.theForm?.markAsPristine();
        // Clear the footer pill's dirty flag so a pill revisit / cancel doesn't treat a saved form as dirty
        // (mirrors QM quality-management.component.ts:1196/1218). footerItemIndex was set by getOrInitializePill.
        this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
        if (saveAndClose && this.documentGenerateSelected === null) {
          this.onClosePillRemoveDocDetails(this.storageKey);
          this.cleanupPage(this.theData?.LockID);
          this.router.navigate([this.getReturnRoute()]);
        }
        // CF-009: open the generate-documents flow (before returning, after the save succeeded).
        if (this.documentGenerateSelected !== null) {
          // Only a Create pre-save entry still needs a Modify here, to stamp the OID the server just
          // assigned. A Modify pre-save entry already covers this save - posting again would duplicate it.
          if (loggedAction === AccessLogAction.Create) {
            this.accessLogApi(AccessLogAction.Modify, oid);
          }
          if (this.documentGenerateSelected === 'singleDocument') {
            this.generateDocumentsComponent?.loadSingleDocument();
          } else if (this.documentGenerateSelected === 'groupDocument') {
            this.generateDocumentsComponent?.loadGroupDocument();
          }
          this.documentGenerateSelected = null;
        }
      },
      () => {
        this.toastService.ErrorToast();
        this.documentGenerateSelected = null;
      }
    );
  }

  /** Posts the audit entry for a save (mirrors NeonatalComponent/AvoidableDeniedComponent.logUpdates).
   *
   * A first save on a brand-new record (no OID yet, and no Create logged in this session) is a Create
   * and goes through the base accessLogAdd(), which does the full function-specific AccessLog shaping
   * from `theData`. Every subsequent save is a Modify posted through accessLogApi(), which closes the
   * loop on the existing AccessLogID rather than opening a new entry. `formState` is the once-only
   * guard, so Save-then-Save on the same pill logs Create once and Modify thereafter.
   *
   * The Access entry (posted from applyLoad for an existing record) and the base's Cancel entry
   * (leavePage / closeAccessLog) are unchanged — this only covers the save path.
   *
   * @returns the action actually posted, so the document-generation branch can tell whether the save
   * still needs a Modify to stamp the new record OID (Create) or is already covered (Modify).
   */
  public logUpdates(): AccessLogAction {
    if ((this.obstetricsOID ?? 0) === 0 && this.formState === undefined) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.obstetrics);
      this.formState = 'Modify';
      return AccessLogAction.Create;
    }
    this.accessLogApi(AccessLogAction.Modify);
    return AccessLogAction.Modify;
  }

  /** Posts an audit entry directly, keeping the returned id so a follow-up entry closes the same loop
   * instead of opening a new one (NeonatalComponent/AvoidableDeniedComponent.accessLogApi).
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
      this.obstetricsaccesslogID = response;
    });
  }

  /** strips the $C(4) mask from the OB comment before POST (secure-comments-pattern.md). */
  private cleanUpSecureCommentBeforeSave(): void {
    const control = this.obstetricsForm.get('Comments');
    if (control?.value) {
      control.setValue(this.prepCommentForSave(control.value as string), { emitEvent: false });
    }
  }

  // --- Add Baby / View Baby traverse to Neonatal (CF-026) ---------------------------------------
  /**
   * Add Baby — save-before-traverse gate (legacy OB.vb:1595-1610), gated on NEONATAL security (NNE),
   * not OB's own. Opens patient lookup for the baby, then navigates to NNE carrying this OB OID as
   * momObstetricsOID so Neonatal can link them. Mirrors legacy TraverseToForm("NNE", OBEtoNNE).
   */
  public addBaby(): void {
    if (this.isInquiryMode) {
      return;
    }
    if (this.obstetricsForm.dirty || !this.obstetricsOID) {
      this.toastService.genericToast(
        'Save Required',
        'You must save this OB entry before opening a Neonatal entry.',
        'warning'
      );
      return;
    }
    if (!this.canUseNeonatal(MidasFunctions.NNE)) {
      return;
    }
    this.openNeonatalLookup(MidasFunctions.NNE);
  }

  /**
   * Opens the patient lookup so the user can select or add the BABY's encounter, then navigates
   * to the Neonatal entry form carrying the mother's OB OID in router state. Mirrors legacy
   * OB.vb btnAddBaby_Click: DoPatientLookup(NNE at Encounter level, AllowAdd* = true, no current
   * patient so the mom is not pre-selected) → TraverseToForm("NNE", OBEtoNNE{MomOID=mMomOID}).
   * 'reportEncounterLookup' returns the selection via patientLookupDetails instead of navigating,
   * giving us the baby OIDs before we navigate ourselves.
   */
  private openNeonatalLookup(functionCode: MidasFunctions): void {
    const cmFunction: CMFunction = {
      FunctionCode: functionCode,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Neonatal',
      LookupOptions: {
        FormLevel: 'Encounter',
        ReadOnly: false,
      },
    };
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    const modalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    this.subSink.sink = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((details) => !!(details?.OID || details?.Name)),
        // End with the lookup: a cancelled lookup otherwise left this listening on the root
        // patientLookupDetails, so a later lookup elsewhere would trigger a stray Neonatal traverse
        // (AB#1804700). Safe because the lookup emits before ngx-bootstrap's async onHidden.
        takeUntil(modalRef.onHidden ?? EMPTY),
        take(1)
      )
      .subscribe((details) => {
        const babyPatientOID = details?.OID;
        const babyEncounterOID = details?.SelectedEncounter?.OID;
        if (!babyPatientOID || !babyEncounterOID) {
          return;
        }
        // Do NOT add the baby to the read-only Newborn grid here. The row must appear ONLY after the
        // baby's Neonatal entry is saved: the Neonatal save broadcasts newbornsChanged, which drives
        // refreshNewbornsGrid() to re-fetch the persisted Children and populate the grid. Adding an
        // optimistic placeholder on traverse showed unsaved data in the grid (the reported bug), so
        // we navigate straight to Neonatal and let the post-save re-fetch be the single source.
        this.traverseToNeonatal(functionCode, babyPatientOID, babyEncounterOID);
      });

    this.subSink.sink = modalRef.onHidden?.pipe(take(1)).subscribe(() => {
      this.cd.markForCheck();
    });
  }

  /**
   * View Baby — opens the selected newborn's Neonatal record, MODE-MATCHED (NNI when read-only else NNE),
   * gated on the target's security. Legacy OB.vb:1680-1717.
   */
  public viewBaby(child: { PatientOID?: number; EncounterOID?: number }): void {
    if (!child) {
      this.toastService.genericToast(
        'No baby selected',
        'No baby currently selected to view. Click on a baby in the Newborn grid prior to clicking View Baby.',
        'warning'
      );
      return;
    }
    const targetCode = this.isInquiryMode ? MidasFunctions.NNI : MidasFunctions.NNE;
    if (!this.canUseNeonatal(targetCode)) {
      return;
    }
    this.traverseToNeonatal(targetCode, child.PatientOID, child.EncounterOID);
  }

  /**
   * Single traverse path into Neonatal, shared by Add Baby and View Baby.
   *
   * Goes through Navigation (never router.navigate directly): routeToPage's MIDNEO branch runs the
   * mother-eligibility gate and the MIDNEO record-lock check BEFORE navigating, so a contended baby
   * record raises the Cancel / Open-as-Read-Only modal here — exactly as a patient-lookup launch does —
   * instead of opening the form and only then announcing the lock. Navigation also brings an already-open
   * Neonatal pill for the same baby forward rather than opening a duplicate (legacy TraverseToForm("NNE")).
   *
   * momObstetricsOID travels in router state (navParams), not query params — NeonatalComponent reads it
   * from locationUrl.getState()?.navParams?.momObstetricsOID (same channel as DischargeComponent's
   * outpatientCheck and Neonatal's own traverseToOB); Navigation forwards navParams verbatim on the
   * navigate() it performs. queryParams would land in the URL and be ignored by Neonatal (CF-026).
   */
  private traverseToNeonatal(functionCode: MidasFunctions, babyPatientOID: number, babyEncounterOID: number): void {
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService,
      this.qmService,
      this.neonatalService
    );
    nv.navigate(functionCode, babyPatientOID, babyEncounterOID, 0, null, this.messageRef, null, {
      momObstetricsOID: this.obstetricsOID,
    });
  }

  /** Neonatal security gate for the baby buttons (never gated on OB's own OBE — legacy asymmetry). */
  private canUseNeonatal(code: MidasFunctions): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(code, true, true, false, false);
  }

  private showEligibilityRefusal(message: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Obstetrics',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.modalService.show(MessageComponent, modalOptions);
    // take(1) + subSink: released on destroy too, so a form torn down while the message is open never runs
    // cleanupPage/navigate later from the long-lived modal service (AB#1804700).
    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      // Abort the render — navigate away rather than building the form for an ineligible patient.
      this.cleanupPage(this.theData?.LockID);
      this.router.navigate([this.getReturnRoute()]);
    });
  }

  // --- ModuleComponent abstract members ---------------------------------------------------------
  protected cleanUpForm(): void {
    this.obstetricsForm?.reset();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    // ByField maps each control to its tab INDEX (numeric), matching QM's GetQMEventTabReference.
    // The base class does `tabsEnum[ByField[name]]` → 'General' to key addInvalidTab/isTabValid, and
    // compares ByField values as numbers for first-invalid-tab navigation — so these must be the enum
    // number ObstetricsTabs.General, never the string 'General' (finding #6).
    return {
      ByField: {
        DateOfDelivery: ObstetricsTabs.General,
        DeliveryType: ObstetricsTabs.General,
        Physician: ObstetricsTabs.General,
        Anesthesiologist: ObstetricsTabs.General,
        BloodType: ObstetricsTabs.General,
        Gravida: ObstetricsTabs.General,
        Para: ObstetricsTabs.General,
        PregWeeks: ObstetricsTabs.General,
        LaborLength: ObstetricsTabs.General,
        MaternalRiskFactors: ObstetricsTabs.General,
        LaborRiskFactors: ObstetricsTabs.General,
        AnesthesiaTypes: ObstetricsTabs.General,
        DeliveryParameters: ObstetricsTabs.General,
      },
      ByTab: {
        General: [
          'DateOfDelivery',
          'DeliveryType',
          'Physician',
          'Anesthesiologist',
          'BloodType',
          'Gravida',
          'Para',
          'PregWeeks',
          'LaborLength',
          'MaternalRiskFactors',
          'LaborRiskFactors',
          'AnesthesiaTypes',
          'DeliveryParameters',
        ],
      },
    };
  }

  protected getDataToStore(): ObstetricsStorageEntity {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      obstetrics: this.obstetricsForm?.getRawValue() as Obstetrics,
      obstetricsOID: this.obstetricsOID,
      isInquiryMode: this.isInquiryMode,
      extScreenData: this.extScreenData,
      isDirty: this.obstetricsForm?.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      secureCommentsField: this.secureCommentsField,
      commentSidebarState: this.lastCommentSidebarState,
      hasOldComments: this.hasOldComments,
      userfieldsClicked: this.renderedUF,
      invalidTabAndFields: this.invalidTabAndFields,
      // Save-gate state (QM :1393-1395) — a blocked save must still be blocked after a pill switch.
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      selectedTab: this.selectedTab,
    };
  }

  /** Restore pill state (incl. secure flags + User Fields) — user-fields/secure-comments/launch-paths patterns. */
  protected override assignDataFromStorage(storedData: ObstetricsStorageEntity): void {
    super.assignDataFromStorage(storedData);
    if (!storedData) {
      return;
    }
    this.obstetrics = storedData.obstetrics;
    this.theData = this.obstetrics;
    this.obstetricsOID = storedData.obstetricsOID ?? 0;
    this.isInquiryMode = storedData.isInquiryMode;
    this.secureCommentsField = storedData.secureCommentsField ?? false;
    this.commentSidebarEnabled = storedData.commentSidebarState ?? false;
    this.hasOldComments = storedData.hasOldComments ?? false;
    this.storedRenderedUf = storedData.userfieldsClicked ?? false;
    // Restore the save-gate flags (QM initializePageTracking :676-681) so a record left with unmet
    // mandatory User Fields still blocks the save after a pill revisit.
    this.hasMandatory = storedData.hasMandatoryField;
    this.isInvalidUF = storedData.isInvalidUf;
    this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
    if (this.hasMandatoryUserFields) {
      this.isInvalidUF = true;
    }
    this.extScreenData = storedData.extScreenData;
    if (this.extScreenData?.RootField) {
      this.loadedUserFields = true;
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.theData?.ExtScreenID}`;
    this.registerForSidebarDocument({ formOID: null, extID: this.theData?.ExtScreenID });
    // Restore the previously selected tab for tab retention
    this.selectedTab = storedData.selectedTab;
    if (this.obstetrics) {
      this.applyStoredData();
    }
  }

  /**
   * Pill-restore field assignment. Called by the base `assignFields(true)` (initializePageTracking's
   * restore branch) to (re)wire the User Fields load.
   *
   * We DELIBERATELY do NOT call `super.onAssignedField()`. The base implementation runs
   * `setInquiryMode()`, whose `forceInquiry` heuristic disables the whole form whenever the form's
   * `LockID` control is 0 (modulecomponent.ts:636-682). That heuristic is wrong for OB on two counts:
   *   1. OB passes `moduleFunction = null` to super(), so the base's IDView/IDEdit edit-vs-view
   *      comparison can't run and every restore falls through to `forceInquiry`.
   *   2. OB's record lock is handled CENTRALLY (navigation.ts obstetricsLockCheck) and is never
   *      surfaced onto the form's `LockID` control, so `LockID` is ALWAYS 0 here.
   * The net effect was that switching between two open OB pills flipped the revisited form to
   * read-only (and the `forceInquiry` branch then threw on `getFavoriteListDataForItem(undefined)`,
   * aborting the rest of the restore — the "data not retaining" symptom). Restore read-only strictly
   * from the persisted `isInquiryMode` flag instead (mirrors NeonatalComponent.assignDataFromStorage).
   */
  protected override onAssignedField(fromStorage?: boolean): void {
    if (this.theData) {
      this.obstetricsForm.patchValue(this.theData);
    }
    if (this.isInquiryMode) {
      this.obstetricsForm.disable({ emitEvent: false });
    } else {
      this.obstetricsForm.enable({ emitEvent: false });
    }
    if (!fromStorage) {
      this.obstetricsForm.markAsUntouched();
      this.obstetricsForm.markAsPristine();
    }
  }

  private applyStoredData(): void {
    this.growChildArray('MaternalRiskFactors', this.obstetrics.MaternalRiskFactors?.length ?? 0, () => ({
      MaternalRiskFactor: this.emptyDictRow(),
    }));
    this.growChildArray('LaborRiskFactors', this.obstetrics.LaborRiskFactors?.length ?? 0, () => ({
      LaborRiskFactor: this.emptyDictRow(),
    }));
    this.growChildArray('AnesthesiaTypes', this.obstetrics.AnesthesiaTypes?.length ?? 0, () => ({
      Type: this.emptyDictRow(),
    }));
    this.growChildArray('DeliveryParameters', this.obstetrics.DeliveryParameters?.length ?? 0, () => ({
      Parameter: this.emptyDictRow(),
    }));
    this.growChildArray('Children', this.obstetrics.Children?.length ?? 0, () => this.newbornRow());
    this.obstetricsForm.patchValue(this.obstetrics);
  }
}
