import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, UntypedFormArray, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import moment from 'moment';
import { tap } from 'rxjs';
import { AccessLogAction, EmergencyRoomExtendedScreenTuple, UserFormForm } from 'projects/cm-midas-api';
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
import { ModuleInfo } from 'src/cm-model/documen-generate';
import {
  EmergencyRoom,
  EmergencyRoomStorageEntity,
  EmergencyRoomTabs,
  GetEmergencyRoomTabReference,
} from 'src/cm-model/emergency-room';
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
import { EmergencyRoomGeneralComponent } from './general/general.component';
import { EmergencyRoomDiagnosisComponent } from './diagnosis/diagnosis.component';
import { HeaderComponent } from './header/header.component';
import { FooterComponent } from './footer/footer.component';
import { EmergencyRoomTestIds } from './emergency-room.testids';

/** Emergency Room parent container. Owns the single reactive FormGroup (GeneralTab +
 * DischargeDiagnosesTab sub-groups), load/save, tab-validation, storage, elapsed-time
 * computed() and the User Fields coordination. Each WinForms tab renders as its own child
 * component fed a per-tab form slice. */
@Component({
  selector: 'cm-app-emergency-room',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './emergency-room.component.html',
  styleUrls: ['./emergency-room.component.scss'],
  imports: [
    CommonModule,
    NgxSpinnerModule,
    TabsModule,
    CmCoreModule,
    HeaderComponent,
    FooterComponent,
    EmergencyRoomGeneralComponent,
    EmergencyRoomDiagnosisComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyRoomComponent
  extends ModuleComponent<EmergencyRoom, EmergencyRoomStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  readonly testIds: Readonly<Record<string, string>> = EmergencyRoomTestIds;


  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;

  /** Context passed to the shared Generate Documents tool. */
  public moduleInfo: ModuleInfo;
  /** Which document type the user chose to generate ('singleDocument' | 'groupDocument'); null = plain save. */
  public documentGenerateSelected: string = null;
  /** Document List sidebar toggle state */
  public documentSidebarEnabled: boolean = false;
  private lastDocumentStatus = false;

  /** User Fields extended-screen data. */
  public extScreenData: UserFormForm = {};
  /** true once UF data is loaded and the tab may render. */
  public loadedUserFields = false;
  /** true once the UF tab has been rendered (deferred render coordination). */
  public renderedUF = false;
  /** UF mandatory-field flags (component-local; not on the base). */
  public hasMandatory = false;
  public isInvalidUF = false;
  public hasMandatoryUserFields = false;
  /** save-and-close vs save-and-continue flag. */
  private saveAndCloseStatus = false;
  /** save-in-flight guard. */
  public saveClicked = false;
  /** true on iPad/tablet — switches the top-bar padding to a tighter class. */
  public isTabDevice = isIOSDevice();

  /** Seed data for the Discharge Diagnoses multi-select dictionary (cm-dictionarymultr). */
  public multiSelectData: { DischargeDiagnosis } = { DischargeDiagnosis: [] };

  /** Bumped whenever a General date/time control changes so the elapsedTime computed() recomputes. */
  private dateTimeTick = signal(0);

  /** Elapsed Time (H:MM), computed from the four date/time controls. Negative clamps to 0:00. */
  readonly elapsedTime = computed(() => {
    this.dateTimeTick(); // dependency
    return this.calculateElapsedTime();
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
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.EmergencyRoom,
      helpService,
      toastService
    );
    this.formName = 'EmerRoom';

    // Keep the readonly ElapsedTime control in sync with the computed value so it round-trips on save.
    effect(() => {
      const value = this.elapsedTime();
      const control = this.theForm?.get('GeneralTab.ElapsedTime');
      if (control && control.value !== value) {
        const wasPristine = control.pristine;
        control.setValue(value, { emitEvent: false });
        if (wasPristine) {
          control.markAsPristine();
        }
      }
    });
  }

  public async ngOnInit(): Promise<void> {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    await this.beforeOnInit();
    this.rulesService?.setValidationDisplayStatus(this.submittedInvalid);
    this.rulesService?.setclikedsaveformStatus(false);
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap?.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    this.initDocuments();
  }

  /** Initialize the Document List state (query context, documentList form array, count badge). */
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
    this.countOfList();
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
    setTimeout(() => this.registerForSidebarDocument(), 100);
  }

  ngOnDestroy(): void {
    this.lastDocumentStatus = this.documentSidebarEnabled;
    this.documentSidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    super.ngOnDestroy();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetEmergencyRoomTabReference();
  }

  /** The single reactive form with per-tab sub-groups. */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      GeneralTab: this.fb.group(
        {
          StartDate: ['', [Validators.required, this.customValidators?.dateSyntaxValidator()]],
          StartTime: ['', this.customValidators?.validateTime()],
          EndDate: ['', this.customValidators?.dateSyntaxValidator()],
          EndTime: ['', this.customValidators?.validateTime()],
          ElapsedTime: [{ value: '', disabled: true }],
          AttendingPhysician: [this.emptyDictEntry],
          TreatingPhysician: [this.emptyDictEntry],
          Disposition: [this.emptyDictEntry],
          AdmissionAcuity: ['', this.customValidators?.positiveInteger()],
          DischargeAcuity: ['', this.customValidators?.positiveInteger()],
          CodeArrest: [false],
          AdmittingDiagnosis: ['', this.customValidators?.noInvalidCacheCharacters()],
        },
        { validators: this.endDateTimeNotBeforeStartValidator() }
      ),
      DischargeDiagnosesTab: this.fb.group({
        // Managed by cm-dictionarymultr (single multiple-select dictionary), not a grid.
        DischargeDiagnosis: this.fb.array(
          [this.fb.group({ DischargeDiagnosis: [this.emptyDictEntry], DischargeDiagnosisName: [''] })],
          [this.customValidators?.noDuplicateValidator('DischargeDiagnosis')]
        ),
      }),
    });
  }

  /** Bumps the tick signal that drives the elapsedTime computed() and re-validates date/time. */
  recomputeElapsedTime(): void {
    this.dateTimeTick.update((n) => n + 1);
    // Re-validate the GeneralTab form group to check date/time cross-validation
    this.theForm.get('GeneralTab')?.updateValueAndValidity({ emitEvent: false });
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

  /** Computes elapsed time (H:MM) from the General date/time controls.
   * Only displays elapsed time when all four fields (StartDate, StartTime, EndDate, EndTime) have values. */
  private calculateElapsedTime(): string {
    const g = this.theForm?.get('GeneralTab');
    const startDate = g?.get('StartDate')?.value;
    const startTime = g?.get('StartTime')?.value;
    const endDate = g?.get('EndDate')?.value;
    const endTime = g?.get('EndTime')?.value;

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
  }

  /** Loads ER data + extended-screen user fields from the WebAPI. */
  protected loadTheData(): void {
    this.subSink.sink = this.encounterService
      .getEmergencyRoom(this.encounterOID, this.functionCode)
      .subscribe((response: EmergencyRoomExtendedScreenTuple) => {
        this.theData = (response?.Data as EmergencyRoom) ?? ({} as EmergencyRoom);
        if (this.theData.EncounterOID === 0 || this.theData.EncounterOID === undefined) {
          this.theData.EncounterOID = this.encounterOID;
        }
        if (this.theData.PatientOID === 0 || this.theData.PatientOID === undefined) {
          this.theData.PatientOID = this.patientOID;
        }
        this.extScreenData = response?.ExtScreenData ?? {};
        if (this.extScreenData?.RootField) {
          this.loadedUserFields = true;
        }
        this.assignFields(false);
      });
  }

  /** Patch loaded data into the form, seed the diagnoses multi-select, set inquiry mode and lock handling. */
  protected onAssignedField(fromStorage?: boolean): void {
    this.multiSelectData.DischargeDiagnosis = this.theData?.DischargeDiagnosis ?? [];
    this.theForm.get('GeneralTab')?.patchValue(this.theData);
    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);

    // recompute elapsed time from loaded values
    this.recomputeElapsedTime();

    if (!fromStorage && this.theData?.OID !== 0 && this.theData?.OID !== undefined) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
    this.spinner?.hide();
    // OnPush parent: theData is assigned inside an async load callback, which does not mark the
    // view dirty on its own. Force a check so the tab children render immediately on load rather
    // than waiting for an unrelated event (e.g. a tab click) to trigger change detection.
    this.cd?.detectChanges();
  }

  protected cleanUpForm(): void {
    // Drop empty rows and the cm-dictionarymultr display-only 'DischargeDiagnosisName' field so
    // the payload matches EmergencyRoom_DischargeDiagnosis ({ DischargeDiagnosis }).
    this.theData.DischargeDiagnosis = (this.clearEmptyArrays(this.theData.DischargeDiagnosis, [
      'DischargeDiagnosisName',
    ]) ?? []) as EmergencyRoom['DischargeDiagnosis'];
  }

  public getDataToStore(): string | EmergencyRoomStorageEntity {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    this.buildDataFromForm();
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
      theData: this.theData,
      extScreenData: this.extScreenData,
      userfieldsClicked: this.renderedUF,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  protected assignDataFromStorage(storedData: EmergencyRoomStorageEntity): void {
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.renderedUF = storedData.userfieldsClicked ?? false;
      this.hasMandatory = storedData.hasMandatoryField;
      this.isInvalidUF = storedData.isInvalidUf;
      this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
      this.documentSidebarEnabled = storedData.documentSidebarState ?? false;
      if (this.extScreenData?.RootField) {
        this.loadedUserFields = true;
      }
    }
    // Recompute elapsed time from stored date/time values
    this.recomputeElapsedTime();
    this.spinner?.hide();
    // Trigger change detection to ensure user fields component receives updated extScreenData
    this.cd?.detectChanges();
  }

  /** Merge the form values back into theData for save/store. */
  private buildDataFromForm(): void {
    const general = this.theForm.get('GeneralTab')?.getRawValue() ?? {};
    const diagnosisArray =
      (this.theForm.get('DischargeDiagnosesTab.DischargeDiagnosis') as UntypedFormArray)?.value ?? [];
    this.theData = {
      ...this.theData,
      ...general,
      DischargeDiagnosis: diagnosisArray,
    };
    this.cleanUpForm();
  }

  /** Save Form. @param saveAndClose true = Save & close, false = Save (stay). */
  public async saveForm(saveAndClose: boolean = false): Promise<void> {
    this.saveAndCloseStatus = saveAndClose;
    this.beforeSave();
    this.rulesService?.setValidationDisplayStatus(true);
    this.rulesService?.setclikedsaveformStatus(true);
    this.saveClicked = true;
    this.theForm.markAllAsTouched();

    // Check if START TIME or END TIME is missing and prompt user
    const startDate = this.theForm.get('GeneralTab.StartDate')?.value;
    const startTime = this.theForm.get('GeneralTab.StartTime')?.value;
    const endDate = this.theForm.get('GeneralTab.EndDate')?.value;
    const endTime = this.theForm.get('GeneralTab.EndTime')?.value;
    const startTimeMissing = startDate && (!startTime || startTime.trim() === '');
    const endTimeMissing = endDate && (!endTime || endTime.trim() === '');

    if (startTimeMissing || endTimeMissing) {
      this.saveClicked = false;
      this.showTimeMissingModal(saveAndClose, startTimeMissing, endTimeMissing);
      return;
    }

    const userFieldRulesPassed = await this.child?.processOnSaveRules();

    if (
      this.theForm.valid &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading
    ) {
      this.buildDataFromForm();
      if (this.child) {
        this.extScreenData = this.child.userFieldsData();
      }
      this.saveData(saveAndClose);
    } else {
      // Check for GeneralTab group-level validation errors (e.g., endBeforeStart)
      const generalTab = this.theForm.get('GeneralTab');
      if (generalTab?.errors?.endBeforeStart) {
        // Explicitly add General tab to invalid tabs for group-level errors
        this.invalidTabAndFields.set('General', new Set(['EndDate']));
      }
      this.processInvalidSave(EmergencyRoomTabs);
      this.saveClicked = false;
    }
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
        this.saveClicked = true;
        const userFieldRulesPassed = await this.child?.processOnSaveRules();
        if (
          this.theForm.valid &&
          (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
          !this.isLoading
        ) {
          this.buildDataFromForm();
          if (this.child) {
            this.extScreenData = this.child.userFieldsData();
          }
          this.saveData(saveAndClose);
        } else {
          // Check for GeneralTab group-level validation errors (e.g., endBeforeStart)
          const generalTab = this.theForm.get('GeneralTab');
          if (generalTab?.errors?.endBeforeStart) {
            // Explicitly add General tab to invalid tabs for group-level errors
            this.invalidTabAndFields.set('General', new Set(['EndDate']));
          }
          this.processInvalidSave(EmergencyRoomTabs);
          this.saveClicked = false;
        }
      }
    });
  }

  private saveData(saveAndClose: boolean): void {
    const saveOnly = saveAndClose ? 0 : 1;
    if (this.encounterOID) {
      this.theData.EncounterOID = this.encounterOID;
    }
    const payload: EmergencyRoomExtendedScreenTuple = {
      Data: this.theData,
      ExtScreenData: withoutSecureCommentMarkers(this.extScreenData),
      SaveOnly: saveOnly,
    };
    this.subSink.sink = this.encounterService.setEmergencyRoom(payload).subscribe({
      next: (response) => {
        if (response !== -1) {
          if (this.theData.OID === 0 || this.theData.OID === undefined) {
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
          } else {
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
          }
          this.AccessLogSaved = true;
          this.theData.OID = response;
          this.afterSuccessfulSave(true, !this.saveAndCloseStatus, false, this.documentGenerateSelected);
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          this.theForm?.markAsPristine();
          this.child?.theForm?.markAsPristine();
          this.saveClicked = false;
          if (this.documentGenerateSelected !== null) {
            if (this.documentGenerateSelected === 'singleDocument') {
              this.headerComponent?.generateDocumentsComponent?.loadSingleDocument();
            } else if (this.documentGenerateSelected === 'groupDocument') {
              this.headerComponent?.generateDocumentsComponent?.loadGroupDocument();
            }
            this.documentGenerateSelected = null;
          }
        } else {
          this.toastService.ErrorToast();
          this.saveClicked = false;
        }
      },
      error: () => {
        this.toastService.ErrorToast();
        this.saveClicked = false;
      },
    });
  }

  /** User Fields lazy-load on tab select. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(event?: any): void {
    if (event && !this.renderedUF) {
      this.renderedUF = true;
    }
  }

  /** Generate Documents selection handler — records the chosen document type then saves;
   * the document is generated on save success (see saveData). */
  public validateForm(event: string): void {
    this.documentGenerateSelected = event;
    this.saveForm();
  }

  /** Opens the Emergency Room help document from the top-bar Help button. */
  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('Encounter_Encounter');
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

  /** Toggles the document-list sidebar */
  public override toggleDocumentSidebar(): void {
    if (this.documentSidebarEnabled && !this.theForm?.get('documentList')?.valid) {
      return;
    }
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService.setDocumentSidebarStatus(false);
      this.documentSidebarEnabled = false;
      return;
    }
    this.sidebarCommentService.setDocumentDetails({
      documentList: this.theForm?.get('documentList'),
    });
    this.sidebarCommentService.setDocumentSidebarStatus(true);
    this.documentSidebarEnabled = true;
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

  /** Refreshes the document count badge */
  public override countOfList(): void {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.cd.markForCheck();
      this.cd.detectChanges();
    });
  }
}
