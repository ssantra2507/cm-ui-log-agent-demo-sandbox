import { CommonModule, Location } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, effect, EffectRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { delay, filter, map, of, take } from 'rxjs';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  AccessLogAction,
  BloodBank,
  BloodBankComponents,
  BloodBankExtendedScreenTuple,
  MidasFunctions,
  ReporTrackDocumentListQuery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import {
  BloodBankComponentRowTouched,
  BloodBankEvent,
  BloodBankStorageEntity,
  BloodBankTabs,
  GetBloodBankTabReference,
} from 'src/cm-model/public-api';
import { ModuleInfo } from 'src/cm-model/documen-generate';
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
import {
  buildComponentRow,
  buildReactionRow,
  buildReviewRow,
  buildTestRow,
  normalizeJustified,
} from './blood-bank-row-builders';
import { GeneralTabComponent } from './general-tab/general-tab.component';
import { AbstractActionsTabComponent } from './abstract-actions-tab/abstract-actions-tab.component';
import { BloodBankTestIds } from './blood-bank.testids';

/** The three child FormArray keys on a Components row — everything else on the row is a leaf control. */
const NESTED_GRID_KEYS = ['Reactions', 'Reviews', 'Tests'];

/**
 * Blood Bank Entry — parent container (D-1: three tabs, not legacy's four).
 *
 * Owns the single FormGroup (including the Components FormArray and each row's Reactions / Reviews /
 * Tests grandchild FormArrays), the load / save, the tab-validation reference and the pill storage.
 * One child per target tab: General, Abstract / Actions, User Fields (the last is the shared
 * cm-tab-user-fields, not a new component).
 */
@Component({
  standalone: true,
  selector: 'cm-app-blood-bank',
  templateUrl: './blood-bank.component.html',
  styleUrls: ['./blood-bank.component.scss'],
  // No `encapsulation` key => Emulated. Do NOT copy quality-management.component.ts:86's None.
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
    AbstractActionsTabComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class BloodBankComponent
  extends ModuleComponent<BloodBankEvent, BloodBankStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = BloodBankTestIds;


  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};
  /** User Fields lazy-render gate — set true BEFORE assignFields() (see user-fields-pattern.md). */
  public loadedUserFields = false;
  public moduleInfo: ModuleInfo;
  public documentGenerateSelected: string = null;

  /** Set true for a Save & close, false for a plain Save — drives the four-place distinction (D-18). */
  public saveAndCloseStatus = false;
  /** AD-local, not inherited — the plain-Save re-pristine block reads it (avoidable-denied.component.ts:141). */
  public saveBtnDisabledStatus: boolean;
  /** Preferred over the route param on every read after the first save (QM :960/:989/:1783/:1832). */
  public updatedEpisodeOID: number = null;
  /** Index of the currently selected / expanded Components row (persisted to the pill). */
  public selectedComponentIndex = 0;
  /** Which Components row cm-app-grid should render expanded, persisted to the pill alongside the
   * selected index. Owned here (not in the General tab) because the tab is destroyed and recreated
   * on every pill switch, which is exactly the transition this has to survive. Defaults to
   * collapsed so a freshly opened record renders as it always has. */
  public componentsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  /** Same, for the three child grids inside the selected Components row (Transfusion Reaction
   * Details, Blood bank test results, Review & Disposition). */
  public reactionsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  public testsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  public reviewsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };

  /** User Fields validation state (mirrors quality-management.component.ts:200-201). */
  public isInvalidUF = false;
  public hasMandatoryUserFields: boolean;

  /** Document-list query + the edit-mode function code the list is keyed on (mirror
   * quality-management.component.ts:355-374 — an `…I` inquiry code must map back to its edit code). */
  public valueData: ReporTrackDocumentListQuery;
  public functionCodeDocumentList: MidasFunctions;
  /** True once the record carries a saved EpisodeComments value — drives the sidebar's old-comment label. */
  public hasOldComments = false;
  /** Comment-sidebar open state. Separate from the base class's `sidebarEnabled`, which tracks the
   * *document* sidebar (modulecomponent.ts:232,468) — sharing one flag makes the two panels fight. */
  public commentSidebarEnabled = false;
  /** Captured so a pill restore can reopen the sheet; ngOnDestroy forces it closed. */
  private lastCommentSidebarState = false;
  /** Document-sidebar open state captured at teardown (BEFORE ngOnDestroy force-closes it), so
   * getDataToStore persists the state the user left it in — the live `sidebarEnabled` is already
   * false by then. Mirrors avoidable-denied.lastDocumentStatus. */
  private lastDocumentStatus = false;
  /** True when the persisted document list has an invalid comment (session `invalidPage`). On a pill
   * revisit this forces the document sidebar back open so the user is returned to the unresolved
   * validation error (parity with focus-entry / avoidable-denied). */
  public isInvalidDocSidebar = false;

  /** Secure-comment flags (five root/child comment fields) + the ESCM override. */
  public secureAbstract = false;
  public secureAction = false;
  public secureComments = false;
  public secureComponentComments = false;
  public secureReviewComments = false;

  /** Index of the currently active `<tab>`, kept in step with `formTabs` so it can be persisted to the
   * pill and reapplied via `selectTab()` in ngAfterViewInit — this module's ngx-bootstrap `<tabset>` has
   * no `[active]` binding, so a pill revisit (which destroys/recreates this whole component) would
   * otherwise always land back on the first tab regardless of where the user actually was. */
  public activeTabIndex = 0;

  @ViewChild('formTabs') formTabs;

  /** Needed to complete the generate-documents handshake after a save (see handleSaveResponse). */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;

  /** Extra deps beyond the base class's super() signature — injected via inject(), not the constructor
   * (matches patient-relations.component.ts:180's pattern for module subclasses of ModuleComponent). */
  private qmService = inject(QMService);
  private location = inject(Location);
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
      CMFunctionsTree.BloodBank,
      helpService,
      toastService
    );
    this.formName = 'Blood Bank';
    // Adding or deleting a document happens inside the shared side panel, which raises
    // coreService.countOfDocument; commonEffect() re-reads the count so the tool-bar label follows.
    this.countEffect = effect(() => this.commonEffect());
  }

  public async ngOnInit(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // beforeOnInit resolves functionCode / OIDs from the route snapshot (no withComponentInputBinding
    // in this app), inits the pill, and either restores from storage or loads fresh via loadTheData().
    await this.beforeOnInit();
    this.getSecureComments();
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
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
    // Deferred like avoidable-denied.component.ts:270-277 — the comment sidebar's `showTemplateSelection`
    // path measures the sidebar panel's rendered dimensions synchronously once its dictionary lookup
    // resolves (comment.component.ts:417-427). Registering before the view has laid out lets that
    // measurement land on a not-yet-sized panel, so the textarea renders with zero size on first load.
    setTimeout(() => {
      this.registerForSidebarDocument();
      this.registerForSidebarComments();
    }, 100);
    // Reopen the restored document sidebar (parity with avoidable-denied.component.ts:278-284).
    // The prior pill's teardown pushed the shared status false, and the persistent sidebar host only
    // re-renders on a genuine false→true transition — so push false now, then true (with a fresh
    // register so setDocumentDetails re-fires) after the panel has laid out. `sidebarEnabled` is the
    // base-class document flag; the flags are seeded in assignDataFromStorage on restore.
    if (this.isInvalidDocSidebar || this.sidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument();
      }, 400);
    }
  }

  ngOnDestroy(): void {
    // Snapshot the document sidebar's open state BEFORE force-closing it, so getDataToStore
    // (invoked via super.ngOnDestroy → saveDataToSessionStorage) persists the state the user left in.
    this.lastDocumentStatus = this.sidebarEnabled;
    this.lastCommentSidebarState = this.commentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    window.removeEventListener('storage', this.storageListener);
    this.countEffect?.destroy();
    super.ngOnDestroy();
  }

  /** Document-list count + query. Without valueData the base countOfList() reports 0 and the tools-bar
   * button reads "Document list (0)" forever (CF-010). Inquiry codes map back to their edit code. */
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
    // cm-app-document-list writes the API rows into the FormArray it is handed via
    // setDocumentDetails({ documentList }) (document-list.component.ts:647-675 — formArray?.push()).
    // Without this control that binding is null, every push is a silent no-op and the sidebar renders
    // an empty grid even though documentGenerateList returned items (same addControl QM makes at
    // quality-management.component.ts:376-378).
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    // Keyed exactly like document-list.component.ts:268-270 (`formOID || episodeOID`, and formOID is
    // null here) so the sidebar's per-document comment/expanded-row cache and this component's
    // sharedProcessSessionStorageData() read the same entry.
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    window.addEventListener('storage', this.storageListener);
  }

  /** registerForSidebarDocument override — the base version (modulecomponent.ts:463-484) omits
   * episodeOID and passes the raw function code. Both matter: episodeOID feeds the sidebar's
   * storage key, and an `…I` inquiry code must be mapped back to its edit code for the list query
   * (mirrors quality-management.component.ts:454-476). */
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
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  /** Document list button — mutually exclusive with the comment sidebar (the two panels share the
   * same slot, so opening one must close the other). Mirrors toggleCommentSidebar's inverse. */
  public override toggleDocumentSidebar(): void {
    if (!this.sidebarEnabled) this.sidebarCommentService.setCommentSidebarStatus(false);
    super.toggleDocumentSidebar();
  }

  /** Comments sidebar — the *only* editor for EpisodeComments (D-1: legacy's Comments tab became the
   * sidebar). Without setCommentDetails the sidebar opens blank and the field can never be edited;
   * without the getCommentDetails subscription the typed text never reaches the form. */
  public registerForSidebarComments(): void {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.commentSidebarEnabled = status;
          if (status) {
            const commentsData = this.theForm?.get('EpisodeComments')?.value as string;
            this.sidebarCommentService.setCommentDetails({
              showTemplateSelection: false, // AB#1722885: Match legacy Blood.vb:462 (TemplateType = None)
              isSecure: this.secureComments,
              templateOrigin: Dictionary?.HCMCommentsTemplates531,
              filterTemplates: DictFilter?.BloodBank,
              templateFunction: 'BloodBank',
              commentsData,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
              hasOldComments: this.hasOldComments,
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
        this.theForm?.get('EpisodeComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('EpisodeComments')?.markAsDirty();
      });
  }

  /* -------- Form model -------- */
  protected getReactiveForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [0],
      LockID: [0],
      PatientOID: [''],
      EncounterOID: [''],
      ExtScreenID: [''],
      // Server serialises `Abstract` as `_Abstract` — declaring `Abstract` here silently drops it (round-trip risk).
      _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
      Action: ['', this.customValidators.noInvalidCacheCharacters()],
      EpisodeComments: ['', this.customValidators.noInvalidCacheCharacters()],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      FinalDisposition: [this.emptyDictEntry],
      Extended: [this.emptyDictEntry],
      // Components grid — no rowRequired() on the FormArray so the add button isn't blocked by form validity.
      // At-save validation checks if the array is empty and rejects the save with the legacy message.
      Components: this.fb.array([]),
    });
  }

  get components(): UntypedFormArray {
    return this.theForm.get('Components') as UntypedFormArray;
  }

  protected getTabReferences(): { ByField; ByTab?} {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return GetBloodBankTabReference();
  }

  /** cleanUpForm — abstract hook invoked by the base class during page cleanup (modulecomponent.ts:1774).
   * Blood Bank keeps no extra transient state beyond the per-row FieldID/isNew keys, which are stripped
   * on the save path (stripTransientKeys) and never persisted; nothing further to release here. */
  protected cleanUpForm(): void {
    // The sidebar's documentList FormArray lives on theForm, so updateModelFromForm's
    // `{...theData, ...theForm.value}` spread would carry it into the BloodSet payload. cleanUpForm
    // runs at the end of that spread (modulecomponent.ts:1774) — drop the key here.
    if (this.theData) delete (this.theData as Record<string, unknown>).documentList;
  }

  /** onAssignedField override — the base version's three steps, with the load-time Access log gated on
   * theData having ARRIVED (neonatal.component.ts:541-547).
   *
   * AB#1732500: beforeOnInit calls assignFields(false) right after the *async* loadTheData(), behind a
   * tautological guard (modulecomponent.ts:1874), so this hook first runs with theData undefined — and
   * accessLogAdd then posts an audit row identifying no patient. `if (this.theData)` drops only that call.
   * Do NOT gate on `OID > 0` (drug-therapy.component.ts:580): the matrix wants Access on every fresh open,
   * new record included, and `undefined !== 0` is no guard anyway. */
  protected override onAssignedField(fromStorage?: boolean): void {
    this.theForm.patchValue(this.theData);
    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);

    if (!fromStorage) {
      if (this.theData) {
        this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      }
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }

  /** loadTheData — invoked by beforeOnInit when there is no stored pill data.
   * BloodGet keys off the encounter alone (Blood's OID is 0 until the first save — CF-024). */
  public loadTheData(): void {
    // isInquiryMode has to be known BEFORE getBlood: it is the flag that tells BloodGet not to take a
    // MIDBB lock. ModuleComponent only ever assigns isInquiryMode inside setInquiryMode(), which can't
    // run until the response is back — so seed it from the function code here, the same way
    // obstetrics.component.ts:231 does. Without this a BI (inquiry) launch read the record in entry
    // mode and took a lock, so a read-only viewer silently locked every other user out of the record,
    // and the whole `[isInquiry]` / `[hidden]="isInquiryMode"` template wiring stayed inert.
    // beforeOnInit() resolves functionCode (modulecomponent.ts:1802) before calling us, so it is set.
    this.isInquiryMode = this.functionCode === CMFunctionsTree.BloodBank.IDView;
    this.subSink.sink = this.qmService.getBlood(this.encounterOID, this.isInquiryMode).subscribe({
      next: (res: BloodBankExtendedScreenTuple) => {
        this.theData = res?.Data as BloodBankEvent;
        // Inquiry mode on an encounter with no saved Blood Bank record: BloodGet hands back the same
        // empty OID-0 shell it returns for a brand-new entry-mode record, so without this gate BI
        // renders an empty read-only form with nothing to view and no way to add anything. Announce
        // it and close the pill instead (mirrors the Neonatal eligibility gate,
        // neonatal.component.ts:386-392). Entry mode is untouched — OID 0 there is a new record.
        if (this.isInquiryMode && !(this.theData?.OID > 0)) {
          this.spinner?.hide();
          this.subSink.sink = this.openMessage(
            'Blood Bank',
            'There is no Blood Bank record on file for this encounter.',
            MessageIcon.warning,
            [{ text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close }]
          ).subscribe(() => this.cancelForm(this.theForm, this.theData, this.accessLog, true));
          return;
        }
        if (this.patientOID && !this.theData.PatientOID) this.theData.PatientOID = this.patientOID;
        if (this.encounterOID && !this.theData.EncounterOID) this.theData.EncounterOID = this.encounterOID;
        // The route always arrives with episodeOID 0 (encounter-level launch), so an EXISTING record's real
        // OID is only known now — re-key the pill before the user can leave and come back (AB#1725123).
        if (this.theData?.OID > 0 && this.episodeOID !== this.theData.OID) {
          this.episodeOID = this.theData.OID;
          this.rewriteURL();
        }
        if (res?.ExtScreenData?.RootField) {
          this.extScreenData = { ...res.ExtScreenData };
          this.theData.ExtScreen = this.extScreenData;
          this.loadedUserFields = true; // BEFORE assignFields() — see user-fields-pattern.md
        }
        this.hasOldComments = !!this.theData?.EpisodeComments;
        this.normalizeJustifiedOnLoad(this.theData?.Components); // CF-025 — see comment below
        this.growComponentArrays(this.theData?.Components); // grow all four arrays BEFORE patchValue (CF-016)
        // Read-only enforcement, BEFORE assignFields() so the patched values land on already-disabled
        // controls (same ordering neonatal.component.ts:437-444 relies on).
        this.applyInquiryMode();
        this.assignFields(false);
        // OnPush: the four FormArrays were rebuilt outside any template-bound event, so without an
        // explicit nudge the grids stay empty until the next unrelated CD pass.
        this.cd.markForCheck();
        this.spinner?.hide();
      },
      error: () => {
        this.theData = {
          OID: 0,
          LockID: 0,
          PatientOID: this.patientOID,
          EncounterOID: this.encounterOID,
          Components: [],
        } as BloodBankEvent;
        // AB#1729094: Initialize User Fields even on load failure.
        // If ExtScreenData exists (cached/default), make it reachable.
        if (this.extScreenData?.RootField) {
          this.theData.ExtScreen = this.extScreenData;
          this.loadedUserFields = true;
        }
        this.growComponentArrays([]);
        this.assignFields(false);
        this.cd.markForCheck();
        this.spinner?.hide();
      },
    });
  }

  /**
   * Read-only enforcement for a BI (inquiry) launch: disables every control, releases any lock the
   * server handed back despite the inquiry flag, and renames the footer pill.
   *
   * Deliberately NOT ModuleComponent.setInquiryMode(): its `forceInquiry` arm flips the form to
   * read-only whenever `formdata.LockID === 0` (modulecomponent.ts:648-650), and for Blood Bank
   * LockID 0 is the *normal* shape of a brand-new record — Blood's OID is 0 until the first save
   * (CF-024), so there is no MIDBB node to lock yet. Routing Blood Bank through that arm would make
   * every new BE record read-only and unsaveable. Lock contention is gated pre-navigation instead
   * (navigation.ts's MIDBB branch, via bloodBankLockCheck), which is why this component opens no
   * lock modal of its own.
   *
   * theForm.disable() is the operative step, not the `[isInquiry]` template inputs: a disabled
   * FormControl is the only thing Alloy's ValueAccessor honours ([disabled] on a formControlName
   * element is inert) — see neonatal.component.ts:429-436.
   */
  private applyInquiryMode(): void {
    if (!this.isInquiryMode) return;
    this.theForm.disable({ emitEvent: false });
    // The inquiry flag is passed to BloodGet, but release the lock if one came back anyway — the same
    // guard setInquiryMode() applies (modulecomponent.ts:660-663) so a viewer never holds a lock.
    if (this.theData?.LockID) {
      this.lockingService.removeLock(this.theData.LockID);
      this.theData.LockID = 0;
    }
    // Name only — no componentKey rewrite. setInquiryMode() rewrites the key because its forceInquiry
    // arm can flip a BE pill mid-load; here the launch code really is BI, so beforeOnInit already built
    // the pill key from it (modulecomponent.ts:1810) and there is nothing to remap.
    this.updateMyFooter({ name: 'Blood Bank - Read-Only' });
  }

  /** countOfList override — the base implementation (modulecomponent.ts:430-435) sets documentLength
   * inside a subscribe with no change-detection nudge, so under OnPush the tools-bar button keeps
   * reading "Document list (0)". Same compensation quality-management.component.ts:382 makes. */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res: number) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
    });
  }

  /**
   * CF-025 — mutates theData.Components in place so every row's Justified is "Y"/"N" (the dropdown's
   * key), not BloodGet's raw "Yes"/"No" display text. Without this, growComponentArrays() below sets
   * each control to the correctly-normalized key, but the base class's onAssignedField() then calls
   * `theForm.patchValue(this.theData)` unconditionally (modulecomponent.ts:242) — patching straight
   * from the still-raw theData, which overwrites the normalized "Y"/"N" back to "Yes"/"No", a value
   * no justifiedOptions entry matches. Normalizing theData itself keeps both writes in agreement.
   */
  private normalizeJustifiedOnLoad(rows?: BloodBankComponents[]): void {
    (rows ?? []).forEach((row) => (row.Justified = normalizeJustified(row?.Justified)));
  }

  /** Grow the Components FormArray and, per component, its Reactions / Reviews / Tests arrays to the
   * saved counts. Angular's patchValue only fills existing controls, so the shape must exist first.
   *
   * Every row at every level is rebuilt PRISTINE and UNTOUCHED here, on the pill-restore path as much
   * as on the load path. `touched` carries real UI meaning on these grids (it gates the red state of a
   * lone `required` error — see `hasError` on general-tab), so the restore path has to put it back
   * afterwards; `restoreRowTouchedState()` below does that from `captureRowTouchedState()`'s flags. */
  private growComponentArrays(rows?: BloodBankComponents[]): void {
    this.components.clear();
    let fieldId = 0;
    (rows ?? []).forEach((row) => {
      const group = buildComponentRow(this.fb, this.customValidators, row, fieldId++);
      const reactions = group.get('Reactions') as UntypedFormArray;
      const reviews = group.get('Reviews') as UntypedFormArray;
      const tests = group.get('Tests') as UntypedFormArray;
      let rId = 0;
      (row?.Reactions ?? []).forEach((r) => reactions.push(buildReactionRow(this.fb, this.customValidators, r, rId++)));
      let vId = 0;
      (row?.Reviews ?? []).forEach((v) => reviews.push(buildReviewRow(this.fb, this.customValidators, v, vId++)));
      let tId = 0;
      (row?.Tests ?? []).forEach((t) => tests.push(buildTestRow(this.fb, this.customValidators, t, tId++)));
      this.components.push(group);
    });
  }

  /**
   * Snapshot the per-row `touched` flags for all four grids, for `getDataToStore()`.
   *
   * A Components row's own flag deliberately ignores its three nested arrays: a FormGroup reports
   * `touched` when ANY descendant is, so `component.touched` would read true for a row the user never
   * went near just because one nested row was touched — and re-applying that would paint the parent
   * row's blank required Component field red. Each nested row keeps its own flag for the same reason.
   */
  private captureRowTouchedState(): BloodBankComponentRowTouched[] {
    const nestedFlags = (group: UntypedFormGroup, key: string): boolean[] =>
      ((group?.get(key) as UntypedFormArray)?.controls ?? []).map((row) => row.touched);

    return (this.components?.controls ?? []).map((control) => {
      const group = control as UntypedFormGroup;
      return {
        touched: Object.keys(group?.controls ?? {}).some(
          (key) => !NESTED_GRID_KEYS.includes(key) && group.get(key)?.touched
        ),
        reactions: nestedFlags(group, 'Reactions'),
        reviews: nestedFlags(group, 'Reviews'),
        tests: nestedFlags(group, 'Tests'),
      };
    });
  }

  /**
   * Re-apply the flags captured by `captureRowTouchedState()` after a pill restore.
   *
   * Runs on the restore path only, where the base class's `onAssignedField(fromStorage = true)` skips
   * its `markAsUntouched()` and `patchValue()` leaves touched state alone — so nothing downstream
   * undoes this. The parent row is touched control-by-control rather than with `markAllAsTouched()`,
   * which would recurse into the nested arrays and touch child rows whose own flag says otherwise.
   */
  private restoreRowTouchedState(flags?: BloodBankComponentRowTouched[]): void {
    const applyNested = (array: UntypedFormArray, nestedFlags?: boolean[]): void =>
      (array?.controls ?? []).forEach((row, index) => {
        if (nestedFlags?.[index]) row.markAllAsTouched();
      });

    (this.components?.controls ?? []).forEach((control, index) => {
      const rowFlags = flags?.[index];
      if (!rowFlags) return;
      const group = control as UntypedFormGroup;
      if (rowFlags.touched) {
        Object.keys(group?.controls ?? {}).forEach((key) => {
          if (!NESTED_GRID_KEYS.includes(key)) group.get(key)?.markAsTouched();
        });
      }
      applyNested(group.get('Reactions') as UntypedFormArray, rowFlags.reactions);
      applyNested(group.get('Reviews') as UntypedFormArray, rowFlags.reviews);
      applyNested(group.get('Tests') as UntypedFormArray, rowFlags.tests);
    });
  }

  /* -------- Secure comments -------- */
  public getSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.fetchSecure('BLOODBANK.ABSTRACT', (v) => (this.secureAbstract = v));
    this.fetchSecure('BLOODBANK.ACTION', (v) => (this.secureAction = v));
    this.fetchSecure('BLOODBANK.EPISODECOMMENTS', (v) => (this.secureComments = v));
    this.fetchSecure('BLOODBANK_COMPONENTS.COMPONENTCOMMENTS', (v) => (this.secureComponentComments = v));
    this.fetchSecure('BLOODBANK_COMPONENTS_REVIEWS.REVIEWCOMMENTS', (v) => (this.secureReviewComments = v));
  }

  private fetchSecure(fieldId: string, assign: (secured: boolean) => void): void {
    this.subSink.sink = this.coreService.getSecureComment(fieldId).subscribe({
      next: (response) => assign(response?.Secured ?? false),
      error: () => assign(false),
    });
  }

  /* -------- Save (D-18) -------- */
  /** saveForm — the saveAndClose boolean drives the four-place Save vs Save & close distinction. */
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

    // CF-021: Components grid must have at least one row. Check this explicitly since rowRequired()
    // was removed to avoid blocking the add button (grid's [disabled] check includes theForm?.invalid).
    const componentsEmpty = !this.components?.length;

    if (
      this.theForm.valid &&
      !componentsEmpty &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading
    ) {
      if (!this.theData?.PatientOID && this.patientOID) this.theData.PatientOID = this.patientOID;
      if (!this.theData?.EncounterOID && this.encounterOID) this.theData.EncounterOID = this.encounterOID;
      this.stripTransientKeys();
      this.saveData(saveAndClose);
    } else {
      this.documentGenerateSelected = null;
      if (componentsEmpty) {
        // Legacy message: "A response is required in the Component field." Focus the Components grid.
        this.openMessage(
          'Required Field',
          'A response is required in the Component field.',
          MessageIcon.warning,
          [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
        );
        this.formTabs.tabs[0].active = true; // Switch to General tab
      }
      // Two validation scopes: the grids (checkForFormArrays) and the plain tabs.
      // displayMessage:false on the first so only one toast fires.
      this.processInvalidSave(BloodBankTabs, false, this.getCurrentComponentForm, true);
      // Exclude the Components FormArray from the second (plain-tab) pass — it was covered above.
      const otherFields = Object.fromEntries(
        Object.entries(this.theForm.controls).filter(([key]) => key !== 'Components')
      );
      this.processInvalidSave(BloodBankTabs, true, otherFields);
    }
    this.spinner?.hide();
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
   * Strips the $C(4) secure-comment marker IRIS prepends on load — it must not reach the POST or the
   * ObjectScript setter throws a hard 500.
   *
   * Takes a COPY and MUST NOT mutate `this.theData` (AB#1735260). That marker is the only thing
   * distinguishing an unsaved new comment from persisted history: strip it and what remains
   * ("--- <date> by <user> ---\n<text>") is a well-formed *old* comment, which cm-comment's
   * createArray then renders as a dated, attributed, read-only history entry. This used to run
   * before the `theForm.valid` gate, so a REJECTED save laundered the user's still-invalid,
   * never-persisted text into history shape — it looked saved, and every further Save + pill switch
   * appended another bogus entry. Gating it on the save path alone is not enough: the same mutation
   * outlives a save that fails at the *server*, and nothing on that path is guaranteed to put the
   * marker back. Not mutating the live model removes the whole class.
   */
  private commentStrippedCopyOf(data: BloodBankEvent): BloodBankEvent {
    // JSON round-trip: `theData` is already JSON-persisted to session storage, and the payload is
    // JSON-serialised for the POST regardless, so this clone is lossless for anything the save sends.
    const copy = JSON.parse(JSON.stringify(data ?? {})) as BloodBankEvent;
    copy._Abstract = this.prepCommentForSave(copy?._Abstract) || '';
    copy.Action = this.prepCommentForSave(copy?.Action) || '';
    copy.EpisodeComments = this.prepCommentForSave(copy?.EpisodeComments) || '';
    copy?.Components?.forEach((component) => {
      component.ComponentComments = this.prepCommentForSave(component?.ComponentComments) || '';
      component?.Reviews?.forEach((review) => {
        review.ReviewComments = this.prepCommentForSave(review?.ReviewComments) || '';
      });
    });
    return copy;
  }

  /** Strip the grid-only 'isNew' / 'FieldID' keys from all four arrays before the POST. */
  private stripTransientKeys(): void {
    if (this.theData?.Components) {
      this.theData.Components = this.clearEmptyArrays(this.theData.Components, ['isNew', 'FieldID']);
      this.theData.Components?.forEach((component) => {
        if (component.Reactions) component.Reactions = this.clearEmptyArrays(component.Reactions, ['isNew', 'FieldID']);
        if (component.Reviews) component.Reviews = this.clearEmptyArrays(component.Reviews, ['isNew', 'FieldID']);
        if (component.Tests) component.Tests = this.clearEmptyArrays(component.Tests, ['isNew', 'FieldID']);
      });
    }
  }

  private buildSavePayload(): BloodBankExtendedScreenTuple {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
    }
    // Prefer the re-keyed OID over 0 once we have saved once (else the next Save duplicates the record).
    if (this.updatedEpisodeOID) this.theData.OID = this.updatedEpisodeOID;
    return {
      // Secure-comment markers are stripped on a copy — see commentStrippedCopyOf.
      Data: this.commentStrippedCopyOf(this.theData) as BloodBank,
      ExtScreenData: this.extScreenData,
      // No SaveOnly key — D-18. The stay-open vs close distinction is carried by which endpoint fires.
    };
  }

  private saveData(saveAndClose: boolean): void {
    // Document-list edits (row comments / attachments) are persisted through their own endpoint, not
    // through BloodSet — without these two the sidebar's typed comments are dropped on save
    // (quality-management.component.ts:1174-1175).
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    const payload = this.buildSavePayload();

    // AB#1732500 defect D: post the audit row BEFORE the save, not from handleSaveResponse. accessLogAdd
    // registers its POST on subSink (modulecomponent.ts:1195), which ngOnDestroy tears down (:857) — so on
    // Save & Close the navigation cancels the in-flight AddAccessLog (reporter's DevTools capture).
    // MUST stay after buildSavePayload(), which restores theData.OID from updatedEpisodeOID (:704) — read
    // it earlier and a second save logs Create again.
    //
    // Sibling precedent is split, so neither is copied wholesale: neonatal pre-fires only Create
    // (neonatal.component.ts:940-943) and leaves Modify in the response handler (:978); drug-therapy posts
    // both from the handler (drug-therapy.component.ts:710-714) and therefore still has defect D. Blood
    // Bank pre-fires BOTH because matrix rows 10-11 (existing record + Save & Close) require the Modify
    // row, and that is exactly the row navigation cancels.
    //
    // Accepted trade-off: setAccessLogAction stamps DataSaved true on Modify unconditionally
    // (accesslog.service.ts:89-95) and on Create once an AccessLogID exists to close against (:104-111),
    // so a save that subsequently FAILS leaves a row claiming DataSaved true. Not correctable from the
    // client without reintroducing defect D — a compensating post from the error handler is registered on
    // the same subSink and dies the same way. Tracked in the RCA's Open questions; the durable fix is
    // server-side, where BloodSet already knows the outcome.
    //
    // postAsNewEntry (the trailing true) makes each save its OWN audit row instead of an exit log closing
    // the load-time Access row: setAccessLogAction stamps this.AccessLogID onto a Create/Modify, and
    // legacy reads AccessLog.OID > 0 as "this call is from an exit point, OID is the corresponding ^MPLOG
    // lfn" (FormFunctions/General.vb:41-43), so matrix rows 3-6 and 9-11 (Access, Create, Modify[, Modify])
    // collapsed onto the one row. Member Relations is the form verified against that matrix and posts its
    // saves as entry rows (member-relations.component.ts:976, :1026-1031); this is the shared equivalent.
    this.accessLogAdd(
      this.theData?.OID ? AccessLogAction.Modify : AccessLogAction.Create,
      this.accessLog,
      this.functionCode,
      this.theData,
      undefined,
      true
    );

    const save$ = saveAndClose ? this.qmService.setBloodAndClose(payload) : this.qmService.setBlood(payload);
    this.subSink.sink = save$.subscribe({
      next: (response) => this.handleSaveResponse(response),
      error: () => {
        this.showSaveFailure();
        this.documentGenerateSelected = null;
      },
    });
  }

  /** Legacy's wording for a failed BloodSet (Blood.vb FormDataSave) — the double space is legacy's. */
  private showSaveFailure(): void {
    this.toastService.ErrorToast('There was a problem with the save.', 'Data was not saved.');
  }

  private handleSaveResponse(response: number): void {
    if (response > 0) {
      // Nothing should stay open once the data is persisted — collapse all four grids.
      this.collapseAllGridRows();
      // First-save OID re-key (mirror quality-management.component.ts:1180-1194) — highest-risk item.
      this.updatedEpisodeOID = response;
      this.moduleInfo = { ...this.moduleInfo, EpisodeOID: this.updatedEpisodeOID.toString() };
      this.cd.detectChanges(); // new form: EpisodeOID must update from 0
      // AB#1732500: the audit row is posted in saveData(), before the request — not here, where Save &
      // Close's navigation would cancel it. It also no longer uses the old hand-rolled `accessLogApi`,
      // which posted the bare `this.accessLog` (PatientOID 0, EncounterOID 0, FunctionCode null,
      // DataSaved false) instead of going through accessLogAdd/setAccessLogAction.
      if (this.theData.OID === 0) {
        this.episodeOID = response;
        this.theData.OID = response; // else the next plain Save duplicates the record
        this.rewriteURL();
      }
      this.AccessLogSaved = true;
      // The ONLY point at which a comment becomes persisted history, and therefore the only honest
      // place to raise this flag. Nothing else did: loadTheData sets it from the server response and
      // assignDataFromStorage carries it across a pill switch, so a comment first entered and saved
      // in THIS pill left it false — and the sidebar's "don't let an empty emit wipe existing
      // comments" guard (sidebar.component.ts:615) keys off it. Deriving it from the live form value
      // instead is what caused AB#1735260, so it must be re-derived here, post-save, not there.
      this.hasOldComments = !!this.theData?.EpisodeComments;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);

      // Row 5: stay-open blocks redirection (lock retained); Save & close redirects + releases the lock.
      this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, this.documentGenerateSelected);

      // Generate-documents branch shares the stay-open path — return early, do not double-reset.
      // The handshake is two-sided: cm-app-generate-documents emits isFormValid, we save, and then we
      // must call back into it to open the picker. Without this the flow ended at the save (mirrors
      // quality-management.component.ts:1237-1242).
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

      // Plain-Save re-pristine block (mirror avoidable-denied.component.ts:1063-1073).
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
      // BloodSet returned < 0 — surface the failure, do not silently succeed.
      this.showSaveFailure();
      this.documentGenerateSelected = null;
    }
  }

  /** rewriteURL re-keys the route + pill componentKey once the record's real EpisodeOID is known.
   * Mirrors drug-therapy.component.ts:918-935 (and the same re-key in quality-management.component.ts:1257,
   * avoidable-denied.component.ts:1200, risk-event.component.ts:1069).
   *
   * AB#1725123 / AB#1726100: Blood Bank is FeatureLevel.Episode, so its pill key is
   * `functionCode|patientOID|encounterOID|episodeOID` (care-management-functions.ts:276-278), built once in
   * beforeOnInit (modulecomponent.ts:1816) from the route's episodeOID. Blood Bank is launched from the
   * patient lookup at `FormLevel: 'Encounter'` (care-management-functions.ts:1573-1577), so that route value
   * is `0` for BOTH a new record and an existing one — BloodGet keys off the encounter alone (CF-024) and the
   * real OID only arrives with the payload. Blood Bank never re-keyed the pill afterwards, so it stayed
   * `BE|<pt>|<enc>|0` while the record had a real episode. Coming back from Patient Explorer, navigation.ts:163
   * looks the pill up by exact key using the record's *real* episodeOID, missed it, and fell through to
   * bloodBankLockCheck — a false "record locked" against the same user's own open record.
   *
   * Called from BOTH paths where the real OID first becomes known: loadTheData (existing record — the common
   * case, since the route always arrives with 0) and handleSaveResponse (first save of a new record).
   *
   * Fixed here at the source rather than by loosening the pill lookup to ignore episodeOID: that match is
   * shared by every Episode-level module, and modules like Microbiology legitimately hold several records
   * per patient/encounter, each its own pill — ignoring episodeOID made a second record switch to the first
   * record's pill instead of opening its own (AB#1726100). */
  private rewriteURL(): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    // episodeOID is the last route segment — GetRouteParams orders it
    // [baseRoute, functionCode, patientOID, encounterOID, episodeOID] (care-management-functions.ts:279-287).
    segments[segments.length - 1].path = this.episodeOID?.toString();
    const componentKey = `${this.functionCode}|${this.patientOID}|${this.encounterOID}|${this.episodeOID}`;
    // Keep the document sidebar's cache key aligned with the episodeOID the pill now carries — it was
    // computed with the route's placeholder 0 in ngOnInit (see storageKey above) and document-list keys
    // off the same tuple, so leaving it stale would split the cache across a pill restore.
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    const openItem = this.openItemsService.cmItemList?.OpenItems[this.footerItemIndex];
    if (openItem) {
      openItem.route = newUrl;
      openItem.componentKey = componentKey;
    }
    this.location.go(newUrl);
  }

  /** Clears the row-level isNew flag across all four FormArrays after a plain Save. */
  private updateFormIsNewStatus(): void {
    this.components?.controls?.forEach((component) => {
      component.get('isNew')?.setValue(false);
      NESTED_GRID_KEYS.forEach((key) => {
        (component.get(key) as UntypedFormArray)?.controls?.forEach((row) => row.get('isNew')?.setValue(false));
      });
    });
  }

  /** Document generation (CF-009) — arrives via validateForm with no argument (stay-open path). */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  public get getCurrentComponentForm() {
    return this.components?.at(this.selectedComponentIndex);
  }

  public onComponentSelected(index: number): void {
    this.selectedComponentIndex = index ?? 0;
  }

  private collapseAllGridRows(): void {
    this.componentsExpandedRow = { ID: this.componentsExpandedRow?.ID ?? -1, Status: false };
    this.reactionsExpandedRow = { ID: this.reactionsExpandedRow?.ID ?? -1, Status: false };
    this.testsExpandedRow = { ID: this.testsExpandedRow?.ID ?? -1, Status: false };
    this.reviewsExpandedRow = { ID: this.reviewsExpandedRow?.ID ?? -1, Status: false };
  }

  /** The General tab reports the Components grid's expand/collapse so it can be persisted. */
  public onComponentExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.componentsExpandedRow = status ?? { ID: -1, Status: false };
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

  /** Same, for each of the three child grids. */
  public onReactionExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.reactionsExpandedRow = status ?? { ID: -1, Status: false };
  }

  public onTestExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.testsExpandedRow = status ?? { ID: -1, Status: false };
  }

  public onReviewExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.reviewsExpandedRow = status ?? { ID: -1, Status: false };
  }

  /** Collapse block — keyed to the currently selected Components row. AB#1728762: no blocking modal
   * (that copied Avoidable/Denied Days' UX; the decided norm for Blood Bank is inline-only, matching
   * Certification/Document List) — force-surface the row's own inline errors instead, via the same
   * processInvalidSave() the Save path uses (sets submittedInvalid, which flows to the child tab through
   * the existing [submittedInvalid] binding — blood-bank.component.html:71). */
  public onCollapseAttempted(): void {
    if (this.getCurrentComponentForm?.invalid) {
      if (this.invalidTabAndFields?.clear) this.invalidTabAndFields.clear();
      this.processInvalidSave(BloodBankTabs, false, this.getCurrentComponentForm, true);
    }
  }

  /** Close on the read-only (inquiry) path — releases the lock and navigates to the return route. */
  public closeForm(): void {
    this.leavePage(this.theData, this.accessLog);
  }

  /** Comments button — mutually exclusive with the document sidebar, and a toggle (not a one-way open).
   * AB#1731252: `documentList` is disabled (not merely valid) in read-only/inquiry mode, and a disabled
   * control's `.valid` is false (status is DISABLED, not VALID) even though nothing is actually wrong —
   * so the old `!docCtrl.valid` guard silently blocked the sidebar from ever opening in that mode.
   * `.invalid` is false for a disabled control, so gating on `enabled && invalid` (mirrors
   * support-services-entry.component.ts:993-997) still blocks a genuinely invalid document comment in
   * edit mode without misfiring under disable(). */
  public toggleCommentSidebar(): void {
    const docCtrl = this.theForm?.get('documentList');
    if (docCtrl?.enabled && docCtrl?.invalid) return;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(!this.commentSidebarEnabled);
  }

  /** Force the comment sheet open on a pill restore where it was left open. */
  private openCommentSidebar(): void {
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarCommentService.setCommentSidebarStatus(true);
  }

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('BloodBank_BB');
  }

  /* -------- Pill storage -------- */
  public getDataToStore(): BloodBankStorageEntity {
    if (this.child) this.extScreenData = this.child.userFieldsData();
    this.updateModelFromForm();
    // Read the document-list's own session cache: it writes `invalidPage` when a document comment
    // holds an invalid character (document-list.component.ts:869). Persisting that lets the pill
    // revisit reopen the sidebar on the unresolved error (parity with avoidable-denied:672).
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      updatedEpisodeOID: this.updatedEpisodeOID,
      expandedRowIndex: this.selectedComponentIndex,
      // Captured because growComponentArrays() rebuilds all four arrays untouched on restore, which
      // would otherwise wipe the red state a failed Save had already put on screen (interface docs).
      componentsRowTouched: this.captureRowTouchedState(),
      componentsExpandedRow: this.componentsExpandedRow,
      reactionsExpandedRow: this.reactionsExpandedRow,
      testsExpandedRow: this.testsExpandedRow,
      reviewsExpandedRow: this.reviewsExpandedRow,
      activeTabIndex: this.activeTabIndex,
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.updatedEpisodeOID ? this.updatedEpisodeOID : this.episodeOID,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      secureAction: this.secureAction,
      secureComments: this.secureComments,
      secureComponentComments: this.secureComponentComments,
      secureReviewComments: this.secureReviewComments,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentSidebarState: this.lastDocumentStatus,
      lastCommentSidebarState: this.lastCommentSidebarState,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      hasOldComments: this.hasOldComments,
    } as BloodBankStorageEntity;
  }

  /**
   * Re-point the Components grid (and the three grids nested in the open component) at their first
   * INVALID row, after a pill restore has rebuilt the FormArrays.
   *
   * The restored `*ExpandedRow` values cover a row the user left open and VALID — that expansion reaches
   * this component through the grid's own emission and is persisted. They do NOT cover a row left open
   * and INVALID: `isExpandInError` (general-tab.component.ts) opens such a row through a shared-grid
   * path that reports nothing back, so there was never anything to persist and the rebuilt grid came
   * back collapsed on the offending row.
   *
   * Derived here rather than fixed in the shared grid, mirroring Microbiology's organisms tab
   * (organisms-tab.component.ts populateOrganisms) — which is why that module, on the same
   * `isExpandInError` chrome, never showed this bug and never needed a change to cm-app-grid.
   *
   * Only overrides when a row IS invalid, so a restored valid-row expansion is never clobbered.
   */
  private deriveExpandedRowsFromInvalid(): void {
    const firstInvalidRow = (array: UntypedFormArray): number =>
      (array?.controls ?? []).findIndex((row) => row.invalid);

    const componentRow = firstInvalidRow(this.components);
    if (componentRow < 0) return;
    this.componentsExpandedRow = { ID: componentRow, Status: true };
    this.selectedComponentIndex = componentRow;

    // A component group is invalid when any of its own controls OR any nested row is — so walk into the
    // open row and open the offending nested row too, or the user lands on a component whose error is
    // hidden one level down.
    const openComponent = this.components?.at(componentRow) as UntypedFormGroup;
    const reactionRow = firstInvalidRow(openComponent?.get('Reactions') as UntypedFormArray);
    if (reactionRow >= 0) this.reactionsExpandedRow = { ID: reactionRow, Status: true };
    const testRow = firstInvalidRow(openComponent?.get('Tests') as UntypedFormArray);
    if (testRow >= 0) this.testsExpandedRow = { ID: testRow, Status: true };
    const reviewRow = firstInvalidRow(openComponent?.get('Reviews') as UntypedFormArray);
    if (reviewRow >= 0) this.reviewsExpandedRow = { ID: reviewRow, Status: true };
  }

  protected assignDataFromStorage(storedData: BloodBankStorageEntity): void {
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.updatedEpisodeOID = storedData.updatedEpisodeOID;
      this.selectedComponentIndex = storedData.expandedRowIndex ?? 0;
      this.componentsExpandedRow = storedData.componentsExpandedRow ?? { ID: -1, Status: false };
      this.reactionsExpandedRow = storedData.reactionsExpandedRow ?? { ID: -1, Status: false };
      this.testsExpandedRow = storedData.testsExpandedRow ?? { ID: -1, Status: false };
      this.reviewsExpandedRow = storedData.reviewsExpandedRow ?? { ID: -1, Status: false };
      this.activeTabIndex = storedData.activeTabIndex ?? 0;
      this.secureOverride = storedData.secureOverride;
      this.secureAbstract = storedData.secureAbstract;
      this.secureAction = storedData.secureAction;
      this.secureComments = storedData.secureComments;
      this.secureComponentComments = storedData.secureComponentComments;
      this.secureReviewComments = storedData.secureReviewComments;
      // Read-only has to survive a pill revisit. loadTheData() — and therefore the isInquiryMode seed
      // and applyInquiryMode() — does NOT re-run on this path (beforeOnInit only loads when theData is
      // absent, modulecomponent.ts:1866), so without restoring the persisted flag a BI pill would come
      // back fully editable. getDataToStore already writes it (see isInquiryMode below).
      this.isInquiryMode = storedData.isInquiryMode ?? false;
      this.lastCommentSidebarState = storedData.lastCommentSidebarState ?? false;
      if (this.extScreenData?.RootField) this.loadedUserFields = true;
    }
    // Document sidebar restore (parity with avoidable-denied:729-730 / focus-entry:482-484): seed the
    // flags so ngAfterViewInit reopens the panel when the user left it open OR a document comment is
    // still invalid (returning them to the unresolved validation error). The actual reopen is deferred
    // to ngAfterViewInit — the persistent sidebar host isn't subscribed yet at this point in ngOnInit,
    // and it only re-renders on a false→true transition after the panel has laid out.
    // `sidebarEnabled` is the base-class document flag.
    this.sidebarEnabled = storedData?.documentSidebarState ?? false;
    this.isInvalidDocSidebar = storedData?.isInvalidDocSidebar ?? false;
    if (this.isInvalidDocSidebar) {
      this.sidebarEnabled = true;
    }
    this.hasOldComments = storedData?.hasOldComments ?? !!this.theData?.EpisodeComments;
    this.growComponentArrays(this.theData?.Components);
    this.restoreRowTouchedState(storedData?.componentsRowTouched);
    this.deriveExpandedRowsFromInvalid();
    if (this.lastCommentSidebarState) this.openCommentSidebar();
    // AFTER growComponentArrays, never before: pushing an enabled FormGroup into a disabled FormArray
    // re-enables the array (a group is DISABLED only while *all* its children are), so disabling first
    // would be undone row by row. Same reason applyInquiryMode() runs post-grow on the fresh-load path.
    if (this.isInquiryMode) {
      this.theForm.disable({ emitEvent: false });
    }
    this.spinner?.hide();
  }
}

