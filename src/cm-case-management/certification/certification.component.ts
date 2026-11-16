/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  ViewEncapsulation,
  effect,
  EffectRef,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  UntypedFormArray,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { Router, ActivatedRoute, Route, RouteReuseStrategy } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { from } from 'linq-to-typescript';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  WorklistService,
  closePillEventData,
} from 'src/cm-services/public-api';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';
import {
  AccessLogAction,
  DictFilter,
  Dictionary,
  DictItem,
  EncounterPayer,
  EncounterPayerExtendedScreenTuple,
  HCMService,
  MidasFunctions,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

import { BehaviorSubject, delay, filter, map, of, Subscriber, take, tap, timeout } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { Utilities, isIOSDevice, withoutSecureCommentMarkers } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Location } from '@angular/common';
import { warningMessages } from 'src/cm-core/classes/constant';
import {
  HCMCertificationFieldLabels,
  HCMCertificationStorageEntity,
  HCMCertificationTabs,
} from 'src/cm-model/case-management';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { QualifyingCreteriaModalComponent } from 'src/cm-form-definition/form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { OutSideClickDirective } from 'src/cm-core/directives/hide-on-click-outside.directive';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { getHCMCertificationTabReferences } from 'src/cm-model/hcm-model';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { CmCaseManagementService } from '../cm-case-management.service';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { CertificationsTabComponent } from './certifications-tab/certifications-tab.component';
import { PayerDetailsTabComponent } from './payer-details-tab/payer-details-tab.component';
import { HCMPayersListComponent } from './payers-list/payers-list.component';
@Component({
  selector: 'cm-app-certification',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    CertificationsTabComponent,
    PayerDetailsTabComponent,
    UpperCasePipe,
    HCMPayersListComponent,
    OutSideClickDirective,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './certification.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './certification.component.scss',
})
export class CertificationComponent
  extends ModuleComponent<EncounterPayer, HCMCertificationStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  saveOnly: number;
  lastDocumentStatus: boolean;
  public getTabReferences(): { ByField; ByTab? } {
    return getHCMCertificationTabReferences();
  }
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};
  public theTotalCertDaysCount: number = 0;
  public isAccordionExpanded = {
    UserFieldsAccordion: false,
  };
  public lastSelectedPayerIndex: number = 0;
  private Files = {
    File: { OID: 0, Code: '', Name: '' },
  };

  @ViewChild('certificationTabs') certificationTabs;
  @ViewChild('certificationContainer') private certificationContainer: ElementRef<HTMLElement>;
  @ViewChild(GenerateDocumentsComponent, { static: false }) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(HeaderComponent) headerComponent!: HeaderComponent;

  documentGenerateSelected: string = null;
  moduleInfo: ModuleInfo;

  /* Switch Payer menu header and icon*/
  items = [
    {
      key: '1',
      text: 'Switch payer',
      icon: 'si-user-circle',
    },
  ];
  public isTabDevice: boolean;
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  public symplrAccordionState: number[] = [];
  public lockId?: number;
  public saveBtnDisabledStatus: boolean;
  private saveAndCloseStatus: boolean = false;
  public showSwitchPayerList: boolean = false;
  public payerList = [];
  public isDOMReady = new BehaviorSubject<boolean>(false);
  /** This value is for selecting payer from existing list. */
  public selectedPayerIndex = 0;
  public hasOldComments: boolean = false;
  public tabLoaded: boolean;
  public hasDuplicatePayer: boolean = false;

  public shiftToggleLeft = false;

  lastCommentStatus: boolean = false;
  public expandedRowIndex: number = 0;
  public primaryCount: number = 0;
  public selectInvalidField = false;
  public disableTabsAndFields: boolean = false;
  public readonlyFields: boolean;
  public certificationaccesslogID: number;
  public valueData: ReporTrackDocumentListQuery;
  functionCodeDocumentList: MidasFunctions;
  public documentLength: number = 0;
  public theDocumentData: ReporTrackDocumentListItem[] = [];
  public documentSidebarEnabled: boolean = false;
  countEffect: EffectRef;
  public isInvalidDocSidebar: boolean;

  @HostListener('window:orientationchange')
  onOrientationChange() {
    if (this.showSwitchPayerList) this.shiftPayerlistLeft();
  }

  constructor(
    authenticationService: AuthenticationService,
    public documentService: DocumentService,
    public cdRef: ChangeDetectorRef,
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
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private worklistService: WorklistService,
    private location: Location,
    public modalRef: BsModalRef,
    public cmcasemanagement: CmCaseManagementService,
    private elementRef: ElementRef,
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
      CMFunctionsTree.Certification,
      helpService,
      toastService
    );

    this.formName = 'Certification';
    this.isTabDevice = isIOSDevice();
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
    this.rulesService.setValidationDisplayStatus(this.submittedInvalid);
    this.rulesService.setclikedsaveformStatus(false);

    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(filter(() => this.showSwitchPayerList))
      .subscribe(() => this.shiftPayerlistLeft());
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode?.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    this.moduleInfo = {
      functionCode: this.route?.snapshot?.paramMap?.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      UserOID: Number(this.route?.snapshot?.paramMap.get('UserOID')),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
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

    this.countOfList(this.valueData);
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;
    window.addEventListener('storage', this.storageListener);
  }

  onDuplicatePayerDetected(hasDuplicate: boolean): void {
    this.hasDuplicatePayer = hasDuplicate;
  }


  ngAfterViewInit() {
    this.checkPendingCancel();
    this.loadLastSelectedPayer();
    setTimeout(() => {
      this.setActiveTab();
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
    }, 100);
    if (this.documentSidebarEnabled) {
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setDocumentSidebarStatus(true);
        this.registerForSidebarDocument();
      }, 400);
    }
    if (this.isInquiryMode) {
      this.readonlyFields = true;
    } else {
      this.subSink.sink = this.coreService?.getSiteParameter('HIS-CERT FIELDS DISPLAY ONLY').subscribe((response) => {
        this.readonlyFields = response === 'Y';
      });
    }
  }
  generateModuleInfo(): void {
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }

  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.lastDocumentStatus = this.documentSidebarEnabled;

    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.coreService.countOfDocument?.set(false);
    this.countEffect.destroy();
    super.ngOnDestroy();
    this.cmcasemanagement.expandedRowIndex = 0;

    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  /* Form Model */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      Certification: this.fb.array([this.newCertificationEntry()]),
      AuthNoPrincipalPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      AuthNoSecondaryPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      CertificationComments: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterOID: [''],
      PatientOID: [''],
      PayerPrincipal: [this.emptyDictEntry],
      PayerSecondary: [this.emptyDictEntry],
      PolicyNoPrincipalPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      PolicyNoSecondaryPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      PrecertPrincipalPayer: [''],
      PrecertSecondaryPayer: [''],
      Files: this.fb.array([]),
      documentList: this.fb.array([]),
    });
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Certification);
  }

  public getDataToStore(): string | HCMCertificationStorageEntity {
    this.updateModelFromForm();
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      commentSidebarState: this.lastCommentStatus,
      accordionState: {
        userFieldsAccordion: this.isAccordionExpanded?.UserFieldsAccordion,
        symplrAccordionState: this.symplrAccordionState,
      },
      selectedTab: this.selectedTab,
      theTotalCertDaysCount: this.theTotalCertDaysCount,
      expandedRowIndex: this.cmcasemanagement.expandedRowIndex,
      lastSelectedPayerIndex: this.lastSelectedPayerIndex,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentLength: this.documentLength,
      documentSidebarState: this.lastDocumentStatus,
    };
  }

  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService?.getSecureComment('ENCOUNTERPAYER.CERTIFICATIONCOMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  public assignDataFromStorage(storedData: HCMCertificationStorageEntity) {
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
      this.isAccordionExpanded.UserFieldsAccordion = storedData?.accordionState?.userFieldsAccordion;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
      this.theTotalCertDaysCount = storedData?.theTotalCertDaysCount ?? 0;
      this.cmcasemanagement.expandedRowIndex = storedData?.expandedRowIndex ?? 0;
      this.lastSelectedPayerIndex = storedData.lastSelectedPayerIndex ?? 0;
      this.addAdditionalControls();
      this.documentSidebarEnabled = storedData?.documentSidebarState ?? true;
      this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
      if (this.isInvalidDocSidebar || this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
      if (this.submittedInvalid) this.getCertification.at(this.selectedPayerIndex)?.get('PayerStatus')?.markAsTouched();
    }
    // below settimeout block temporary fix for concurrent review entry scroll issue
    setTimeout(() => {
      const scrollContainer = document?.getElementsByClassName('scrollbar')?.[0];
      scrollContainer?.setAttribute('style', 'overflow-y:auto;');
    }, 500);
    this.spinner?.hide();
  }

  public onAssignedField(fromStorage?: boolean): void {
    if ((this.theData?.OID !== 0 && this.theData?.OID !== undefined) || fromStorage) {
      super.onAssignedField(fromStorage);
    }
    if (fromStorage) {
      if (!this.theData?.Certification?.length) this.payerSelected(-1);
      this.generatePayerList();
    }
    this.assignArrayValueToTemplate('Files', this.Files);
  }
  protected assignArrayValueToTemplate(propertyName: string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData) {
      (this.theForm?.get(propertyName) as UntypedFormArray).clear();
      const formArray = this.theForm?.get(propertyName) as UntypedFormArray;
      for (let i = 0; i < this.theData[propertyName as string]?.length; i++) {
        formArray.push(this.fb.group(propertyTemplate));
      }
    }
  }

  public loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMCert(this.patientOID, this.encounterOID, this.isInquiryMode)
      .subscribe({
        next: (response: EncounterPayerExtendedScreenTuple) => {
          this.theData = response?.Data;
          if (this.readonlyFields && this.payerList?.length === 0 && !this.theData?.Certification?.length) {
            this.disableTabsAndFields = true;
          }
          if (this.theData?.Certification?.length) {
            this.addAdditionalControls();
          } else {
            this.selectPayerTab();
          }

          this.extScreenData = response.ExtScreenData;
          if (this.theData?.Certification !== undefined) {
            this.assignFields(false);
          } else if (this.functionCode.endsWith('I')) {
            this.theForm.patchValue(this.theData);
            this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);
          }
          this.theTotalCertDaysCount = this.getTotalCertDays(this.theForm);
          if (this.theData?.CertificationComments) this.hasOldComments = true;
          // below settimeout block temporary fix for concurrent review entry scroll issue
          setTimeout(() => {
            const scrollContainer = document?.getElementsByClassName('scrollbar')?.[0];
            scrollContainer?.setAttribute('style', 'overflow-y:auto;');
          }, 500);
        },
        complete: () => {
          if (!this.theData?.Certification?.length) this.payerSelected(-1);
          this.generatePayerList();
        },
      });
  }

  /**check for duplicate Principal/Secondary Payer*/
  public isDuplicatePayer(): boolean {
    this.primaryCount = 0;
    let secondaryCount = 0;
    let hasPrincipalPayer = false;
    let hasSecondaryPayer = false;

    if (this.payerList?.length)
      this.payerList[this.selectedPayerIndex].secondaryText = this.getCertification
        .at(this.selectedPayerIndex)
        ?.get('PayerStatus').value?.Name;

    for (let payer of this.payerList) {
      if (payer.secondaryText === 'PRINCIPAL') {
        this.primaryCount += 1;
        hasPrincipalPayer = true;
      } else if (payer.secondaryText === 'SECONDARY') {
        secondaryCount += 1;
        hasSecondaryPayer = true;
      }
    }
    return this.primaryCount > 1 || secondaryCount > 1;
  }

  public getTotalCertDays(data): number {
    let sum = 0;
    if (data?.value?.Certification[this.selectedPayerIndex]?.CertificationHistory) {
      for (const cert of data.value.Certification[this.selectedPayerIndex].CertificationHistory) {
        const certDays = parseInt(cert.CertDays);
        if (!isNaN(certDays)) {
          sum += certDays;
        }
      }
    } else if (Array.isArray(data)) {
      //data coming from certification tab
      for (const cert of data) {
        const certDays = parseInt(cert.get('CertDays').value);
        if (!isNaN(certDays)) {
          sum += certDays;
        }
      }
    }
    return sum;
  }

  /** Save Form: Changes Status value to differentiate b/w Save&close and save&continue
   * @param saveAndClose - true or false
   */
  public async saveForm(saveAndClose: boolean = false) {
    this.getCertification.at(this.selectedPayerIndex)?.get('PayerStatus')?.markAsTouched();
    this.getCertification.at(this.selectedPayerIndex)?.get('CertificationHistory')?.markAllAsTouched();
    if (this.getCertification.status !== 'INVALID' && this.child?.theForm?.status !== 'INVALID') {
      this.isNewValueUpdate();
    }
    this.generatePayerList();
    this.updateModelFromForm();
    this.saveCommentData();
    this.beforeSave();
    this.saveAndCloseStatus = saveAndClose;
    this.rulesService.setclikedsaveformStatus(true);
    this.saveClicked = true;
    this.spinner?.hide();

    const duplicatePayerType =
      this.primaryCount === 0
        ? 'principal'
        : this.isDuplicatePayer()
        ? this.primaryCount > 1
          ? 'principal'
          : 'secondary'
        : '';

    if (duplicatePayerType) {
      this.payerStatusValidationWarning(
        'Warning',
        `There must be a single ${duplicatePayerType} payer. Please identify one payer as ${duplicatePayerType} before saving.`,
        MessageIcon.error
      );
      return;
    }

    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    if (
      this.theForm.valid &&
      (!this.child || (this.child?.theForm?.valid && userFieldRulesPassed)) &&
      !this.isLoading
    ) {
      if (!this.theData?.PatientOID && this.patientOID) {
        this.theData.PatientOID = this.patientOID;
      }
      if (!this.theData?.EncounterOID && this.encounterOID) {
        this.theData.EncounterOID = this.encounterOID;
      }
      if ((this.theData.OID === 0 || this.theData?.OID === undefined) && this.formState === undefined) {
        this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
        this.formState = 'Modify';
      } else {
        this.accessLogApi(AccessLogAction.Modify);
      }
      this.theData.Certification.forEach((cert) => {
        if (cert?.CertificationHistory?.length)
          cert.CertificationHistory = this.clearEmptyArrays(cert.CertificationHistory, ['isNew', 'FieldID']);
      });
      this.saveData(saveAndClose);
    } else {
      this.checkInvalidSave();
      this.documentGenerateSelected = null; // reset document generation selection to null
    }
  }

  public isNewValueUpdate(): void {
    this.getCertification.controls.forEach((getCertificationControl: FormGroup) => {
      (getCertificationControl.get('CertificationHistory') as FormArray).controls.forEach(
        (CertificationHistoryValue) => {
          (CertificationHistoryValue as FormArray).get('isNew').setValue(false);
        }
      );
    });
  }
  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // AB#1778958: the save is its own finished row (AccessLogService closes it as it is written). It inherited
    // EntryLog/DataSaved from the page's last post, so it was an entry that never got a Date/Time Out, or an exit
    // against the record OID. Not on subSink, so a Save & Close teardown cannot cancel it.
    this.accessLog.EntryLog = true;
    this.accessLog.DataSaved = true;
    this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {
      this.certificationaccesslogID = response;
    });
  }
  public saveCommentData() {
    if (this.theData) {
      this.theData.CertificationComments = this.prepCommentForSave(this.theData.CertificationComments || '');
      if (Array.isArray(this.theData.Certification)) {
        this.theData.Certification.forEach((certification) => {
          certification.PayerComments = this.prepCommentForSave(certification?.PayerComments || '');
          if (Array.isArray(certification.CertificationHistory)) {
            certification.CertificationHistory.forEach((history) => {
              history.CertificationHistoryComments = this.prepCommentForSave(
                history?.CertificationHistoryComments || ''
              );
            });
          }
        });
      }
    }
  }
  public checkInvalidSave() {
    this.submittedInvalid = true;
    if (
      this.child?.theModel?.invalidGrids?.length ||
      this.child?.theModel?.invalidMultiDictControls?.length ||
      this.child?.theForm?.invalid
    ) {
      this.isAccordionExpanded.UserFieldsAccordion = true;
    }
    if (this.getCertification.at(this.selectedPayerIndex)?.get('CertificationHistory')?.invalid) {
      this.addInvalidTab('Certifications');
    }
    if (this.theForm.get('CertificationComments')?.invalid) {
      this.addInvalidTab('Comments');
    }
    this.processInvalidSave(HCMCertificationTabs, true, this.getCertification?.at(this.selectedPayerIndex));
    if (!this.isTabValid('Certifications')) this.selectTab(0);
    this.selectInvalidField = true;
  }
  private saveData(saveAndClose?: boolean) {
    this.saveOnly = !saveAndClose ? 1 : null;
    this.sharedProcessSessionStorageData();
    this.sharedDocumentListSave();
    this.subSink.sink = this.hcmApiService
      ?.setHCMCert({
        Data: this.theData,
        ExtScreenData: withoutSecureCommentMarkers(this.extScreenData),
        SaveOnly: this.saveOnly,
      })
      .subscribe(
        (response) => {
          if (response !== -1) {
            this.afterSuccessfulSave(true, !this.saveAndCloseStatus, null, this.documentGenerateSelected);
            if (!this.saveAndCloseStatus) this.saveBtnDisabledStatus = true;

            of({})
              .pipe(delay(10), take(1))
              .subscribe(() => {
                this.submittedInvalid = false;
                this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
                this.theForm?.markAsPristine();
                this.child?.theForm.markAsPristine();
              });
            if (this.documentGenerateSelected !== null) {
              this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
              this.AccessLogSaved = true;
              if (this.documentGenerateSelected === 'singleDocument') {
                this.headerComponent?.generateDocumentsComponent?.loadSingleDocument();
              } else if (this.documentGenerateSelected === 'groupDocument') {
                this.headerComponent?.generateDocumentsComponent.loadGroupDocument();
              }
              this.documentGenerateSelected = null; // reset document generation selection to null
            }
          } else {
            this.toastService.ErrorToast();
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
  }
  public onTotalCertDaysChange(totalDays: number): void {
    this.theTotalCertDaysCount = totalDays;
  }
  /**Accordion toggle Expand/Collapse Button */
  protected toggleExpandCollapseBtn(accordionName: string): void {
    this.isAccordionExpanded[accordionName] = !this.isAccordionExpanded[accordionName];
  }

  // Method to handle alloy accordion expansion
  public expandAccordion(event: CustomEvent): void {
    if (!this.symplrAccordionState.includes(event?.detail)) {
      this.symplrAccordionState.push(event?.detail);
    }
  }

  // Method to handle accordion collapse
  public collapseAccordion(event: CustomEvent): void {
    this.symplrAccordionState = this.symplrAccordionState.filter((num) => num !== event?.detail);
  }

  private showFieldMandatoryWarning(formCtrlName) {
    const modalOptions = Utilities?.getModalOptions<MessageComponent>(
      {
        message: `${warningMessages?.concurrentReviewMandatoryWarningPart1} ${formCtrlName} ${warningMessages?.concurrentReviewMandatoryWarningPart2} `,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.episodeOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  private closeOption() {
    const modalOptions = Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before closing this page?',
        icon: MessageIcon?.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType?.tertiary, action: MessageAction?.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType?.secondary,
            action: MessageAction?.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType?.primary, action: MessageAction?.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);
    this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
      // Hide if saveWarningRef is still open.

      if (this.cancelSubscription) {
        this.cancelSubscription?.unsubscribe();
      }
      if (this.saveWarningRef?.content?.formsaved) {
        if (this.saveWarningRef?.content?.value === 'Save') {
          // User selected "Save" in modal
          const tooltipDelayPattern = of(true)?.pipe(
            delay(10),
            tap(() => {
              this.saveForm();
            })
          );
          let tooltipDelaySubscription = tooltipDelayPattern?.subscribe(() => {
            tooltipDelaySubscription?.unsubscribe();
          });
        } else {
          this.loadTheData();
          this.rewriteURL();
        }
      } else {
        this.spinner?.hide();
        this.closeEvent = null;
      }
    });
  }

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(
      this.getCertification.at(this.selectedPayerIndex) as FormGroup,
      this.attachModalRef,
      this.isInquiryMode || this.disableTabsAndFields,
      'Certification',
      this.modalService
    );
  }

  /** Displays modal containing payer info */
  public openPayerInfoModal() {
    const payer = (this.theForm?.get('Certification') as FormArray)?.at(this.selectedPayerIndex)?.value?.Payer;
    if (payer?.OID) {
      this.subSink.sink = this.coreService?.getPayerInfo(this.patientOID, payer?.OID).subscribe((response) => {
        this.showPayerModal(payer?.Name, response?.Requirements);
      });
    }
  }

  public showPayerModal(payerName: string, payerMsg): void {
    const modalOptions = Utilities?.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: 'Payer info for ' + payerName,
        message: this.handleMutliLineMessage(payerMsg),
        payerStatus: true,
      },
      'payer-info-inner-modal .modal-content'
    );
    modalOptions.ignoreBackdropClick = false;
    this.modalRef = this.modalService?.show(QualifyingCreteriaModalComponent, modalOptions);
  }

  private handleMutliLineMessage(message): string {
    return message?.split('\r').join(' <br/>') as string;
  }

  public showDictLookup() {
    if (this.showSwitchPayerList) {
      this.togglePayerList();
    }
    // Only allow dictionary seed if it is different than the fully selected object.
    const selectionMode: 'single' | 'multiple' = 'single';
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.Payer,
        lookuptitle: 'Payer',
        fieldLabelText: 'Add payer',
        selectionMode,
        searchSelectors: ['Code', 'Description'],
        functionCode: this.functionCode,
        showDeactivate: false,
      },
      'dictionary-lookup-modal',
      false
    );
    this.modalRef = this.modalService.show(DictLookupComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      this.scrollToTop();
      finishedSubscriber.unsubscribe();
      if (this.modalRef.content.selectedData.length) {
        const invalidFields = this.getInvalidFieldsForCurrentPayer();
        if (
          this.theForm?.value.Certification?.length > 0 &&
          this.payerList[0]?.text !== '-' &&
          this.payerList.length &&
          invalidFields.length > 0
        ) {
          this.payerSwitchWarning(
            'Warning',
            `Please update ${this.formatInvalidFields(invalidFields)} before adding new payer`,
            MessageIcon.warning
          );
          this.showSwitchPayerList = false;
          this.switchToInvalidFieldTab();
          return;
        } else {
          this.addPayer(this.modalRef.content.selectedData[0]);
          this.getCertification.at(this.selectedPayerIndex).get('PayerStatus').markAsUntouched();
          this.getCertification.at(this.selectedPayerIndex).get('PayerStatus').markAsPristine();
        }
      }
    });
  }

  public togglePayerList() {
    this.generatePayerList();
    this.showSwitchPayerList = !this.showSwitchPayerList;
    this.shiftPayerlistLeft();
  }

  public payerSwitchWarning(titleText: string, messageText: string, iconType: MessageIcon) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: [
          {
            text: 'Ok',
            value: 'Ok',
            buttonType: MessageButtonType.primary,
            action: MessageAction.close,
          },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.getCertification.at(this.selectedPayerIndex).get('PayerStatus').markAsTouched();
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        if (this.messageRef?.content?.value === 'Ok') {
          finishedSubscriber.unsubscribe();
        }
      }
    });
  }
  /** get all invalid fields for current payer*/
  public getInvalidFieldsForCurrentPayer(): { fullField: string; field: string; label: string }[] {
    const invalidFields: { fullField: string; field: string; label: string }[] = [];

    if (this.getCertification && this.getCertification.length > this.selectedPayerIndex) {
      const currentPayerForm = this.getCertification.at(this.selectedPayerIndex) as FormGroup;

      const checkFormControl = (control: AbstractControl, path: string) => {
        if (control instanceof FormGroup) {
          // eslint-disable-next-line @typescript-eslint/no-use-before-define
          checkFormGroup(control, path);
        } else if (control instanceof FormArray) {
          control.controls.forEach((arrayControl, index) => {
            checkFormControl(arrayControl, `${path}[${index}]`);
          });
        } else if (!control.valid && !control.disabled) {
          const baseField = this.extractBaseFieldName(path);
          if (control.errors && !control.errors.incorrect) {
            const label =
              HCMCertificationFieldLabels[baseField as keyof typeof HCMCertificationFieldLabels] || baseField;
            invalidFields.push({ fullField: path, field: baseField, label });
          }
        }
      };

      const checkFormGroup = (formGroup: FormGroup, path: string = '') => {
        Object.keys(formGroup.controls).forEach((key) => {
          const control = formGroup.get(key);
          const currentPath = path ? `${path}.${key}` : key;
          checkFormControl(control, currentPath);
        });
      };

      checkFormGroup(currentPayerForm);
    }

    return invalidFields;
  }
  /** formatting invalid fields  */
  public formatInvalidFields(invalidFields: { label: string }[]): string {
    const labels = invalidFields.map((field) => field.label);
    if (labels.length > 1) {
      return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
    }
    return labels[0];
  }

  /**switch to tab having invalid fields */
  public switchToInvalidFieldTab(): void {
    const invalidFields = this.getInvalidFieldsForCurrentPayer();

    if (invalidFields.length > 0) {
      const firstInvalidField = invalidFields[0];
      if (
        firstInvalidField.field === 'AuthorizationNo' &&
        firstInvalidField.fullField.includes('CertificationHistory')
      ) {
        firstInvalidField.fullField = 'certHistoryAuthorizationNo';
      }
      const tabReference = this.getTabReferences();
      const baseFieldName = this.extractBaseFieldName(firstInvalidField.fullField);
      const firstInvalidTab = tabReference.ByField[baseFieldName];

      if (firstInvalidTab !== undefined && this.getActiveCertTabIndex() !== firstInvalidTab) {
        this.selectTab(firstInvalidTab);

        // Focus on the first invalid field
        setTimeout(() => {
          const firstInvalidControl: HTMLElement = document.querySelector(
            `[formcontrolname="${firstInvalidField.field}"]`
          );
          if (firstInvalidControl) {
            firstInvalidControl.focus();
            firstInvalidControl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      }
    }
  }
  /**invalid field name extract as per getTabReference fields */
  public extractBaseFieldName(fieldPath: string): string {
    // Split the path and get the last part
    const parts = fieldPath.split('.');
    const lastPart = parts[parts.length - 1];

    // If the last part contains array notation, extract the field name
    if (lastPart.includes('[')) {
      return lastPart.split('[')[0];
    }

    return lastPart;
  }

  public getActiveCertTabIndex(): number {
    if (this.certificationTabs?.nativeElement?.children[0]) {
      const tabs = this.certificationTabs.nativeElement.children[0].children;
      for (let i = 0; i < tabs.length; i++) {
        if (tabs[i].classList.contains('active')) {
          return i;
        }
      }
    }
    return -1;
  }

  public payerSelected(event: number) {
    if (event === -1 && !this.isInquiryMode) {
      if (!this.disableTabsAndFields) {
        this.showDictLookup();
      }
    } else {
      const invalidFields = this.getInvalidFieldsForCurrentPayer();
      if (invalidFields.length > 0) {
        this.payerSwitchWarning(
          'Warning',
          `Please update ${this.formatInvalidFields(invalidFields)} before switching the payer`,
          MessageIcon.warning
        );
        this.showSwitchPayerList = false;
        this.switchToInvalidFieldTab();
        return;
      } else {
        this.showSwitchPayerList = false;
      }
      if (this.selectedPayerIndex !== event) {
        //if checking if previous payer and payer selected is not same
        this.selectedPayerIndex = event;
        this.lastSelectedPayerIndex = event;
        this.theTotalCertDaysCount = this.getTotalCertDays(this.theForm);
        this.cmcasemanagement.switchPayerboolean = true;
      }
    }
  }

  private loadLastSelectedPayer() {
    if (this.lastSelectedPayerIndex !== undefined && this.lastSelectedPayerIndex !== null) {
      this.selectedPayerIndex = this.lastSelectedPayerIndex;
      this.theTotalCertDaysCount = this.getTotalCertDays(this.theForm);
      this.cd.detectChanges();
    }
  }
  public generatePayerList() {
    this.payerList = [];
    const payerMap = new Map<string, number>();

    this.theForm.get('Certification')?.value?.forEach((certificate, index: number) => {
      const payerType = certificate?.PayerStatus?.Name || '-';
      const payerName = certificate?.Payer?.Name || '-';
      if (['PRINCIPAL', 'SECONDARY'].includes(payerType)) {
        if (payerMap.has(payerType)) {
          const duplicateIndex = payerMap.get(payerType);
          this.payerList[duplicateIndex].isDuplicate = true;
          this.payerList[duplicateIndex].icon = 'si-alert-triangle';

          this.payerList.push({
            key: index,
            text: payerName,
            secondaryText: payerType,
            isDuplicate: true,
            icon: 'si-alert-triangle',
          });
        } else {
          payerMap.set(payerType, this.payerList.length);
          this.payerList.push({
            key: index,
            text: payerName,
            secondaryText: payerType,
            isDuplicate: false,
            icon: '',
          });
        }
      } else {
        this.payerList.push({
          key: index,
          text: payerName,
          secondaryText: payerType,
          isDuplicate: false,
          icon: '',
        });
      }
    });
  }

  public payerStatusValidationWarning(titleText: string, messageText: string, iconType: MessageIcon) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: [
          {
            text: 'Ok',
            value: 'discard',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  public addPayer(selectedPayer: DictItem) {
    this.theTotalCertDaysCount = 0;
    if (!this.getCertification) this.theForm.addControl('Certification', this.fb.array([this.newCertificationEntry()]));
    let newEntry = this.newCertificationEntry();
    newEntry?.get('Payer')?.patchValue(selectedPayer);
    const count = this.getCertification?.length;

    if (this.getCertification.at(0).value?.Payer?.Name) {
      this.getCertification.push(newEntry);
      this.selectedPayerIndex = count;
    } else {
      this.getCertification.at(0).patchValue(newEntry?.value);
      this.selectedPayerIndex = 0;
      this.payerList = [];
    }
    this.payerList.push({
      key: this.payerList.length,
      text: selectedPayer?.Name,
      secondaryText: this.getCertification.at(this.selectedPayerIndex)?.value?.PayerStatus?.Name || '-',
    });
    this.selectPayerTab();
  }

  public newCertificationEntry() {
    return this.fb.group({
      CertificationHistory: new FormArray([]),
      AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
      CertificationRequired: [''],
      CoverageOption: [this.emptyDictEntry],
      DateOfProcessing: ['', this.customValidators.dateSyntaxValidator()],
      DateOfServiceBegin: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators?.notAfterOtherDateValidator('DateOfServiceEnd', 'Service end date'),
        ],
      ],
      DateOfServiceEnd: [
        '',
        [
          this.customValidators.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfServiceBegin', 'Service start date'),
        ],
      ],
      GroupID: ['', this.customValidators.noInvalidCacheCharacters()],
      Payer: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
      PayerComments: ['', this.customValidators.noInvalidCacheCharacters()],
      PayerStatus: [this.emptyDictEntry, [this.customValidators.dictionaryRequiredValidator(), Validators.required]],
      PolicyNo: ['', this.customValidators.noInvalidCacheCharacters()],
      ReimbursementType: [this.emptyDictEntry],
      RelationshipOfSubscriber: [this.emptyDictEntry],
      Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
      SubscriberSSN: ['', this.customValidators.ssnValidator()],
      HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
      Files: this.fb.array([
        {
          File: { OID: 0, Code: '', Name: '' },
        },
      ]),
    });
  }

  public addAdditionalControls() {
    for (let i = 0; i < this.theData?.Certification?.length; i++) {
      if (i !== 0) (this.theForm?.get('Certification') as FormArray).push(this.newCertificationEntry());
      const getFiles = this.theData?.Certification[i]?.Files;
      if (getFiles) {
        for (let count = 1; count < getFiles.length; count++) {
          (this.getCertification.at(i)?.get('Files') as FormArray)?.push(
            this.fb.group({
              File: { OID: 0, Code: '', Name: '' },
            })
          );
        }
      }
      if (this.theData?.Certification[i].CertificationHistory?.length) {
        this.populateCertificationHistoryData(this.theData?.Certification[i].CertificationHistory, i);
      }
    }
  }

  public deleteCurrentPayer() {
    if (this.payerList?.length > 1) {
      this.getCertification.removeAt(this.selectedPayerIndex);
      this.payerList.splice(this.selectedPayerIndex, 1);
      this.selectedPayerIndex = 0;
      this.theTotalCertDaysCount = this.getTotalCertDays(this.theForm);
      this.scrollToTop();
    } else {
      const currentPayer = this.getCertification.at(0);
      currentPayer.reset({ onlyself: true });
      this.getCertificationHistoryData(0).clear();
      (currentPayer.get('Files') as FormArray).clear();
      (currentPayer.get('Files') as FormArray).push(
        this.fb.group({
          File: { OID: 0, Code: '', Name: '' },
        })
      );
      this.theTotalCertDaysCount = 0;
      this.payerList = [];
      this.payerSelected(-1);
    }
    this.hasDuplicatePayer = this.isDuplicatePayer();
    this.theForm.markAsDirty();
  }

  get getCertification() {
    return this.theForm.get('Certification') as FormArray;
  }

  /**
   *
   * @param certificationListhisroryData - Certification History data of selected certification
   * @param certificationIndex - Selected certification
   */
  private populateCertificationHistoryData(certificationListhisroryData, certificationIndex): void {
    certificationListhisroryData?.forEach((data, index) => {
      if (data.isNew !== true) {
        data.isNew = false;
      }
      data.FieldID = index;
      this.getCertificationHistoryData(certificationIndex).push(this.populateCertificateHistoryControls());
    });
  }
  public scrollToTop() {
    const scrollableDiv = this.elementRef.nativeElement.querySelector('.scrollbar');
    if (scrollableDiv) {
      scrollableDiv.scrollTop = 0;
    }
  }

  /**
   *
   * @param index - Certification Form array index
   * @returns Selected CertificationHistory Controlls of selected certification
   */
  public getCertificationHistoryData(index): FormArray {
    return this.getCertification.at(index).get('CertificationHistory') as FormArray;
  }

  /**
   *
   * @returns This method will return certification history form array controlls
   */
  public populateCertificateHistoryControls() {
    return this.fb.group({
      contextVisible: new FormControl(false),
      isNew: [''],
      FieldID: [],
      AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
      CertDays: ['', this.customValidators.noInvalidCacheCharacters()],
      CertificationHistoryComments: ['', this.customValidators.noInvalidCacheCharacters()],
      Company: ['', [this.customValidators.noInvalidCacheCharacters()]],
      DateOfCertBegin: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notAfterOtherDateValidator('DateOfCertEnd', 'End date'),
        ],
      ],
      DateOfCertEnd: [
        '',
        [
          this.customValidators?.dateSyntaxValidator(),
          this.customValidators?.notBeforeOtherDateValidator('DateOfCertBegin', 'Start date'),
        ],
      ],
      DateSubmitted: ['', this.customValidators.dateSyntaxValidator()],
      Fax: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.integer()]],
      Phone: ['', [this.customValidators.noInvalidCacheCharacters(), this.customValidators.phoneValidator()]],
      ReferenceNo: ['', this.customValidators.noInvalidCacheCharacters()],
      Service: [this.emptyDictEntry],
      Status: [this.emptyDictEntry],
      SubmitTo: ['', this.customValidators.noInvalidCacheCharacters()],
      SubmittedBy: [this.emptyDictEntry],
      Time: ['', [this.customValidators.validateTime()]],
      TypeOfDaysCertified: [this.emptyDictEntry],
      UnitsAuthorized: [
        '',
        [
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.positiveNumeric(1, 999),
          Validators.min(1), // Only positive numbers allowed
          Validators.max(999), // Max length of 3 digits],
        ],
      ],
      UnitsRemaining: ['', [this.customValidators.noInvalidCacheCharacters()]],
      UnitsUsed: [
        '',
        [
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.nonNegativeNumeric(0, 999),
          Validators.min(0), // Only positive numbers allowed
          Validators.max(999), // Max length of 3 digits],
        ],
      ],
    });
  }

  public selectPayerTab() {
    const tab: HTMLElement = this.certificationTabs.nativeElement.querySelectorAll('li button')[1];
    tab?.click();
  }
  public isTabsLoaded() {
    setTimeout(() => {
      if (!this.tabLoaded) {
        this.setActiveTab();
      }
      this.tabLoaded = true;
    }, 100);
  }
  public addNewHistoryController(event) {
    this.getCertificationHistoryData(this.selectedPayerIndex).push(this.populateCertificateHistoryControls());
    this.getCertificationHistoryData(this.selectedPayerIndex)
      .controls[event?.index].get('FieldID')
      .setValue(event?.fieldID);
    this.getCertificationHistoryData(this.selectedPayerIndex).controls[event?.index].get('isNew').setValue(true);
  }

  /**
   * This method is used to clone celected certification history entry
   * @param index selected certification history identifier
   */
  public cloneHistoryController(index) {
    let selectedPayer = this.getCertificationHistoryData(this.selectedPayerIndex);
    let originalValue = selectedPayer.at(index);
    let clonedData = Object.assign({}, originalValue?.value);
    let latestIndex = selectedPayer?.value?.map((obj) => obj?.FieldID as number);

    const FieldID = Math.max(...latestIndex) + 1;
    selectedPayer.insert(index + 1, this.populateCertificateHistoryControls());

    selectedPayer.at(index + 1).patchValue(clonedData);
    selectedPayer.controls[index + 1].get('FieldID')?.setValue(FieldID);
    selectedPayer.controls[index + 1].get('isNew').setValue(true);
  }

  public deleteHistoryItem(event) {
    this.getCertificationHistoryData(this.selectedPayerIndex).removeAt(event);
  }
  /** countFiles */
  public CountFiles() {
    const f = new Filefunctions();
    const certificationForm = this.getCertification.at(this.selectedPayerIndex);
    return certificationForm && this.payerList?.length ? f.CountFiles(certificationForm as FormGroup) : 0;
  }

  public shiftPayerlistLeft() {
    const left = this.certificationContainer?.nativeElement
      ?.querySelector('#payerListToggle')
      ?.getBoundingClientRect()?.left;
    this.shiftToggleLeft = left + 420 > this.certificationContainer?.nativeElement?.getBoundingClientRect()?.right;
  }

  public registerForSidebarComments() {
    if (this.theForm?.get('CertificationComments')?.value) this.hasOldComments = true;
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              showTemplateSelection: true,
              isSecure: this.secureComments,
              templateOrigin: Dictionary?.HCMCommentsTemplates531,
              filterTemplates: DictFilter?.CertificationEntry,
              templateFunction: 'CertificationEntry',
              commentsData: this.theForm?.get('CertificationComments')?.value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode || this.disableTabsAndFields,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
              encounterOID: this.encounterOID,
              functionCode: this.functionCode,
              patientOID: this.patientOID,
              episodeOID: this.episodeOID?.toString(),
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.theForm?.get('CertificationComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
        this.theForm?.get('CertificationComments')?.markAsDirty();
      });
  }
  toggleCommentSidebar() {
    const docCtrl = this.theForm?.get('documentList');
    const CertificationCtrl = this.theForm?.get('CertificationComments');

    if (
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) ||
      (this.sidebarEnabled && CertificationCtrl?.enabled && CertificationCtrl?.invalid)
    ) {
      return;
    }

    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('CertificationComments')?.valid) ||
      this.isInquiryMode ||
      this.theForm?.get('documentList')?.valid
    ) {
      if (this.documentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.documentSidebarEnabled = false;
      }
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  public selectedTabWithInfo(event) {
    this.cmcasemanagement.setIsTabSwitched(event?.detail?.name);
  }
  validateForm(event) {
    this.documentGenerateSelected = event;
    this.saveForm();
  }
  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      this.cdRef.markForCheck();
      this.cdRef.detectChanges();
    });
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.storageKey = `docList_${this.patientOID}_${this.encounterOID}`;
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };
  documentListToast() {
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
  toggleDocumentSidebar() {
    const CertificationCtrl = this.theForm?.get('CertificationComments');
    const docCtrl = this.theForm?.get('documentList');

    if (
      (this.sidebarEnabled && CertificationCtrl?.enabled && CertificationCtrl?.invalid) ||
      (this.documentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      return;
    }

    if (
      !this.documentSidebarEnabled ||
      (this.documentSidebarEnabled && this.theForm?.get('documentList')?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarEnabled = false;
      this.sidebarCommentService.setCommentSidebarStatus(false);
      this.sidebarCommentService.setDocumentSidebarStatus(!this.documentSidebarEnabled);
    }
  }

  public registerForSidebarDocument() {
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
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
