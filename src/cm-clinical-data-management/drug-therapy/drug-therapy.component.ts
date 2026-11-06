import { Location } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DoCheck,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  DictFilter,
  DrugTherapy,
  MidasFunctions,
  ReporTrackDocumentListItem,
  UIUXLockStatus,
} from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import {
  DrugTherapyStorageEntity,
  DrugTherapyTabHeaders,
  DrugTherapyTabs,
  GetDrugTherapyTabReference,
} from 'src/cm-model/quality-management';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';

@Component({
  standalone: false,
  selector: 'cm-drug-therapy',
  templateUrl: './drug-therapy.component.html',
  styleUrls: ['./drug-therapy.component.scss'],
  encapsulation: ViewEncapsulation.Emulated,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DrugTherapyComponent
  extends ModuleComponent<DrugTherapy, DrugTherapyStorageEntity>
  implements OnInit, AfterViewInit, DoCheck, OnDestroy
{
  /** Reference to the tools-bar Generate documents component, used to open the document lookups after save. */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  /** Used to hide/display the tabset component to reset the tab children */
  public displayTabs = false;
  /** the Drug Therapy reactive form */
  public drugTherapyForm = this.getDefaultDrugTherapyForm();
  /** the loaded Drug Therapy record */
  public drugTherapy: DrugTherapy;
  /** storage key for session storage */
  public storageKey: string;
  /** Comments side panel enabled state */
  public commentSidebarEnabled = false;
  /** last comment sidebar status, persisted to storage */
  public lastCommentStatus = false;
  /** whether the loaded comments have content */
  private hasOldComments = false;
  /** Flag that indicates whether Comments are secure */
  public secureComments = false;
  /** Used to disable User Fields form by user permissions. */
  public disableUserFieldsForm = false;
  /** Used to disable General form by user permissions. */
  public disableGeneralForm = false;
  /** guards the SNOMED filter parameter fed to the Drug lookup */
  public drugFilter = DictFilter.FormularySNOMEDHierarchy;
  /** OID of the currently selected Drug — drives the SNOMED hierarchy filter parameter. */
  public drugSnomedParameter = '0';
  /** User Fields render gating — set true in getDrugTherapyFromDB before assignFields (never in afterUserFieldsLoaded). */
  public loadedUserFields = false;
  /** whether the User Fields tab has been rendered/hydrated */
  public renderedUF = false;
  /** stored rendered-UF flag on pill restore */
  public storedRenderedUf: boolean;
  /** whether the extended screen has any mandatory field */
  public hasMandatory: boolean;
  /** User Fields tab invalid flag */
  public isInvalidUF = false;
  /** whether there are mandatory user field rules */
  public hasMandatoryUserFields: boolean;
  /** whether the current save is a Save (stay) vs Save & Close */
  public saveOnly: number;
  /** whether Save button was clicked (vs Save & Close) */
  public isSaveBtnClicked: boolean;
  /** Subscription for lockID cleanup */
  public lockIdSubscription: Subscription;
  /** Subscription for the "Record is Locked" message modal, torn down once the user responds. */
  public dtLockSubscription: Subscription;
  /** Metadata passed to the tools-bar Generate documents component */
  public moduleInfo: ModuleInfo;
  /** Selected document-generation template, set by the Generate documents component */
  public documentGenerateSelected: string = null;
  /** Function code used for document-list count/query — inquiry codes map back to their edit code
   * (matches Blood Bank's initDocumentList, blood-bank.component.ts:257-265). */
  public functionCodeDocumentList: MidasFunctions;
  /** CPT copyright notice shown in the lower button bar */
  public cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();

  /** constructor for the Drug Therapy parent component */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected drugTherapyService: QMService,
    protected rulesService: RulesService,
    public utils: Utilities,
    protected toastService: ToastNotificationService,
    private locationcur: Location,
    private cdRef: ChangeDetectorRef,
    protected uiControlComponentService: UIControlComponentService,
    private ngZone: NgZone,
    protected commonPropertiesService: CommonPropertiesService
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
      cdRef,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      null,
      toastService
    );

    this.moduleFunction = this.careManagementFunctions?.getFunctionFromFunctionCode(MidasFunctions.DTE);
    this.navStartEventSubscribe();
  }

  /** Initialize current instance */
  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.displayTabs = true;
    this.drugTherapyForm = this.getDefaultDrugTherapyForm();
    this.theForm = this.drugTherapyForm;
    this.uiControlComponentService.GenericUF.next(true);
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));

    if (!this.encounterOID) {
      this.initializePageTracking({
        FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
        EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
        PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
        EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      });
    }

    // Patient should be gathered by initializePageTracking.
    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.drugTherapy) {
      this.getDrugTherapyFromDB();
    }

    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
    };
    if (this.patientOID !== undefined) {
      // Document-list count/query — inquiry codes map back to their edit code (matches Blood Bank's
      // initDocumentList, blood-bank.component.ts:257-265).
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
      this.countOfList();
      if (!this.drugTherapyForm.get('documentList')) {
        this.drugTherapyForm.addControl('documentList', this.fb.array([]));
      }
      this.registerForSidebarDocument();
    }

    this.setSecureComments();

    this.lockIdSubscription = this.openItemsService.lockIdEvent.subscribe((lockIdArray: number[]) => {
      for (const lockId of lockIdArray) {
        this.cleanupPage(lockId);
      }
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.drugTherapyForm, this.drugTherapy, this.accessLog, event.closeDirtyForm);
      }
    });

    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
  }

  /** AfterViewInit - restore comment panel state and register the sidebar subscription. */
  ngAfterViewInit(): void {
    super.ngAfterViewInit(this.drugTherapyForm, this.drugTherapy);
    setTimeout(() => {
      if (this.commentSidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
        this.drugTherapyForm?.get('Comments')?.setValue(this.drugTherapy?.Comments);
      }
      this.registerForSidebarComments();
    }, 100);
  }

  /** Track dirty status for the footer pill. */
  ngDoCheck(): void {
    if (this.drugTherapyForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.drugTherapyForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** Destroy current instance */
  ngOnDestroy(): void {
    this.lockIdSubscription?.unsubscribe();
    this.lastCommentStatus = this.commentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.commentSidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.sidebarEnabled = false;
    super.ngOnDestroy();
    this.cdRef.detach();
  }

  /** getDefaultDrugTherapyForm builds the reactive form for all General fields + AdverseReactions + Comments. */
  public getDefaultDrugTherapyForm(): UntypedFormGroup {
    return this.fb.group(
      {
        // Drug Details
        Drug: ['', [this.customValidators.dictionaryRequiredValidator(), Validators.required]],
        // Date is NOT required — only its syntax is validated when a value is entered.
        DateAdministered: ['', [this.customValidators.dateSyntaxValidator('Date')]],
        Dose: ['', [Validators.maxLength(10), this.customValidators.noInvalidCacheCharacters()]],
        // Drug Details & Reactions
        Route: [''],
        Frequency: [''],
        Duration: ['', [Validators.maxLength(10), this.customValidators.noInvalidCacheCharacters()]],
        // AdverseReactions modelled as an array on the wire regardless of the single-lookup rendering (CF-016 / OQ #6).
        // noDuplicateValidator flags the same reaction picked twice, matching Indicator Graph's facilities pattern.
        AdverseReactions: this.fb.array(
          [this.fb.group({ Reaction: [''], ReactionName: [''] })],
          [this.customValidators.noDuplicateValidator('Reaction')]
        ),
        // Order Information
        Physician: [''],
        Indication: [''],
        Use: [''],
        // Clinical Criteria & Justification
        BloodLevel: ['', [Validators.maxLength(10), this.customValidators.noInvalidCacheCharacters()]],
        // Justified persists as the STRING 'Yes'/'No'/'' — NOT a boolean (CF-018 round-trip).
        Justified: [''],
        Tracer: ['', [Validators.maxLength(100), this.customValidators.noInvalidCacheCharacters()]],
        // Secure comment field — id DRUGTHERAPY.COMMENTS, edited through the tools-bar side panel.
        Comments: ['', this.customValidators.noInvalidCacheCharacters()],
      },
      { validator: this.validateTab() }
    );
  }

  /** the AdverseReactions form array accessor */
  public get adverseReactions(): UntypedFormArray {
    return this.drugTherapyForm.get('AdverseReactions') as UntypedFormArray;
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetDrugTherapyTabReference();
  }

  /** initializePageTracking sets up open items, gathers stored data, and sets up local variables. */
  public initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.EpisodeOID;

    const route = '/clinicaldatamanagement/drug-therapy/' + componentKey?.split('|').join('/');
    const pillParams = { Name: 'Drug Therapy - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID ? storedData.encounterOID : parameters.EncounterOID;
        this.patientOID = storedData.patientOID ? storedData.patientOID : parameters.PatientOID;
        this.episodeOID = storedData.episodeOID ? storedData.episodeOID : parameters.EpisodeOID;
        this.drugTherapy = storedData.theData;
        this.theData = this.drugTherapy;
        // Always start with validation hidden, only show on save click
        this.submittedInvalid = false;
        this.AccessLogID = storedData.accessLogID;
        this.extScreenData = storedData.extScreenData;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.patient = storedData.patient;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.commentSidebarEnabled = storedData?.commentSidebarState ?? false;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        this.storedRenderedUf = storedData.renderedUf;
        this.loadedUserFields = storedData.loadedUserFields ?? false;
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        // Restore User Fields render gate when the extended screen has data (pattern per risk-event).
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
        let desc = '';
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient?.Info?.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        this.assignFields(fromStorage);
        this.drugTherapyForm?.get('Comments')?.patchValue(this.drugTherapy?.Comments);
      } else {
        this.encounterOID = parameters.EncounterOID;
        this.patientOID = parameters.PatientOID;
        this.episodeOID = parameters.EpisodeOID;
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID, 10);
      this.patientOID = parseInt(parameters.PatientOID, 10);
      this.episodeOID = parseInt(parameters.EpisodeOID, 10);
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
  }

  /** Get patient demographics from the database. */
  public getPatientFromDB(): Subscription {
    return this.patientService.getPatDemo(this.patientOID, this.encounterOID).subscribe(
      (response) => {
        this.patient = response;
        this.patient.Info.EpisodeOID = this.episodeOID;
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          if (this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          encStartDate = this.patient.Info.EncStartDate ? this.patient.Info.EncStartDate : '';
          encType = this.patient.Info.EncType ? this.patient.Info.EncType : '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** Get the Drug Therapy record (one per episode) from the database. */
  public getDrugTherapyFromDB(): void {
    this.subSink.sink = this.drugTherapyService
      .getDrugTherapy(this.encounterOID, this.episodeOID, this.functionCode === MidasFunctions.DTI)
      .subscribe(
        (response) => {
          this.drugTherapy = response.Data;
          this.theData = this.drugTherapy;
          this.drugTherapy.ExtScreenID = response.Data?.ExtScreenID;
          if (response.ExtScreenData?.RootField) {
            // Force a new object reference for OnPush detection, then open the render gate BEFORE assignFields.
            this.extScreenData = { ...response.ExtScreenData };
            this.loadedUserFields = true;
            this.cdRef.detectChanges();
          }
          if (this.drugTherapy?.Comments) {
            this.hasOldComments = true;
          }
          // Ensure validation is not shown on initial load
          this.submittedInvalid = false;
          this.assignFields(false);
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** Resolve secure-comment flags. Legacy id derived as DRUGTHERAPY.COMMENTS; 'ESCM' grants override. */
  public setSecureComments(): void {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService.getSecureComment('DRUGTHERAPY.COMMENTS').subscribe((response) => {
      this.secureComments = response.Secured;
    });
  }

  /** Toggle the Comments tools-bar side panel. Closes the Document List panel first — only one
   * sidebar section should ever be open at a time (matches Quality Management's toggleCommentSidebar). */
  public toggleCommentSidebar(): void {
    if (this.sidebarEnabled) {
      this.sidebarEnabled = false;
      this.sidebarCommentService.setDocumentSidebarStatus(false);
    }
    this.sidebarCommentService.setCommentSidebarStatus(!this.commentSidebarEnabled);
  }

  /** registerForSidebarDocument override — the base version (modulecomponent.ts:465-488) passes the raw
   * function code. An `…I` inquiry code must be mapped back to its edit code for the list query
   * (matches Blood Bank's override, blood-bank.component.ts:296-318). */
  public override registerForSidebarDocument(value?): void {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          const documentList = this.theForm?.get('documentList');
          if (this.sidebarEnabled && documentList) {
            this.sidebarCommentService.setDocumentDetails({
              documentList,
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              episodeOID: this.episodeOID,
              formOID: value?.formOID,
              extID: value?.extID,
              discardCleanup: value?.discardCleanup,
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

  /** documentListToast opens the Document List panel, closing Comments first — only one sidebar
   * section should ever be open at a time (matches Quality Management's documentListToast). */
  public documentListToast(): void {
    if (this.documentLength === 0) {
      this.toastService.genericToast(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
      return;
    }
    if (this.commentSidebarEnabled) {
      this.commentSidebarEnabled = false;
      this.sidebarCommentService.setCommentSidebarStatus(false);
    }
    this.toggleDocumentSidebar();
  }

  /** Register for the shared comment side panel status + detail changes. */
  public registerForSidebarComments(): void {
    if (this.drugTherapyForm?.get('Comments')?.value) {
      this.hasOldComments = true;
    }
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.commentSidebarEnabled = status;
          if (this.commentSidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureComments,
              commentsData: this.drugTherapyForm?.get('Comments')?.value,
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
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.drugTherapyForm?.get('Comments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.drugTherapyForm?.get('Comments')?.markAsDirty();
      });
  }

  /** onAssignedField sets the form field values from the loaded data. */
  protected onAssignedField(): void {
    this.hydrateAdverseReactions();
    this.drugTherapyForm.patchValue(this.drugTherapy);
    this.drugSnomedParameter = this.drugTherapy?.Drug?.OID ? this.drugTherapy.Drug.OID.toString() : '0';
    this.setInquiryMode();
    this.setFormStatus();
  }

  /** afterUserFieldsLoaded runs after the extended-screen data has been loaded. */
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.drugTherapyForm.patchValue(this.drugTherapy);
    if (this.drugTherapy && this.patient?.Info?.PatientOID) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }
    if (!fromStorage && this.drugTherapy?.OID !== 0) {
      // Existing record opened → Access log.
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.drugTherapy);
      // Note: Validation display is controlled by save click, not on load
      // Removed auto-enabling of validation for mandatory fields on load
    }
    this.spinner?.hide();
  }

  /** hydrateAdverseReactions grows the form array to match the loaded record before patchValue (CF-016).
   * Guards against data-loss when a legacy record carries 2+ reactions but the design renders one lookup (OQ #6).
   */
  private hydrateAdverseReactions(): void {
    const reactions = this.drugTherapy?.AdverseReactions ?? [];
    const arr = this.adverseReactions;
    while (arr.length < Math.max(reactions.length, 1)) {
      arr.push(this.fb.group({ Reaction: [''], ReactionName: [''] }));
    }
  }

  /** Save the Drug Therapy record. */
  saveForm(): void {
    this.isSaveBtnClicked = this.closeEvent === 'Save';
    this.saveClicked = true;
    if (this.invalidTabAndFields?.clear) {
      this.invalidTabAndFields.clear();
    }
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    this.ngZone.runOutsideAngular(() => {
      // eslint-disable-next-line @typescript-eslint/no-misused-promises, @typescript-eslint/require-await
      setTimeout(async () => {
        this.ngZone.run(async () => {
          await this.performSaveValidation();
        });
      }, 0);
    });
  }

  /** Save entry point for the Save (stay) button. */
  public onSave(): void {
    this.closeEvent = 'Save';
    this.saveForm();
  }

  /** Save entry point for the Save & close button. */
  public onSaveAndClose(): void {
    this.closeEvent = 'SaveClose';
    this.saveForm();
  }

  private async performSaveValidation(): Promise<void> {
    this.updateMandatoryFlags();
    this.hasMandatory = this.rulesService.hasMandatoryField(
      this.extScreenData?.RootField?.Fields || [],
      this.extScreenData
    );
    // If mandatory user fields exist but the UF tab was never rendered, force it before saving.
    if (
      this.drugTherapyForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave();
      return;
    }
    this.isInvalidUF = false;

    this.drugTherapyForm.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    this.child?.theForm?.updateValueAndValidity({ onlySelf: true, emitEvent: false });

    let userFieldsValid = true;
    if (!this.disableUserFieldsForm) {
      const userFieldRulesPassed = await this.child?.processOnSaveRules();
      if (this.child && (!this.child?.theForm?.valid || !userFieldRulesPassed)) {
        userFieldsValid = false;
      }
    }
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.drugTherapyForm);
    }

    if (this.drugTherapyForm.valid && userFieldsValid) {
      this.finishSave();
    } else {
      this.processInvalidSave();
    }
  }

  private saveDocumentListEdits(): void {
    const documentsToSave = new Map<string, ReporTrackDocumentListItem>();
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        Object.entries(documentData)
          // document-list parks `expandedDocumentOID` / `invalidPage` / `invalidDocumentOID` under the
          // same key (document-list.component.ts:867-876) — only the DocumentOID keys are documents.
          .filter(
            ([docOID]) =>
              docOID !== 'expandedDocumentOID' && docOID !== 'invalidPage' && docOID !== 'invalidDocumentOID'
          )
          .forEach(([docOID, data]: [string, { DocumentComment?: string; Files?: unknown[] }]) => {
            documentsToSave.set(docOID, {
              DocumentOID: docOID,
              Comment: data?.DocumentComment ?? '',
              OID: docOID,
              Files: Array.isArray(data?.Files) ? this.sharedExtractFiles(data.Files) : [],
            } as unknown as ReporTrackDocumentListItem);
          });
      }
    }

    const documentListArray = this.theForm?.get('documentList') as UntypedFormArray;
    documentListArray?.controls.forEach((control) => {
      const documentOID = String(control.get('DocumentOID')?.value ?? '');
      const filesArray = control.get('Files') as UntypedFormArray;
      const edited = (control.get('DocumentComment')?.dirty || filesArray?.touched) ?? false;
      // Untouched rows are posted only when the snapshot already carries that document, so its stale
      // copy is replaced rather than sent alongside — an unedited row that nothing cached has nothing
      // to save (same rows the base sharedDocumentListSave skips).
      if (!documentOID || (!edited && !documentsToSave.has(documentOID))) return;
      documentsToSave.set(documentOID, {
        DocumentOID: Number(documentOID) || 0,
        Comment: control.get('DocumentComment')?.value?.trim() || null,
        OID: Number(documentOID) || 0,
        Files: filesArray?.controls.length
          ? this.sharedExtractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
          : [],
      } as unknown as ReporTrackDocumentListItem);
    });

   documentsToSave.forEach((item) => {
      this.coreService.documentCMDocListSet(item).subscribe();
    });
  }

  /** finishSave builds the payload and posts it. */
  private finishSave(): void {
    this.saveDocumentListEdits();

    this.buildDrugTherapy();

    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
    }

    // Strip the leading secure-comment marker character ($C(4)) before POST (CF-006).
    if (this.drugTherapy?.Comments?.charCodeAt(0) === 4) {
      this.drugTherapy.Comments = this.drugTherapy.Comments.substr(1);
    }

    // Single record per episode — OID = EpisodeOID on save.
    if (this.episodeOID !== 0) {
      this.drugTherapy.OID = this.episodeOID;
    }

    // Capture whether this is a first-save of an existing episode (create) before the response mutates OID.
    const isNewRecord = this.theData?.OID === 0 || this.theData?.OID === undefined;

    const payload = {
      Data: this.drugTherapy,
      ExtScreenData: this.extScreenData,
    };

    this.subSink.sink = this.drugTherapyService.setDrugTherapy(payload).subscribe(
      (response) => {
        if (response > 0) {
          this.episodeOID = response;
          this.drugTherapy.OID = response;
          // Keep the Generate documents metadata in sync — a first save resolves the real EpisodeOID.
          this.moduleInfo = { ...this.moduleInfo, EpisodeOID: String(this.episodeOID) };
          this.cd.detectChanges();
          if (isNewRecord) {
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.drugTherapy);
          } else {
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.drugTherapy);
          }
          this.AccessLogSaved = true;
          this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
          const isDocumentGenerate = this.documentGenerateSelected !== null;
          if (!isDocumentGenerate) {
            this.toastService.successToast();
          }
          // Generate document also stays on the form — the lookup opens over the saved record.
          if (this.isSaveBtnClicked || isDocumentGenerate) {
            // Save (stay) — refresh in place.
            this.loadTheData();
            this.rewriteURL();
            this.theForm?.markAsPristine();
            this.child?.theForm?.markAsPristine();
          } else {
            // Save & Close — release lock and leave.
            this.cleanupPage(this.drugTherapy?.LockID);
            this.router.navigate([this.getReturnRoute()]);
          }
          if (isDocumentGenerate) {
            this.openDocumentGenerateLookup();
          }
        }
      },
      () => this.toastService.ErrorToast()
    );
  }

  /** buildDrugTherapy merges the form value onto the loaded record and normalizes for save. */
  public buildDrugTherapy(): void {
    this.drugTherapy = { ...this.drugTherapy, ...this.drugTherapyForm?.value };
    this.cleanUpForm();
  }

  /** cleanUpForm removes empty adverse-reaction rows so blank lookups do not persist. */
  protected cleanUpForm(): void {
    if (this.drugTherapy) {
      delete (this.drugTherapy as Record<string, unknown>).documentList;
    }
    if (this.drugTherapy?.AdverseReactions) {
      this.drugTherapy.AdverseReactions = this.drugTherapy.AdverseReactions.filter((ar) => {
        const reaction = ar?.Reaction;
        return !!(reaction && (typeof reaction === 'string' || (reaction instanceof Object && (reaction as { OID?: number })?.OID > 0)));
      });
    }
  }

  /** openDocumentGenerateLookup opens the single/group document lookup selected in the tools bar, then resets. */
  private openDocumentGenerateLookup(): void {
    const selected = this.documentGenerateSelected;
    this.documentGenerateSelected = null;
    if (selected === 'singleDocument') {
      this.generateDocumentsComponent?.loadSingleDocument();
    } else if (selected === 'groupDocument') {
      this.generateDocumentsComponent?.loadGroupDocument();
    }
  }

  /** processInvalidSave surfaces validation on the correct tab. */
  public processInvalidSave(): void {
    super.processInvalidSave(DrugTherapyTabs);
    if (this.drugTherapyForm.invalid && this.drugTherapyForm.touched) {
      this.drugTherapyForm.markAsDirty();
    }
    // Validation failed — drop the pending document selection so a later plain Save does not pop the lookup.
    this.documentGenerateSelected = null;
  }

  /** updateMandatoryFlags refreshes the mandatory-UF flags from the child. */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.drugTherapyForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }

  /** navigateToUserFieldsTab forces the User Fields tab active when a mandatory UF is unmet. */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === DrugTherapyTabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(DrugTherapyTabs.UserFields.toString(), new Set(['UserFields']));
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  /** loadUFOnSelect renders the User Fields tab lazily on first select. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any): void {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildDrugTherapy();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  /** SNOMED filter: constrain the Drug lookup to the hierarchy driven by the currently selected Drug. */
  public onDrugChanged(): void {
    const drug = this.drugTherapyForm.get('Drug')?.value;
    this.drugSnomedParameter = drug?.OID ? drug.OID.toString() : '0';
  }

  /** setInquiryMode gates entry vs read-only based on the function code + lock. */
  public setInquiryMode(): void {
    if (this.functionCode === MidasFunctions.DTI || this.drugTherapy?.LockID === 0) {
      this.isInquiryMode = true;
      this.disableUserFieldsForm = true;
      this.drugTherapyForm.disable();
      // Remove the lock in inquiry mode so the server does not hold it.
      if (this.drugTherapy?.LockID) {
        this.lockingService.removeLock(this.drugTherapy.LockID);
      }
      const thisComponentKey = this.openItemsService.getItem(this.footerItemIndex)?.componentKey;
      if (thisComponentKey) {
        const updatedComponentKeyValue = thisComponentKey.replace(MidasFunctions.DTE, this.functionCode);
        this.updateMyFooter({ name: 'Drug Therapy - Read-Only', componentKey: updatedComponentKeyValue });
      }
    } else {
      this.isInquiryMode = false;
      this.drugTherapyForm.enable();
      this.updateMyFooter({ name: 'Drug Therapy - Entry' });
    }
  }

  /** setFormStatus marks the form clean/dirty based on the restored dirty flag. */
  public setFormStatus(): void {
    if (this.isDirty) {
      this.drugTherapyForm.markAsTouched();
      this.drugTherapyForm.markAsDirty();
    } else {
      this.drugTherapyForm.markAsUntouched();
      this.drugTherapyForm.markAsPristine();
    }
  }

  /** unsubscribeHandler logs Cancel when the page is torn down without a save. */
  public unsubscribeHandler(): void {
    super.unsubscribeHandler();
    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (!this.AccessLogSaved) {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.drugTherapy);
    }
  }

  /** countOfList override — the base implementation (modulecomponent.ts:432-436) sets documentLength
   * inside a subscribe with no change-detection nudge, so under OnPush the tools-bar button keeps
   * reading "Document list (0)". Same compensation Blood Bank makes (blood-bank.component.ts:459-465). */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData)?.subscribe((res: number) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cdRef.markForCheck();
    });
  }

  /** hasDeletePermission — there is no delete endpoint for Drug Therapy; delete is not available. */
  public hasDeletePermission(): boolean {
    // Legacy DrugTherapy.vb has no delete path and no DrugTherapyDelete server method exists.
    return false;
  }

  /** getDataToStore serializes the page state for pill restore. */
  protected getDataToStore(): DrugTherapyStorageEntity {
    this.buildDrugTherapy();
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.drugTherapyForm.dirty });
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      theData: this.drugTherapy,
      extScreenData: this.extScreenData,
      isDirty: this.drugTherapyForm.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      secureComments: this.secureComments,
      secureOverride: this.secureOverride,
      isInquiryMode: this.isInquiryMode,
      invalidTabAndFields: this.invalidTabAndFields,
      commentSidebarState: this.lastCommentStatus,
      loadedUserFields: this.loadedUserFields,
      renderedUf: this.renderedUF,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
    } as DrugTherapyStorageEntity;
  }

  /** rewriteURL updates the route + pill after a Save (stay) resolves the real EpisodeOID. */
  private rewriteURL(): void {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    if (!segments?.length) {
      return;
    }
    segments[segments.length - 1].path = this.episodeOID?.toString();
    const componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    const openItem = this.openItemsService.cmItemList?.OpenItems[this.footerItemIndex];
    if (openItem) {
      openItem.route = newUrl;
      openItem.componentKey = componentKey;
    }
    this.locationcur.go(newUrl);
  }

  /** closeForm cancels an inquiry-mode form. */
  public closeForm(): void {
    this.cancelForm(this.drugTherapyForm, this.drugTherapy, this.accessLog);
  }

  /** Loads Help Documentation. */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }

  /** Opens the episode selection modal to view/load other drug therapy episodes. */
  public openEpisodeSelection(): void {
    this.subSink.sink = this.coreService
      .getEpisodes(
        this.functionCode,
        this.encounterOID,
        this.patientOID,
        this.authenticationService.getUser()?.OID ?? 0,
        0, // focusOID - not applicable for drug therapy
        false // searchByQMNumber
      )
      .subscribe({
        next: (episodeResult) => {
          if (episodeResult?.Episodes && episodeResult.Episodes.length > 0) {
            const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
              {
                episoderesult: episodeResult,
                encounter: null,
                patient: null,
                nonpatient: null,
                toggleformsflag: false,
              },
              'episode-search-form'
            );

            const episodeModalRef = this.modalService.show(EpisodeselectComponent, modalOptions);
            const finishedSubscriber = episodeModalRef.onHidden.subscribe(() => {
              finishedSubscriber.unsubscribe();
              const formResult = episodeModalRef?.content?.formResult;

              if (formResult && formResult !== 'NEW') {
                const selectedEpisodeOID = typeof formResult === 'object' ? formResult.OID : formResult;
                if (selectedEpisodeOID && selectedEpisodeOID !== this.episodeOID) {
                  this.navigateToEpisode(selectedEpisodeOID);
                }
              } else if (formResult === 'NEW') {
                this.navigateToEpisode(0);
              }
            });
          } else {
            this.toastService.genericToast('No drug therapy episodes found for this encounter.', '', 'success');
          }
        },
        error: (err) => {
          console.error('Error fetching drug therapy episodes',err);
          this.toastService.genericToast('Unable to retrieve drug therapy episodes.', '', 'warning');
        },
      });
  }

  /** navigateToEpisode routes to the given episode, gating on a lock check when currently in
   * Inquiry mode — mirrors Concurrent Review's getEpisode()/showRecordIsLockedMessage() pattern.
   * @param selectedEpisodeOID the episode to open, or 0 for a new episode
   */
  private navigateToEpisode(selectedEpisodeOID: string | number): void {
    const routeParams = [
      '/clinicaldatamanagement/drug-therapy',
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      selectedEpisodeOID,
    ];
    if (this.isInquiryMode) {
      this.subSink.sink = this.lockingService
        .lockCheck('MIDDRUG', this.encounterOID, null, 18)
        .subscribe((lockStatus) => {
          if (lockStatus.Result === 'Locked') {
            this.showRecordIsLockedMessage(lockStatus, routeParams);
          } else {
            this.router.navigate(routeParams);
          }
        });
    } else {
      this.router.navigate(routeParams);
    }
  }

  /** showRecordIsLockedMessage opens the "Record is Locked" modal with Cancel / Open as Read-Only actions.
   * @param lockStatus the lock status returned by LockingService.lockCheck
   * @param routeParams the route to navigate to if the user chooses to open read-only
   */
  private showRecordIsLockedMessage(lockStatus: UIUXLockStatus, routeParams: (string | number)[]): void {
    this.dtLockSubscription = this.openMessage(
      'Record is Locked',
      'The record is open in entry mode by ' + lockStatus.UserName + ' and cannot be edited.',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        {
          text: 'Open as Read-Only',
          value: 'oaro',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        },
      ]
    ).subscribe(() => {
      this.dtLockSubscription?.unsubscribe();
      if (this.messageRef.content.value === 'oaro') {
        this.router.navigate(routeParams);
      }
    });
  }

  /** validateForm is invoked by cm-app-generate-documents once a document template is selected, then saves. */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.onSave();
  }

  /** validateTab suppresses invalid controls on inactive tabs during validation. */
  private validateTab(): object | null {
    return (): { [key: string]: string } | null => {
      if (this.submittedInvalid && this.drugTherapyForm && this.activeTabHeading) {
        const validationFields = this.tabReference?.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields?.length; i++) {
            if (
              !this.drugTherapyForm?.controls[validationFields[i]]?.disabled &&
              !this.drugTherapyForm?.controls[validationFields[i]]?.valid
            ) {
              return { invalidTab: this.activeTabHeading };
            }
          }
          this.invalidTabAndFields.delete(DrugTherapyTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }
}
