import { CommonModule } from '@angular/common';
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
} from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, FormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  DictTerm,
  AccessLogAction,
  DocumentGroupGetRequest,
  DocumentCMDocListUIUXResponse,
  FunctionListItem,
  GetDocumentRequest,
  MidasFunctions,
  ReporTrackDocument,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentListStorageEntity, DocumentListUtility } from 'src/cm-model/document-list-storage-entity';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ISymplRadioGroupOption, SymplRadioGroupCustomEvent } from '@symplr-ux/alloy-components';
import { ReactiveFormsModule } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { MenuService } from 'src/cm-services/core/menu.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
type UICMFunction = FunctionListItem & CMFunction;
import { PatientLookupDetails } from 'src/cm-model/patient';
import { firstValueFrom, merge } from 'rxjs';
import { MidasUser } from 'src/cm-model/user';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
@Component({
  selector: 'cm-app-documentlist-utility',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxSpinnerModule, CmCoreModule, ReactiveFormsModule, DocumentListComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './documentlist-utility.component.html',
  styleUrl: './documentlist-utility.component.scss',
})
export class DocumentlistUtilityComponent
  extends ModuleComponent<DocumentListUtility, DocumentListStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  private midasUser: MidasUser;
  private restoredTouchedControls: string[] = [];
  public bsModalRef: BsModalRef;
  public docOptions: ISymplRadioGroupOption[] = [
    {
      key: '1',
      text: 'Patient',
    },
    {
      key: '2',
      text: 'Encounter',
    },
    {
      key: '3',
      text: 'Document',
    },
    {
      key: '4',
      text: 'Document Group',
    },
    {
      key: '5',
      text: 'Function',
    },
  ];
  public hasResults: boolean = false;
  public radioSelected: string;
  public docOptionSelection: string;
  public submittedInvalid: boolean = false;
  private previousRadioSelected: string; // Track previous selection for cancel revert
  public selectedvalue: string;
  public lookupID: string | number;
  public selectedDictionary: string;
  public gridCount: number = 0;
  public docListUtilityPayload: ReporTrackDocumentListQuery;
  public PatientDetails: PatientLookupDetails;
  public countEffect: EffectRef;
  public previousOID: number;
  public savedData: Record<string, unknown>;
  public targetPage: number;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  public theformStateDirty: boolean;
  public clickedReset: boolean;
  public hasValueForFields: boolean;
  public docNameFromStore: string;

  get hasInvalidCharacter(): boolean {
    const savedData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return !!savedData.invalidPage;
  }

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
    documentService: DocumentService,
    private documentReport: DocumentViewerService,
    protected fieldTabService: FieldTabService,
    private menuservice: MenuService,
    protected toastService: ToastNotificationService,
    public cdRef: ChangeDetectorRef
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
      toastService
    );
    this.countEffect = effect(() => {
      this.commonEffectDocument();
    });
  }
  commonEffectDocument() {
    const triggerCount = this.coreService.countOfDocument();
    if (triggerCount) {
      this.countOfListDocumentGroup();
    }
  }

  ngAfterViewInit(): void {
    super.ngAfterViewInit();
    this.restoredTouchedControls.forEach((key) => {
      this.theForm.get(key)?.markAsTouched();
    });
    this.cdRef.detectChanges();
  }

  ngOnDestroy(): void {
    if (this.savedData) {
      this.documentListComponent?.storeCurrentPageData();
    }
    this.countEffect.destroy();
    super.ngOnDestroy();
    this.theForm.controls.patientName.setValue(null);
    this.patientService.patientLookupDetails.next(null);
  }
  ngOnInit() {
    this.storageKey = `docList_CMDL`;
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    // clear patient
    this.patientService.clearPatient();

    // Set initial footer description with default selection
    this.updateMyFooter({ description: `${this.docOptionSelection} search` });
    this.theData = this.theForm.value; // to pass the simulated behavior will change accordingly

    this.subSink.sink = this.patientService.patientLookupDetails.subscribe((patientLookupDetails) => {
      if (!patientLookupDetails?.OID && !patientLookupDetails?.Name) {
        return;
      }
      this.PatientDetails = patientLookupDetails;

      this.getPatientFromDetails();
      this.selectedvalue =
        this.docOptionSelection === 'Encounter'
          ? `${patientLookupDetails?.Name} - ${patientLookupDetails?.SelectedEncounter?.StartDate}`
          : `${patientLookupDetails?.Name}`;

      // Patch the form with patientName so validator works
      const patientName =
        this.docOptionSelection === 'Encounter'
          ? `${patientLookupDetails?.Name} - ${patientLookupDetails?.SelectedEncounter?.StartDate}`
          : patientLookupDetails?.Name;

      this.theForm.patchValue({
        patientName: { Name: patientName, OID: patientLookupDetails?.OID, Code: '' },
      });
      this.theForm.get('patientName').updateValueAndValidity();
    });
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = responseType?.SessionID;
    // below 3 api calls are also calling in legacy . its taking a sessionID and mapping the docuemnts for that user .
    let WordDocsOnly: boolean = true;
    this.subSink.sink = this.documentService.uiAllCMDocsLUSet(WordDocsOnly).subscribe(() => {});

    this.subSink.sink = this.documentService.uIReporTrackLetterModuleLUBuild().subscribe(() => {});

    this.subSink.sink = this.documentService.uIDocumentGroupLUSet().subscribe(() => {});
    this.subSink.sink = merge(
      this.theForm.get('patientName')?.valueChanges,
      this.theForm.get('generatedFrom')?.valueChanges,
      this.theForm.get('generatedTo')?.valueChanges
    ).subscribe(() => {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    });
  }

  isFormDirty() {
    const hasDirtyForm = this.theForm?.dirty;
    const documentList = this.theForm.get('documentList') as FormArray;

    if (hasDirtyForm) {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    }
     if (documentList?.dirty) {
      this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
    }
  }

  /**
   * Get patient from PatientDetails and set in PatientService
   * This ensures "Current patient" button works in patient lookup modal
   */
  private getPatientFromDetails(): void {
    if (!this.PatientDetails?.OID) {
      return;
    }

    this.subSink.sink = this.patientService
      .getPatDemo(this.PatientDetails.OID, this.PatientDetails.SelectedEncounter?.OID ?? 0)
      .subscribe((PatientDetails) => {
        this.patient = PatientDetails;
        this.patientService.setPatient(this.patient);
      });
  }

  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      patientName: [this.emptyDictEntry, [this.customValidators.dictionaryRequiredValidator(), Validators.required]],

      generatedFrom: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators?.notAfterOtherDateValidator('generatedTo', 'generated to date'),
        ],
      ],
      generatedTo: [
        '',
        [
          Validators.required,
          this.customValidators.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('generatedFrom', 'generated from date'),
        ],
      ],
      documentList: this.fb.array([]),
    });
  }

  get hasValueInAnyControl(): boolean {
    let hasValue: boolean =
      this.theForm?.get('generatedFrom')?.value ||
      this.theForm?.get('generatedTo')?.value ||
      this.theForm?.get('patientName')?.value;
    return hasValue;
  }
  /** Save form and optionally execute callback or close
   * @param saveAndClose - Whether to close after save
   * @param onSuccessCallback - Optional callback to execute after successful save
   */
  private performSave(saveAndClose: boolean = false, onSuccessCallback?: () => void): void {
    this.subSink.sink = this.documentListComponent.saveDocumentList().subscribe({
      next: (response: DocumentCMDocListUIUXResponse) => {
        if (!response?.Results?.length) {
          this.handleSaveSuccess(saveAndClose, onSuccessCallback);
          return;
        }
        const [failedDocs, successfulDocs] = response.Results.reduce(
          ([failed, success], item) =>
            // eslint-disable-next-line @typescript-eslint/no-unsafe-return
            item.ReturnType === true ? [failed, [...success, item]] : [[...failed, item], success],
          [[], []] as [typeof response.Results, typeof response.Results]
        );
        if (failedDocs.length > 0) {
          this.showSaveErrors(failedDocs);
          return;
        }
        this.logSuccessfulSaves(successfulDocs);
        this.handleSaveSuccess(saveAndClose, onSuccessCallback);
      },
      error: () => {
        this.toastService.ErrorToast();
      },
    });
  }
  private showSaveErrors(failedDocs: Array<{ DocumentName?: string; DocumentOID?: number }>): void {
    const documentTitles = failedDocs
      .map((item) => item.DocumentName || `Document ${item.DocumentOID || 'Unknown'}`)
      .join('\n');

    const title = `${failedDocs.length} comment${
      failedDocs.length > 1 ? 's' : ''
    } failed to save for the following document${failedDocs.length > 1 ? 's' : ''}`;
    this.toastService.genericToast(title, documentTitles, 'error');
  }
  private logSuccessfulSaves(successfulDocs: Array<{ DocumentName?: string; DocumentOID?: number }>): void {
    successfulDocs.forEach((doc) => {
      const accessLogWithDocName = {
        ...this.accessLog,
        ReportName: doc.DocumentName || `Document ${doc.DocumentOID}`,
        PatientOID: this.docListUtilityPayload?.PatientOID || 0,
        EncounterOID: this.docListUtilityPayload?.EncounterOID || 0,
        DataSaved: true,
      };
      this.accessLogAdd(AccessLogAction.Modify, accessLogWithDocName, this.functionCode, this.theData);
    });
  }
  private handleSaveSuccess(saveAndClose: boolean, onSuccessCallback?: () => void): void {
    this.AccessLogSaved = true;
    this.cd.detectChanges();
    this.theForm?.markAsPristine();
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.toastService.successToast();
    if (saveAndClose) {
      this.cleanupPage();
      this.router.navigate([this.getReturnRoute()]);
    } else {
      if (onSuccessCallback) {
        const documentList = this.theForm.get('documentList') as FormArray;
        if (documentList) {
          documentList.clear();
        }
        this.hasResults = false;
        this.theForm.markAsPristine();
        onSuccessCallback();
      } else {
        this.loadTheData();
      }
    }
  }
  /** Show unsaved changes popup using ModuleComponent pattern
   * @param message - Custom message to display in the popup
   * @param onProceed - Callback function to execute when user chooses Save or Discard
   */
  private showUnsavedChangesPopup(message: string, onProceed: () => void): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;

    if (this.modalService.getModalsCount() === 0) {
      this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    }

    this.cancelSubscription = this.modalService.onHide.subscribe(() => {
      if (!this.saveWarningRef) return;
      this.cancelSubscription?.unsubscribe();
      const userAction = this.saveWarningRef.content?.value;
      const formsaved = this.saveWarningRef.content?.formsaved;
      if (formsaved) {
        if (userAction === 'Save') {
          this.performSave(false, onProceed);
        } else if (userAction === 'Discard') {
          const documentList = this.theForm.get('documentList') as FormArray;
          if (documentList) {
            documentList.clear();
          }
          this.hasResults = false;
          this.theForm.markAsPristine();
          this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
          onProceed();
        }
      } else {
        if (this.previousRadioSelected) {
          this.radioSelected = this.previousRadioSelected;
          this.docOptionSelection = this.docUtilSelected(this.radioSelected);
          this.cdRef.detectChanges();
        }
      }
    });
  }
  getRadioValue(radio: SymplRadioGroupCustomEvent<string>) {
    const savedData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    if (savedData.invalidPage) {
      this.cdRef.detectChanges();
      return;
    }
    const isRadioChanged = radio.detail !== this.radioSelected;
    if (isRadioChanged && this.openItemsService?.getItemProp(this.footerItemIndex, 'isDirty') && !this.hasInvalidCharacter) {
      this.previousRadioSelected = this.radioSelected;
      this.radioSelected = radio.detail ?? this.docOptions[0].key;
      this.showUnsavedChangesPopup('Data has been changed in the current document list.<br>Do you wish to save the changes?', () => {
        this.resetForm();
        this.proceedWithRadioChange(radio);
      });
      return;
    }

    if (isRadioChanged) {
      this.resetForm();
    }
    this.proceedWithRadioChange(radio);
  }

  /** Proceed with radio button selection change - separated for use after popup confirmation */
  private proceedWithRadioChange(radio: SymplRadioGroupCustomEvent<string>) {
    this.radioSelected = radio.detail ?? this.docOptions[0].key;
    this.docOptionSelection = this.docUtilSelected(this.radioSelected);
    this.updateMyFooter({ description: `${this.docOptionSelection} search` });
    let responseType = JSON.parse(sessionStorage?.getItem('MidasUser')) || {};
    this.lookupID = `${responseType?.SessionID}`;
    switch (this.docOptionSelection) {
      case 'Document':
        this.selectedDictionary = 'AllCareManagementDocuments';
        break;
      case 'Document Group':
        this.selectedDictionary = 'ReporTrackGroupsByProduct';
        break;
      case 'Function':
        this.selectedDictionary = 'CareManagementDocFunctions';
        break;
      default:
        break;
    }
  }

  public docUtilSelected(radioKey: string): string {
    const option = this.docOptions.find((keyValue) => keyValue.key === radioKey);
    return option?.text;
  }

  public loadHelpDocument() {
    this.helpService.loadHelpDocument('Document_list');
  }

  async submitToSearch(fromStorage: boolean = false) {
    if (this.openItemsService?.getItemProp(this.footerItemIndex, 'isDirty') && !fromStorage && !this.hasInvalidCharacter) {
      this.showUnsavedChangesPopup('Data has been changed in the current document list.<br>Do you wish to save the changes?', () =>
        this.proceedWithSearch(fromStorage)
      );
      return;
    }
    await this.proceedWithSearch(fromStorage);
  }

  /** Proceed with search - separated for use after popup confirmation */
  private async proceedWithSearch(fromStorage) {
    this.savedData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    this.targetPage = (this.savedData.invalidPage as number) || 1;
    this.submittedInvalid = this.theForm.invalid ? fromStorage ? false : true : false;
    if (
      this.theForm?.get('generatedFrom')?.value &&
      this.theForm?.get('generatedTo')?.value &&
      this.submittedInvalid &&
      this.theForm.value.patientName?.OID !== this.previousOID &&
      this.previousOID !== undefined
    ) {
      this.submittedInvalid = false;
    }
    let invalidCheck = fromStorage ? false : this.savedData.invalidPage;
    if (!this.submittedInvalid && this.theForm.value.patientName?.Name && !invalidCheck) {
      try {
        if (!fromStorage) {
          this.onClosePillRemoveDocDetails(this.storageKey);
          // Reset sort state in document list and grid components
          if (this.documentListComponent) {
            this.documentListComponent.sortField = '';
            this.documentListComponent.sortOrder = 1;
            // eslint-disable-next-line @typescript-eslint/dot-notation
            if (this.documentListComponent['gridComponent']) {
              // eslint-disable-next-line @typescript-eslint/dot-notation
              this.documentListComponent['gridComponent'].sortField = '';
              // eslint-disable-next-line @typescript-eslint/dot-notation
              this.documentListComponent['gridComponent'].sortOrder = 1;
            }
          }
        }
        this.previousOID = this.theForm.value.patientName?.OID;
        await this.sendGridPayloadToDocumentList(fromStorage);
        await this.countOfListDocumentGroup();
        this.hasResults = true;
        this.clickedReset = false;
        this.theForm.markAsPristine();
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
      } catch (_error) {
        this.toastService.genericToast('Error', 'Failed to load documents', 'error');
        this.hasResults = false;
      }
    } else {
      if (!this.theForm.value.patientName?.Name) {
        this.theForm.patchValue({
          patientName: '',
        });
      }
      if (!invalidCheck) {
        this.hasResults = false;
      }
    }
  }

  get checkCondition() {
    return this.docOptionSelection === 'Patient' || this.docOptionSelection === 'Encounter';
  }

  /** payload for the grid api call, will be updated as per the actual requirement,
currently simulating the behavior with dummy data
for future use : startDate: this.theForm.get('generatedFrom')?.value,
      endDate: this.theForm.get('generatedTo')?.value,*/
  buildPayload(fromStorage: boolean = false): ReporTrackDocumentListQuery {
    const patientOrEncounter = ['1', '2'];
    const documentOptions = ['3', '4'];
    return {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: fromStorage && patientOrEncounter.includes(this.radioSelected) ? this?.PatientDetails?.OID : 0,
      EncounterOID: fromStorage && this.radioSelected === '2' ? this.encounterOID : 0,
      StartDate: this.theForm.get('generatedFrom')?.value,
      EndDate: this.theForm.get('generatedTo')?.value,
      DocumentName: fromStorage && documentOptions.includes(this.radioSelected) ? this.docNameFromStore : '',
      CurPage: fromStorage ? (this.targetPage || 1) : 1,
      PageSize: 4,
      FunctionCode: (fromStorage &&  (this.radioSelected === '5') ? this.docNameFromStore : '') as MidasFunctions,
      Product: 'Angular',
    };
  }

  /** Builds and sets the complete payload based on selection type */
  async sendGridPayloadToDocumentList(fromStorage) {
    let payload = this.buildPayload(fromStorage);
    switch (this.docOptionSelection) {
      case 'Patient':
        payload.PatientOID = this.PatientDetails.OID;
        break;
      case 'Encounter':
        payload.PatientOID = this.PatientDetails.OID;
        payload.EncounterOID = this.PatientDetails.SelectedEncounter?.OID;
        break;
      case 'Document': {
        const response = await this.getDocumentName();
        if (response) {
          payload.DocumentName = response.Report?.Name;
          this.docNameFromStore = payload.DocumentName;
        }
        break;
      }
      case 'Document Group':
        payload.DocumentName = this.theForm.value.patientName?.Name;
        this.docNameFromStore = payload.DocumentName;
        try {
          const groupDocumentRequest: DocumentGroupGetRequest = {
            GroupName: this.theForm.value.patientName?.Name,
            ReturnFriendly: true,
            BWordDocumentsOnly: false,
          };
          await firstValueFrom(this.documentReport.documentGroupGet(groupDocumentRequest));
        } catch (_error) {
          // Error silently handled
        }
        break;
      case 'Function': {
        const result = await this.getReporTrackFunctionCode();
        const functionCode = await this.functionCodeGetter();
        payload.DocumentName = result?.Report?.Name;
        payload.FunctionCode = functionCode as MidasFunctions;
        this.docNameFromStore = functionCode as MidasFunctions;
        break;
      }
      default:
        break;
    }

    this.docListUtilityPayload = { ...payload };
  }

  async countOfListDocumentGroup(): Promise<void> {
    // Use documentgroupCount for Document Group from documentlist-utility, otherwise use documentCount
    const countObservable =
      this.docOptionSelection === 'Document Group'
        ? this.documentService?.documentgroupCount(this.docListUtilityPayload)
        : this.documentService?.documentCount(this.docListUtilityPayload, 'CMDL');

    const res = await firstValueFrom(countObservable);
    if (res !== null && res !== undefined) {
      this.gridCount = res;
      this.coreService.countOfDocument?.set(false);
    }
  }

  async getReporTrackFunctionCode(): Promise<ReporTrackDocument> {
    let docName = this.theForm.value.patientName?.Name;
    const requestPayload: GetDocumentRequest = {
      Name: docName,
      InquiryMode: false,
      IncludeReport: true,
      ReportDisplayed: true,
    };
    return await firstValueFrom(this.documentReport.getDocument(requestPayload));
  }

  async functionCodeGetter() {
    let docName = this.theForm.value.patientName?.Name;
    return await firstValueFrom(this.documentService.getFunctionCode(docName));
  }

  async getDocumentName(): Promise<ReporTrackDocument> {
    let docName = this.theForm.value.patientName?.Name;
    const requestPayload: GetDocumentRequest = {
      Name: docName,
      InquiryMode: false,
      IncludeReport: true,
      ReportDisplayed: true,
    };
    return await firstValueFrom(this.documentReport.getDocument(requestPayload));
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  openDictionarySearch() {
    let args: UICMFunction = {
      ButtonText: 'Document List ',
      ClickAction: 'openPatientLookup',
      DisplayName: this.docOptionSelection as 'Patient' | 'Encounter',
      FunctionCode: 'CMDL',
      FunctionMenuText: 'Document List ',
      FunctionOID: 492,
      LookupOptions: {
        FormLevel: this.docOptionSelection as 'Patient' | 'Encounter',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
      SubreportOID: 0,
    };
    this.openPatientLookup(args, event, null);
  }
  /* This function is used to open the patient lookup modal with the given parameters.*/
  openPatientLookup(cmFunction: CMFunction, event, focus?: DictTerm) {
    event.preventDefault();
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      {
        cmFunction,
        focusDefn: focus,
      },
      'patient-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(PatientlookupComponent, modalOptions);
  }

  validationOfDate() {
    this.theForm.get('generatedFrom').updateValueAndValidity();
    this.theForm.get('generatedTo').updateValueAndValidity();
  }

  resetForm(event?) {
    if (this.hasInvalidCharacter) {
      return;
    }
    // When triggered from Clear search button and pill is dirty, show unsaved changes popup
    if (event && this.openItemsService?.getItemProp(this.footerItemIndex, 'isDirty')) {
      this.showUnsavedChangesPopup('Would you like to save your changes before clearing the search?', () => {
        this.performReset(event);
      });
      return;
    }
    this.performReset(event);
  }

  private performReset(event?) {
    this.hasResults = false;
    // Clear documentList FormArray
    const documentList = this.theForm.get('documentList') as FormArray;
    if (documentList) {
      documentList.clear();
    }

    this.theForm.reset({
      patientName: '',
      generatedFrom: '',
      generatedTo: '',
    });
    this.theForm.controls.patientName.setValue(null);
    this.submittedInvalid = false;
    this.theForm.markAsPristine();
    this.theForm.markAsUntouched();
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.clickedReset = !event;

    // Reset sort state in document list and grid components
    if (this.documentListComponent) {
      this.documentListComponent.sortField = '';
      this.documentListComponent.sortOrder = 1;
      // Access private gridComponent property using bracket notation
      // eslint-disable-next-line @typescript-eslint/dot-notation
      const gridComponent = this.documentListComponent['gridComponent'];
      if (gridComponent) {
        gridComponent.sortField = '';
        gridComponent.sortOrder = 1;
      }
    }
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const componentKey = parameters.functionCode;
    const route = '/reporting/documentlist/CMDL';

    const pillParams = {
      Name: 'Document List',
      Description: '',
      Route: route,
      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.theForm.patchValue(storedData.theData);
        this.submittedInvalid = storedData.Invalid;
        this.PatientDetails = this.PatientDetails || ({} as PatientLookupDetails);
        this.PatientDetails.OID = storedData.patientOID;
        this.hasResults = storedData.hasResults;
        this.encounterOID = storedData.encounterOID;
        this.theformStateDirty = storedData.isDirty || storedData.clickedReset;
        this.clickedReset = storedData.clickedReset;
        this.radioSelected = storedData.selectedRadio;
        this.hasValueForFields = storedData.hasValueForFields;
        this.docNameFromStore = storedData.docName;
        if (this.hasResults && storedData.docListUtilityPayload) {
          const hasInvalidTouchedControls = storedData.touchedControls?.some(
            (key) => this.theForm.get(key)?.invalid
          );
          if (hasInvalidTouchedControls) {
            const gridData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
            delete gridData.invalidPage;
            delete gridData.invalidDocumentOID;
            gridData.expandedDocumentOID = [-1, -1];
            sessionStorage.setItem(this.storageKey, JSON.stringify(gridData));
          }
          this.docListUtilityPayload = storedData.docListUtilityPayload;
          this.countOfListDocumentGroup();
        } else if (this.hasResults) {
          this.submitToSearch(true);
        }
        this.restoredTouchedControls = storedData.touchedControls || [];
        this.docOptionSelection = this.docUtilSelected(this.radioSelected);
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
    this.theForm.controls.patientName.setValue(null);
  }
  protected getDataToStore(): DocumentListStorageEntity {
    return {
      functionCode: this.functionCode,
      patientOID: this.PatientDetails?.OID ?? this.patientOID ?? 0,
      theData: this.theForm.value,
      encounterOID: this?.PatientDetails?.SelectedEncounter?.OID,
      Invalid: this.submittedInvalid,
      isDirty: this.theForm.dirty,
      hasResults: this.hasResults,
      selectedRadio: this.radioSelected,
      clickedReset: this.clickedReset,
      hasValueForFields: this.hasValueInAnyControl,
      docName: this.docNameFromStore ?? this.theForm.value.patientName?.Name,
      docListUtilityPayload: this.docListUtilityPayload,
      touchedControls: ['patientName', 'generatedFrom', 'generatedTo'].filter(
        (key) => this.theForm.get(key)?.touched
      ),
    };
  }
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: null };
  }
  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
  }
  public saveForm(saveAndClose: boolean = false) {
    this.closeEvent = 'Save';
    if (this.theForm.valid) {
      this.performSave(saveAndClose);
    } else {
      // Invalid
      // Form Message
      const childInvalidCount = this.child?.theForm
        ? this.coreService.getInvalidControlNames(this.child.theForm).length
        : 0;
      const invalidFieldCount = childInvalidCount + this.coreService.getInvalidControlNames(this.theForm).length;
      if (!invalidFieldCount) {
        this.toastService.ErrorToast();
      } else if (invalidFieldCount === 1) {
        this.toastService.genericToast('Cannot Save Form', 'A problem was found', 'error');
      } else {
        this.toastService.genericToast('Cannot Save Form', 'Multiple problems found', 'error');
      }
    }
  }
}
