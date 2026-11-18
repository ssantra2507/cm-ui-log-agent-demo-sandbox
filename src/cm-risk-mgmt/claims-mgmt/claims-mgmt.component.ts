import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { AccessLogAction, EpisodeLUResults, EpisodeLUResultsEpisode, MidasFunctions, MultipleDictLookupResults, PatLUResultsEncounter, PatLUResultsPatient, ReporTrackDocumentListQuery } from 'projects/cm-midas-api';
import { EMPTY, Observable, of, timer } from 'rxjs';
import { filter, map, mergeMap, switchMap, take, tap } from 'rxjs/operators';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Navigation } from 'src/cm-core/classes/navigation';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { ClaimsManagementEvent, ClaimsMgmtStorageEntity, ClaimsMgmtTabs, ClaimsTabHeaders, GetClaimsMgmtTabReference } from 'src/cm-model/claims-mgmt';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';
import { ModuleInfo } from 'src/cm-model/documen-generate';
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
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { ClaimsMgmtService } from 'src/cm-services/claims-mgmt/claims-mgmt.service';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgxSpinnerModule } from 'ngx-spinner';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { RiskMgmtHeaderComponent } from '../header/header.component';
import { ClaimsGeneralComponent } from './general/general.component';
import { ClaimsFinancialStatusComponent } from './financial-status/financial-status.component';
import { ClaimsCoDefendantsMergedGridComponent } from './grids/codefendants-merged-grid.component';
import { ClaimsExpenseGridComponent } from './grids/expense-grid.component';
import { ClaimsAccordionGridComponent } from './grids/accordion-grid.component';
import { ClaimsMgmtTestIds } from './claims-mgmt.testids';

/** Claims Management component — multi-tab professional-liability claims form.
 * Mirrors the structure of the Patient Relations / Risk Event components and reuses ModuleComponent
 * for lock handling, access logging, inquiry-mode gating, and save/cancel plumbing.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-mgmt',
  templateUrl: './claims-mgmt.component.html',
  styleUrls: ['./claims-mgmt.component.scss'],
  // Required: Alloy <sympl-tabs> web components need ViewEncapsulation.None for ::ng-deep styling.
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    RiskMgmtHeaderComponent,
    SelectFirstInvalidDirective,
    ClaimsGeneralComponent,
    ClaimsFinancialStatusComponent,
    ClaimsCoDefendantsMergedGridComponent,
    ClaimsExpenseGridComponent,
    ClaimsAccordionGridComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsMgmtComponent
  extends ModuleComponent<ClaimsManagementEvent, ClaimsMgmtStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = ClaimsMgmtTestIds;

  @ViewChild(RiskMgmtHeaderComponent) generateDocumentsComponent!: RiskMgmtHeaderComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;

  /** Expose the tab-headers enum for the template. */
  readonly TabHeaders = ClaimsTabHeaders;
  /** Selected tab index (1-based, matches Alloy tabs event.detail.index + 1). */
  public selectedTabIndex: number = 1;

  /** Claims Management data model */
  claimsModel: ClaimsManagementEvent;
  /** Claims Management reactive form */
  claimsForm = this.getDefaultClaimsForm();
  /** Claims Management event loaded from the API */
  claimsEvent: ClaimsManagementEvent;
  /** Site param "CLAIMS CLOSED DATE RESETS RESERVES TO 0 ?  (Y/<N>)", read once in wireSummaryTotals(). */
  private closedDateResetsReserves = false;

  public moduleInfo: ModuleInfo;
  functionCodeDocumentList: MidasFunctions;
  public valueData: ReporTrackDocumentListQuery;
  public documentGenerateSelected: string = null;
  /** Document-list side panel state. Deliberately separate from the inherited `sidebarEnabled`, which
   *  the Comments panel owns — sharing one flag leaves the other panel's link stale (AB#1711880). */
  public isDocumentSidebarEnabled = false;
  private lastDocumentStatus = false;
  /** Site param "CLAIMS CLOSED DATE RESETS RESERVES TO 0" — set once by wireSummaryTotals() and read
   * by recalcSummaryTotals() (AB#1722250). */
  private resetReservesOnClose = false;

  /** Dictionaries used by the grids */
  attorneys: DictLookupAndLookupResults;
  lawFirms: DictLookupAndLookupResults;
  allegationsDict: DictLookupAndLookupResults;
  expenseItems: DictLookupAndLookupResults;
  expenseSources: DictLookupAndLookupResults;
  locations: DictLookupAndLookupResults;
  departments: DictLookupAndLookupResults;

  /** Non patient parameter from the route */
  nonPatientNameParam = null as string;
  /** Workers' Comp episode this claim was launched from (query param; 0 when opened normally). Set only
   *  when Workers' Compensation traversed here via its Add/Edit Claim button — see ngOnInit/finishSave. */
  workersCompOID = 0;
  /** SaveOnly flag (1 = save, 0 = save and close). Note: ClaimsMgmtSet ignores SaveOnly server-side. */
  saveOnly = 0;
  /** Secure-comment flags — one per comment field, keyed on its own Secure Comment Maintenance entry.
   * Legacy derives the entry name by reflection as `<ServerClasses class>.<field>` (MGrid/LoadFunctions.vb
   * SecureCommentsNew), so every comment field is configured independently — resolved in getSecureComments(). */
  secureAbstract = false;
  secureLegalStatus = false;
  secureClaimComments = false;
  secureInterviewNotes = false;
  secureReferralReason = false;
  secureReferralComments = false;
  secureProviderNotes = false;
  secureOtherNotes = false;
  /** Set true once afterUserFieldsLoaded fires — gates the @if that renders cm-tab-user-fields */
  loadedUserFields = false;
  /** True once the User Fields tab has been activated and deferred render triggered */
  renderedUF = false;
  /** Restored from pill storage — true if UF was previously rendered */
  storedRenderedUf: boolean;
  /** Whether any top-level extended-screen field is mandatory and empty */
  hasMandatory: boolean;
  /** Whether any user-field rule marks a field as mandatory */
  hasMandatoryUserFields: boolean;
  /** Drives the invalid-tab highlight for User Fields */
  isInvalidUF = false;

  /** True once the form has a saved general comment (drives the "has old comments" drawer hint). */
  hasOldComments = false;

  /** Triggers focus navigation to the first invalid field after a failed save attempt. */
  public focusInvalidField: boolean = false;

  /** Reacts to coreService.countOfDocument being flipped after a document delete (see commonEffect
   *  in ModuleComponent) so the "Document list (N)" tab label updates without a form reopen. */
  public countEffect: EffectRef;

  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private claimsService: ClaimsMgmtService,
    private riskEventService: RiskEventService,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    private dictionaryService: DictionaryService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accessLogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected rulesService: RulesService,
    protected uiControlComponentService: UIControlComponentService,
    protected toastService: ToastNotificationService,
    public modalRef: BsModalRef,
    private encounterService: EncounterService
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
      accessLogService,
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
    this.navStartEventSubscribe();
    this.countEffect = effect(() => {
      this.commonEffect();
    });
  }

  /** Initialize the component from the route parameters and load the claim. */
  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.nonPatientNameParam = this.route.snapshot.paramMap.get('NonPatientName');
    // Workers' Compensation traverses here to add/edit the claim linked to a WC episode (legacy's
    // WKCPEtoCME round trip) and passes its episode OID as a query param; once the claim is saved we
    // link the two back together in finishSave (ClaimsMgmt.vb:4198-4207).
    this.workersCompOID = Number(this.route.snapshot.queryParamMap.get('workersCompOID')) || 0;
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    this.moduleInfo = {
      functionCode: this.functionCode,
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: this.functionCodeDocumentList,
      EncounterOID: this.encounterOID,
      NonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
      FocusOID: null,
    };
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.uiControlComponentService.GenericUF.next(true);
    this.claimsForm = this.getDefaultClaimsForm();
    this.claimsModel = {};
    this.countOfList();
    if (!this.claimsForm.get('documentList')) {
      this.claimsForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.loadLocalDictionaries();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      NonPatientNameParam: this.route.snapshot.paramMap.get('NonPatientName'),
    });

    this.getSecureComments();

    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.claimsEvent) {
      this.getClaimsFromDB();
    }
  }

  /** AfterViewInit hands the form + data to the base class. */
  ngAfterViewInit(): void {
    super.ngAfterViewInit(this.claimsForm, this.claimsEvent);
  }

  ngOnDestroy(): void {
    this.lastDocumentStatus = this.isDocumentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    // Reset the document panel too, or a newly opened form inherits this one's open state (AB#1711880).
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDocumentSidebarEnabled = false;
    this.countEffect.destroy();
    super.ngOnDestroy();
  }

  /** Override to handle Alloy sympl-tabs event format and User Fields deferred rendering. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override onTabSelect(event: any): void {
    super.onTabSelect(event);
    this.selectedTabIndex = (event?.detail?.index ?? 0) + 1;
    if (event?.detail?.name === ClaimsTabHeaders.UserFields) {
      this.loadUFOnSelect(event);
    }
  }

  /** Returns the 1-based index of the first tab with validation errors, for pill-restore navigation. */
  private getFirstInvalidTabIndex(): number {
    const tabs = Object.keys(ClaimsTabHeaders).filter(
      tab => this.patientOID === 0 || tab !== 'NonPatient'
    );
    const index = tabs.findIndex(tab =>
      this.invalidTabAndFields.has(tab)
    );
    return index >= 0 ? index + 1 : -1;
  }

  /** Get patient demographics for the footer / header. */
  getPatientFromDB() {
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
        this.patient.Info.EpisodeOID = Number(this.episodeOID);
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          if (this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          encStartDate = this.patient.Info.EncStartDate ?? '';
          encType = this.patient.Info.EncType ?? '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
        // Patient name is now available — apply the new-patient-claim Plaintiff default
        // (legacy ClaimsMgmt.vb:4070-4073). Safe if the claim hasn't loaded yet: the helper
        // re-runs from afterUserFieldsLoaded and only fills when Plaintiff is still empty.
        this.defaultPlaintiffIfEmpty();
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Defaults the Plaintiff field to match the legacy load-time rules (ClaimsMgmt.vb:4054-4073).
   *  Only ever fills when Plaintiff is empty — never overwrites a saved value:
   *  - Non-patient claim (patientOID === 0): fill with the non-patient name on every load (new or existing).
   *  - New patient claim (OID === 0): fill with the patient demographic name.
   *  Invoked from both afterUserFieldsLoaded (non-patient name / claim ready) and getPatientFromDB
   *  (patient name ready); the empty-guard makes it idempotent across whichever resolves last. */
  private defaultPlaintiffIfEmpty(): void {
    const plaintiff = this.claimsForm?.get('Plaintiff');
    if (!plaintiff || plaintiff.value) {
      return;
    }
    if (this.patientOID === 0) {
      const nonPatientName = this.claimsEvent?.NonPTName || this.nonPatientNameParam;
      if (nonPatientName && nonPatientName !== '0') {
        plaintiff.setValue(nonPatientName);
      }
    } else if (this.claimsEvent?.OID === 0 && this.patient?.Info?.Name) {
      plaintiff.setValue(this.patient.Info.Name);
    }
  }

  /** Load the Claims Management record from the API. */
  getClaimsFromDB(): void {
    this.subSink.sink = this.claimsService
      .getClaims(this.encounterOID, this.episodeOID, this.functionCode, this.nonPatientNameParam || '0')
      .subscribe(
        (response) => {
          this.claimsEvent = response.Data;
          this.theData = this.claimsEvent;
          const ext = response.ExtScreenData;
          if (ext?.RootField) {
            this.extScreenData = { ...ext };
            this.loadedUserFields = true;
          }
          this.claimsEvent.ExtScreen = response.ExtScreenData;
          this.extScreenData = response.ExtScreenData;
          this.assignFields();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** onAssignedField sets up inquiry mode after the data loads. */
  protected onAssignedField(): void {
    this.handleNonPatientFields();
    this.setInquiryMode(this.claimsEvent, 'CMI', 'CME', this.claimsForm, 'Claims Management - Read-Only');
    // Must run after setInquiryMode — in entry mode that calls claimsForm.enable(), which would
    // otherwise re-enable Facility.
    this.applyFacilityReadOnly();
  }

  /** afterUserFieldsLoaded patches the form arrays once the data + user fields are loaded. */
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.hydrateClaims();
    // API model uses Sex/Occupation; form uses NonPTSex/NonPTOccupation to match the shared non-patient component.
    this.claimsForm.patchValue({
      ...this.claimsEvent,
      NonPTSex: this.claimsEvent.Sex,
      NonPTOccupation: this.claimsEvent.Occupation,
    });

    if (this.claimsForm.get('Facility')?.value === this.claimsEvent.Facility) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }

    // Default the Plaintiff field (legacy ClaimsMgmt.vb:4054-4073). The non-patient name is known
    // here; the patient name arrives on the separate getPatientFromDB call, which also invokes this
    // helper — the empty-guard makes running from both paths safe regardless of which resolves first.
    this.defaultPlaintiffIfEmpty();

    // AB#1715298: wireSummaryTotals() below writes AmtExpendedTotal/IndemnityReserveCurrent/
    // ExpenseReserveCurrent via setValue(), which — despite { emitEvent: false } — still marks the
    // form dirty (see recalcSummaryTotals()). setFormStatus() must run LAST so its markAsPristine()
    // is the final word on load, not overwritten by the recompute that follows it.
    this.wireSummaryTotals();
    this.setFormStatus();
    this.wireCrossFieldDateRevalidation();
    this.registerForSidebarComments();
    this.registerForSidebarDocument();
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.claimsEvent);
    }
  }

  /** Resolve the secure flag for every comment field on the form, plus the ESCM override.
   * Each entry name matches what legacy derives by reflection (`<ServerClasses class>.<field>` —
   * MGrid/LoadFunctions.vb:1551 SecureCommentsNew) so Secure Comment Maintenance drives both apps
   * off the same key. CoreService caches per name for the session, mirroring legacy's
   * ServerFactory.CommentStatusGet cache. */
  public getSecureComments(): void {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    const fields: { name: string; apply: (secured: boolean) => void }[] = [
      { name: 'CLAIMSMANAGEMENT.ABSTRACT', apply: (s) => (this.secureAbstract = s) },
      { name: 'CLAIMSMANAGEMENT.LEGALSTATUS', apply: (s) => (this.secureLegalStatus = s) },
      { name: 'CLAIMSMANAGEMENT.COMMENTS', apply: (s) => (this.secureClaimComments = s) },
      { name: 'CLAIMSMANAGEMENT_INTERVIEWS.INTERVIEWNOTES', apply: (s) => (this.secureInterviewNotes = s) },
      { name: 'CLAIMSMANAGEMENT_REFERRALS.REASON', apply: (s) => (this.secureReferralReason = s) },
      { name: 'CLAIMSMANAGEMENT_REFERRALS.COMMENTS', apply: (s) => (this.secureReferralComments = s) },
      { name: 'CLAIMSMANAGEMENT_DEFENDANTSPROVIDER.NOTES', apply: (s) => (this.secureProviderNotes = s) },
      { name: 'CLAIMSMANAGEMENT_DEFENDANTSOTHER.NOTES', apply: (s) => (this.secureOtherNotes = s) },
    ];

    fields.forEach((field) => {
      this.subSink.sink = this.coreService?.getSecureComment(field.name).subscribe({
        next: (response) => field.apply(response?.Secured ?? false),
        error: (err) => console.log(err),
      });
    });
  }

  /** Registers this form with the app-wide Comments side panel (D6). The legacy general-comments
   * field (`Comments`) maps to the drawer; opening the drawer pushes the current value in and typed
   * changes flow back into the form control. Mirrors risk-event/certification's registerForSidebarComments. */
  public registerForSidebarComments(): void {
    if (this.claimsForm?.get('Comments')?.value) {
      this.hasOldComments = true;
    }
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .subscribe((status: boolean) => {
        this.sidebarEnabled = status;
        if (this.sidebarEnabled) {
          this.sidebarCommentService.setCommentDetails({
            isSecure: this.secureClaimComments,
            commentsData: this.claimsForm?.get('Comments')?.value,
            overrideSecure: this.secureOverride,
            id: 'sidebarComment',
            inSidebar: true,
            showNewCommentLabel: true,
            isInquiryMode: this.isInquiryMode,
            hasOldComments: this.hasOldComments,
            label: 'Comments',
          } as CommentsObj);
        }
      });

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.claimsForm?.get('Comments')?.patchValue(commentsData);
        this.claimsForm?.get('Comments')?.markAsDirty();
      });
  }

  /** Registers this form with the app-wide Document list side panel (AB#1711880).
   *
   * Overrides ModuleComponent.registerForSidebarDocument because the base payload can only carry an
   * OID as `formOID`, and the shared document-list grid queries `formOID` as **FocusOID** — a Focus
   * study key (legacy ReporTrack_DocumentListQuery, Globals/ServerClasses.vb:5566), not an episode.
   * Passing the episode OID there filtered the list to nothing while the count query (FocusOID: null)
   * still matched, which is what produced "Document list (3)" over an empty grid. The episode OID must
   * travel as `episodeOID`; `formOID` stays null. Mirrors quality-management / patient-relations.
   *
   * `functionCodeDocumentList` (not `functionCode`) is deliberate: documents are stored against the
   * entry code, so an inquiry launch must query with the translated edit code — the same field the
   * count query uses, so count and list can never disagree. */
  public registerForSidebarDocument(): void {
    const reopenPanel = this.isDocumentSidebarEnabled;
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.isDocumentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.claimsForm?.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              nonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
    if (reopenPanel) {
      this.sidebarCommentService.setDocumentSidebarStatus(true);
    }
  }

  /** Opens/closes the app-wide Document list side panel from the header link (AB#1711880).
   *
   * Overrides the base toggle so the document panel tracks its own `isDocumentSidebarEnabled` flag
   * rather than the shared `sidebarEnabled` the Comments panel uses — otherwise closing one panel
   * leaves the other's flag stale and its link stops responding. Mirrors patient-relations. */
  toggleDocumentSidebar(): void {
    const docCtrl = this.claimsForm?.get('documentList');
    if (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) {
      return;
    }
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.isDocumentSidebarEnabled);
  }

  /** Opens/closes the app-wide Comments side panel from the header "Comments" link (D6). */
  toggleCommentSidebar(): void {
    if (this.isDocumentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }

  /** Recomputes the readonly footer summary fields (total expenses + current reserves) live
   * as the Expenses / Reserve History grids change. Mirrors legacy SumColumn roll-ups.
   * Also wires the close-date reserve-reset behavior (site param "CLAIMS CLOSED DATE RESETS RESERVES TO 0").
   *
   * The reset check itself lives in recalcSummaryTotals(), not here: the reserve fields must come
   * out to 0.00 whenever the claim is already closed, including right after reopening a saved claim
   * where DateSuitClaimClosed already has a value and its valueChanges won't fire on load. Deciding
   * the reset only from a valueChanges subscription — as this used to — meant the site-param
   * subscription's recompute() call would run before that value existed, then a later grid-driven
   * recompute() would overwrite the reserves with the non-zero history sum. */
  private wireSummaryTotals(): void {
    const recompute = () => this.recalcSummaryTotals();
    ['Expenses', 'IndemnityReserveHistory', 'ExpenseReserveHistory', 'DateSuitClaimClosed'].forEach((name) => {
      this.subSink.sink = this.claimsForm.get(name).valueChanges.subscribe(recompute);
    });

    this.subSink.sink = this.coreService
      .getSiteParameter('CLAIMS CLOSED DATE RESETS RESERVES TO 0 ?  (Y/<N>)')
      .pipe(map((v: string) => v?.trim().toUpperCase() === 'Y'))
      .subscribe((resetsReserves) => {
        this.closedDateResetsReserves = resetsReserves;
        recompute();
      });
  }

  /** Re-validates the peer dates whenever one of the cross-validated dates changes (AB#1710510,
   * AB#1710517). The control-level notBefore/notAfterOtherDateValidator reads its peer via
   * `control.parent.get(...)`, so it only re-runs when its OWN control changes — editing one date
   * would otherwise leave a now-stale error (or a now-stale clean state) on the other. Legacy checks
   * every pair from both ends (ClaimsMgmt.vb:4495-4610), so both fields must reflect a violation.
   *
   * `emitEvent: false` on the peer updates is required: without it each re-validation would re-enter
   * this handler (infinite loop) and would also re-trigger the reserve-reset subscription that
   * wireSummaryTotals() attaches to DateSuitClaimClosed's valueChanges.
   *
   * The `.get(name)` calls are deliberately NOT null-guarded. All five controls are declared
   * unconditionally in getDefaultClaimsForm() below and are never removed or disabled-out of the
   * group, so `get` cannot return null here; the form is also built before this method runs
   * (afterUserFieldsLoaded). Adding `?.` would silently swallow a genuinely broken form — a renamed
   * or deleted date control should surface loudly rather than quietly stop cross-validating, which
   * is the very class of defect AB#1710510/AB#1710517 were. This matches wireSummaryTotals() above,
   * which reads the same controls unguarded.
   */
  private wireCrossFieldDateRevalidation(): void {
    const crossValidatedDates = ['DateEntered', 'DateOfEvent', 'DateSuitFiled', 'DateSuitServed', 'DateSuitClaimClosed'];
    crossValidatedDates.forEach((name) => {
      this.subSink.sink = this.claimsForm.get(name).valueChanges.subscribe(() => {
        crossValidatedDates
          .filter((peer) => peer !== name)
          .forEach((peer) => this.claimsForm.get(peer).updateValueAndValidity({ emitEvent: false }));
      });
    });
  }

  /** Sums numeric grid amounts into AmtExpendedTotal, IndemnityReserveCurrent, ExpenseReserveCurrent,
   * then applies the close-date reserve reset (site param "CLAIMS CLOSED DATE RESETS RESERVES TO 0")
   * as the final step so it always wins over the grid-driven recompute above (AB#1722250). */
  private recalcSummaryTotals(): void {
    const expenses = this.getArray('Expenses');
    let expenseTotal = 0;
    expenses.controls.forEach((_row, i) => {
      this.getExpenseDetails(i)?.controls.forEach((d) => {
        expenseTotal += this.toNumber((d as UntypedFormGroup).get('AmtExpendedItem')?.value);
      });
    });
    const indemnity = this.sumColumn('IndemnityReserveHistory', 'IndemnityReserveAmount');
    const expenseReserve = this.sumColumn('ExpenseReserveHistory', 'ExpenseReserveHistory');

    const dateClosedControl = this.claimsForm.get('DateSuitClaimClosed');
    const resetReservesToZero = this.closedDateResetsReserves && !!dateClosedControl.value && dateClosedControl.valid;

    this.claimsForm.get('AmtExpendedTotal').setValue(this.formatAmount(expenseTotal), { emitEvent: false });
    this.claimsForm.get('IndemnityReserveCurrent').setValue(resetReservesToZero ? '0.00' : this.formatAmount(indemnity), { emitEvent: false });
    this.claimsForm.get('ExpenseReserveCurrent').setValue(resetReservesToZero ? '0.00' : this.formatAmount(expenseReserve), { emitEvent: false });
  }

  /** Sums one numeric column across a named form array, ignoring non-numeric cells. */
  private sumColumn(arrayName: string, prop: string): number {
    return this.getArray(arrayName).controls.reduce(
      (acc, row) => acc + this.toNumber((row as UntypedFormGroup).get(prop)?.value),
      0
    );
  }

  /** Parses a possibly-formatted amount string to a number (0 when non-numeric). */
  private toNumber(value: unknown): number {
    const n = parseFloat(String(value ?? '').replace(/,/g, ''));
    return isNaN(n) ? 0 : n;
  }

  /** Formats a numeric amount with thousands separators and 2 decimals (#,##0.00). */
  private formatAmount(amount: number): string {
    return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /** Defaults the nested collections so the form arrays can be populated. */
  private hydrateClaims(): void {
    this.claimsModel = this.claimsEvent;
    this.claimsModel.Expenses = this.claimsModel.Expenses ?? [];
    this.claimsModel.IndemnityReserveHistory = this.claimsModel.IndemnityReserveHistory ?? [];
    this.claimsModel.ExpenseReserveHistory = this.claimsModel.ExpenseReserveHistory ?? [];
    this.claimsModel.Interviews = this.claimsModel.Interviews ?? [];
    this.claimsModel.Referrals = this.claimsModel.Referrals ?? [];
    this.claimsModel.DefendantsProvider = this.claimsModel.DefendantsProvider ?? [];
    this.claimsModel.DefendantsOther = this.claimsModel.DefendantsOther ?? [];
    this.claimsModel.Allegations = this.claimsModel.Allegations ?? [];
    this.claimsModel.PlaintiffAttorneys = this.claimsModel.PlaintiffAttorneys ?? [];
    this.claimsModel.HospitalAttorneys = this.claimsModel.HospitalAttorneys ?? [];
    this.claimsModel.Deposition = this.claimsModel.Deposition ?? [];
    this.claimsModel.Trial = this.claimsModel.Trial ?? [];
    this.claimsModel.Files = this.claimsModel.Files ?? [];

    this.pushRows('Expenses', this.claimsModel.Expenses.length, () => this.buildExpenseRow());
    this.hydrateExpenseDetails();
    this.pushRows('IndemnityReserveHistory', this.claimsModel.IndemnityReserveHistory.length, () => this.buildIndemnityReserveRow());
    this.pushRows('ExpenseReserveHistory', this.claimsModel.ExpenseReserveHistory.length, () => this.buildExpenseReserveRow());
    this.pushRows('Interviews', this.claimsModel.Interviews.length, () => this.buildInterviewRow());
    this.pushRows('Referrals', this.claimsModel.Referrals.length, () => this.buildReferralRow());
    this.pushRows('DefendantsProvider', this.claimsModel.DefendantsProvider.length, () => this.buildProviderDefendantRow());
    this.pushRows('DefendantsOther', this.claimsModel.DefendantsOther.length, () => this.buildOtherDefendantRow());
    this.pushRows('Allegations', this.claimsModel.Allegations.length, () => this.buildAllegationRow());
    this.pushRows('PlaintiffAttorneys', this.claimsModel.PlaintiffAttorneys.length, () => this.buildPlaintiffAttorneyRow());
    this.pushRows('HospitalAttorneys', this.claimsModel.HospitalAttorneys.length, () => this.buildHospitalAttorneyRow());
    this.pushRows('Deposition', this.claimsModel.Deposition.length, () => this.buildDepositionRow());
    this.pushRows('Trial', this.claimsModel.Trial.length, () => this.buildTrialRow());

    // Files placeholders so patchValue() hydrates existing attachments (mirrors employee-health pattern).
    // Episode-level Files array + per-row Files for the collections whose API models carry Files.
    this.pushFilePlaceholders(this.getArray('Files'), this.claimsModel.Files.length);
    this.hydrateRowFiles('Interviews', this.claimsModel.Interviews);
    this.hydrateRowFiles('DefendantsProvider', this.claimsModel.DefendantsProvider);
    this.hydrateRowFiles('DefendantsOther', this.claimsModel.DefendantsOther);
    this.hydrateRowFiles('Allegations', this.claimsModel.Allegations);
  }

  /** Push blank { File } placeholders so patchValue() can hydrate saved attachments. */
  private pushFilePlaceholders(filesArray: UntypedFormArray, count: number): void {
    for (let i = 0; i < count; i++) {
      filesArray.push(this.fb.group({ File: this.emptyDictEntry }));
    }
  }

  /** Add per-row Files placeholders for an accordion grid, matching each row's saved file count. */
  private hydrateRowFiles(arrayName: string, rows: Array<{ Files?: unknown[] }>): void {
    const fa = this.getArray(arrayName);
    (rows ?? []).forEach((row, i) => {
      const rowFiles = fa.at(i)?.get('Files') as UntypedFormArray;
      if (rowFiles) {
        this.pushFilePlaceholders(rowFiles, row?.Files?.length ?? 0);
      }
    });
  }

  /** pushRows appends count empty rows to the named form array using the supplied row builder. */
  private pushRows(arrayName: string, count: number, builder: () => UntypedFormGroup): void {
    const fa = this.claimsForm.get(arrayName) as UntypedFormArray;
    for (let i = 0; i < count; i++) {
      fa.push(builder());
    }
  }

  /** Populates each expense row's AmtExpended detail form array from the loaded model, including
   *  each detail row's own Files placeholders (AB#1706788 — Files is per-detail-row, not per-expense). */
  private hydrateExpenseDetails(): void {
    const expenses = this.claimsForm.get('Expenses') as UntypedFormArray;
    expenses.controls.forEach((row, i) => {
      const details = (row as UntypedFormGroup).get('AmtExpended') as UntypedFormArray;
      const detailModels = this.claimsModel.Expenses[i]?.AmtExpended ?? [];
      detailModels.forEach((detail) => {
        const detailGroup = this.buildExpenseDetailRow();
        this.pushFilePlaceholders(detailGroup.get('Files') as UntypedFormArray, detail?.Files?.length ?? 0);
        details.push(detailGroup);
      });
    });
  }

  /** getArray casts a named form control to an UntypedFormArray (used by the template grids). */
  public getArray(name: string): UntypedFormArray {
    return this.claimsForm.get(name) as UntypedFormArray;
  }

  /** Returns the AmtExpended detail form array for the given expense row index. */
  public getExpenseDetails(expenseIndex: number): UntypedFormArray {
    const expenses = this.claimsForm.get('Expenses') as UntypedFormArray;
    return (expenses.at(expenseIndex) as UntypedFormGroup)?.get('AmtExpended') as UntypedFormArray;
  }

  /** Appends an empty detail row to the given expense (called from the expense grid). */
  public addDetailRow(expenseIndex: number): void {
    const details = this.getExpenseDetails(expenseIndex);
    details.push(this.buildExpenseDetailRow());
    details.markAsDirty();
  }

  /** Removes a detail row from the given expense (called from the expense grid). */
  public removeDetailRow(expenseIndex: number, detailIndex: number): void {
    const details = this.getExpenseDetails(expenseIndex);
    details.removeAt(detailIndex);
    details.markAsDirty();
  }

  /** Clones a detail row's values into a new row directly after it (called from the expense grid's
   *  detail-row Duplicate action, AB#1715142). Mirrors `duplicateRow`'s invalid-source guard. */
  public duplicateDetailRow(expenseIndex: number, detailIndex: number): void {
    const details = this.getExpenseDetails(expenseIndex);
    const source = details?.at(detailIndex) as UntypedFormGroup;
    if (!source) {
      return;
    }
    if (source.invalid) {
      source.markAllAsTouched();
      source.updateValueAndValidity();
      return;
    }
    const clone = this.buildExpenseDetailRow();
    clone.patchValue(source.getRawValue());
    details.insert(detailIndex + 1, clone);
    details.markAsDirty();
  }

  /** addRow appends an empty row to a grid (called from the template). */
  public addRow(arrayName: string): void {
    const fa = this.claimsForm.get(arrayName) as UntypedFormArray;
    fa.push(this.rowBuilderFor(arrayName)());
    fa.markAsDirty();
  }

  /** removeRow removes a grid row (called from the template). */
  public removeRow(arrayName: string, index: number): void {
    const fa = this.claimsForm.get(arrayName) as UntypedFormArray;
    fa.removeAt(index);
    fa.markAsDirty();
  }

  /** duplicateRow clones a grid row's values into a new row directly after it (accordion "Duplicate").
   *  Blocks duplication when the source row is invalid (e.g. cache-breaking chars), surfacing the error
   *  on the source instead of silently copying bad data into a new row. */
  public duplicateRow(arrayName: string, index: number): void {
    const fa = this.claimsForm.get(arrayName) as UntypedFormArray;
    const source = fa.at(index) as UntypedFormGroup;
    if (!source) {
      return;
    }
    if (source.invalid) {
      source.markAllAsTouched();
      source.updateValueAndValidity();
      return;
    }
    const clone = this.rowBuilderFor(arrayName)();
    clone.patchValue(source.getRawValue());
    fa.insert(index + 1, clone);
    fa.markAsDirty();
  }

  private rowBuilderFor(arrayName: string): () => UntypedFormGroup {
    switch (arrayName) {
      case 'Expenses':
        return () => this.buildExpenseRow();
      case 'IndemnityReserveHistory':
        return () => this.buildIndemnityReserveRow();
      case 'ExpenseReserveHistory':
        return () => this.buildExpenseReserveRow();
      case 'Interviews':
        return () => this.buildInterviewRow();
      case 'Referrals':
        return () => this.buildReferralRow();
      case 'DefendantsProvider':
        return () => this.buildProviderDefendantRow();
      case 'DefendantsOther':
        return () => this.buildOtherDefendantRow();
      case 'Allegations':
        return () => this.buildAllegationRow();
      case 'PlaintiffAttorneys':
        return () => this.buildPlaintiffAttorneyRow();
      case 'HospitalAttorneys':
        return () => this.buildHospitalAttorneyRow();
      case 'Deposition':
        return () => this.buildDepositionRow();
      case 'Trial':
        return () => this.buildTrialRow();
      default:
        return () => this.fb.group({});
    }
  }

  private buildExpenseRow(): UntypedFormGroup {
    return this.fb.group({
      Item: this.emptyDictEntry,
      Source: this.emptyDictEntry,
      AmtExpended: this.fb.array([]),
    });
  }

  /** Builds a single expense detail row (entered in the "Expense Details" child grid). */
  private buildExpenseDetailRow(): UntypedFormGroup {
    return this.fb.group({
      AmtExpendedItem: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.currency(15)]],
      DateOfItem: ['', this.customValidators.dateSyntaxValidator()],
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      // AB#1706788: ClaimsManagementExpensesAmtExpended.Files carries attachments per detail row
      // (models.ts / claimsManagementExpensesAmtExpended.ts:18) — seed the array so
      // Filefunctions.AttachFile has a live target the same way accordion-grid rows do.
      Files: this.fb.array([]),
    });
  }

  private buildIndemnityReserveRow(): UntypedFormGroup {
    return this.fb.group({
      DateOfIndemnityReserve: ['', this.customValidators.dateSyntaxValidator()],
      IndemnityReserveAmount: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.currency(15)]],
      IndemnityReserveComments: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  private buildExpenseReserveRow(): UntypedFormGroup {
    return this.fb.group({
      DateOfExpenseReserve: ['', this.customValidators.dateSyntaxValidator()],
      ExpenseReserveHistory: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.currency(15)]],
      ExpenseReserveComments: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  /** Builds a single `Files` entry group, matching the `FileDictTerm` contract (`{ File: DictTerm }`).
   *  Mirrors `avoidable-denied.component.ts:591` (createFileControl). */
  private buildFileRow(): UntypedFormGroup {
    return this.fb.group({ File: this.emptyDictEntry });
  }

  /** A fresh per-row `Files` form array seeded with one blank entry, so `Filefunctions.AttachFile`
   *  has a live array to attach into — it no-ops when `item.get('Files')` is null
   *  (`filefunctions.ts:78-79`). Same seeding as Avoidable/Denied Days
   *  (`avoidable-denied.component.ts:442`) and Patient Relations
   *  (`patient-relations.component.ts:743`). The blank entry has `OID: 0`, which `isEmpty` treats as
   *  empty, so it never keeps `clearEmpty` from pruning an otherwise-empty row on save. */
  private get emptyFilesArray(): UntypedFormArray {
    return this.fb.array([this.buildFileRow()]);
  }

  private buildInterviewRow(): UntypedFormGroup {
    return this.fb.group({
      DateOfInterview: ['', this.customValidators.dateSyntaxValidator()],
      TimeOfInterview: ['', this.customValidators.validateTime()],
      // Person Interviewed is a legacy Mandatory grid column (grdInterviews, ClaimsMgmt.vb:2017/4130) and is
      // required on *every* interview row that exists. Unlike legacy's MGrid - where the trailing blank
      // "add row" is a phantom skipped by EmptyRowsIgnore (ClaimsMgmt.vb:1993) - an accordion row only
      // exists because the user clicked "Add interview", so there is no empty row to excuse: the asterisk is
      // shown, therefore the entry is enforced. A row the user no longer wants is removed with Delete.
      PersonInterviewed: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
      LocationOfInterview: this.emptyDictEntry,
      InterviewNotes: ['', this.customValidators.noInvalidCacheCharacters()],
      Files: this.fb.array([]),
    });
  }

  private buildReferralRow(): UntypedFormGroup {
    return this.fb.group({
      Date: ['', this.customValidators.dateSyntaxValidator()],
      Person: ['', this.customValidators.noInvalidCacheCharacters()],
      Reason: ['', this.customValidators.noInvalidCacheCharacters()],
      RefDepartment: this.emptyDictEntry,
      Action: this.emptyDictEntry,
      Disposition: this.emptyDictEntry,
      DateResponseExpected: ['', this.customValidators.dateSyntaxValidator()],
      DateResponseReceived: ['', this.customValidators.dateSyntaxValidator()],
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      Files: this.fb.array([]),
    });
  }

  private buildProviderDefendantRow(): UntypedFormGroup {
    return this.fb.group({
      ProviderDefendant: this.emptyDictEntry,
      ProvDefAttorney: this.emptyDictEntry,
      ProvDefLawFirm: this.emptyDictEntry,
      ProvDefInsurer: this.emptyDictEntry,
      ProvDefClientRelationship: this.emptyDictEntry,
      Notes: ['', this.customValidators.noInvalidCacheCharacters()],
      Files: this.fb.array([]),
    });
  }

  private buildOtherDefendantRow(): UntypedFormGroup {
    return this.fb.group({
      OtherDefendant: ['', this.customValidators.noInvalidCacheCharacters()],
      OthDefAttorney: this.emptyDictEntry,
      OthDefLawFirm: this.emptyDictEntry,
      OthDefInsurer: this.emptyDictEntry,
      OthDefClientRelationship: this.emptyDictEntry,
      Notes: ['', this.customValidators.noInvalidCacheCharacters()],
      Files: this.fb.array([]),
    });
  }

  private buildAllegationRow(): UntypedFormGroup {
    return this.fb.group({
      Allegations: this.emptyDictEntry,
      Files: this.fb.array([]),
    });
  }

  private buildPlaintiffAttorneyRow(): UntypedFormGroup {
    return this.fb.group({
      PlaintiffAttorney: this.emptyDictEntry,
      PlaintiffLawFirm: this.emptyDictEntry,
    });
  }

  private buildHospitalAttorneyRow(): UntypedFormGroup {
    return this.fb.group({
      HospitalAttorney: this.emptyDictEntry,
      HospitalLawFirm: this.emptyDictEntry,
    });
  }

  private buildDepositionRow(): UntypedFormGroup {
    return this.fb.group({
      DateOfDeposition: ['', this.customValidators.dateSyntaxValidator()],
      DeposedPerson: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  private buildTrialRow(): UntypedFormGroup {
    return this.fb.group({
      TrialDate: ['', this.customValidators.dateSyntaxValidator()],
      Court: ['', this.customValidators.noInvalidCacheCharacters()],
    });
  }

  /** When non-patient, make Facility and NonPTName required. */
  handleNonPatientFields(): void {
    if (this.patientOID === 0) {
      this.claimsForm.controls.PatientOID.setValue(0);
      if (this.encounterOID === 0) {
        this.claimsForm.controls.EncounterOID.setValue(0);
      }
      this.patientService.setNonPatient(this.nonPatientNameParam || this.claimsEvent.NonPTName);
      this.claimsForm.get('NonPTName').setValidators([Validators.required, this.customValidators.noInvalidCacheCharacters()]);
      this.claimsForm.get('Facility').setValidators([Validators.required, this.customValidators.dictionaryRequiredValidator()]);
      this.updateMyFooter({ description: this.nonPatientNameParam, descriptionMod: 'Non-Patient' });
    }
  }

  /** In the patient context Facility is derived from the encounter and must not be editable
   * (legacy `ClaimsMgmt.vb:4045` — "facilities textbox is always readonly if this is a patient").
   * Non-patient claims keep it enabled because it is mandatory there (`ClaimsMgmt.vb:4056`).
   * Uses `disable()` rather than `[readonly]` to match the sibling Risk Event form
   * (`risk-event/general/general.component.ts:73`); `buildClaims()` saves via `getRawValue()`,
   * so a disabled Facility is still sent to the API.
   */
  private applyFacilityReadOnly(): void {
    if (this.patientOID !== 0) {
      this.claimsForm.get('Facility')?.disable();
    }
  }

  /** Auto-generates the claim number from the entered date for a new claim, then checks uniqueness. */
  public generateClaimNumber(): void {
    const dateEntered = this.claimsForm.get('DateEntered');
    if (this.isInquiryMode || !dateEntered?.value || !dateEntered.valid) {
      return;
    }
    if (!this.claimsForm.get('ClaimNo')?.value) {
      this.subSink.sink = this.claimsService.getNextClaimNumber(dateEntered.value).subscribe((claimNo) => {
        this.claimsForm.get('ClaimNo').setValue(claimNo);
      });
    }
  }

  /** Save the claim. */
  async saveForm(saveAndClose: boolean = false) {
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (
      this.claimsForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.renderedUF
    ) {
      const hasVisibleMandatory = this.hasVisibleMandatoryUserFields();
      if (hasVisibleMandatory) {
        this.isInvalidUF = true;
        this.invalidTabAndFields.clear();
        this.navigateToUserFieldsTab();
        this.processInvalidSave(ClaimsMgmtTabs);
        return;
      }
    }
    this.isInvalidUF = false;
    this.saveOnly = saveAndClose ? 0 : 1;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.invalidTabAndFields.clear();

    this.buildClaims();
    updateFormValidity(this.claimsForm);

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
      userFieldsValid = false;
    }

    this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        mergeMap(() => {
          if (this.claimsForm.valid && userFieldsValid) {
            this.submittedInvalid = false;
            return this.claimsService.isClaimNumberUnique(
              this.claimsForm.get('OID')?.value,
              this.claimsForm.get('ClaimNo')?.value
            );
          } else {
            this.processInvalidSave(ClaimsMgmtTabs);
            this.documentGenerateSelected = null;
            this.focusInvalidField = true;
            return EMPTY;
          }
        }),
        tap((unique: boolean) => {
          if (unique) {
            this.finishSave(saveAndClose);
          } else {
            this.claimsForm.get('ClaimNo').setErrors({ duplicate: 'Claim number already assigned.' });
            this.processInvalidSave(ClaimsMgmtTabs);
            this.documentGenerateSelected = null;
            this.focusInvalidField = true;
          }
        })
      )
      .subscribe();
    this.subSink.sink = timer(3500).pipe(take(1)).subscribe(() => (this.saveClicked = false));
  }

  /** finishSave performs the API save once validation passes. */
  finishSave(saveAndClose: boolean = false): void {
    // Document generation always saves-only (never closes the form).
    if (this.documentGenerateSelected !== null) {
      this.saveOnly = 1;
    }
    this.cleanUpSecureCommentBeforeSave();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.claimsEvent.ExtScreen = this.extScreenData;
      this.coreService.cleanupSecureCommentsFrom(this.claimsEvent.ExtScreen);
    }
    // Post the audit-log entry BEFORE the save request goes out, so it has a head start over the
    // Save & Close navigation below (which destroys this component and cancels any still-in-flight
    // subSink subscription, including a post-save audit POST) - AB#1733989, mirrors AB#1731676/PR #7101,
    // hoisted into ModuleComponent.logAccessOnSave so it's shared rather than duplicated per form.
    const loggedAction = this.logAccessOnSave(this.claimsEvent);
    this.subSink.sink = this.claimsService
      .saveClaims(this.claimsEvent, this.claimsEvent.ExtScreen, this.saveOnly)
      .subscribe(
        (response) => {
          if (response) {
            this.claimsForm.get('OID')?.setValue(response);
            this.toastService.successToast();
            // Marks the save logged before the document-generate branch below, which returns early.
            // Also promotes formState, which the pre-existing bare `AccessLogSaved = true` did not.
            this.afterAccessLoggedSave(loggedAction);

            this.linkWorkersCompEpisode(response);

            // Open the document generation modal now that the record is saved.
            if (this.documentGenerateSelected !== null) {
              if (this.documentGenerateSelected === 'singleDocument') {
                this.generateDocumentsComponent.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.generateDocumentsComponent.loadGroupDocument();
              }
              // The Create entry above was posted with OID 0 (record didn't exist yet); now that the
              // save returned the real OID, follow up so the audit trail carries it instead of 0.
              if (loggedAction === AccessLogAction.Create) {
                this.postAccessLogUpdate(AccessLogAction.Modify, response);
              }
              this.documentGenerateSelected = null;
              return;
            }

            if (saveAndClose) {
              this.cleanupPage(this.claimsEvent.LockID);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.claimsForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
            }
          } else {
            this.afterAccessLogSaveFailed();
            this.toastService.ErrorToast();
          }
        },
        () => {
          this.afterAccessLogSaveFailed();
          this.toastService.ErrorToast();
        }
      );
  }

  /** linkWorkersCompEpisode attaches the just-saved claim to the Workers' Comp episode this form was
   *  launched from, mirroring the legacy WKCPEtoCME return leg (ClaimsMgmt.vb:4198-4207):
   *
   *  ```vb
   *  mobjTraverseFromWKCP.ClaimsOID = objClaimsMgmt.OID
   *  MidasObj.Server.ClaimsMgmtWorkersCompSet(WorkersCompOID, ClaimsOID)
   *  ```
   *
   *  Without it the WC record never learns its claim OID, so its Add Claim button could never become
   *  Edit Claim (AB#1705766). No-ops unless Workers' Comp supplied the query param.
   * @param claimOID the OID returned by the save (the claim episode).
   */
  private linkWorkersCompEpisode(claimOID: number): void {
    if (!this.workersCompOID || !claimOID) {
      return;
    }
    this.subSink.sink = this.claimsService.linkWorkersComp(claimOID, this.workersCompOID).subscribe({
      // Only the link is lost on failure; the claim itself saved, so warn rather than turning the
      // success toast into an error — otherwise the user is left with a claim the WC record can't
      // find, sees "Add Claim" again on return, and creates a duplicate.
      error: () =>
        this.toastService.genericToast(
          'Claim not linked',
          'The claim saved, but could not be linked to the Workers Compensation record. Re-open the claim and save again.',
          'warning'
        ),
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any): void {
    if (e && !this.renderedUF) {
      this.buildClaims();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  private navigateToUserFieldsTab(): void {
    if (this.cmAlloyTabs) {
      // User Fields is the last tab: index 7 (0-based) when patientOID !== 0, index 7 when Non-Patient is absent
      const userFieldsIndex = this.patientOID === 0 ? 7 : 6;
      this.selectTab(userFieldsIndex);
      this.invalidTabAndFields.set(ClaimsMgmtTabs.UserFields.toString(), new Set(['UserFields']));
      if (!this.renderedUF) {
        this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
        this.renderedUF = true;
      }
    }
  }

  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.claimsForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  private hasVisibleMandatoryUserFields(): boolean {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      return MandatoryFieldChecker.hasVisibleMandatoryFields(currentUserFieldData, this.claimsForm);
    }
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hasMandatoryField(fields: any[]): boolean {
    if (!fields || !Array.isArray(fields)) return false;
    return fields.some((field) => {
      if (field.Mandatory === true) {
        if (field.Type === 'Grid') {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs = field.Fields?.map((f) => f.FieldID) || [];
          if (childFieldIDs.length === 0) return true;
          const gridData = this.extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));
          if (!gridData || gridData.length === 0) return true;
          const hasAnyData = gridData.some((rowData) => {
            const value = rowData.DisplayValue || rowData.LogicalValue;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            return value && value !== '' && value !== '0' && !(typeof value === 'object' && value && (value as any).OID === 0);
          });
          if (!hasAnyData) return true;
          return this.hasMandatoryField(field.Fields);
        } else {
          const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
          if (!fieldData) return true;
          const value = fieldData.DisplayValue || fieldData.LogicalValue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const isEmpty = !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);
          if (isEmpty) return true;
        }
      }
      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields)) return true;
      return false;
    });
  }

  /** Strips the leading secure-comment mask marker (`$C(4)` / ``) that IRIS prepends to a
   *  secured comment on load, before the event is sent back on save. Without this the marker
   *  round-trips to `ClaimsMgmtSet`, which cannot persist the control character — the ServerMethod
   *  errors and the WebAPI raises "Cache ServerMethod errored" (CacheClient.vb:322). Mirrors the
   *  Risk Event save-side cleanup (`risk-event.component.ts:1142`). Covers every entity comment
   *  field; the User Fields ExtScreen is cleaned separately via `cleanupSecureCommentsFrom`. */
  private cleanUpSecureCommentBeforeSave(): void {
    const ev = this.claimsEvent;
    ev._Abstract = this.prepCommentForSave(ev._Abstract);
    ev.LegalStatus = this.prepCommentForSave(ev.LegalStatus);
    ev.Comments = this.prepCommentForSave(ev.Comments);
    ev.Referrals?.forEach((row) => {
      row.Reason = this.prepCommentForSave(row.Reason);
      row.Comments = this.prepCommentForSave(row.Comments);
    });
    ev.Interviews?.forEach((row) => (row.InterviewNotes = this.prepCommentForSave(row.InterviewNotes)));
    ev.DefendantsProvider?.forEach((row) => (row.Notes = this.prepCommentForSave(row.Notes)));
    ev.DefendantsOther?.forEach((row) => (row.Notes = this.prepCommentForSave(row.Notes)));
  }

  /** buildClaims merges the form values into the claims event prior to save. */
  private buildClaims(): void {
    if (!this.isInquiryMode) {
      const claims = this.claimsForm.getRawValue();
      // Map form-local names back to API model field names before saving.
      this.claimsEvent = {
        ...this.claimsEvent,
        ...claims,
        Sex: claims.NonPTSex,
        Occupation: claims.NonPTOccupation,
      };
      this.cleanUpForm();
    }
  }

  /** cleanUpForm removes empty rows from the grids prior to save. */
  protected cleanUpForm(): void {
    // Prune empty expense detail rows first, then drop expense rows left with no details.
    this.claimsEvent.Expenses?.forEach((exp) => this.clearEmpty(exp.AmtExpended, true));
    this.clearEmpty(this.claimsEvent.Expenses, true);
    this.clearEmpty(this.claimsEvent.IndemnityReserveHistory, true);
    this.clearEmpty(this.claimsEvent.ExpenseReserveHistory, true);
    this.clearEmpty(this.claimsEvent.Interviews, true);
    this.clearEmpty(this.claimsEvent.Referrals, true);
    this.clearEmpty(this.claimsEvent.DefendantsProvider, true);
    this.clearEmpty(this.claimsEvent.DefendantsOther, true);
    this.clearEmpty(this.claimsEvent.Allegations, true);
    this.clearEmpty(this.claimsEvent.PlaintiffAttorneys, true);
    this.clearEmpty(this.claimsEvent.HospitalAttorneys, true);
    this.clearEmpty(this.claimsEvent.Deposition, true);
    this.clearEmpty(this.claimsEvent.Trial, true);
  }

  /** Loads dictionaries used by the form grids. */
  protected loadLocalDictionaries(): void {
    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.ClaimsAttorneys,
        DictionaryEnum.ClaimsLawFirm,
        DictionaryEnum.ClaimsAllegation,
        DictionaryEnum.ClaimsExpenseItems,
        DictionaryEnum.ClaimsExpenseSources,
        DictionaryEnum.Locations,
        DictionaryEnum.Departments,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const lookup = from(response);
          this.attorneys = lookup.where((r) => r.DictNum === DictionaryEnum.ClaimsAttorneys).first() as DictLookupAndLookupResults;
          this.lawFirms = lookup.where((r) => r.DictNum === DictionaryEnum.ClaimsLawFirm).first() as DictLookupAndLookupResults;
          this.allegationsDict = lookup.where((r) => r.DictNum === DictionaryEnum.ClaimsAllegation).first() as DictLookupAndLookupResults;
          this.expenseItems = lookup.where((r) => r.DictNum === DictionaryEnum.ClaimsExpenseItems).first() as DictLookupAndLookupResults;
          this.expenseSources = lookup.where((r) => r.DictNum === DictionaryEnum.ClaimsExpenseSources).first() as DictLookupAndLookupResults;
          this.locations = lookup.where((r) => r.DictNum === DictionaryEnum.Locations).first() as DictLookupAndLookupResults;
          this.departments = lookup.where((r) => r.DictNum === DictionaryEnum.Departments).first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetClaimsMgmtTabReference();
  }

  /** initializePageTracking registers/updates the open-item pill for this claim. */
  initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EpisodeOID +
      '|' +
      parameters.NonPatientNameParam;
    const route = '/risk-mgmt/claims/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Claims Management - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.episodeOID = storedData.episodeOID;
        this.claimsEvent = storedData.claims;
        this.theData = storedData.claims;
        this.secureOverride = storedData.secureOverride;
        this.secureAbstract = storedData.secureAbstract;
        this.secureLegalStatus = storedData.secureLegalStatus ?? false;
        this.secureClaimComments = storedData.secureClaimComments ?? false;
        this.secureInterviewNotes = storedData.secureInterviewNotes ?? false;
        this.secureReferralReason = storedData.secureReferralReason ?? false;
        this.secureReferralComments = storedData.secureReferralComments ?? false;
        this.secureProviderNotes = storedData.secureProviderNotes ?? false;
        this.secureOtherNotes = storedData.secureOtherNotes ?? false;
        this.nonPatientNameParam = storedData.nonPatientNameParam;
        this.extScreenData = storedData.extScreenData;
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.storedRenderedUf = storedData.userfieldsClicked;
        this.invalidTabAndFields = storedData.invalidTabAndFields ?? new Map();
        this.submittedInvalid = storedData.submittedInvalid;
        this.selectedTabIndex = storedData.selectedTabIndex ?? 1;
        if (this.submittedInvalid && this.invalidTabAndFields.size > 0) {
          const firstInvalidTab = this.getFirstInvalidTabIndex();
          if (firstInvalidTab !== -1) {
            this.selectedTabIndex = firstInvalidTab;
          }
        }
        this.patient = storedData.patient;
        if (this.patient) {
          this.patientService.setPatient(this.patient);
        }
        this.isDirty = storedData.isDirty;
        this.isDocumentSidebarEnabled = storedData.documentSidebarState ?? false;
        this.subSink.sink = timer(0).pipe(take(1)).subscribe(() => this.assignFields(fromStorage));
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID, 10);
      this.patientOID = parseInt(parameters.PatientOID, 10);
      this.episodeOID = parseInt(parameters.EpisodeOID, 10);
      this.nonPatientNameParam = parameters.NonPatientNameParam;
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.claimsForm, this.claimsEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore(): ClaimsMgmtStorageEntity {
    this.buildClaims();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      claims: this.claimsEvent,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      secureLegalStatus: this.secureLegalStatus,
      secureClaimComments: this.secureClaimComments,
      secureInterviewNotes: this.secureInterviewNotes,
      secureReferralReason: this.secureReferralReason,
      secureReferralComments: this.secureReferralComments,
      secureProviderNotes: this.secureProviderNotes,
      secureOtherNotes: this.secureOtherNotes,
      nonPatientNameParam: this.nonPatientNameParam,
      extScreenData: this.extScreenData,
      invalidTabAndFields: this.invalidTabAndFields,
      submittedInvalid: this.submittedInvalid,
      userfieldsClicked: this.renderedUF,
      isDirty: this.claimsForm.dirty,
      selectedTabIndex: this.selectedTabIndex,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  /** Opens the "Select Claim" popup (Claims History button) so the user can switch to another claim
   *  for the current patient/encounter without leaving the form. Reuses the shared Episode Select flow
   *  (coreService.getEpisodes + EpisodeselectComponent) — the same list mechanism patient lookup uses,
   *  where each episode's OID is the claim's EpisodeOID. Legacy surfaced the same list up-front via the
   *  generic "Select Claim" EpisodeLookup during patient/encounter navigation. */
  openClaimHistory(): void {
    const userOID = this.authenticationService.getUser().OID;
    const nonPatient = this.patientOID === 0 && this.nonPatientNameParam && this.nonPatientNameParam !== '0';
    const addlParams = nonPatient ? { NonPatientName: this.nonPatientNameParam } : undefined;

    this.subSink.sink = this.coreService
      .getEpisodes(this.functionCode, this.encounterOID, this.patientOID, userOID, 0, false, addlParams)
      .subscribe((episodeResult: EpisodeLUResults) => {
        if (!episodeResult?.Episodes?.length) {
          this.toastService.genericToast('No Claims', 'No other claims were found for this patient.', 'warning');
          return;
        }
        this.showClaimSelect(episodeResult);
      }, (err) => this.handleCriticalError('load', err));
  }

  /** Shows the shared Episode Select popup for the fetched claim list and navigates to the chosen claim. */
  private showClaimSelect(episodeResult: EpisodeLUResults): void {
    const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
      {
        episoderesult: episodeResult,
        patient: { OID: this.patientOID, Name: this.patient?.Info?.Name } as PatLUResultsPatient,
        encounter: { OID: this.encounterOID } as PatLUResultsEncounter,
      },
      'episode-search-form'
    );
    const claimModal = this.modalService.show(EpisodeselectComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      const result = claimModal.content?.formResult;
      if (!result) {
        return;
      }
      // 'NEW' → new claim (EpisodeOID 0); an episode object → switch to that claim's OID.
      const episodeOID = result === 'NEW' ? 0 : (result as EpisodeLUResultsEpisode).OID ?? 0;
      if (result !== 'NEW' && episodeOID === this.episodeOID) {
        return; // already on this claim
      }
      // AB#1709103: resolve the target's own entry/inquiry code from the user's edit access — never
      // reuse `this.functionCode`/`episoderesult.FunctionCode` (the currently-open claim's mode) — then
      // route through Navigation so lockingService.lockCheck runs fresh against the target episode's own
      // OID, exactly like the working Functions-navigation path (home.component.ts launchFeature()).
      const editFunctionCode = (this.authenticationService.cmFunctions.getEditFromView(this.functionCode) ||
        this.functionCode) as MidasFunctions;
      const targetFunctionCode = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(editFunctionCode)
        ? editFunctionCode
        : this.authenticationService.cmFunctions.getViewFromEdit(editFunctionCode) || editFunctionCode;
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
      nv.navigate(
        targetFunctionCode,
        this.patientOID,
        this.encounterOID,
        episodeOID,
        this.nonPatientNameParam || '0',
        null,
        this.modalRef
      );
    });
  }

  /** Loads help documentation for the Claims Management form. */
  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('ClaimsManagement_ClaimsMgmt');
  }

  public CountFiles(): number {
    const f = new Filefunctions();
    return this.claimsForm ? f.CountFiles(this.claimsForm) : 0;
  }

  public AttachFiles(): void {
    const f = new Filefunctions();
    f.AttachFile(this.claimsForm, this.attachModalRef, this.isInquiryMode, 'Claims Management', this.modalService);
  }

  validateForm(event: string) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  /** True when the Delete button should be shown — mirrors legacy ClaimsMgmt.vb:4024-4031:
   *  non-patient only, NPDEL security required, edit mode only, and a record must be loaded. */
  get showDeleteButton(): boolean {
    return (
      this.claimsEvent?.OID > 0 &&
      this.patientOID === 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('NPDEL', true, false, true, false)
    );
  }

  /** Opens a confirmation dialog then deletes the non-patient claim episode. */
  deleteEntry(): void {
    this.subSink.sink = this.openMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this entry?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(
        take(1),
        switchMap(() => this.deleteClaimModalActions())
      )
      .subscribe(
        () => {},
        (error: HttpErrorResponse) => {
          console.error(`claims-mgmt.component.deleteEntry - ${error.message}`);
          this.showDeleteError(error.statusText);
        }
      );
  }

  private deleteClaimModalActions(): Observable<string> {
    if (this.messageRef.content.formsaved && this.messageRef.content.value === 'delete') {
      this.lockingService.removeLock(this.claimsEvent.LockID);
      return this.riskEventService
        .deleteNonPatientEpisode(
          NonPatientDeleteModules.Claims,
          this.claimsEvent.OID,
          this.claimsEvent.NonPTName
        )
        .pipe(
          tap((result) => {
            if (result === '') {
              this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.claimsEvent);
              this.toastService.genericToast('Claim deleted', '', 'success');
              this.cleanupPage();
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.showDeleteError(result as string);
            }
          }),
          take(1)
        );
    }
    return of('');
  }

  private showDeleteError(message: string): void {
    this.openMessage(
      'Delete Failed',
      `Deleting this claim failed.<br />Result: ${message}.<br />` +
        'Please try again. If this continues, please contact your System Administrator.',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** getDefaultClaimsForm returns the reactive form covering all Claims Management tabs. */
  public getDefaultClaimsForm(): UntypedFormGroup {
    return this.fb.group({
      OID: [''],
      LockID: [''],
      ExtScreenID: [''],
      EncID: [''],
      EncounterOID: [''],
      PatientOID: [''],
      // QM No. — legacy applies only the invalid-cache-character check (~ \ ^) and MaxLength 10; not required, not numeric.
      QMNo: ['', this.customValidators.noInvalidCacheCharacters()],
      // Event No. — same invalid-cache-character check as QM No.
      EventNo: ['', this.customValidators.noInvalidCacheCharacters()],
      // Basic Info — Claim Number and Date Entered are mandatory in the legacy form (bold labels / SetMandatory(..., True)).
      ClaimNo: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
      // Cross-field date ordering (AB#1710510, AB#1710517) mirrors legacy's date_Validating handler
      // (ClaimsMgmt.vb:4495-4610), which enforces 6 constraints across these 5 dates from BOTH ends:
      //   DateOfEvent <= DateEntered <= DateSuitClaimClosed
      //   DateOfEvent <= DateSuitFiled <= { DateSuitServed, DateSuitClaimClosed }
      //   DateOfEvent <= DateSuitClaimClosed
      // Control-level notBefore/notAfterOtherDateValidator is used rather than the group-level
      // startNotAfterEndValidator because this is one flat FormGroup for every tab: the group-level
      // validator returns a single `dateRangeInvalid` key on the group, so 6 of them would collide on
      // that one key (last writer wins) and a group-level error has no error UI here and no tab
      // attribution — getFirstInvalidField walks child controls to populate invalidTabAndFields.
      // Matches the flat-parent-form siblings risk-event/patient-relations.component.ts.
      // The 3rd arg (fieldDisplayName) makes Utilities.validationError render the full
      // "<field> cannot be before <other>" message instead of the bare "Cannot be before <other>".
      DateEntered: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Entered'),
          this.customValidators.notAfterOtherDateValidator('DateSuitClaimClosed', 'Date Closed', 'Date Entered'),
        ],
      ],
      DateOfEvent: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notAfterOtherDateValidator('DateEntered', 'Date Entered', 'Event Date'),
          this.customValidators.notAfterOtherDateValidator('DateSuitFiled', 'Date Suit Filed', 'Event Date'),
          this.customValidators.notAfterOtherDateValidator('DateSuitClaimClosed', 'Date Closed', 'Event Date'),
        ],
      ],
      Facility: [this.emptyDictEntry],
      Service: [this.emptyDictEntry],
      Department: [this.emptyDictEntry],
      ClaimType: [this.emptyDictEntry],
      LegalType: [this.emptyDictEntry],
      InjuryType: [this.emptyDictEntry],
      InsuranceCompany: [this.emptyDictEntry],
      Manager: [this.emptyDictEntry],
      Status: [this.emptyDictEntry],
      Plaintiff: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTOccupation: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTSex: [''],
      Extended: [this.emptyDictEntry],
      // Suit Info — see the cross-field date-ordering note on DateEntered above (AB#1710510).
      DateSuitFiled: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Suit Filed'),
          this.customValidators.notAfterOtherDateValidator('DateSuitServed', 'Date Suit Served', 'Date Suit Filed'),
          this.customValidators.notAfterOtherDateValidator('DateSuitClaimClosed', 'Date Closed', 'Date Suit Filed'),
        ],
      ],
      DateSuitServed: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateSuitFiled', 'Date Suit Filed', 'Date Suit Served'),
        ],
      ],
      LegalStatus: ['', this.customValidators.noInvalidCacheCharacters()],
      PlaintiffAttorneys: this.fb.array([]),
      HospitalAttorneys: this.fb.array([]),
      Trial: this.fb.array([]),
      Allegations: this.fb.array([]),
      Deposition: this.fb.array([]),
      // Comments
      _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
      Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      // Expenses
      Expenses: this.fb.array([]),
      AmtExpendedTotal: [''],
      // Reserve History
      IndemnityReserveHistory: this.fb.array([]),
      ExpenseReserveHistory: this.fb.array([]),
      IndemnityReserveCurrent: [''],
      ExpenseReserveCurrent: [''],
      // Interviews - no array-level guard is needed: `PersonInterviewed` is required on every row
      // (buildInterviewRow), so any offending row makes this FormArray invalid by aggregation. That lands
      // on the control name `Interviews`, which GetClaimsMgmtTabReference().ByField maps to the Interviews
      // tab, so getFirstInvalidField/processInvalidSave still raise the tab error glyph.
      Interviews: this.fb.array([]),
      // Referrals
      Referrals: this.fb.array([]),
      // Co-Defendants
      DefendantsProvider: this.fb.array([]),
      DefendantsOther: this.fb.array([]),
      // Closing — see the cross-field date-ordering note on DateEntered above (AB#1710517).
      DateSuitClaimClosed: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators.notBeforeOtherDateValidator('DateEntered', 'Date Entered', 'Date Closed'),
          this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Closed'),
          this.customValidators.notBeforeOtherDateValidator('DateSuitFiled', 'Date Suit Filed', 'Date Closed'),
        ],
      ],
      ClosureMethod: [this.emptyDictEntry],
      AmtSettled: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.currency(18)]],
      // Episode-level attachments. Required by Filefunctions.AttachFile/CountFiles — without this
      // FormArray the header "Attachments" button silently no-ops (mirrors employee-health.component.ts).
      Files: this.fb.array([]),
      // Non-Patient
      NonPTName: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTAge: [''],
      CurrentAge: [''],
      NonPTDOB: ['', this.customValidators.dateSyntaxValidator()],
      NonPTAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTCity: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTState: [this.emptyDictEntry],
      NonPTZIP: ['', this.customValidators.zipCodeValidator()],
      NonPTHomePhone: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTWorkPhone: ['', this.customValidators.noInvalidCacheCharacters()],
      NonPTCellPhone: ['', this.customValidators.noInvalidCacheCharacters()],
      LastUpdate: [''],
      UpdateBy: [this.emptyDictEntry]
    });
  }
}
