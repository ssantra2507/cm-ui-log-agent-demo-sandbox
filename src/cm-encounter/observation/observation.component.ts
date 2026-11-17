/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  computed,
  effect,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import moment from 'moment';
import { filter, map, tap } from 'rxjs';
import {
  AccessLogAction,
  MidasFunctions,
  Observation,
  ReporTrackDocumentListQuery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, isIOSDevice, withoutSecureCommentMarkers } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { ObservationStorageEntity, ObservationTabs, GetObservationTabReference } from 'src/cm-model/observation';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  ObservationService,
  OpenitemsService,
  PatientService,
  closePillEventData,
} from 'src/cm-services/public-api';
import { ObservationGeneralTabComponent } from './general-tab/observation-general-tab.component';
import { ObservationDxProceduresTabComponent } from './dx-procedures-tab/observation-dx-procedures-tab.component';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { ObservationTestIds } from './observation.testids';

/** Observation Component - parent container for the Observation encounter form (Encounter module). */
@Component({
  selector: 'cm-app-observation',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    TabsModule,
    CmCoreModule,
    HeaderComponent,
    ObservationGeneralTabComponent,
    ObservationDxProceduresTabComponent,
    FooterComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './observation.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./observation.component.scss'],
})
export class ObservationComponent
  extends ModuleComponent<Observation, ObservationStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  readonly testIds: Readonly<Record<string, string>> = ObservationTestIds;


  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};
  /** whether this is a tablet device (affects side padding) */
  public isTabDevice: boolean;
  /** Comment sidebar toggle state */
  public sidebarEnabled: boolean = false;
  /** flag indicating there were existing comments on load */
  private hasOldComments: boolean = false;
  /** multi-select seed data for the DX/Procedures tab */
  public multiSelectData = {
    DischargeDiagnosis: [],
    Procedures: [],
  };
  /** save-and-close state flag */
  private saveAndCloseStatus: boolean = false;
  /** flag to disable save buttons during save operation */
  public isSaving: boolean = false;

  /** Generate Documents / Document List state (documentLength/valueData/storageListener come from the base) */
  public documentSidebarEnabled: boolean = false;
  private lastDocumentStatus = false;
  public moduleInfo: ModuleInfo;
  /** which generate-document action was chosen (single vs group), pending a successful save */
  public documentGenerateSelected: string = null;
  /** effect that re-counts documents when the shared count signal is triggered */
  private countEffect: EffectRef;
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;

  /** tick signal bumped whenever a date/time field changes, to recompute elapsedTime */
  private elapsedTick = signal(0);
  /** computed elapsed time (H:MM) derived from Start/End Date+Time.
   * Only displays elapsed time when all four fields (StartDate, StartTime, EndDate, EndTime) have values. */
  public elapsedTime = computed(() => {
    // read the tick so the computed re-evaluates on date/time changes
    this.elapsedTick();
    const startDate = this.theForm?.get('StartDate')?.value;
    const startTime = this.theForm?.get('StartTime')?.value;
    const endDate = this.theForm?.get('EndDate')?.value;
    const endTime = this.theForm?.get('EndTime')?.value;

    // Return blank if any of the four required fields is missing or empty
    if (!startDate || !startTime || !startTime.trim() || !endDate || !endTime || !endTime.trim()) {
      return '';
    }

    const start = moment(`${startDate} ${startTime}`, ['MM/DD/YYYY h:mm A', 'MM/DD/YYYY HH:mm']);
    const end = moment(`${endDate} ${endTime}`, ['MM/DD/YYYY h:mm A', 'MM/DD/YYYY HH:mm']);

    if (!start.isValid() || !end.isValid()) {
      return '';
    }

    const diffMinutes = end.diff(start, 'minutes');
    if (diffMinutes < 0) {
      return '0:00';
    }

    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
  });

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
    private observationService: ObservationService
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
      CMFunctionsTree.Observation,
      helpService,
      toastService
    );

    this.formName = 'Observation';
    this.isTabDevice = isIOSDevice();

    // keep the readonly ElapsedTime control in sync with the computed signal
    effect(() => {
      const value = this.elapsedTime();
      this.theForm?.get('ElapsedTime')?.setValue(value, { emitEvent: false });
    });

    // re-count documents whenever the shared document-count signal is triggered
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
  }

  public async ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();
    this.getSecureComments();
    this.initDocuments();
  }

  /** Initialize the Generate Documents / Document List state */
  private initDocuments(): void {
    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: this.functionCode,
      EncounterOID: this.encounterOID,
      FocusOID: null,
    };
    this.countOfList(this.valueData);
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap?.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }

  ngAfterViewInit() {
    this.checkPendingCancel();
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
    }, 100);
  }

  ngOnDestroy(): void {
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.documentSidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.countEffect?.destroy();
    this.coreService.countOfDocument?.set(false);
    super.ngOnDestroy();
  }

  /** Reactive form definition */
  protected getReactiveForm(): FormGroup {
    return this.fb.group(
      {
        OID: [0],
        LockID: [0],
        ExtScreenID: [''],
        EncounterOID: [0],
        PatientOID: [0],
        StartDate: ['', [Validators.required, this.customValidators.dateSyntaxValidator()]],
        StartTime: ['', [this.customValidators.validateTime()]],
        EndDate: ['', [this.customValidators.dateSyntaxValidator()]],
        EndTime: ['', [this.customValidators.validateTime()]],
        ElapsedTime: [{ value: '', disabled: true }],
        AttendingPhysician: [this.emptyDictEntry],
        AdmittingPhysician: [this.emptyDictEntry],
        Disposition: [this.emptyDictEntry],
        Location: [this.emptyDictEntry],
        Room: ['', [this.customValidators.noInvalidCacheCharacters()]],
        PrincipalPayer: [{ value: this.emptyDictEntry, disabled: true }],
        SecondaryPayer: [{ value: this.emptyDictEntry, disabled: true }],
        Complaint: ['', [this.customValidators.noInvalidCacheCharacters()]],
        DischargeDiagnosis: this.fb.array([]),
        Procedures: this.fb.array([]),
      },
      { validators: this.endDateTimeNotBeforeStartValidator() }
    );
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetObservationTabReference();
  }

  /** Form group validator: End date/time must not precede start date/time. */
  private endDateTimeNotBeforeStartValidator() {
    return (group: FormGroup): { [key: string]: boolean } | null => {
      const startDate = group.get('StartDate')?.value;
      const startTime = group.get('StartTime')?.value;
      const endDate = group.get('EndDate')?.value;
      const endTime = group.get('EndTime')?.value;

      // Skip validation if any required field is missing or if end date is not provided
      if (!startDate || !endDate) {
        return null;
      }

      // Parse dates - default Start Time to 00:00, End Time to 23:59
      const start = moment(`${startDate} ${startTime || '00:00'}`, ['MM/DD/YYYY h:mm A', 'MM/DD/YYYY HH:mm']);
      const end = moment(`${endDate} ${endTime || '23:59'}`, ['MM/DD/YYYY h:mm A', 'MM/DD/YYYY HH:mm']);

      if (!start.isValid() || !end.isValid()) {
        return null;
      }

      // End date/time must not be before start date/time
      if (end.isBefore(start)) {
        return { endBeforeStart: true };
      }

      return null;
    };
  }

  /** Notified by child General tab when a date/time value changes - recompute elapsed time and re-validate */
  public onDateTimeChanged(): void {
    this.elapsedTick.update((v) => v + 1);
    // Re-validate the form to check date/time cross-validation
    this.theForm?.updateValueAndValidity({ emitEvent: false });
  }

  /** Load observation from the database */
  protected loadTheData() {
    this.subSink.sink = this.observationService
      .getObservation(this.encounterOID, this.functionCode)
      .subscribe((response) => {
        this.theData = response?.Data ?? {};
        if (this.theData.EncounterOID === 0 || this.theData.EncounterOID === undefined) {
          this.theData.EncounterOID = this.encounterOID;
        }
        if (this.theData.PatientOID === 0 || this.theData.PatientOID === undefined) {
          this.theData.PatientOID = this.patientOID;
        }
        if (this.theData.Comments) {
          this.hasOldComments = true;
        }
        this.multiSelectData.DischargeDiagnosis = this.theData?.DischargeDiagnosis ?? [];
        this.multiSelectData.Procedures = this.theData?.Procedures ?? [];
        this.extScreenData = response?.ExtScreenData ?? {};
        this.assignFields(false);
        this.cd?.detectChanges();
      });
  }

  protected onAssignedField(fromStorage?: boolean): void {
    this.theForm.patchValue(this.theData);

    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);

    // Principal/Secondary payer are always read-only (prefilled from encounter context)
    this.theForm.get('PrincipalPayer')?.disable();
    this.theForm.get('SecondaryPayer')?.disable();
    this.theForm.get('ElapsedTime')?.disable();

    // recompute elapsed time from loaded values
    this.onDateTimeChanged();

    if (!fromStorage && this.theData?.OID !== 0 && this.theData?.OID !== undefined) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }

  public getDataToStore(): string | ObservationStorageEntity {
    this.updateModelFromForm();
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      theData: this.theData,
      extScreenData: this.extScreenData,
      commentSidebarState: this.sidebarEnabled,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  protected assignDataFromStorage(storedData: ObservationStorageEntity) {
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.sidebarEnabled = storedData?.commentSidebarState ?? false;
      this.documentSidebarEnabled = storedData?.documentSidebarState ?? false;
      this.multiSelectData.DischargeDiagnosis = this.theData?.DischargeDiagnosis ?? [];
      this.multiSelectData.Procedures = this.theData?.Procedures ?? [];
    }
    this.spinner?.hide();
  }

  /** Save Form
   * @param saveAndClose true when Save & close was clicked
   */
  public async saveForm(saveAndClose: boolean = false) {
    this.saveAndCloseStatus = saveAndClose;
    this.isSaving = true;
    this.beforeSave();
    this.updateModelFromForm();
    this.theForm.markAllAsTouched();

    // Check if START TIME or END TIME is missing and prompt user
    const startDate = this.theForm.get('StartDate')?.value;
    const startTime = this.theForm.get('StartTime')?.value;
    const endDate = this.theForm.get('EndDate')?.value;
    const endTime = this.theForm.get('EndTime')?.value;
    const startTimeMissing = startDate && (!startTime || startTime.trim() === '');
    const endTimeMissing = endDate && (!endTime || endTime.trim() === '');

    if (startTimeMissing || endTimeMissing) {
      this.isSaving = false;
      this.showTimeMissingModal(saveAndClose, startTimeMissing, endTimeMissing);
      return;
    }

    const userFieldRulesPassed = await this.isUserFieldsValid();

    if (this.theForm.valid && userFieldRulesPassed && !this.isLoading) {
      if (!this.theData?.PatientOID && this.patientOID) {
        this.theData.PatientOID = this.patientOID;
      }
      if (!this.theData?.EncounterOID && this.encounterOID) {
        this.theData.EncounterOID = this.encounterOID;
      }
      this.theData.Comments = this.prepCommentForSave(this.theData.Comments || '');
      // Entry (Create) vs. Modify audit action
      if (this.theData.OID === 0 || this.theData?.OID === undefined) {
        this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
      } else {
        this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
      }
      this.saveData();
    } else {
      // Check for form group-level validation errors (e.g., endBeforeStart)
      if (this.theForm.errors?.endBeforeStart) {
        // Explicitly add GeneralTab to invalid tabs for group-level errors
        this.invalidTabAndFields.set('GeneralTab', new Set(['EndDate']));
      }
      this.processInvalidSave(ObservationTabs);
      this.documentGenerateSelected = null;
      this.isSaving = false;
    }
  }

  private saveData() {
    const extScreenData = withoutSecureCommentMarkers(this.extScreenData);
    this.subSink.sink = this.observationService.setObservation(this.theData, extScreenData).subscribe(
      (response) => {
        this.isSaving = false;
        if (response !== -1) {
          if (response > 0) {
            this.theData.OID = response;
          }
          this.afterSuccessfulSave(true, !this.saveAndCloseStatus);
          this.AccessLogSaved = true;
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.child?.theForm?.markAsPristine();
          // Generate document button click execution block
          if (this.documentGenerateSelected !== null) {
            if (this.documentGenerateSelected === 'singleDocument') {
              this.headerComponent?.generateDocumentsComponent?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.headerComponent?.generateDocumentsComponent?.loadGroupDocument();
            }
            this.documentGenerateSelected = null;
            return;
          }
          this.toastService.successToast();
        } else {
          this.toastService.ErrorToast();
        }
      },
      (err) => {
        this.isSaving = false;
        this.handleError(err, 'Unable to save the form');
      }
    );
  }

  /** Clean up empty multi-select arrays before save (strip display-only fields) */
  protected cleanUpForm(): void {
    this.theData.DischargeDiagnosis = this.clearEmptyArrays(this.theData.DischargeDiagnosis, [
      'DischargeDiagnosisName',
    ]);
    this.theData.Procedures = this.clearEmptyArrays(this.theData.Procedures, ['ProceduresName']);
  }

  /** Gets the various flags that indicate whether comments are secured */
  private getSecureComments() {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );
    this.subSink.sink = this.coreService?.getSecureComment('OBSERVATION.COMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (_err) => {
        console.error('Failed to retrieve secure comment configuration.');
        this.secureComments = false;
      },
    });
  }

  /** Toggle comments sidebar panel */
  public toggleCommentSidebar() {
    const commentsCtrl = this.theForm?.get('Comments');
    if (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) {
      return;
    }
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }

  /** Registers form to the comment sidebar service and syncs comment data */
  private registerForSidebarComments() {
    if (this.theData?.Comments) {
      this.hasOldComments = true;
    }
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              showTemplateSelection: false,
              isSecure: this.secureComments,
              commentsData: this.theData?.Comments,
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
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        if (!this.theData) {
          this.theData = {};
        }
        this.theData.Comments = commentsData;
      });
  }

  /** Opens the document-list sidebar, or warns when there are no documents */
  public override documentListToast(): void {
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

  /** Toggles the document-list sidebar (closing the comment sidebar if open) */
  public override toggleDocumentSidebar(): void {
    if (this.documentSidebarEnabled && !this.theForm?.get('documentList')?.valid) {
      return;
    }
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
      this.documentSidebarEnabled = false;
      return;
    }
    if (this.sidebarEnabled) {
      this.sidebarCommentService.setCommentSidebarStatus(false);
      this.sidebarEnabled = false;
    }
    this.sidebarCommentService.setDocumentDetails({
      documentList: this.theForm.get('documentList'),
    });
    this.sidebarCommentService.setDocumentSidebarStatus(true);
    this.documentSidebarEnabled = true;
  }

  /** Refreshes the document count badge */
  public override countOfList(valueOfData?: ReporTrackDocumentListQuery): void {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cd.markForCheck();
      this.cd.detectChanges();
    });
  }

  /** Registers for the document sidebar status stream and syncs the document list */
  public override registerForSidebarDocument(): void {
    const reopenPanel = this.documentSidebarEnabled;
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.documentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              documentLength: this.documentLength,
              functionCode: this.functionCode,
              isInquiryMode: this.isInquiryMode,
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

  /** Called by cm-app-generate-documents when a document is selected - saves then generates */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  /** Loads Help Documentation */
  public loadHelpDocument() {
    this.helpService.loadHelpDocument('Encounter_Encounter');
  }

  /** Shows modal when START TIME, END TIME, or both are missing, asking user to confirm save. */
  private showTimeMissingModal(saveAndClose: boolean, startTimeMissing: boolean, endTimeMissing: boolean): void {
    let message = '';
    if (startTimeMissing && endTimeMissing) {
      message = 'Start time and End time are missing. Would you like to save as entered?';
    } else if (startTimeMissing) {
      message = 'Start time is missing. Would you like to save as entered?';
    } else if (endTimeMissing) {
      message = 'End time is missing. Would you like to save as entered?';
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: '',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const modalSub = modalRef.onHide.subscribe(async () => {
      modalSub.unsubscribe();
      if (modalRef?.content?.value === 'Yes') {
        this.isSaving = true;
        const userFieldRulesPassed = await this.isUserFieldsValid();
        if (this.theForm.valid && userFieldRulesPassed && !this.isLoading) {
          if (!this.theData?.PatientOID && this.patientOID) {
            this.theData.PatientOID = this.patientOID;
          }
          if (!this.theData?.EncounterOID && this.encounterOID) {
            this.theData.EncounterOID = this.encounterOID;
          }
          this.theData.Comments = this.prepCommentForSave(this.theData.Comments || '');
          if (this.theData.OID === 0 || this.theData?.OID === undefined) {
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
          } else {
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
          }
          this.saveData();
        } else {
          // Check for form group-level validation errors (e.g., endBeforeStart)
          if (this.theForm.errors?.endBeforeStart) {
            // Explicitly add GeneralTab to invalid tabs for group-level errors
            this.invalidTabAndFields.set('GeneralTab', new Set(['EndDate']));
          }
          this.processInvalidSave(ObservationTabs);
          this.documentGenerateSelected = null;
          this.isSaving = false;
        }
      }
    });
  }
}
